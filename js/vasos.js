/* vasos.js — vasos sintéticos para el angio TOF.
   1) RM.VASOS: cortes de vasos en el fantoma axial (fracción por píxel, supermuestreo 3×3).
      Arterias con flujo hacia arriba (entran al corte desde abajo) y venas con flujo hacia abajo.
   2) RM.WILLIS: polígono de Willis sintético en 3D (mm), muestreado en puntos para el MIP.
      Cada punto lleva s = distancia recorrida por la sangre desde que entró al volumen.
   Es un esquema didáctico: posiciones y calibres aproximados, no anatomía exacta. */
"use strict";
(() => {
  const N = RM.N;

  /* ---------- vasos en el corte axial (píxeles) ---------- */
  const ARTERIAS = [[122, 72, 2.6], [134, 72, 2.6], [67, 122, 3.2], [189, 122, 3.2], [100, 188, 2.6], [156, 188, 2.6]];
  const VENAS = [[123, 152, 2.6], [133, 152, 2.6], [52, 196, 2.8], [204, 196, 2.8]];
  const mascara = (lista) => {
    const m = new Float32Array(N * N);
    for (const [cx, cy, r] of lista) {
      for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++) for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
        let f = 0;
        for (let sy = 0; sy < 3; sy++) for (let sx = 0; sx < 3; sx++) if (Math.hypot(x + (sx + .5) / 3 - .5 - cx, y + (sy + .5) / 3 - .5 - cy) < r) f += 1 / 9;
        m[y * N + x] = Math.max(m[y * N + x], f);
      }
    }
    return m;
  };
  RM.VASOS = { art: mascara(ARTERIAS), ven: mascara(VENAS) };

  /* ---------- polígono de Willis en 3D ----------
     x: derecha(+)/izquierda, y: anterior(+), z: superior(+). Radio en mm.
     padre: [índice de camino, índice de vértice] desde donde sale (para calcular s). */
  const der = [
    { n: "Carótida interna", r: 2.2, p: [[20, 0, -50], [22, 2, -32], [18, -2, -16], [16, 6, -6], [17, 6, 0]] },
    { n: "Vertebral", r: 1.5, p: [[9, -30, -50], [5, -25, -36], [1, -20, -28]] },
    { n: "Cerebral media", r: 1.3, p: [[17, 6, 0], [30, 8, 1], [45, 6, 3], [52, 0, 10], [56, -10, 20], [55, -25, 30]], padre: [0, 4] },
    { n: "Rama de la cerebral media", r: 0.9, p: [[45, 6, 3], [50, 15, 12], [52, 25, 22], [48, 35, 32]], padre: [2, 2] },
    { n: "Cerebral anterior", r: 1.0, p: [[17, 6, 0], [8, 12, 1], [2, 16, 2], [2, 28, 10], [2, 38, 22], [2, 35, 38], [2, 20, 52], [2, 0, 60], [2, -20, 58]], padre: [0, 4] },
    { n: "Comunicante posterior", r: 0.6, p: [[17, 6, 0], [14, -5, -2], [10, -14, -4]], padre: [0, 4] },
  ];
  const caminos = [];
  // Primero los del lado derecho y su espejo, después la basilar, las cerebrales posteriores y la comunicante anterior
  const espejo = (c, off) => ({ ...c, p: c.p.map(([x, y, z]) => [-x, y, z]), padre: c.padre ? [c.padre[0] + off, c.padre[1]] : undefined });
  der.forEach((c) => caminos.push(c));                 // 0..5
  der.forEach((c) => caminos.push(espejo(c, 6)));      // 6..11
  caminos.push({ n: "Basilar", r: 1.7, p: [[0, -20, -28], [0, -15, -15], [0, -12, -5]], padre: [1, 2] });                        // 12
  caminos.push({ n: "Cerebral posterior", r: 1.1, p: [[0, -12, -5], [10, -14, -4], [22, -25, -1], [28, -45, 3], [30, -65, 8]], padre: [12, 2] }); // 13
  caminos.push(espejo(caminos[13], 0));                                                                                            // 14
  caminos.push({ n: "Comunicante anterior", r: 0.6, p: [[2, 16, 2], [-2, 16, 2]], padre: [4, 2] });                               // 15

  // s acumulada en cada vértice
  const sVert = [];
  caminos.forEach((c, i) => {
    const s = [c.padre ? sVert[c.padre[0]][c.padre[1]] : 0];
    for (let k = 1; k < c.p.length; k++) s.push(s[k - 1] + Math.hypot(...c.p[k].map((v, j) => v - c.p[k - 1][j])));
    sVert[i] = s;
  });
  // Puntos cada 0,4 mm: [x, y, z, r, s]
  const pts = [];
  caminos.forEach((c, i) => {
    for (let k = 1; k < c.p.length; k++) {
      const a = c.p[k - 1], b = c.p[k], L = sVert[i][k] - sVert[i][k - 1], n = Math.max(1, Math.ceil(L / 0.4));
      for (let j = 0; j <= n; j++) { const u = j / n; pts.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u, c.r, sVert[i][k - 1] + L * u]); }
    }
  });
  RM.WILLIS = { pts, sMax: Math.max(...pts.map((p) => p[4])) };
})();
