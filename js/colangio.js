/* colangio.js — fantoma 3D sintético de vía biliar y abdomen superior para la colangio-RM (pestaña 5, Técnicas).
   Pedido de Roman (07/12/2026), con la maqueta aprobada. Paso 19 (respaldo\19-colangio).
   - Volumen de vóxeles de 2 mm (110 × 110 × 75), armado la primera vez que se usa (≈ 0,3 s).
     x: derecha del paciente negativa (izquierda de la imagen); y: hacia los pies; z: hacia adelante.
   - Cada vóxel tiene un tejido sólido (aire, grasa, músculo, hígado, bazo, riñón, páncreas) y una fracción
     de líquido (LCR, orina, líquido del estómago y duodeno, bilis de la vesícula, bilis de los conductos).
   - Formas y medidas esquemáticas; el árbol intrahepático se arma con ramas al azar (semilla fija).
   - Paso 31 (08/12/2026): curvas suaves, cístico en espiral, ramas del Wirsung, vesícula en pera, pliegues del duodeno,
     asas de yeyuno con poco líquido, cálices y uréteres. Siguen siendo formas dibujadas, sin atlas.
   - Valores de los tejidos: medidos donde hay fuente; si no, "estimado" con una regla publicada. Detalle en FUENTES.md.
   - Señal de TSE con TE efectivo: PD · (1 − e^(−TR/T1)) · e^(−TE/T2). Ruido complejo gaussiano, proporcional
     a 1/campo (aproximación sin fuente, la misma idea que la difusión). */
