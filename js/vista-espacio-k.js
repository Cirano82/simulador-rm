/* vista-espacio-k.js — pestaña 3: espacio k completo, solo centro, solo periferia y llenado animado. */
"use strict";
(() => {
  const { $, N, kf, getK, fromK, mag, draw } = RM;

  const KM = [{ k: "full", n: "Completo" }, { k: "center", n: "Solo el centro" }, { k: "edge", n: "Solo la periferia" }, { k: "fill", n: "Llenado línea por línea" }];
  const KO = [{ k: "lin", n: "Lineal (de arriba a abajo)" }, { k: "cen", n: "Céntrico (del centro hacia afuera)" }];
  let kMode = "center", kOrd = "lin", kLines = 96, kTimer = null; // arranca con algunas líneas, para que no se vea todo negro antes de tocar ▶

  $("#kModes").innerHTML = KM.map((m) => `<button data-k="${m.k}">${m.n}</button>`).join("");
  $("#kOrders").innerHTML = KO.map((m) => `<button data-k="${m.k}">${m.n}</button>`).join("");
  $("#kModes").onclick = (e) => { const b = e.target.closest("button"); if (b) { kMode = b.dataset.k; stopK(); syncK(); } };
  $("#kOrders").onclick = (e) => { const b = e.target.closest("button"); if (b) { kOrd = b.dataset.k; syncK(); } };
  $("#kR").oninput = () => syncK();
  $("#kL").oninput = (e) => { kLines = +e.target.value; stopK(); syncK(); };

  function stopK() { clearInterval(kTimer); kTimer = null; $("#kPlay").textContent = "▶ Reproducir llenado"; }
  $("#kPlay").onclick = () => {
    if (kTimer) return stopK();
    if (kLines >= N) kLines = 0; $("#kPlay").textContent = "❚❚ Pausar";
    kTimer = setInterval(() => { kLines = Math.min(N, kLines + 4); $("#kL").value = kLines; syncK(); if (kLines >= N) stopK(); }, 60);
  };

  // Orden en que se adquiere cada línea de fase: lineal (−N/2 → N/2) o céntrico (0, −1, 1, −2, 2…)
  const lineRank = (y) => { const f = kf(y); return kOrd === "lin" ? (f + N / 2) : (Math.abs(f) * 2 - (f < 0 ? 1 : 0)); };

  function syncK() {
    [...$("#kModes").children].forEach((b) => b.setAttribute("aria-pressed", b.dataset.k === kMode));
    [...$("#kOrders").children].forEach((b) => b.setAttribute("aria-pressed", b.dataset.k === kOrd));
    $("#rKr").style.display = kMode === "center" || kMode === "edge" ? "" : "none"; $("#kFill").style.display = kMode === "fill" ? "" : "none";
    const R = +$("#kR").value; $("#oKr").textContent = R + " %"; $("#oKL").textContent = kLines + " de " + N;
    const r = R / 100 * N / 2;
    const keep = kMode === "full" ? null
      : kMode === "center" ? (fx, fy) => (Math.hypot(fx, fy) <= r ? 1 : 0)
      : kMode === "edge" ? (fx, fy) => (Math.hypot(fx, fy) > r ? 1 : 0)
      : (fx, fy, y) => (lineRank(y) < kLines ? 1 : 0);

    // Espacio k centrado, en escala logarítmica
    const K = getK(), kv = new Float32Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const sx = (x + N / 2) % N, sy = (y + N / 2) % N, i = sy * N + sx, w = keep ? keep(kf(sx), kf(sy), sy) : 1;
      kv[y * N + x] = w ? Math.log1p(Math.hypot(K.re[i], K.im[i])) : 0;
    }
    draw($("#imgK"), kv, N, N, Math.max(...kv.slice(N * N / 2, N * N / 2 + N)) * 1.02);
    const mx = RM.maxIMG();
    draw($("#imgKR"), mag(fromK(K, keep)), N, N, kMode === "edge" ? null : mx * 0.92);

    $("#kNote").innerHTML = {
      full: "Con todo el espacio k la imagen sale completa. El centro (brillante) concentra la mayor parte de la señal.",
      center: `Solo con el centro (${R} %) ya tenés el <b>contraste</b> y la forma general, pero borrosa: el centro define el contraste y la señal. Por eso en las secuencias turbo el TE efectivo es el del eco que cae en el centro del espacio k.`,
      edge: `Sin el centro, lo que queda son <b>bordes y detalles finos</b>, sin contraste de tejidos: la periferia del espacio k da la resolución espacial.`,
      fill: kOrd === "lin" ? "En llenado lineal el contraste recién aparece cuando se adquiere la mitad (el centro). Si el paciente se mueve justo ahí, se arruina el contraste." : "En llenado céntrico el contraste aparece enseguida, porque el centro se adquiere primero. Es lo que se usa, por ejemplo, para capturar el pico del contraste en una angio.",
    }[kMode];
  }

  RM.vistas["espacio-k"] = { mostrar: syncK };
})();
