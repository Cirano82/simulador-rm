/* vista-espacio-k.js — pestaña 3: espacio k completo, solo centro, solo periferia, llenado animado
   y "Modificar" (paso 23): borrar la periferia, anular el centro, agregar espigas tocando el espacio k,
   fantasma N/2 (error de fase entre líneas pares e impares, como en EPI) y restaurar.
   El botón "Fase ↔ frecuencia" cambia cuál es la dirección de fase (la del llenado y la del fantasma N/2).
   Todo es física de Fourier: no usa valores medidos. */
"use strict";
(() => {
  const { $, N, kf, getK, fft2, mag, draw } = RM;

  const KM = [{ k: "full", n: "Completo" }, { k: "center", n: "Solo el centro" }, { k: "edge", n: "Solo la periferia" }, { k: "fill", n: "Llenado línea por línea" }, { k: "edit", n: "Modificar" }];
  const KO = [{ k: "lin", n: "Lineal (de arriba a abajo)" }, { k: "cen", n: "Céntrico (del centro hacia afuera)" }];
  let kMode = "center", kOrd = "lin", kLines = 96, kTimer = null, kSwap = false;
  const ED = { per: false, cen: false, n2: false, esp: [] }; // estado de "Modificar"; esp = espigas [fx, fy] // arranca con algunas líneas, para que no se vea todo negro antes de tocar ▶

  $("#kModes").innerHTML = KM.map((m) => `<button data-k="${m.k}">${m.n}</button>`).join("");
  $("#kOrders").innerHTML = KO.map((m) => `<button data-k="${m.k}">${m.n}</button>`).join("");
  $("#kModes").onclick = (e) => { const b = e.target.closest("button"); if (b) { kMode = b.dataset.k; stopK(); syncK(); } };
  $("#kOrders").onclick = (e) => { const b = e.target.closest("button"); if (b) { kOrd = b.dataset.k; syncK(); } };
  $("#kR").oninput = () => syncK();
  $("#kL").oninput = (e) => { kLines = +e.target.value; stopK(); syncK(); };

  const pres = (id, on) => { const b = document.getElementById(id); if (b) b.setAttribute("aria-pressed", on); };
  $("#kePer").onclick = () => { ED.per = !ED.per; syncK(); };
  $("#keCen").onclick = () => { ED.cen = !ED.cen; syncK(); };
  $("#keN2").onclick = () => { ED.n2 = !ED.n2; syncK(); };
  const LUG = [[46, -26], [-20, 60], [90, 10], [8, 18], [-70, -70], [30, 100]]; // lugares de ejemplo para el botón
  $("#keEsp").onclick = () => { if (ED.esp.length >= 6) ED.esp.shift(); ED.esp.push(LUG[ED.esp.length % LUG.length]); syncK(); };
  $("#keRes").onclick = () => { ED.per = ED.cen = ED.n2 = false; ED.esp = []; syncK(); };
  $("#kSwap").onclick = () => { kSwap = !kSwap; syncK(); };
  $("#kC").oninput = () => syncK(); $("#kG").oninput = () => syncK();
  // Tocar el espacio k en "Modificar" agrega una espiga en ese punto
  $("#imgK").addEventListener("click", (e) => {
    if (kMode !== "edit") return;
    const r = e.currentTarget.getBoundingClientRect(), dx = Math.floor((e.clientX - r.left) / r.width * N), dy = Math.floor((e.clientY - r.top) / r.height * N);
    if (ED.esp.length >= 6) ED.esp.shift();
    ED.esp.push([dx - N / 2, dy - N / 2]); syncK();
  });

  function stopK() { clearInterval(kTimer); kTimer = null; $("#kPlay").textContent = "▶ Reproducir llenado"; }
  $("#kPlay").onclick = () => {
    if (kTimer) return stopK();
    if (kLines >= N) kLines = 0; $("#kPlay").textContent = "❚❚ Pausar";
    kTimer = setInterval(() => { kLines = Math.min(N, kLines + 4); $("#kL").value = kLines; syncK(); if (kLines >= N) stopK(); }, 60);
  };

  // Orden en que se adquiere cada línea de fase: lineal (−N/2 → N/2) o céntrico (0, −1, 1, −2, 2…)
  const lineRank = (y) => { const f = kf(y); return kOrd === "lin" ? (f + N / 2) : (Math.abs(f) * 2 - (f < 0 ? 1 : 0)); };

  // Aplica las modificaciones elegidas al espacio k (re, im sin centrar: índice 0 = centro)
  function editar(re, im) {
    const R = +$("#kR").value / 100 * N / 2, C = +$("#kC").value / 100 * N / 2, g = +$("#kG").value * Math.PI / 180;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, fx = kf(x), fy = kf(y), r = Math.hypot(fx, fy);
      if ((ED.per && r > R) || (ED.cen && r <= C)) { re[i] = 0; im[i] = 0; continue; }
      // Fantasma N/2: las líneas de fase impares llegan con un error de fase g (ecos de ida y vuelta del EPI)
      if (ED.n2 && (kSwap ? x : y) % 2) { const a = re[i], b = im[i], c = Math.cos(g), s = Math.sin(g); re[i] = a * c - b * s; im[i] = a * s + b * c; }
    }
    // Espiga: un punto del espacio k con un valor muy alto (1/4 del centro) → rayas en toda la imagen
    const dc = Math.hypot(re[0], im[0]) || Math.hypot(getK().re[0], getK().im[0]);
    for (const [fx, fy] of ED.esp) { const i = ((fy + N) % N) * N + (fx + N) % N; re[i] += dc * 0.25; }
  }

  function syncK() {
    [...$("#kModes").children].forEach((b) => b.setAttribute("aria-pressed", b.dataset.k === kMode));
    [...$("#kOrders").children].forEach((b) => b.setAttribute("aria-pressed", b.dataset.k === kOrd));
    $("#rKr").style.display = kMode === "center" || kMode === "edge" ? "" : "none"; $("#kFill").style.display = kMode === "fill" ? "" : "none"; $("#kEdit").style.display = kMode === "edit" ? "" : "none";
    const R = +$("#kR").value; $("#oKr").textContent = R + " %"; $("#oKL").textContent = kLines + " de " + N;
    const r = R / 100 * N / 2;
    const keep = kMode === "full" ? null
      : kMode === "center" ? (fx, fy) => (Math.hypot(fx, fy) <= r ? 1 : 0)
      : kMode === "edge" ? (fx, fy) => (Math.hypot(fx, fy) > r ? 1 : 0)
      : kMode === "fill" ? (fx, fy, y, x) => (lineRank(kSwap ? x : y) < kLines ? 1 : 0)
      : null;

    // Espacio k (copia, para poder modificarlo sin tocar el original)
    const K0 = getK(), re = Float64Array.from(K0.re), im = Float64Array.from(K0.im);
    if (keep) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; if (!keep(kf(x), kf(y), y, x)) { re[i] = 0; im[i] = 0; } }
    if (kMode === "edit") editar(re, im);
    // Centrado, en escala logarítmica (la escala la fija el espacio k original, así una espiga se ve saturada)
    const kv = new Float32Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = ((y + N / 2) % N) * N + (x + N / 2) % N; kv[y * N + x] = Math.log1p(Math.hypot(re[i], im[i])); }
    let ref = 0; for (let x = 0; x < N; x++) ref = Math.max(ref, Math.log1p(Math.hypot(K0.re[x], K0.im[x])));
    draw($("#imgK"), kv, N, N, ref * 1.02);
    if (kMode === "edit" && ED.esp.length) { // marca las espigas (son un solo punto)
      const ctx = $("#imgK").getContext("2d"); ctx.strokeStyle = RM.col("--acc"); ctx.lineWidth = 1.5;
      for (const [fx, fy] of ED.esp) { ctx.beginPath(); ctx.arc(N / 2 + fx + 0.5, N / 2 + fy + 0.5, 6, 0, 2 * Math.PI); ctx.stroke(); }
    }
    fft2(re, im, true);
    const mx = RM.maxIMG(), soloBordes = kMode === "edge" || (kMode === "edit" && ED.cen && !ED.per);
    draw($("#imgKR"), mag({ re, im }), N, N, soloBordes ? null : mx * 0.92);
    $("#kAx").textContent = kSwap ? "Fase ↔ · Frecuencia ↕" : "Fase ↕ · Frecuencia ↔";
    $("#kAxR").textContent = $("#kAx").textContent;
    pres("kSwap", kSwap); pres("kePer", ED.per); pres("keCen", ED.cen); pres("keN2", ED.n2);
    $("#oKc").textContent = $("#kC").value + " %"; $("#oKg").textContent = $("#kG").value + "°";
    $("#rKc").style.display = kMode === "edit" && ED.cen ? "" : "none"; $("#rKg").style.display = kMode === "edit" && ED.n2 ? "" : "none";
    if (kMode === "edit") $("#rKr").style.display = ED.per ? "" : "none";

    $("#kNote").innerHTML = {
      full: "Con todo el espacio k la imagen sale completa. El centro (brillante) concentra la mayor parte de la señal.",
      center: `Solo con el centro (${R} %) ya tenés el <b>contraste</b> y la forma general, pero borrosa: el centro define el contraste y la señal. Por eso en las secuencias turbo el TE efectivo es el del eco que cae en el centro del espacio k.`,
      edge: `Sin el centro, lo que queda son <b>bordes y detalles finos</b>, sin contraste de tejidos: la periferia del espacio k da la resolución espacial.`,
      edit: notaEdit(),
      fill: kOrd === "lin" ? "En llenado lineal el contraste recién aparece cuando se adquiere la mitad (el centro). Si el paciente se mueve justo ahí, se arruina el contraste." : "En llenado céntrico el contraste aparece enseguida, porque el centro se adquiere primero. Es lo que se usa, por ejemplo, para capturar el pico del contraste en una angio.",
    }[kMode];
  }

  function notaEdit() {
    const t = [];
    if (!ED.per && !ED.cen && !ED.n2 && !ED.esp.length) t.push("Activá una o varias modificaciones, o <b>tocá el espacio k</b> para agregar una espiga en ese punto. «Restaurar» vuelve al espacio k completo.");
    if (ED.per) t.push("<b>Sin periferia:</b> la imagen conserva el contraste pero se borronea (perdiste resolución), y aparecen ondas en los bordes (Gibbs).");
    if (ED.cen) t.push("<b>Sin el centro:</b> desaparece el contraste de los tejidos y quedan solo los bordes. Con muy poco centro anulado ya cambia mucho la imagen: ahí está casi toda la señal.");
    if (ED.esp.length) t.push(`<b>Espiga${ED.esp.length > 1 ? "s" : ""}:</b> un solo punto con un valor erróneo (una chispa eléctrica, un mal contacto) se convierte en rayas que cruzan toda la imagen. Su inclinación y separación dependen de dónde cayó: más lejos del centro, rayas más finas.`);
    if (ED.n2) t.push(`<b>Fantasma N/2:</b> las líneas pares e impares llegan con un error de fase de ${$("#kG").value}°. Aparece una copia de la imagen corrida medio FOV en la dirección de <b>fase</b> (${kSwap ? "horizontal" : "vertical"}). Es típico del EPI (difusión), cuando los ecos de ida y de vuelta no coinciden; el equipo lo corrige con ecos de referencia.`);
    return t.join(" ");
  }

  RM.vistas["espacio-k"] = { mostrar: syncK };
  RM.espacioK = { ED, swap: () => kSwap }; // para pruebas y para la evaluación
})();