"use strict";
(() => {
  const { REF } = RM;
  const SF = null;
  Object.assign(REF, {
    LI23: { n: 28, txt: "Liu y col., MAGMA 2023 (T1 y T2 del hígado in vivo a 0,55 T con huella de RM en un equipo comercial de 0,55 T)", doi: "10.1007/s10334-022-01057-9" },
    HK02: { n: 29, txt: "Håkansson y col., Acta Radiol 2002 (bilis de vesícula de 38 pacientes, medida in vitro: mediana 1/T1 0,76 y 1/T2 1,48 s⁻¹)", doi: "10.1080/j.1600-0455.2002.430411.x" },
    DB04: { n: 30, txt: "de Bazelaire y col., Radiology 2004 (T1 y T2 del abdomen in vivo a 3 T)", doi: "10.1148/radiol.2303021331" },
    GR12: { n: 31, txt: "Griffin y col., Insights Imaging 2012 (colangio-RM: técnica, TR/TE de cada secuencia y errores de lectura)", doi: "10.1007/s13244-011-0129-9" },
  });
  Object.assign(RM.EST, {
    estAbd: "Estimado desde 3 T (de Bazelaire 2004): a 1,5 T el T1 es en promedio 21 % más corto y el T2 8 % más largo que a 3 T (promedio del mismo trabajo, que aclara que cambia mucho entre órganos); a 0,55 T, además, la regla de Campbell-Washburn 2019",
    estBil: "Medido in vitro en bilis de vesícula (Håkansson 2002, mediana de 38 pacientes; el resumen no dice el campo): se usa igual a los dos campos",
    estAgua: "Estimado: bilis de los conductos, orina y líquido del duodeno como agua libre (los mismos valores que el líquido articular)",
  });

  // [0,55 T, 1,5 T]; T1 y T2 en ms; PD = agua visible relativa
  const D = {
    HIG: { name: "Hígado", T1: [[360, "LI23"], [669, "estAbd"]], T2: [[45, "LI23"], [37, "estAbd"]], PD: [.70, SF] },
    BAZ: { name: "Bazo", T1: [[747, "estAbd"], [1098, "estAbd"]], T2: [[83, "estAbd"], [66, "estAbd"]], PD: [.80, SF] },
    PAN: { name: "Páncreas", T1: [[407, "estAbd"], [599, "estAbd"]], T2: [[59, "estAbd"], [47, "estAbd"]], PD: [.75, SF] },
    RIN: { name: "Riñón (corteza)", T1: [[642, "estAbd"], [944, "estAbd"]], T2: [[105, "estAbd"], [83, "estAbd"]], PD: [.80, SF] },
    BILV: { name: "Bilis de la vesícula", T1: [[1316, "estBil"], [1316, "estBil"]], T2: [[676, "estBil"], [676, "estBil"]], PD: [.95, SF] },
    BIL: { name: "Bilis de los conductos, orina y duodeno", T1: [[2850, "estAgua"], [2850, "estAgua"]], T2: [[1210, "estAgua"], [1210, "estAgua"]], PD: [1, "agua"] },
  };
  // Los que se comparten con el resto del simulador: grasa (GR), músculo (MU), LCR
  const tej = (k, b0) => {
    const d = D[k] || RM.DATOS[k], i = b0 === 0.55 ? 0 : 1;
    return { k, name: D[k] ? d.name : { GR: "Grasa", MU: "Músculo", LCR: "LCR" }[k], T1: d.T1[i][0], T2: d.T2[i][0], PD: d.PD[0],
      fuente: { T1: d.T1[i][1], T2: d.T2[i][1], PD: d.PD[1] } };
  };
  const SOLIDOS = [null, "GR", "MU", "HIG", "BAZ", "RIN", "PAN"]; // 0 = aire
  const LIQUIDOS = [null, "LCR", "BIL", "BIL", "BILV", "BIL"];    // 1 LCR, 2 orina, 3 estómago/duodeno, 4 vesícula, 5 conductos

  /* ---------- volumen ---------- */
  const V = 2, X0 = -110, Y0 = -90, Z0 = -80, NX = 110, NY = 110, NZ = 75, NV = NX * NY * NZ;
  let vol = null;
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const soft = (d) => clamp01(0.5 - d / V);
  const ell = (X, Y, Z, cx, cy, cz, a, b, c) => ((X - cx) / a) ** 2 + ((Y - cy) / b) ** 2 + ((Z - cz) / c) ** 2;

  function armar() {
    const rnd = RM.rng(5), gauss = () => Math.sqrt(-2 * Math.log(rnd() || 1e-9)) * Math.cos(2 * Math.PI * rnd());
    const uni = (a, b) => a + (b - a) * rnd();
    // conductos: segmentos [p0, p1, r0, r1]
    const segs = [];
    const seg = (p0, p1, r0, r1) => segs.push([p0, p1, r0, r1]);
    const poli = (pts, r0, r1) => { const n = pts.length - 1; for (let i = 0; i < n; i++) seg(pts[i], pts[i + 1], r0 + (r1 - r0) * i / n, r0 + (r1 - r0) * (i + 1) / n); };
    // Paso 31 (08/12/2026): conductos con curvas suaves (Catmull-Rom), cístico en espiral, ramas del Wirsung
    const suave = (P, sub = 5) => {
      const out = [];
      for (let k = 0; k < P.length - 1; k++) {
        const p0 = P[Math.max(0, k - 1)], p1 = P[k], p2 = P[k + 1], p3 = P[Math.min(P.length - 1, k + 2)];
        for (let j = 0; j < sub; j++) { const t = j / sub, t2 = t * t, t3 = t2 * t;
          out.push(p1.map((_, d) => 0.5 * (2 * p1[d] + (-p0[d] + p2[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t2 + (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * t3))); }
      }
      out.push(P[P.length - 1]); return out;
    };
    poli(suave([[-20, -12, 2], [-18, 6, 0], [-15, 22, -2], [-11, 40, -5], [-6, 58, -8], [-2, 70, -10]]), 3.0, 2.5);   // hepático común y colédoco (más fino en la cabeza del páncreas)
    { const C = [], a = [-17, 8, 0], b = [-38, 12, 18];                                                                // cístico: espiral (válvulas de Heister)
      for (let i = 0; i <= 36; i++) { const t = i / 36, w = 2.2 * Math.sin(Math.PI * t), g = 6 * Math.PI * t;
        C.push([a[0] + (b[0] - a[0]) * t + w * Math.cos(g), a[1] + (b[1] - a[1]) * t + w * Math.sin(g), a[2] + (b[2] - a[2]) * t + w * Math.sin(g) * 0.6]); }
      poli(C, 1.2, 1.5); }
    const wir = suave([[-2, 70, -10], [8, 63, -11], [24, 52, -8], [42, 45, -9], [60, 42, -11], [78, 39, -14]]);
    poli(wir, 1.6, 0.8);                                                                                            // Wirsung
    for (let i = 4; i < wir.length - 2; i += 3) { const [x, y, z] = wir[i], sd = i % 2 ? 1 : -1; seg([x, y, z], [x + uni(-2, 2), y + sd * uni(5, 8), z + uni(-2, 2)], 0.6, 0.4); } // ramas secundarias
    const arbol = (p, d, r, prof) => {
      if (!prof || r < 0.5) return;
      const L = uni(10, 24), n = Math.hypot(...d), u = d.map((v) => v / n), q = p.map((v, i) => v + u[i] * L);
      const m = p.map((v, i) => (v + q[i]) / 2 + gauss() * 2.2);                                 // rama curva
      poli(suave([p, m, q], 4), r, r * 0.82);
      for (const s of [-1, 1]) {
        const a = uni(0.2, 0.8) * s, c = Math.cos(a), sn = Math.sin(a);
        const nd = [c * u[0] - sn * u[1], sn * u[0] + c * u[1], u[2] + 0.3 * gauss()];
        if (rnd() < 0.85) arbol(q, nd, r * uni(0.62, 0.8), prof - 1);
      }
    };
    seg([-20, -12, 2], [-34, -24, 4], 2.2, 2.0); seg([-20, -12, 2], [-4, -26, 6], 2.0, 1.8);   // hepáticos derecho e izquierdo
    arbol([-34, -24, 4], [-1, -0.6, 0.1], 1.8, 5); arbol([-34, -24, 4], [-0.6, 0.5, -0.2], 1.6, 4); arbol([-4, -26, 6], [1, -0.4, 0.2], 1.6, 5);
    const duo = suave([[30, 18, 22], [8, 25, 18], [-14, 40, 10], [-24, 62, 0], [-20, 86, -6], [0, 96, -8], [30, 92, -10], [48, 80, -12]], 3);
    // asas de yeyuno con algo de líquido (en la MIP real aparecen y a veces tapan); uréteres desde la pelvis renal
    const yey = suave([[48, 80, -12], [66, 72, 0], [84, 82, 8], [70, 100, 12], [48, 108, 6], [30, 118, 10], [52, 126, 14], [82, 118, 6]], 3);
    const ure = [[[-55, 52, -32], [-50, 72, -30], [-44, 100, -28], [-40, 128, -26]], [[56, 42, -32], [50, 66, -30], [44, 96, -28], [40, 128, -26]]];

    // distancia a la superficie de los conductos (por caja de cada segmento) y al eje del duodeno
    const dBil = new Float32Array(NV).fill(99), dDuo = new Float32Array(NV).fill(99);
    const pasar = (p0, p1, mrg, f) => {
      const lo = (k, o, n) => Math.max(0, Math.floor((Math.min(p0[k], p1[k]) - mrg - o) / V)), hi = (k, o, n) => Math.min(n - 1, Math.ceil((Math.max(p0[k], p1[k]) + mrg - o) / V));
      const vx = p1[0] - p0[0], vy = p1[1] - p0[1], vz = p1[2] - p0[2], vv = vx * vx + vy * vy + vz * vz || 1;
      for (let k = lo(2, Z0, NZ); k <= hi(2, Z0, NZ); k++) for (let j = lo(1, Y0, NY); j <= hi(1, Y0, NY); j++) for (let i = lo(0, X0, NX); i <= hi(0, X0, NX); i++) {
        const X = X0 + V * (i + 0.5) - p0[0], Y = Y0 + V * (j + 0.5) - p0[1], Z = Z0 + V * (k + 0.5) - p0[2];
        const t = clamp01((X * vx + Y * vy + Z * vz) / vv);
        f((k * NY + j) * NX + i, Math.hypot(X - t * vx, Y - t * vy, Z - t * vz), t);
      }
    };
    // radio mínimo 1,1 mm: con vóxeles de 2 mm, los conductos más finos se verían arrosariados (un signo de patología)
    for (const [p0, p1, r0, r1] of segs) pasar(p0, p1, r1 + 4, (id, d, t) => { const v = d - Math.max(1.1, r0 + (r1 - r0) * t); if (v < dBil[id]) dBil[id] = v; });
    for (let s = 0; s < duo.length - 1; s++) pasar(duo[s], duo[s + 1], 12, (id, d) => { if (d < dDuo[id]) dDuo[id] = d; });
    const dYey = new Float32Array(NV).fill(99), dUre = new Float32Array(NV).fill(99);
    for (let s = 0; s < yey.length - 1; s++) pasar(yey[s], yey[s + 1], 10, (id, d) => { if (d < dYey[id]) dYey[id] = d; });
    for (const u of ure) for (let s = 0; s < u.length - 1; s++) pasar(u[s], u[s + 1], 5, (id, d) => { if (d < dUre[id]) dUre[id] = d; });
    // infundíbulos: de la pelvis a cada cáliz
    for (const [cx, cy, sx] of [[-55, 52, -1], [56, 42, 1]]) for (const dy of [-1, 0, 1]) pasar([cx, cy, -32], [cx + sx * 9, cy + dy * 15, -30], 5, (id, d) => { if (d < dUre[id]) dUre[id] = d; });

    const sol = new Uint8Array(NV), fr = new Uint8Array(NV), fk = new Uint8Array(NV);
    for (let k = 0, id = 0; k < NZ; k++) for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++, id++) {
      const X = X0 + V * (i + 0.5), Y = Y0 + V * (j + 0.5), Z = Z0 + V * (k + 0.5);
      if ((X / 150) ** 2 + ((Z + 5) / 95) ** 2 >= 1) continue;   // fuera del cuerpo: aire
      let s = 1;                                                // grasa
      if ((X / 40) ** 2 + ((Z + 62) / 20) ** 2 < 1) s = 2;      // músculos paravertebrales
      if (ell(X, Y, Z, -55, -35, 5, 75, 60, 62) < 1) s = 3;     // hígado
      if (ell(X, Y, Z, 85, -25, -25, 22, 45, 28) < 1) s = 4;    // bazo
      if (ell(X, Y, Z, -62, 50, -38, 22, 45, 22) < 1 || ell(X, Y, Z, 62, 40, -38, 22, 45, 22) < 1) s = 5; // riñones
      if (ell(X, Y, Z, 20, 45, -8, 62, 13, 12) < 1) s = 6;      // páncreas
      let f = 0, q = 0;
      const tomar = (v, kk) => { if (v > f) { f = v; q = kk; } };
      const eEst = ell(X, Y, Z, 58, -15, 28, 28, 32, 20);
      if (eEst < 1) { if (Y > 8) tomar(0.9 * soft((Math.sqrt(eEst) - 1) * 20), 3); else s = 0; } // estómago: líquido abajo, gas arriba
      tomar(soft(Math.hypot(X, Z + 52) - 7), 1);                                                   // conducto raquídeo (LCR)
      for (const [cx, cy] of [[-55, 52], [56, 42]]) tomar(soft((Math.sqrt(ell(X, Y, Z, cx, cy, -32, 6, 12, 5)) - 1) * 5), 2); // pelvis renal
      tomar(soft(dDuo[id] - 7) * (0.45 + 0.25 * Math.sin(Y / 9)) * (0.88 + 0.12 * Math.cos((X + Y + Z) / 2.5)), 3); // duodeno con líquido parcial y pliegues
      tomar(soft(dYey[id] - 6) * (0.22 + 0.2 * Math.sin((X - Y) / 11)) * (0.75 + 0.25 * Math.cos((X + Z) / 2.2)), 3); // yeyuno: poco líquido, con pliegues
      tomar(soft(dUre[id] - 1.6) * 0.6, 2);                                                         // uréteres (orina)
      for (const [cx, cy, sx] of [[-55, 52, -1], [56, 42, 1]]) for (const dy of [-15, 0, 15])        // cálices
        tomar(soft((Math.sqrt(ell(X, Y, Z, cx + sx * 10, cy + dy, -30, 3.5, 4.5, 3.5)) - 1) * 3.5) * 0.7, 2);
      { const t = clamp01((Y - 0) / 64), rad = 14 * (0.45 + 0.55 * Math.sqrt(t));                // vesícula en forma de pera: cuello arriba, fondo abajo
        tomar(soft((Math.sqrt(((X + 48) ** 2 + (Z - 30) ** 2) / rad ** 2 + ((Y - 32) / 32) ** 2) - 1) * 14), 4); }
      tomar(soft(dBil[id]), 5);                                                                    // conductos
      sol[id] = s; fr[id] = Math.round(f * 255); fk[id] = q;
    }
    // ruido complejo fijo del volumen (semilla 11)
    const r2 = RM.rng(11), nz = new Float32Array(NV * 2);
    for (let i = 0; i < nz.length; i += 2) { const m = Math.sqrt(-2 * Math.log(r2() || 1e-9)), a = 2 * Math.PI * r2(); nz[i] = m * Math.cos(a); nz[i + 1] = m * Math.sin(a); }
    vol = { sol, fr, fk, nz };
  }

  /* ---------- señal ---------- */
  const senal = (t, TR, TE) => t.PD * (1 - Math.exp(-TR / t.T1)) * Math.exp(-TE / t.T2);
  // volumen de señal; sigma = desvío del ruido (0 = sin ruido)
  let cache = { key: "", S: null };
  function senalVol(b0, TR, TE, fs, sigma) {
    if (!vol) armar();
    const key = [b0, TR, TE, fs, sigma].join("|");
    if (cache.key === key) return cache.S;
    const sS = SOLIDOS.map((k) => (k ? senal(tej(k, b0), TR, TE) * (k === "GR" && fs ? 0.05 : 1) : 0));
    const sL = LIQUIDOS.map((k) => (k ? senal(tej(k, b0), TR, TE) : 0));
    const S = cache.S && cache.S.length === NV ? cache.S : new Float32Array(NV), { sol, fr, fk, nz } = vol;
    for (let i = 0; i < NV; i++) {
      const f = fr[i] / 255, v = sS[sol[i]] * (1 - f) + sL[fk[i]] * f;
      S[i] = sigma ? Math.hypot(v + nz[2 * i] * sigma, nz[2 * i + 1] * sigma) : v;
    }
    cache = { key, S };
    return S;
  }
  // interpolación trilineal en mm
  function muestra(S, x, y, z) {
    const fx = (x - X0) / V - 0.5, fy = (y - Y0) / V - 0.5, fz = (z - Z0) / V - 0.5;
    const i = Math.floor(fx), j = Math.floor(fy), k = Math.floor(fz);
    if (i < 0 || j < 0 || k < 0 || i >= NX - 1 || j >= NY - 1 || k >= NZ - 1) return 0;
    const a = fx - i, b = fy - j, c = fz - k, o = (k * NY + j) * NX + i, P = NX * NY;
    const l00 = S[o] + a * (S[o + 1] - S[o]), l10 = S[o + NX] + a * (S[o + NX + 1] - S[o + NX]);
    const l01 = S[o + P] + a * (S[o + P + 1] - S[o + P]), l11 = S[o + P + NX] + a * (S[o + P + NX + 1] - S[o + P + NX]);
    const m0 = l00 + b * (l10 - l00), m1 = l01 + b * (l11 - l01);
    return m0 + c * (m1 - m0);
  }

  /* ---------- proyecciones (vista coronal: derecha del paciente a la izquierda, cabeza arriba) ---------- */
  const W = 200, H = 220, CX = -12, CZ = -4; // 1 mm por píxel: x −100…100 alrededor de CX, y −90…130
  // modo "max" = MIP de un bloque (w0…w1 mm, adelante-atrás) girado φ alrededor del eje vertical; "suma" = corte grueso
  function proyectar(S, phi, w0, w1, paso, modo) {
    const out = new Float32Array(W * H), c = Math.cos(phi), s = Math.sin(phi);
    for (let r = 0; r < H; r++) {
      const y = Y0 + r + 0.5;
      for (let q = 0; q < W; q++) {
        const u = q - W / 2 + 0.5; let acc = 0;
        for (let w = w0; w <= w1; w += paso) {
          const v = muestra(S, CX + u * c - w * s, y, CZ + u * s + w * c);
          if (modo === "max") { if (v > acc) acc = v; } else acc += v * paso;
        }
        out[r * W + q] = acc;
      }
    }
    return out;
  }
  function corte(S, z) {
    const out = new Float32Array(W * H);
    for (let r = 0; r < H; r++) for (let q = 0; q < W; q++) out[r * W + q] = muestra(S, CX + q - W / 2 + 0.5, Y0 + r + 0.5, z);
    return out;
  }
  // valor que va a blanco: percentil alto de lo que tiene señal
  function escala(a, p) {
    const v = []; for (let i = 0; i < a.length; i += 3) if (a[i] > 0) v.push(a[i]);
    v.sort((x, y) => x - y); return v.length ? v[Math.min(v.length - 1, Math.floor(v.length * p))] : 1;
  }

  /* modo: "mip" | "fuente" | "radial"; devuelve { img, w, h, escala } */
  function imagen({ modo, TR, TE, fs, ang, cor, esp }) {
    const b0 = RM.B0, sig3D = 0.006 * 1.5 / b0;
    if (modo === "radial") {
      const S = senalVol(b0, TR, TE, fs, 0), img = proyectar(S, ang * Math.PI / 180, -esp / 2, esp / 2, 1, "suma");
      let mx = 0; for (const v of img) if (v > mx) mx = v;
      const sg = 0.004 * 1.5 / b0 * mx, nz = RM.NOISE, L = nz.length;
      for (let i = 0; i < img.length; i++) { const j = (i * 2 + 7777) % L; img[i] = Math.hypot(img[i] + nz[j] * sg, nz[j + 1] * sg); }
      return { img, w: W, h: H, escala: escala(img, 0.998) };
    }
    const S = senalVol(b0, TR, TE, fs, sig3D);
    const img = modo === "mip" ? proyectar(S, ang * Math.PI / 180, -30, 50, 1.5, "max") : corte(S, cor);
    return { img, w: W, h: H, escala: escala(img, modo === "mip" ? 0.997 : 0.999) };
  }

  RM.colangio = {
    imagen, tej, senal,
    // filas para el cuadro de fuentes (todas las del fantoma de abdomen)
    filas: (b0 = RM.B0) => ["HIG", "BAZ", "PAN", "RIN", "BILV", "BIL"].map((k) => tej(k, b0)),
  };
})();
