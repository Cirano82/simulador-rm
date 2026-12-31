/* respiracion.js — control respiratorio de la colangio 3D (paso 27, pedido de Roman con fotos de la consola del servicio).
   Nombres de la guía de referencia syngo MR XA80 (4.14.104-4.14.108): "Control respiratorio" (Des. / Apnea / Disparo),
   "Ventana de aceptac. ±", "Posición de aceptación"; navegador 2D PACE (glosario). En la consola: Trig. period, Accept pos.
   - Curva del diafragma: modelo de Lujan y col. (Med Phys 1999): z(t) = z_esp − A·cos^(2n)(π t / τ), con n = 1.
     z = 0 es el fin de la espiración (arriba, como en la consola); la inspiración baja la curva.
   - Disparo: después de ≈ 5 ciclos de aprendizaje (guía XA80), un bloque de datos por respiración cuando el diafragma
     entra en la ventana de aceptación al final de la espiración. Si una respiración no llega a la ventana, no dispara.
   - Del protocolo del servicio t2_tse3d_cor_p3_trig: ventana de adquisición 1500 ms, tren de ecos 700 ms,
     Ventana de aceptac. 2,0. Disparos necesarios: 40 (consola del servicio: "Scan 25/40").
   - Valores de ejemplo: el alumno los cambia.
   - La irregularidad (variación de período, amplitud y nivel de espiración entre respiraciones) es didáctica, sin fuente.
   - Artefacto: cada bloque de datos (disparo) llena líneas de fase intercaladas con el diafragma en otra posición
     (corrimiento cabeza-pies). Se asume fase derecha-izquierda y lectura cabeza-pies. */
