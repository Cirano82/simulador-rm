/* diagrama.js — diagrama de la secuencia (RF, gradientes de corte, fase y lectura, y ADC).
   Los momentos de los pulsos y de los ecos están a escala; las duraciones y alturas de los
   gradientes son esquemáticas. Los tramos largos sin nada (resto del TR, TI largo) se cortan (//).
   Cada bloque lleva una explicación (data-tip) que se muestra al pasar el mouse. */
"use strict";
(() => {
  const { $, N, nf, esc, col } = RM;
  const FILAS = [
    { k: "rf", n: "RF" }, { k: "gss", n: "G corte" }, { k: "gpe", n: "G fase" }, { k: "gro", n: "G lectura" }, { k: "adc", n: "ADC" },
  ];
  const msf = (v) => (v >= 1000 ? nf(2).format(v / 1000) + " s" : nf(v < 10 && v % 1 ? 1 : 0).format(v) + " ms");

  /* ---------- textos de las explicaciones ---------- */
  const TIP = {
    exc90: ["Pulso de excitación de 90°", "Voltea la magnetización longitudinal al plano transversal. La señal disponible es lo que cada tejido recuperó desde el TR anterior (según su T1)."],
    inv: ["Pulso de inversión de 180°", "Invierte la magnetización. Cada tejido se recupera con su T1: el que pasa por cero justo al llegar el TI queda anulado (grasa en STIR, LCR en FLAIR)."],
    ref: (a) => [`Pulso de refoco de ${a}°`, a < 180 ? "Reenfoca el desfase y forma un eco. Con menos de 180° baja el SAR, pero parte de la magnetización se guarda como longitudinal y vuelve en ecos estimulados." : "Reenfoca el desfase de los protones (incluido el de las inhomogeneidades) y forma un spin eco a mitad de camino hasta el próximo refoco."],
    greRF: (a) => [`Pulso de ${a}°`, "En eco de gradiente se usan ángulos menores de 90° y TR cortos. La fase del pulso cambia en cada TR (spoiling de RF) para destruir la magnetización transversal que sobra del TR anterior."],
    ssfpRF: (s) => [`Pulso de ${s}α`, "En bSSFP la fase del pulso alterna 0°-180° de un TR al siguiente. La magnetización transversal no se destruye: se arrastra y se suma TR tras TR."],
    gss: ["Gradiente de selección de corte", "Se aplica a la vez que la RF: con él, solo resuena el corte elegido. Con la RF de ancho de banda fijo, más gradiente = corte más fino."],
    gssRef: ["Refase de corte", "Deshace el desfase que dejó el gradiente de corte durante la excitación, para que todo el espesor del corte quede en fase."],
    gssBal: ["Gradiente de corte balanceado", "El lóbulo negativo antes y después compensa el área del lóbulo central: el área total en el TR es cero (secuencia balanceada)."],
    gpe: (n, c) => [`Gradiente de fase${n ? ` (eco ${n})` : ""}`, c ? "Eco central: el gradiente de fase vale cero, así que esta lectura llena el centro del espacio k y define el contraste (es el TE efectivo)." : "Codifica la posición vertical (dirección de fase). La escalera indica todos los valores posibles: cambia en cada eco y en cada TR. Cuanto más alto, más periférica la línea del espacio k que se llena."],
    gpeRew: ["Rebobinado de fase", "Deshace la codificación de fase después de leer, para que lo que sigue arranque desde fase cero."],
    groPre: ["Prefase de lectura", "Desfasa de antemano en la dirección de lectura, para que el eco se forme justo en el medio de la ventana de adquisición."],
    gro: ["Gradiente de lectura (frecuencia)", "Mientras se lee el eco, cada columna de la imagen resuena a una frecuencia distinta. El ancho de banda define cuánto dura la lectura: menos ancho de banda = lectura más larga, más SNR y más desplazamiento químico."],
    groDef: ["Desfasador de lectura", "En eco de gradiente no hay 180°: es el gradiente de lectura el que forma el eco. Primero desfasa (lóbulo negativo) y después refasa durante la lectura; el eco aparece cuando las áreas se igualan."],
    groBal: ["Refase de lectura", "Compensa el área del gradiente de lectura: en bSSFP el área total en cada eje es cero en cada TR."],
    adc: (n, c) => [`ADC${n ? `: eco ${n}` : ""}`, c ? "Esta lectura va al centro del espacio k: es la que más pesa en el contraste y en la señal de la imagen." : "El equipo muestrea la señal del eco y la guarda en una línea del espacio k (la que codificó el gradiente de fase)."],
    corte: (v, ir) => [ir ? "Tiempo de inversión" : "Resto del TR", ir ? `Durante ${msf(v)} los tejidos se recuperan desde la inversión. El tramo no está a escala.` : `Durante ${msf(v)} no se adquiere este corte: los tejidos recuperan su T1. En multicorte, en este tiempo se excitan y leen los otros cortes. El tramo no está a escala.`],
  };

  /* ---------- armado de los eventos según la secuencia ---------- */
  function construir(C) {
    const ev = [], flechas = [], marcas = [], cortes = [], avisos = [];
    const add = (fila, t0, t1, amp, tip, extra = {}) => ev.push({ fila, t0, t1, amp, tip, ...extra });
    let t0, t1;

    if (RM.esTSE(C)) {
      const ir = C.seq === "IR", ETL = C.ETL, esp = ETL > 1 ? C.ESP : C.TE, nc = RM.ecoCentral(C);
      // Duraciones esquemáticas, con tope para que con ESP largos (spin eco simple) no se estiren
      const rfd = Math.min(2.5, esp * 0.25), ro = Math.min(esp * 0.45, 8), gd = Math.min(esp * 0.3, 4), n90 = ir ? C.TI : 0, tren = ETL * esp;
      const pad = Math.max(1.5, 0.05 * (tren + esp));
      if (ir) {
        add("rf", -rfd * 0.8, rfd * 0.8, 1, TIP.inv, { label: "180° inv" });
        add("gss", -rfd * 0.8 - 0.4, rfd * 0.8 + 0.4, 0.8, TIP.gss);
      }
      add("rf", n90 - rfd / 2, n90 + rfd / 2, 0.5, TIP.exc90, { label: "90°" });
      add("gss", n90 - rfd / 2 - 0.3, n90 + rfd / 2 + 0.3, 0.8, TIP.gss);
      add("gss", n90 + rfd / 2 + 0.3, n90 + rfd / 2 + 0.3 + gd, -0.45, TIP.gssRef);
      add("gro", n90 + rfd / 2 + 0.3, n90 + rfd / 2 + 0.3 + gd, 0.45, TIP.groPre);
      // Línea de fase que llena cada eco en este TR (la primera de su bloque)
      const lin = ETL > 1 ? RM.ecoDeLinea(C) : null;
      for (let n = 1; n <= ETL; n++) {
        const tr = n90 + (n - 0.5) * esp, te = n90 + n * esp, c = n === nc;
        add("rf", tr - rfd / 2, tr + rfd / 2, C.ALFA / 180, TIP.ref(C.ALFA), { label: ETL <= 12 || n === 1 ? C.ALFA + "°" : "" });
        add("gss", tr - rfd / 2 - 0.3, tr + rfd / 2 + 0.3, 0.8, TIP.gss);
        let f = 0;
        if (lin) { for (let y = 0; y < N; y++) if (lin[y] === n - 1) { const k = RM.kf(y); if (Math.abs(k) < Math.abs(f) || f === 0) f = k; if (k === 0) break; } }
        const amp = c ? 0 : Math.max(0.15, Math.abs(f) / (N / 2)) * (f < 0 ? -1 : 1) * 0.9;
        add("gpe", Math.max(tr + rfd / 2 + 0.3, te - ro / 2 - 0.2 - gd), te - ro / 2 - 0.2, amp, TIP.gpe(ETL > 1 ? n : 0, c), { escalera: true, hi: c });
        add("gro", te - ro / 2, te + ro / 2, 0.7, TIP.gro);
        add("adc", te - ro / 2, te + ro / 2, 1, TIP.adc(ETL > 1 ? n : 0, c), { hi: c });
        add("gpe", te + ro / 2 + 0.2, Math.min(te + esp / 2 - rfd / 2 - 0.3, te + ro / 2 + 0.2 + gd), -amp, TIP.gpeRew);
      }
      const fin = n90 + tren + esp * 0.5;
      let prox = C.TR;
      if (prox < fin + pad) { avisos.push(ir ? "El TI y el tren de ecos no entran en el TR." : "El tren de ecos no entra en el TR."); prox = fin + pad; }
      if (ir) add("rf", prox - rfd * 0.8, prox + rfd * 0.8, 1, TIP.inv, { label: "180° inv", fantasma: true });
      else add("rf", prox - rfd / 2, prox + rfd / 2, 0.5, TIP.exc90, { label: "90°", fantasma: true });
      t0 = (ir ? -rfd : 0) - pad; t1 = prox + pad * 2.5;
      // Cortes: TI largo y resto del TR
      if (ir && C.TI > 3 * (tren + esp)) cortes.push({ a: pad * 2, b: n90 - pad * 2, tip: TIP.corte(C.TI, true) });
      if (prox - fin > 3 * pad) cortes.push({ a: fin + pad, b: prox - pad, tip: TIP.corte(prox - fin, false) });
      // Marcas y flechas
      const teEf = ETL > 1 ? nc * esp : C.TE;
      marcas.push({ t: n90 + teEf, hi: true });
      flechas.push({ a: n90, b: n90 + teEf, label: (ETL > 1 ? "TE ef. " : "TE ") + msf(teEf), carril: 0, hi: true });
      if (ETL > 1) flechas.push({ a: n90 + esp, b: n90 + 2 * esp, label: "ESP " + msf(esp), carril: 1 });
      if (ir) flechas.push({ a: 0, b: n90, label: "TI " + msf(C.TI), carril: 1 });
      flechas.push({ a: ir ? 0 : 0, b: prox, label: "TR " + msf(C.TR), carril: 2 });
    } else if (C.seq === "GRE") {
      const TE = C.TE, rfd = Math.min(1.5, TE * 0.3), ro = Math.max(1, Math.min(6, 2 * (TE - rfd / 2 - 1.2)));
      const pre0 = rfd / 2 + 0.25, pre1 = Math.max(pre0 + 0.3, TE - ro / 2 - 0.05);
      add("rf", -rfd / 2, rfd / 2, C.FA / 90, TIP.greRF(C.FA), { label: C.FA + "°" });
      add("gss", -rfd / 2 - 0.25, rfd / 2 + 0.25, 0.8, TIP.gss);
      add("gss", pre0, pre1, -0.45, TIP.gssRef);
      add("gpe", pre0, pre1, 0.55, TIP.gpe(0, false), { escalera: true });
      add("gro", pre0, pre1, -0.7, TIP.groDef);
      add("gro", TE - ro / 2, TE + ro / 2, 0.7, TIP.gro);
      add("adc", TE - ro / 2, TE + ro / 2, 1, TIP.adc(0, false));
      const fin = TE + ro / 2 + 1.4;
      add("gpe", TE + ro / 2 + 0.1, fin - 0.1, -0.55, TIP.gpeRew);
      const pad = Math.max(0.8, 0.06 * fin);
      let prox = C.TR;
      if (prox < fin + pad) { avisos.push("El TE no entra en el TR."); prox = fin + pad; }
      add("rf", prox - rfd / 2, prox + rfd / 2, C.FA / 90, TIP.greRF(C.FA), { label: C.FA + "°", fantasma: true });
      t0 = -rfd - pad; t1 = prox + pad * 2.5;
      if (prox - fin > 3 * pad) cortes.push({ a: fin + pad, b: prox - pad, tip: TIP.corte(prox - fin, false) });
      marcas.push({ t: TE, hi: true });
      flechas.push({ a: 0, b: TE, label: "TE " + msf(TE), carril: 0, hi: true });
      flechas.push({ a: 0, b: prox, label: "TR " + msf(C.TR), carril: 2 });
    } else { // bSSFP: tres TR seguidos, a escala
      const TR = C.TRb, rfd = Math.min(1, TR * 0.2), ro = TR * 0.4;
      for (let k = 0; k <= 3; k++) {
        const t = k * TR, s = k % 2 ? "−" : "+";
        add("rf", t - rfd / 2, t + rfd / 2, C.FA / 90, TIP.ssfpRF(s), { label: s + C.FA + "°", fantasma: k === 3 });
        add("gss", t - rfd / 2 - 0.1, t + rfd / 2 + 0.1, 0.8, TIP.gss, { fantasma: k === 3 });
        if (k === 3) break;
        const pre0 = t + rfd / 2 + 0.1, pre1 = t + TR / 2 - ro / 2 - 0.05, rew0 = t + TR / 2 + ro / 2 + 0.05, rew1 = t + TR - rfd / 2 - 0.1;
        add("gss", pre0, pre1, -0.45, TIP.gssBal); add("gss", rew0, rew1, -0.45, TIP.gssBal);
        add("gpe", pre0, pre1, 0.55, TIP.gpe(0, false), { escalera: true }); add("gpe", rew0, rew1, -0.55, TIP.gpeRew);
        add("gro", pre0, pre1, -0.7, TIP.groDef); add("gro", rew0, rew1, -0.7, TIP.groBal);
        add("gro", t + TR / 2 - ro / 2, t + TR / 2 + ro / 2, 0.7, TIP.gro);
        add("adc", t + TR / 2 - ro / 2, t + TR / 2 + ro / 2, 1, TIP.adc(0, false));
      }
      t0 = -rfd * 1.5; t1 = 3 * TR + rfd * 1.5;
      marcas.push({ t: TR / 2, hi: true });
      flechas.push({ a: 0, b: TR / 2, label: "TE " + msf(TR / 2), carril: 0, hi: true });
      flechas.push({ a: 0, b: TR, label: "TR " + msf(TR), carril: 2 });
    }
    return { ev, flechas, marcas, cortes, avisos, t0, t1 };
  }

  /* ---------- dibujo ---------- */
  const CW = 54; // ancho en píxeles de un tramo cortado
  function dibujar() {
    const el = document.getElementById("fSeq"), s = el.querySelector("svg"), W = s.clientWidth, H = s.clientHeight;
    if (!W || !H) return;
    const D = construir(RM.C);
    const pl = W < 520 ? 62 : 84, pr = 10, top = 16, fh = (H - top - 3 * 20 - 8) / FILAS.length, hA = fh * 0.36;
    const yFila = Object.fromEntries(FILAS.map((f, i) => [f.k, top + fh * (i + 0.5)]));
    // Escala con tramos cortados
    const cortes = D.cortes.sort((a, b) => a.a - b.a);
    const durEsc = D.t1 - D.t0 - cortes.reduce((s, c) => s + (c.b - c.a), 0);
    const kx = (W - pl - pr - cortes.length * CW) / durEsc;
    const X = (t) => {
      let x = pl + (t - D.t0) * kx;
      for (const c of cortes) {
        if (t >= c.b) x += CW - (c.b - c.a) * kx;
        else if (t > c.a) return x - (t - c.a) * kx + (t - c.a) / (c.b - c.a) * CW;
      }
      return x;
    };
    const cInk = col("--ink"), cMute = col("--mute"), cLine = col("--line"), cAcc = col("--acc");
    let g = "";
    // Filas: nombre y línea de base
    FILAS.forEach((f) => { const y = yFila[f.k]; g += `<text x="6" y="${y + 4}" font-size="12" font-weight="600" fill="${cMute}">${f.n}</text><line x1="${pl}" x2="${W - pr}" y1="${y}" y2="${y}" stroke="${cLine}"/>`; });
    // Marcas verticales (TE)
    D.marcas.forEach((m) => { const x = X(m.t); g += `<line x1="${x}" x2="${x}" y1="${top - 6}" y2="${top + fh * FILAS.length}" stroke="${m.hi ? cAcc : cMute}" stroke-dasharray="4 3" opacity=".8"/>`; });
    // Eventos
    let ultEtiqueta = -1e9; // para no superponer las etiquetas de los pulsos
    for (const e of D.ev) {
      const y = yFila[e.fila], x0 = X(e.t0), x1 = Math.max(X(e.t1), x0 + 1.5), w = x1 - x0, a = e.amp * hA;
      const color = e.hi ? cAcc : e.fila === "rf" ? col("--s2") : e.fila === "adc" ? col("--s3") : col("--s1");
      const op = e.fantasma ? 0.35 : 1;
      let shape = "";
      if (e.fila === "rf") {
        if (w < 7) shape = `<line x1="${(x0 + x1) / 2}" x2="${(x0 + x1) / 2}" y1="${y}" y2="${y - a}" stroke="${color}" stroke-width="2"/>`;
        else { const pts = []; for (let i = 0; i <= 24; i++) { const u = (i / 24) * 2 - 1, v = u === 0 ? 1 : Math.sin(3 * Math.PI * u) / (3 * Math.PI * u); pts.push(`${(x0 + (i / 24) * w).toFixed(1)},${(y - a * v).toFixed(1)}`); } shape = `<polygon points="${x0},${y} ${pts.join(" ")} ${x1},${y}" fill="${color}" fill-opacity=".55" stroke="${color}"/>`; }
        const xl = Math.min((x0 + x1) / 2, W - pr - (e.label || "").length * 3.3);
        if (e.label && xl - ultEtiqueta > 38) ultEtiqueta = xl, g += `<text x="${xl}" y="${y - hA - 6}" text-anchor="middle" font-size="11" fill="${cInk}" opacity="${op}">${esc(e.label)}</text>`;
      } else if (e.fila === "adc") {
        shape = `<rect x="${x0}" y="${y - hA * 0.55}" width="${w}" height="${hA * 1.1}" fill="${color}" fill-opacity="${e.hi ? 0.9 : 0.45}" stroke="${color}"/>`;
      } else {
        const r = Math.min(4, w / 4);
        if (e.escalera) for (const l of [-0.9, -0.45, 0.45, 0.9]) shape += `<line x1="${x0 + r}" x2="${x1 - r}" y1="${y - l * hA}" y2="${y - l * hA}" stroke="${e.hi ? cAcc : cMute}" stroke-width="${e.hi ? 1.5 : 1}" opacity="${e.hi ? 0.9 : 0.45}"/>`;
        if (Math.abs(a) > 0.5) shape += `<polygon points="${x0},${y} ${x0 + r},${y - a} ${x1 - r},${y - a} ${x1},${y}" fill="${color}" fill-opacity=".55" stroke="${color}"/>`;
      }
      const [tit, txt] = e.tip;
      g += `<g opacity="${op}" data-tit="${esc(tit)}" data-tip="${esc(txt)}">${shape}<rect x="${x0 - 2}" y="${y - fh / 2}" width="${w + 4}" height="${fh}" fill="transparent"/></g>`;
    }
    // Tramos cortados
    for (const c of cortes) {
      const xm = X(c.a) + CW / 2, [tit, txt] = c.tip;
      g += `<g data-tit="${esc(tit)}" data-tip="${esc(txt)}"><rect x="${xm - CW / 2 + 4}" y="${top - 8}" width="${CW - 8}" height="${fh * FILAS.length + 8}" fill="${col("--bg")}"/>`;
      FILAS.forEach((f) => { const y = yFila[f.k]; g += `<line x1="${xm - 9}" x2="${xm - 3}" y1="${y + 7}" y2="${y - 7}" stroke="${cMute}" stroke-width="1.5"/><line x1="${xm + 3}" x2="${xm + 9}" y1="${y + 7}" y2="${y - 7}" stroke="${cMute}" stroke-width="1.5"/>`; });
      g += `<rect x="${xm - CW / 2}" y="${top - 8}" width="${CW}" height="${fh * FILAS.length + 8}" fill="transparent"/></g>`;
    }
    // Flechas de tiempos (TE, ESP, TI, TR) en tres carriles debajo
    const yB = top + fh * FILAS.length + 6, ocupado = [-1e9, -1e9, -1e9]; // fin del último texto en cada carril
    for (const f of D.flechas.sort((a, b) => a.a - b.a)) {
      const y = yB + f.carril * 20 + 8, xa = X(f.a), xb = X(f.b), c = f.hi ? cAcc : cInk, tw = f.label.length * 6.6;
      g += `<line x1="${xa}" x2="${xb}" y1="${y}" y2="${y}" stroke="${c}"/><line x1="${xa}" x2="${xa}" y1="${y - 4}" y2="${y + 4}" stroke="${c}"/><line x1="${xb}" x2="${xb}" y1="${y - 4}" y2="${y + 4}" stroke="${c}"/>`;
      // Texto centrado en la flecha si entra; si no, a la derecha. Nunca encima de otro texto del mismo carril
      let xs = xb - xa > tw + 12 ? (xa + xb) / 2 - tw / 2 : xb + 6;
      xs = Math.min(Math.max(xs, ocupado[f.carril] + 8), W - pr - tw);
      ocupado[f.carril] = xs + tw;
      g += `<text x="${xs}" y="${y + 4}" text-anchor="start" font-size="12" font-weight="${f.hi ? 700 : 400}" fill="${c}" paint-order="stroke" stroke="${col("--bg")}" stroke-width="4">${esc(f.label)}</text>`;
    }
    s.innerHTML = g;

    // Nota debajo
    const nota = $("#seqNote");
    nota.innerHTML = (D.avisos.length ? `<b>Atención:</b> ${D.avisos.join(" ")} ` : "") + "Los pulsos y los ecos están en su momento real; las duraciones y alturas de los gradientes son esquemáticas y no se dibujan los crushers ni los spoilers. Los tramos con // están acortados. <span class='t-mouse'>Pasá el mouse por</span><span class='t-toque'>Tocá</span> cada bloque para ver qué hace.";
    nota.classList.toggle("warn", D.avisos.length > 0);

    // Explicaciones al pasar el mouse o al tocar (se engancha una sola vez)
    if (!el._h) {
      el._h = 1; const tip = el.querySelector(".tip");
      const mostrarTip = (ev) => {
        const t = ev.target.closest("[data-tip]");
        if (!t) { tip.style.display = "none"; return; }
        tip.innerHTML = `<b>${esc(t.dataset.tit)}</b><br>${esc(t.dataset.tip)}`;
        tip.style.display = "block";
        const r = el.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top;
        tip.style.left = Math.max(0, Math.min(x + 12, r.width - tip.offsetWidth)) + "px";
        tip.style.top = (y + 16 + tip.offsetHeight > r.height ? Math.max(0, y - tip.offsetHeight - 10) : y + 16) + "px";
      };
      el.addEventListener("pointermove", mostrarTip);
      el.addEventListener("pointerdown", mostrarTip); // en pantallas táctiles: al tocar
      el.addEventListener("pointerleave", (ev) => { if (ev.pointerType !== "touch") tip.style.display = "none"; });
    }
  }
  RM.diagrama = { dibujar, construir };
})();
