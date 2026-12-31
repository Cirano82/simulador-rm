/* fantoma.js — fantoma de cerebro axial a nivel de los ganglios de la base (256×256, 0,9375 mm/px).
   Paso 29 (08/12/2026): la anatomía sale del fantoma digital BrainWeb (js/fantoma-brainweb.js), no de un dibujo.
   El dibujo anterior (paso 15) está en respaldo\29-brainweb\js\fantoma.js.
   RM.FR[t] guarda la fracción de cada tejido por píxel (el volumen parcial viene del modelo "fuzzy" de BrainWeb).
   tissueAt(x, y) devuelve el tejido con más fracción en ese píxel (o -1 = aire). */
"use strict";
(() => {
  const N = RM.N;

  // 6 tejidos: SB, SG, LCR, grasa, hueso, músculo (índice 5; la piel de BrainWeb está sumada acá)
  const FR = RM.BRAINWEB.map((b64) => {
    const s = atob(b64), f = new Float32Array(N * N);
    for (let i = 0; i < N * N; i++) f[i] = s.charCodeAt(i) / 255;
    return f;
  });
  delete RM.BRAINWEB; // ya no hace falta la copia en texto

  function tissueAt(x, y) {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= N || y >= N) return -1;
    const i = y * N + x; let t = -1, m = 0.5 * (1 - FR.reduce((a, f) => a + f[i], 0)); // aire si domina el fondo
    for (let k = 0; k < FR.length; k++) if (FR[k][i] > m) { m = FR[k][i]; t = k; }
    return t;
  }

  // Mapa de inhomogeneidad de campo (sintético), normalizado a 1 en el peor punto:
  // un gradiente suave de lado a lado más el efecto del aire de los senos en la zona frontal
  // (el corte de BrainWeb no pasa por el seno frontal; se mantiene el efecto, decisión de Roman 08/12/2026).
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
