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
  // Paso 29 (08/12/2026): reubicados sobre el corte de BrainWeb (posiciones esquemáticas, no medidas):
  // arterias: cerebrales anteriores (cisura interhemisférica), medias (cisura de Silvio), posteriores (cisterna ambiens);
  // venas: cerebrales internas y seno sagital superior (adelante y atrás).
  const ARTERIAS = [[125, 62, 2.6], [131, 62, 2.6], [84, 100, 3.2], [172, 100, 3.2], [112, 142, 2.6], [144, 142, 2.6]];
  const VENAS = [[125, 149, 2.4], [131, 149, 2.4], [128, 33, 2.4], [128, 218, 2.8]];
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

  /* ---------- polígono de Willis en 3D (paso 31, 08/12/2026: árbol más real) ----------
     x: derecha(+)/izquierda, y: anterior(+), z: superior(+). Radio en mm (= diámetro / 2).
     Diámetros con fuente (refs. 39 y 40 de FUENTES.md):
       carótida interna 5,0 mm en el seno cavernoso y 3,6 mm en la terminación; cerebral media 3,1 mm en el origen y
       2,4 mm en el origen de M2; largo de M1 ≈ 22 mm (Rai 2013, angio-TC, 100 pacientes sin patología vascular);
       vertebral 3,7, basilar 3,2 y cerebral posterior 2,0 mm (Liu 2017, angio-RM).
     Estimados (sin fuente): A1 2,0, comunicantes 1,2, ramas corticales que se afinan hasta 0,7 mm, cerebelosas 1,0 mm.
     La forma (sifón, curvas, ramas) es un esquema dibujado; las ramas corticales salen de un generador con semilla fija.
     Cada camino: p = puntos de control (se suavizan con una curva Catmull-Rom), r = radio en cada punto de control,
     padre = [camino, punto de control] desde donde sale (para s, la distancia recorrida por la sangre). */
  let semilla = 7;
  const azar = () => { semilla = (semilla + 0x6D2B79F5) | 0; let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const der = [
    { n: "Carótida interna", r: [2.5, 2.5, 2.5, 2.4, 2.2, 2.0, 1.8],                                   // 0: sifón carotídeo
      p: [[20, -4, -50], [21, -3, -38], [18, 6, -30], [16, 14, -22], [15, 18, -13], [16, 11, -6], [17, 6, 0]] },
    { n: "Vertebral", r: [1.85, 1.85, 1.8, 1.7], p: [[13, -34, -50], [12, -30, -42], [7, -26, -35], [1, -22, -30]] },   // 1
    { n: "Cerebral media", r: [1.55, 1.45, 1.3], p: [[17, 6, 0], [28, 8, 1], [38, 7, 2]], padre: [0, 6] },              // 2: M1
    { n: "Rama de la cerebral media", r: [1.2, 1.0, 0.85, 0.7], p: [[38, 7, 2], [43, 11, 10], [45, 7, 21], [47, -2, 31]], padre: [2, 2] },   // 3: M2 superior
    { n: "Rama de la cerebral media", r: [1.2, 1.0, 0.85, 0.7], p: [[38, 7, 2], [43, 2, 4], [47, -8, 8], [49, -21, 14]], padre: [2, 2] },     // 4: M2 inferior
    { n: "Cerebral anterior", r: [1.0, 1.0, 0.95], p: [[17, 6, 0], [9, 12, 1], [2, 16, 2]], padre: [0, 6] },                                   // 5: A1
    { n: "Pericallosa", r: [0.95, 0.9, 0.85, 0.8, 0.75, 0.7, 0.6, 0.5], p: [[2, 16, 2], [2, 25, 7], [2, 33, 17], [2, 33, 30], [2, 26, 41], [2, 13, 48], [2, -3, 51], [2, -20, 48]], padre: [5, 2] }, // 6
    { n: "Comunicante posterior", r: [0.6, 0.6, 0.6], p: [[17, 6, 0], [14, -4, -2], [9, -12, -4]], padre: [0, 6] },                          // 7
    { n: "Oftálmica", r: [0.5, 0.45, 0.35], p: [[15, 18, -13], [17, 28, -12], [20, 40, -10]], padre: [0, 4] },                                // 8
    { n: "Cerebelosa posteroinferior", r: [0.6, 0.55, 0.5, 0.4], p: [[7, -26, -35], [12, -33, -38], [18, -42, -36], [22, -55, -32]], padre: [1, 2] }, // 9
  ];
  const caminos = [];
  const espejo = (c, off) => ({ ...c, p: c.p.map(([x, y, z]) => [-x, y, z]), padre: c.padre ? [c.padre[0] + off, c.padre[1]] : undefined });
  const nD = der.length;
  der.forEach((c) => caminos.push(c));                       // 0..nD-1: lado derecho
  der.forEach((c) => caminos.push(espejo(c, nD)));           // nD..2nD-1: lado izquierdo
  const iBas = caminos.push({ n: "Basilar", r: [1.6, 1.6, 1.6, 1.55], p: [[0, -22, -30], [1.5, -19, -22], [1, -16, -13], [0, -14, -6]], padre: [1, 3] }) - 1;
  const iPCA = caminos.push({ n: "Cerebral posterior", r: [1.0, 1.0, 0.95, 0.9, 0.8, 0.7, 0.6], p: [[0, -14, -6], [8, -12, -5], [16, -16, -4], [23, -28, -1], [25, -45, 3], [22, -62, 7], [15, -76, 11]], padre: [iBas, 3] }) - 1;
  caminos.push(espejo(caminos[iPCA], 0));
  const iSCA = caminos.push({ n: "Cerebelosa superior", r: [0.5, 0.5, 0.45, 0.4], p: [[0, -15, -9], [9, -17, -10], [18, -26, -10], [22, -40, -9]], padre: [iBas, 2] }) - 1;
  caminos.push(espejo(caminos[iSCA], 0));
  const iAICA = caminos.push({ n: "Cerebelosa anteroinferior", r: [0.45, 0.4, 0.35], p: [[1, -20, -24], [12, -22, -26], [20, -30, -27]], padre: [iBas, 1] }) - 1;
  caminos.push(espejo(caminos[iAICA], 0));
  caminos.push({ n: "Comunicante anterior", r: [0.6, 0.6], p: [[2, 16, 2], [-2, 16, 2]], padre: [5, 2] });

  // Ramas corticales: salen de los extremos y de puntos intermedios, avanzan con una dirección que cambia de a poco,
  // se afinan y a veces se dividen. Nombre de la rama = el del vaso del que salen ("Rama de la cerebral media" para la media).
  function ramas(ci, k, dir, largo, r0, nivel) {
    if (nivel > 2 || r0 < 0.36) return;
    const c = caminos[ci], a = c.p[k], pts = [a], rr = [r0];
    let [dx, dy, dz] = dir, x = a[0], y = a[1], z = a[2];
    const pasos = Math.max(2, Math.round(largo / 4));
    for (let i = 1; i <= pasos; i++) {
      dx += (azar() - 0.5) * 0.5; dy += (azar() - 0.5) * 0.5; dz += (azar() - 0.5) * 0.5;
      const m = Math.hypot(dx, dy, dz); dx /= m; dy /= m; dz /= m;
      x += 4 * dx; y += 4 * dy; z += 4 * dz;
      const rx = Math.hypot(x / 66, (y + 8) / 82, (z - 10) / 58);              // que no salga del cerebro
      if (rx > 1) { x *= 0.98 / rx; y = (y + 8) * 0.98 / rx - 8; z = (z - 10) * 0.98 / rx + 10; }
      pts.push([x, y, z]); rr.push(Math.max(0.35, r0 * (1 - 0.55 * i / pasos)));
    }
    const nom = /media/.test(c.n) ? "Rama de la cerebral media" : c.n;
    const nuevo = caminos.push({ n: nom, r: rr, p: pts, padre: [ci, k] }) - 1;
    const hijas = nivel === 0 ? 2 : 1;
    for (let h = 0; h < hijas; h++) {
      const kk = 1 + Math.floor(azar() * (pts.length - 1)), d = [dx + (azar() - 0.5) * 1.4, dy + (azar() - 0.5) * 1.4, dz + (azar() - 0.5) * 1.4];
      ramas(nuevo, kk, d, largo * 0.6, rr[kk] * 0.8, nivel + 1);
    }
  }
  // por lado: media (desde las dos M2), anterior (pericallosa) y posterior
  for (const [lado, off] of [[1, 0], [-1, nD]]) {
    semilla = lado > 0 ? 11 : 29;
    for (const m2 of [3, 4]) for (let k = 1; k <= 3; k++) ramas(m2 + off, k, m2 === 3 ? [lado * 0.55, 0.2 + (azar() - 0.5) * 0.8, 0.85] : [lado * 0.6, -0.6 + (azar() - 0.5) * 0.6, 0.35], 26 + azar() * 12, caminos[m2 + off].r[k] * 0.85, 0);
    for (let k = 2; k <= 6; k += 2) ramas(6 + off, k, [lado * 0.6, (azar() - 0.5) * 0.4, 0.8], 20, 0.6, 1);
    const pca = lado > 0 ? iPCA : iPCA + 1;
    for (let k = 4; k <= 6; k++) ramas(pca, k, [lado * 0.5, -0.6, 0.5], 18, 0.6, 1);
  }

  // Curva suave (Catmull-Rom) entre los puntos de control: cada camino pasa a tener vértices cada ≈ 1 mm.
  // ctrl[i][k] = índice del vértice denso que corresponde al punto de control k (para enganchar las ramas).
  const ctrl = [];
  caminos.forEach((c, i) => {
    const P = c.p, R = c.r, dens = [], rd = [], idx = [0];
    for (let k = 0; k < P.length - 1; k++) {
      const p0 = P[Math.max(0, k - 1)], p1 = P[k], p2 = P[k + 1], p3 = P[Math.min(P.length - 1, k + 2)];
      const n = Math.max(1, Math.ceil(Math.hypot(...p2.map((v, j) => v - p1[j]))));
      for (let j = 0; j < n; j++) {
        const t = j / n, t2 = t * t, t3 = t2 * t;
        dens.push(p1.map((_, d) => 0.5 * (2 * p1[d] + (-p0[d] + p2[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t2 + (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * t3)));
        rd.push(R[k] + (R[k + 1] - R[k]) * t);
      }
      idx.push(dens.length);
    }
    dens.push(P[P.length - 1]); rd.push(R[R.length - 1]);
    c.p = dens; c.rv = rd; ctrl[i] = idx;
  });

  // s acumulada en cada vértice
  const sVert = [];
  caminos.forEach((c, i) => {
    const s = [c.padre ? sVert[c.padre[0]][ctrl[c.padre[0]][c.padre[1]]] : 0];
    for (let k = 1; k < c.p.length; k++) s.push(s[k - 1] + Math.hypot(...c.p[k].map((v, j) => v - c.p[k - 1][j])));
    sVert[i] = s;
  });
  // Puntos cada 0,4 mm: [x, y, z, r, s, anterior, camino]
  // anterior = índice del punto de donde viene la sangre (−1 = entra al volumen); lo usan la MIP 2D y los bloques (MOTSA)
  const pts = [], vIdx = [];
  caminos.forEach((c, i) => {
    vIdx[i] = [];
    let prev = c.padre ? vIdx[c.padre[0]][ctrl[c.padre[0]][c.padre[1]]] : -1;
    for (let k = 1; k < c.p.length; k++) {
      const a = c.p[k - 1], b = c.p[k], L = sVert[i][k] - sVert[i][k - 1], n = Math.max(1, Math.ceil(L / 0.4));
      for (let j = 0; j <= n; j++) {
        const u = j / n; pts.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u, c.rv[k - 1] + (c.rv[k] - c.rv[k - 1]) * u, sVert[i][k - 1] + L * u, prev, i]);
        prev = pts.length - 1;
        if (j === 0 && k === 1) vIdx[i][0] = prev;
        if (j === n) vIdx[i][k] = prev;
      }
    }
  });
  RM.WILLIS = { pts, sMax: Math.max(...pts.map((p) => p[4])), zMin: Math.min(...pts.map((p) => p[2])), zMax: Math.max(...pts.map((p) => p[2])), nombres: caminos.map((c) => c.n) };
})();