"use strict";
(() => {
  const { N, kf, fft2 } = RM;
  const DISPAROS = 40, APRENDIZAJE = 5, VENT_ADQ = 1.5, TREN = 0.7;

  // Respiraciones (semilla fija: la misma imagen mientras no cambien los controles)
  function ciclos(T, cuantos) {
    const r = RM.rng(11), irr = T.cIrr / 100, c = [];
    let t0 = 0;
    for (let i = 0; i < cuantos; i++) {
      const u = () => r() * 2 - 1;
      const tau = T.cPer * (1 + 0.4 * irr * u()), A = T.cAmp * (1 + 0.5 * irr * u()), base = T.cAmp * 0.5 * irr * u();
      c.push({ t0, tau, A, base }); t0 += tau;
    }
    return c;
  }
  // Posición del diafragma (mm) dentro de un ciclo; t desde el comienzo del ciclo (inspiración máxima en t = 0)
  const pos = (cy, t) => cy.base - cy.A * Math.cos(Math.PI * t / cy.tau) ** 2;

  // Simula la adquisición: dónde estaba el diafragma en cada bloque de datos, cuánto tardó, cuántos ciclos se perdieron
  function simular(T) {
    const des = T.cResp === "des", c = ciclos(T, 400), despl = [], marcas = [];
    if (des) {
      // Sin control: un bloque cada TR, sin mirar la respiración
      const TR = T.cTR / 1000;
      for (let s = 0; s < DISPAROS; s++) {
        const t = s * TR + TREN / 2; let i = 0; while (i < c.length - 1 && c[i + 1].t0 <= t) i++;
        despl.push(pos(c[i], t - c[i].t0));
      }
      return { des, despl, TA: DISPAROS * TR, TRef: T.cTR, perdidos: 0, periodo: null, c, marcas };
    }
    // Disparo: la referencia es el fin de espiración aprendido en los primeros ciclos (Posición de aceptación 0 %)
    const ref = c.slice(0, APRENDIZAJE).reduce((s, cy) => s + cy.base, 0) / APRENDIZAJE;
    let perdidos = 0, i = APRENDIZAJE;
    while (despl.length < DISPAROS && i < c.length) {
      const cy = c[i];
      if (Math.abs(cy.base - ref) <= T.cVen) {
        // Dispara al entrar en la ventana: el tren de ecos cae cerca del fin de la espiración
        const tDisp = cy.tau / 2 - VENT_ADQ / 2, tEco = tDisp + TREN / 2;
        despl.push(pos(cy, Math.max(0, Math.min(cy.tau, tEco))) - ref);
        marcas.push({ t: cy.t0 + tDisp, ok: true });
      } else { perdidos++; marcas.push({ t: cy.t0 + cy.tau / 2, ok: false }); }
      i++;
    }
    const usados = c.slice(APRENDIZAJE, i), TA = c[i - 1].t0 + c[i - 1].tau;
    const periodo = usados.reduce((s, cy) => s + cy.tau, 0) / Math.max(1, despl.length);
    return { des, despl, TA, TRef: Math.max(T.cTR, Math.round(periodo * 1000)), perdidos, periodo, ref, c, marcas };
  }

  // Aplica el movimiento a la imagen (w × h, 1 mm por píxel): cada línea de fase (x) ve al objeto corrido en y
  function mover(img, w, h, despl) {
    if (!despl.some((d) => Math.abs(d) > 0.05)) return img;
    const re = new Float64Array(N * N), im = new Float64Array(N * N), ox = (N - w) >> 1, oy = (N - h) >> 1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (y + oy >= 0 && y + oy < N) re[(y + oy) * N + x + ox] = img[y * w + x];
    fft2(re, im, false);
    const S = despl.length;
    for (let x = 0; x < N; x++) {
      const d = despl[((kf(x) % S) + S) % S]; if (!d) continue; // líneas intercaladas entre los bloques
      for (let y = 0; y < N; y++) {
        const ph = -2 * Math.PI * kf(y) * d / N, c = Math.cos(ph), s = Math.sin(ph), i = y * N + x, a = re[i], b = im[i];
        re[i] = a * c - b * s; im[i] = a * s + b * c;
      }
    }
    fft2(re, im, true);
    const out = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (y + oy >= 0 && y + oy < N) { const i = (y + oy) * N + x + ox; out[y * w + x] = Math.hypot(re[i], im[i]); }
    return out;
  }

  /* ---------- curva del navegador (como en la consola: tiempo a la izquierda, H en mm) ---------- */
  let raf = null, sim = null, Tref = null, t0 = 0;
  const VEL = 2, VENTANA = 30; // ×2 la velocidad real; 30 s a la vista
  function dibujar(ts) {
    const cv = document.getElementById("cNav");
    if (!cv || !sim || RM.estado.ruta !== "tecnicas") { raf = null; return; }
    const ctx = cv.getContext("2d"), W = cv.clientWidth, H = 150, dpr = window.devicePixelRatio || 1;
    if (cv.width !== W * dpr) { cv.width = W * dpr; cv.height = H * dpr; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    const total = sim.c[sim.c.length - 1].t0, ahora = (((ts - t0) / 1000) * VEL) % Math.min(total, sim.TA + 20);
    const ini = Math.max(0, ahora - VENTANA), mmMax = Math.max(10, Tref.cAmp * 1.6);
    const X = (t) => ((t - ini) / VENTANA) * (W - 56), Y = (z) => 18 + ((0 - z) / mmMax) * (H - 36) + (H - 36) * 0.0;
    // eje
    ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, Y(sim.ref || 0)); ctx.lineTo(W - 56, Y(sim.ref || 0)); ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,.6)"; ctx.font = "11px sans-serif";
    ctx.fillText("0", W - 50, Y(0) + 4); ctx.fillText("−" + Math.round(mmMax) + " mm", W - 52, H - 8); ctx.fillText("H [mm]", W - 50, 12);
    // ventanas de aceptación (verde) y respiraciones sin disparo (rojo)
    if (!sim.des) for (const m of sim.marcas) {
      if (m.t > ahora || m.t + VENT_ADQ < ini) continue;
      ctx.strokeStyle = m.ok ? "#5fd35f" : "#e0614f"; ctx.lineWidth = 1.5;
      const yy = Y(sim.ref + Tref.cVen), hh = Y(sim.ref - Tref.cVen) - yy;
      ctx.strokeRect(X(m.t), yy - 2, Math.max(4, X(m.t + VENT_ADQ) - X(m.t)), Math.max(4, hh + 4));
    }
    // curva
    ctx.strokeStyle = "#8cc8ff"; ctx.lineWidth = 1.6; ctx.beginPath();
    let i = 0;
    for (let px = 0; px <= X(ahora); px += 1.5) {
      const t = ini + (px / (W - 56)) * VENTANA; while (i < sim.c.length - 1 && sim.c[i + 1].t0 <= t) i++;
      const z = pos(sim.c[i], t - sim.c[i].t0); px ? ctx.lineTo(px, Y(z)) : ctx.moveTo(px, Y(z));
    }
    ctx.stroke();
    const hechos = sim.des ? Math.min(DISPAROS, Math.floor(ahora / (Tref.cTR / 1000))) : sim.marcas.filter((m) => m.ok && m.t <= ahora).length;
    const info = document.getElementById("cNavInfo");
    if (info) info.textContent = `${sim.des ? "Sin control respiratorio" : "Disparo (2D PACE)"} · bloque ${Math.min(DISPAROS, hechos)}/${DISPAROS}`
      + (sim.periodo ? ` · Trig. period ${RM.nf(1).format(sim.periodo)} s` : "") + ` · ×${VEL}`;
    raf = requestAnimationFrame(dibujar);
  }
  function animar(T, s) { sim = s; Tref = { ...T }; if (!raf) { t0 = performance.now(); raf = requestAnimationFrame(dibujar); } }

  RM.resp = { simular, mover, animar, DISPAROS, APRENDIZAJE, VENT_ADQ };
})();
