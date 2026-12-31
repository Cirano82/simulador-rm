/* planos.js — cortes coronal y axial de la rodilla (paso 16, 07/12/2026; el sagital está en rodilla.js).
   Pedido de Roman: "vamos al techo de un fantoma dibujado", con los tres planos. En el paso 17 Roman decidió que
   el cerebro quede solo en axial: los cortes coronal y sagital del cerebro están en respaldo\17-cerebro-solo-axial.
   - Son esquemas dibujados con formas geométricas: medidas aproximadas, no salen de un atlas.
   - Solo definen QUÉ tejido hay en cada punto. Los valores (T1, T2, DP, ADC) son los mismos de siempre
     (tejidos.js y rodilla.js, con sus fuentes).
   - Rodilla (derecha): índices 0 músculo, 1 cartílago, 2 líquido, 3 grasa y médula, 4 hueso cortical, 5 menisco,
     6 tendones y ligamentos. Coordenadas en mm. Coronal: lateral a la izquierda. Axial: anterior arriba,
     lateral a la izquierda, a la altura de la mitad de la rótula.
   Cada función de corte recibe (x, y) en píxeles de la imagen (0 a 256). */
"use strict";
(() => {
  const { PX } = RM;

  /* ---------- textura con semilla fija (paso 29, 08/12/2026: pedido de Roman, "la rodilla sigue pobre"): ruido de valor suave, 0 a 1 ---------- */
  const hsh = (i, j, k) => { let h = (i * 374761393 + j * 668265263 + k * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const ruido = (X, Y, esc, k) => {
    const x = X / esc, y = Y / esc, i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = hsh(i, j, k), b = hsh(i + 1, j, k), c = hsh(i, j + 1, k), d = hsh(i + 1, j + 1, k);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // línea de ancho parejo (w, mm) sobre el contorno n = 0,5 del ruido: |n − 0,5| / |∇n|
  const linea = (X, Y, esc, k, w) => {
    const n = ruido(X, Y, esc, k) - 0.5, h = 0.2;
    const gx = (ruido(X + h, Y, esc, k) - ruido(X - h, Y, esc, k)) / (2 * h), gy = (ruido(X, Y + h, esc, k) - ruido(X, Y - h, esc, k)) / (2 * h);
    return Math.abs(n) < w * Math.hypot(gx, gy);
  };
  // trabéculas: red fina, menor que el píxel (da un moteado suave); rala en la diáfisis
  const trab = (X, Y, dens) => linea(X, Y, 2.2, 1, 0.09 * dens) || linea(X + 40, Y, 3.4, 2, 0.06 * dens);
  // estrías de grasa en el músculo, siguiendo la dirección de las fibras
  const estria = (X, Y, inc) => { const q = (X - inc * Y) / (3.2 + 1.2 * ruido(Y, X, 40, 9)) + 1.6 * ruido(X, Y, 45, 3); return q - Math.floor(q) < 0.05; };
  // tabiques fibrosos en la grasa
  const tabique = (X, Y) => linea(X, Y, 16, 4, 0.2);

  // corte transversal del músculo: tabiques de grasa entre fascículos (red irregular)
  const fasciculo = (X, Y, k = 0) => linea(X, Y, 5.5, 10 + k, 0.16);
  RM.texRod = { ruido, sstep, linea, trab, estria, tabique, fasciculo };

  /* ---------- herramientas ---------- */
  const elip = (X, Y, cx, cy, rx, ry, rot = 0) => {
    const c = Math.cos(rot), s = Math.sin(rot), u = (X - cx) * c + (Y - cy) * s, v = -(X - cx) * s + (Y - cy) * c;
    return (u / rx) ** 2 + (v / ry) ** 2 < 1;
  };
  const dSeg = (X, Y, ax, ay, bx, by) => {
    const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((X - ax) * dx + (Y - ay) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(X - ax - t * dx, Y - ay - t * dy);
  };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // Hueso con cortical: dentro = médula grasa (3), borde = hueso (4)
  const conCortical = (f, e) => (X, Y) => (f(X + e, Y) && f(X - e, Y) && f(X, Y + e) && f(X, Y - e) ? 3 : 4);

  /* ================= RODILLA CORONAL (mm) ================= */
  // ancho del miembro: muslo más ancho arriba, rodilla, pantorrilla; borde con una ondulación suave
  const WC = (Y, X = 1) => 55 + 5 * Math.exp(-(((Y - 5) / 28) ** 2)) + 4 * sstep(-40, -115, Y) + 2 * Math.exp(-(((Y - 95) / 30) ** 2)) + 0.8 * (ruido(X > 0 ? 3 : 7, Y, 14, 20) - 0.5);
  const yTib = (X) => 12 - 6 * Math.exp(-(((X + 5) / 2.5) ** 2)) - 6 * Math.exp(-(((X - 6) / 2.5) ** 2)); // espinas tibiales
  const condL = (X, Y) => Math.hypot(X + 20, Y + 11), condM = (X, Y) => Math.hypot(X - 21, Y + 11);
  const escot = (X, Y) => Math.abs(X - 1) < 9 && Y > -21 + 9 * ((X - 1) / 9) ** 2;   // escotadura intercondílea: arco, no rectángulo
  const femC = (X, Y) => !escot(X, Y) && ((Y < -11 && Math.abs(X) < 13 + 27 * clamp((Y + 62) / 50, 0, 1) ** 1.4) || condL(X, Y) < 20 || condM(X, Y) < 21);
  const tibC = (X, Y) => Y > yTib(X) && Math.abs(X) < 17 + 25 * Math.exp(-Math.max(0, Y - 14) / 14);
  const fibC = (X, Y) => ((X + 45) / 8) ** 2 + ((Y - 40) / 10) ** 2 < 1 || (Math.abs(X + 44) < 5 && Y > 46);
  const huesoRC = (X, Y) => femC(X, Y) || tibC(X, Y) || fibC(X, Y);
  function rodillaCoronal(X, Y, der) {
    const ax = Math.abs(X);
    if (ax > WC(Y, X)) return -1;
    if (huesoRC(X, Y)) {
      const diaf = (femC(X, Y) && Y < -55) || (tibC(X, Y) && Y > 55);
      let t = conCortical(huesoRC, diaf ? 1.2 + 2.2 * sstep(55, 100, Math.abs(Y)) : 0.9)(X, Y);   // cortical fina en la epífisis, gruesa en la diáfisis
      if (t === 3 && trab(X, Y, diaf ? 0.25 : 1)) t = 4;                       // trabéculas
      if (t === 3 && femC(X, Y) && Math.abs(Y + 33 - 2 * Math.sin(X / 7)) < 0.5) return 4;    // cicatriz fisaria
      if (t === 3 && tibC(X, Y) && Math.abs(Y - 30 - 1.5 * Math.sin(X / 6)) < 0.5) return 4;
      return t;
    }
    const dL = condL(X, Y) - 20, dM = condM(X, Y) - 21, dCon = X < 1 ? dL : dM;
    if (dCon >= 0 && dCon < 2.4 && Y > -6 && !escot(X, Y)) return 1;           // cartílago femoral
    if (Y > yTib(X) - 2.4 && Y <= yTib(X) && ax > 9 && ax < 40) return 1;      // cartílago tibial
    if (ax >= 23 && ax <= 42 && Y <= yTib(X) - 2.4 && Y > yTib(X) - 2.4 - (1 + 7 * (ax - 23) / 19) && dCon >= 2.4) return 5; // meniscos
    if (ax < 23 && !escot(X, Y) && dCon >= 2.4 && Y <= yTib(X) - 2.4 && Y > -4) return 2;    // líquido entre las superficies
    if (dSeg(X, Y, -6, -10, 2, 10) < 2.6) return 6;                            // LCA
    if (elip(X, Y, 5, -4, 3.6, 5.5)) return 6;                                 // LCP
    if (dSeg(X, Y, 43.5, -34, 44.5, 44) < 1.2) return 6;                       // ligamento colateral medial
    if (dSeg(X, Y, -41, -24, -46, 32) < 1.6) return 6;                         // ligamento colateral lateral
    if (dSeg(X, Y, -50, -70, -44, 8) < 1.2) return 6;                          // cintilla iliotibial
    if (elip(X, Y, -41.5, -2, 2, 3)) return 6;                                 // tendón poplíteo
    if (der ? ax > 41 && ax < 47 && Y > -48 && Y < -2 : ax > 41 && ax < 42.6 && Y > -30 && Y < -8) return 2; // recesos (con derrame, distendidos)
    if (ax > WC(Y, X) - 6 - 1.5 * ruido(X, Y, 20, 22)) return tabique(X, Y) ? 6 : 3; // grasa subcutánea con tabiques
    // músculos con su vientre (entre ellos queda grasa) y estrías de grasa a lo largo de las fibras
    let inc = null;
    if (elip(X, Y, -33, -88, 17, 56, 0.12) && !femC(X + 2, Y)) inc = 0.15;      // vasto lateral
    else if (elip(X, Y, 33, -62, 18, 46, -0.22) && !femC(X - 2, Y)) inc = -0.25; // vasto medial (más bajo: oblicuo)
    else if (elip(X, Y, -37, 102, 13, 50, -0.05)) inc = 0.05;                   // músculos laterales de la pierna
    else if (elip(X, Y, 37, 96, 14, 52, 0.06)) inc = -0.08;                     // gemelo medial
    if (inc !== null) return estria(X, Y, inc) ? 3 : 0;
    return 3;
  }

  /* ================= RODILLA AXIAL (mm), mitad de la rótula ================= */
  const pPost = (X) => -34 + 9 * Math.max(0, 1 - Math.abs(X - 3) / 21);       // cara posterior de la rótula (cresta)
  const rot = (X, Y) => Math.abs(X - 1) < 22 && (Y <= -43 ? ((X - 1) / 22) ** 2 + ((Y + 43) / 9) ** 2 < 1 : Y < pPost(X) && Y > -44);
  const yAnt = (X) => -26.9 + 9 * Math.max(0, 1 - Math.abs(X - 3) / 21);       // tróclea (copia la forma de la rótula)
  const femA = (X, Y) => (X / 38) ** 2 + ((Y - 2) / 27) ** 2 < 1 && Y > yAnt(X) && !elip(X, Y, 1, 29, 7, 9);
  const huesoRA = (X, Y) => rot(X, Y) || femA(X, Y);
  function rodillaAxial(X, Y, der) {
    if ((X / 60) ** 2 + ((Y - 4) / 58) ** 2 > 1 + 0.035 * (ruido(X, Y, 16, 21) - 0.5)) return -1;
    if (huesoRA(X, Y)) { const t = conCortical(huesoRA, 0.9)(X, Y); return t === 3 && trab(X, Y, 1) ? 4 : t; } // cortical fina y trabéculas
    if (Math.abs(X - 1) < 22 && Y >= pPost(X) && Y < pPost(X) + 3.5 && Y > -44) return 1;    // cartílago rotuliano
    if (Math.abs(X) < 30 && Y <= yAnt(X) && Y > yAnt(X) - 2.6 && (X / 38) ** 2 + ((Y - 2) / 27) ** 2 < 1.1) return 1; // cartílago troclear
    if (Math.abs(X - 3) < 22 && Y >= pPost(X) + 3.5 && Y <= yAnt(X) - 2.6) return 2;         // líquido femoropatelar
    const rec = der ? (X / 46) ** 2 + ((Y - 2) / 34) ** 2 < 1 && Y < 6 && Math.abs(X) > 18 : (X / 40.5) ** 2 + ((Y - 2) / 29) ** 2 < 1 && Y < 0 && Math.abs(X) > 24;
    if (rec && !femA(X, Y)) return 2;                                          // recesos medial y lateral
    if (dSeg(X, Y, 22, -42, 44, -14) < 1.2 || dSeg(X, Y, -20, -42, -44, -16) < 1.2) return 6; // retináculos
    if (dSeg(X, Y, -48, -14, -50, 8) < 1.3) return 6;                          // cintilla iliotibial
    if (Math.hypot(X - 38, Y - 48) < 3 || Math.hypot(X - 44, Y - 36) < 2.5 || Math.hypot(X + 42, Y - 37) < 3) return 6; // semitendinoso, recto interno, bíceps
    if ((X / 54) ** 2 + ((Y - 4) / 52) ** 2 > 1 - 0.05 * ruido(X, Y, 18, 23)) return tabique(X, Y) ? 6 : 3; // grasa subcutánea con tabiques
    if (elip(X, Y, 40, -6, 11, 19, -0.3)) return fasciculo(X, Y) ? 3 : 0;                            // vasto medial oblicuo
    if (elip(X, Y, 16, 40, 9, 11) || elip(X, Y, -15, 38, 8, 10)) return fasciculo(X, Y) ? 3 : 0;    // gemelos
    if (elip(X, Y, 30, 35, 7, 8)) return fasciculo(X, Y) ? 3 : 0;                                    // semimembranoso
    if (elip(X, Y, 45, 17, 7, 12, 0.3)) return fasciculo(X, Y) ? 3 : 0;                              // sartorio
    if (elip(X, Y, -35, 29, 9, 12, -0.3)) return fasciculo(X, Y) ? 3 : 0;                            // bíceps femoral
    return 3;                                                                  // grasa poplítea y alrededores
  }

  RM.PLANOS_EXTRA = {
    rodilla: {
      coronal: (der) => (x, y) => rodillaCoronal((x - 128) * PX, (y - 128) * PX, der),
      axial: (der) => (x, y) => rodillaAxial((x - 128) * PX, (y - 128) * PX, der),
    },
  };
})();
