/* fantoma.js — fantoma sintético de cerebro axial (256×256, 0,9375 mm/px).
   tissueAt(x, y) devuelve el índice del tejido en RM.TIS (o -1 = aire).
   RM.FR[t] guarda la fracción de cada tejido por píxel (supermuestreo 3×3,
   así los bordes tienen volumen parcial). */
"use strict";
(() => {
  const N = RM.N;

  function tissueAt(x, y) {
    const u = (x - 128) / 100, v = (y - 128) / 118, r = Math.hypot(u, v), th = Math.atan2(v, u);
    if ((u / 0.13) ** 2 + ((v + 0.915) / 0.045) ** 2 < 1) return -1; // seno frontal (aire)
    if (r > 1) return -1;
    // cuero cabelludo, diploe y tablas óseas, LCR periférico
    if (r > 0.94) return 3; if (r > 0.92) return 4; if (r > 0.905) return 3; if (r > 0.89) return 4; if (r > 0.865) return 2;
    if (Math.abs(u) < 0.014 && (v < -0.3 || v > 0.42)) return 2; // cisura interhemisférica
    for (const s of [-1, 1]) { // ventrículos laterales
      const du = u - s * 0.1, dv = v + 0.02, a = Math.cos(s * .35), b = Math.sin(s * .35);
      if (((du * a + dv * b) / 0.055) ** 2 + ((-du * b + dv * a) / 0.22) ** 2 < 1) return 2;
    }
    const rw = 0.70 + 0.04 * Math.sin(7 * th + .5) + 0.025 * Math.sin(13 * th + 1.3); // límite cortico-subcortical
    const sul = Math.sin(23 * th) + 0.5 * Math.sin(37 * th + 2);                    // surcos
    if (r > rw + 0.03 && sul > 1.05) return 2;
    if (r > rw) return 1;
    for (const s of [-1, 1]) if (((u - s * 0.22) / 0.08) ** 2 + ((v - 0.1) / 0.12) ** 2 < 1) return 1; // núcleos grises
    return 0;
  }

  const FR = RM.TIS.map(() => new Float32Array(N * N));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    for (let sy = 0; sy < 3; sy++) for (let sx = 0; sx < 3; sx++) {
      const t = tissueAt(x + (sx + .5) / 3 - .5, y + (sy + .5) / 3 - .5);
      if (t >= 0) FR[t][y * N + x] += 1 / 9;
    }
  }

  // Mapa de inhomogeneidad de campo (sintético), normalizado a 1 en el peor punto:
  // un gradiente suave de lado a lado más el efecto del aire del seno frontal.
  const CAMPO = new Float32Array(N * N), cx = 128, cy = 128 - 0.915 * 118;
  let mx = 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const d = Math.max(1, Math.hypot((x - cx) / 20, (y - cy) / 10));
    const v = 0.25 * (x - 128) / 128 + 0.2 * ((y - 128) / 128) ** 2 + (1 / d) ** 1.8;
    CAMPO[y * N + x] = v; if (Math.abs(v) > mx) mx = Math.abs(v);
  }
  for (let i = 0; i < N * N; i++) CAMPO[i] /= mx;

  RM.tissueAt = tissueAt;
  RM.FR = FR;
  RM.CAMPO = CAMPO;
})();
