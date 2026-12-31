/* fisica.js — señal de cada tejido, imagen de contraste y estado compartido.
   Pestaña 1 (secuencias):
   - SE / IR: TSE simulado con EPG (js/epg.js). Magnetización antes de la excitación:
       SE: PD·(1−e^(−TRrec/T1))     IR: PD·|1−2e^(−TI/T1)+e^(−TRrec/T1)|
     con TRrec = TR − duración del tren (se asume Mz ≈ 0 al final del tren).
     Cada eco llena un grupo de líneas de fase: así aparecen el TE efectivo y el borroneado.
   - GRE spoiled: EPG pulso a pulso con spoiling de RF; caída T2* en el TE (t.T2s, de tejidos.js).
   - bSSFP: estado estacionario de Bloch, TE = TR/2, con mapa de inhomogeneidad (bandas).
   Las pestañas 4 (artefactos) siguen usando las fórmulas analíticas simples (RM.signal). */
"use strict";
(() => {
  const { N, TIS, FR, CAMPO, epg } = RM; // el campo (RM.B0) se lee siempre en el momento: puede cambiar

  // Parámetros de contraste elegidos en la pestaña 1 (las otras pestañas los usan)
  RM.C = { seq: "SE", TR: 4000, TE: 100, TI: 2500, FA: 70, ETL: 16, ESP: 10, ALFA: 180, TRb: 5, PPM: 2 };

  // Estado compartido entre pestañas
  RM.estado = {
    IMG: null,          // imagen de contraste actual (Float32Array N×N)
    KIMG: null,         // su espacio k (se calcula solo cuando hace falta)
    ruta: "contraste",  // pestaña visible
  };

  /* ---------- fórmulas analíticas (usadas por la pestaña de artefactos) ---------- */
  RM.signal = (t, p) => {
    const E1 = Math.exp(-p.TR / t.T1);
    if (p.seq === "GRE") { const a = p.FA * Math.PI / 180; return t.PD * Math.sin(a) * (1 - E1) / (1 - Math.cos(a) * E1) * Math.exp(-p.TE / t.T2s); }
    if (p.seq === "IR") return t.PD * Math.abs(1 - 2 * Math.exp(-p.TI / t.T1) + E1) * Math.exp(-p.TE / t.T2);
    return t.PD * (1 - E1) * Math.exp(-p.TE / t.T2);
  };
  RM.contrastImage = (p, w = null) => {
    const S = TIS.map((t) => RM.signal(t, p)), out = new Float32Array(N * N);
    for (let i = 0; i < N * N; i++) { let v = 0; for (let t = 0; t < TIS.length; t++) v += FR[t][i] * S[t]; out[i] = w ? v * w[i] : v; }
    return out;
  };

  // TI que anula un tejido de T1 dado, con un tiempo de recuperación dado
  RM.tiNull = (T1, TRrec) => T1 * Math.log(2 / (1 + Math.exp(-TRrec / T1)));

  /* ---------- tiempos del TSE ---------- */
  RM.esTSE = (p = RM.C) => p.seq === "SE" || p.seq === "IR";
  RM.trActual = (p = RM.C) => (p.seq === "SSFP" ? p.TRb : p.TR);
  // Número de eco (1…ETL) que cae en el centro del espacio k
  RM.ecoCentral = (p = RM.C) => (p.ETL > 1 ? Math.min(p.ETL, Math.max(1, Math.round(p.TE / p.ESP))) : 1);
  RM.teEf = (p = RM.C) => (RM.esTSE(p) && p.ETL > 1 ? RM.ecoCentral(p) * p.ESP : p.TE);
  RM.durTren = (p = RM.C) => (p.ETL > 1 ? p.ETL * p.ESP : p.TE);
  RM.trRec = (p = RM.C) => Math.max(0, p.TR - RM.durTren(p));

  // Magnetización longitudinal antes del pulso de 90°
  RM.mPrep = (t, p = RM.C) => {
    const Er = Math.exp(-RM.trRec(p) / t.T1);
    return p.seq === "IR" ? t.PD * Math.abs(1 - 2 * Math.exp(-p.TI / t.T1) + Er) : t.PD * (1 - Er);
  };
  // Amplitud relativa de cada eco del tren (con ETL = 1 es un spin eco simple con eco al TE)
  RM.ecos = (t, p = RM.C) => (p.ETL > 1 ? epg.trenTSE(t.T1, t.T2, p.ETL, p.ESP, p.ALFA) : epg.trenTSE(t.T1, t.T2, 1, p.TE, p.ALFA));

  /* ---------- señal de un tejido (la del centro del espacio k: define el contraste) ---------- */
  RM.senal = (t, p = RM.C) => {
    if (RM.esTSE(p)) return RM.mPrep(t, p) * RM.ecos(t, p)[RM.ecoCentral(p) - 1];
    if (p.seq === "GRE") return t.PD * epg.greSpoiled(t.T1, t.T2, p.TR, p.FA).ss * Math.exp(-p.TE / t.T2s);
    return t.PD * epg.ssfp(t.T1, t.T2, p.TRb, p.FA, 0);
  };

  /* ---------- orden de llenado del TSE ----------
     Las líneas de fase se ordenan del centro hacia afuera (0, −1, +1, −2, +2…) y los ecos
     por cercanía al eco central. Cada eco llena un bloque de N/ETL líneas: el eco central
     va al centro y los más alejados en el tiempo, a la periferia.
     Devuelve, para cada fila y de la FFT, el índice de eco (0…ETL−1). */
  RM.ecoDeLinea = (p = RM.C) => {
    const ETL = p.ETL, nc = RM.ecoCentral(p) - 1;
    const orden = Array.from({ length: ETL }, (_, n) => n).sort((a, b) => Math.abs(a - nc) - Math.abs(b - nc) || a - b);
    const out = new Uint8Array(N);
    for (let y = 0; y < N; y++) {
      const f = RM.kf(y), rango = Math.abs(f) * 2 - (f < 0 ? 1 : 0); // 0 = centro … N−1 = borde
      out[y] = orden[Math.min(ETL - 1, Math.floor(rango * ETL / N))];
    }
    return out;
  };

  // Espacio k de cada tejido por separado (se calcula una sola vez)
  let KT = null;
  const kTejidos = () => (KT ||= FR.map((f) => RM.toK(f)));
  RM.olvidarK = () => { KT = null; }; // al cambiar de anatomía (rodilla.js)

  /* ---------- imagen de contraste ---------- */
  RM.imagenContraste = (p = RM.C) => {
    const out = new Float32Array(N * N);
    if (RM.esTSE(p) && p.ETL > 1) {
      // Cada línea de fase toma la señal del eco que la adquirió → borroneado / realce de bordes
      const lin = RM.ecoDeLinea(p), K = kTejidos();
      const W = TIS.map((t) => { const m = RM.mPrep(t, p), e = RM.ecos(t, p); return Array.from(e, (v) => m * v); });
      const re = new Float64Array(N * N), im = new Float64Array(N * N);
      for (let y = 0; y < N; y++) {
        const e = lin[y], o = y * N;
        for (let t = 0; t < TIS.length; t++) {
          const w = W[t][e], kr = K[t].re, ki = K[t].im;
          for (let x = 0; x < N; x++) { re[o + x] += w * kr[o + x]; im[o + x] += w * ki[o + x]; }
        }
      }
      RM.fft2(re, im, true);
      for (let i = 0; i < N * N; i++) out[i] = Math.hypot(re[i], im[i]);
    } else if (p.seq === "SSFP") {
      // La señal depende del desfase por TR en cada píxel → bandas oscuras
      const NB = 512, perf = TIS.map((t) => epg.ssfpPerfil(t.T1, t.T2, p.TRb, p.FA, NB));
      const hzPorUnidad = p.PPM * 42.58 * RM.B0; // ppm × MHz/T × T = Hz
      for (let i = 0; i < N * N; i++) {
        let beta = 2 * Math.PI * CAMPO[i] * hzPorUnidad * p.TRb / 1000;
        beta = ((beta + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
        const b = Math.min(NB - 1, Math.floor((beta + Math.PI) / (2 * Math.PI) * NB));
        let v = 0; for (let t = 0; t < TIS.length; t++) if (FR[t][i]) v += FR[t][i] * TIS[t].PD * perf[t][b];
        out[i] = v;
      }
    } else {
      const S = TIS.map((t) => RM.senal(t, p));
      for (let i = 0; i < N * N; i++) { let v = 0; for (let t = 0; t < TIS.length; t++) v += FR[t][i] * S[t]; out[i] = v; }
    }
    return out;
  };

  /* ---------- seguridad: SAR y PNS (estimación didáctica) ----------
     SAR ∝ B0² × energía de RF por unidad de tiempo. Energía de cada pulso ∝ (ángulo/180°)²
     (los pulsos cortos de GRE pesan el doble). Se supone multicorte que llena el TR, así que
     cuenta el tiempo por corte. Calibrado para que un T2 TSE (ETL 16, refoco 180°) a 1,5 T dé 70 % del límite.
     PNS: depende de qué tan rápido cambia el gradiente (pendiente, T/m/s). El gradiente de lectura sale
     del ancho de banda y del FOV; la rampa, del tiempo libre entre pulsos. Umbral típico ≈ 80 T/m/s. */
  RM.seguridad = (p = RM.C, P = RM.P, b0 = RM.B0) => {
    let E, Tc;
    if (RM.esTSE(p)) { E = (p.seq === "IR" ? 1 : 0) + 0.25 + p.ETL * (p.ALFA / 180) ** 2; Tc = RM.durTren(p) + 15; }
    else if (p.seq === "GRE") { E = 2 * (p.FA / 180) ** 2; Tc = Math.min(p.TR, 2 * p.TE + 6); }
    else { E = 2 * (p.FA / 180) ** 2; Tc = p.TRb; }
    const ref = (0.25 + 16) / (16 * 10 + 15);
    const sar = (b) => 70 * (b / 1.5) ** 2 * (E / Tc) / ref;
    // Gradiente de lectura y tiempo para las rampas
    let Tro = 1000 / P.BW, libre;
    if (p.seq === "SSFP") { Tro = 0.4 * p.TRb; libre = p.TRb - Tro - 1; }
    else if (p.seq === "GRE") libre = 2 * p.TE - Tro - 1.5;
    else libre = (p.ETL > 1 ? p.ESP : p.TE) - Tro - 2.5;
    const G = (1000 / Tro) * P.Nx / (GAMMA_HZ * P.FOV); // mT/m
    const rampa = Math.max(0.05, Math.min(1, libre / 6)); // ms
    const pendiente = G / rampa;                           // mT/m/ms = T/m/s
    const usada = Math.min(pendiente, RM.EQUIPO.Smax);
    return { sar: sar(b0), sarOtro: sar(RM.otroCampo(b0)), otro: RM.otroCampo(b0), G, pendiente, usada, pns: usada / 80 * 100, noEntra: libre <= 0 || G > RM.EQUIPO.Gmax, limitada: pendiente > RM.EQUIPO.Smax };
  };
  const GAMMA_HZ = 42.58;

  // Recalcula la imagen compartida (llamar cada vez que cambia RM.C)
  RM.actualizarImagen = () => { RM.estado.IMG = RM.imagenContraste(); RM.estado.KIMG = null; };

  /* ---------- imagen de base de las pestañas 2, 3 y 4 ----------
     El fantoma con el contraste de la pestaña 1, o una imagen real cargada (js/imagen.js). */
  RM.estado.REAL = null;     // imagen real ajustada a N×N (solo en memoria)
  RM.estado.KREAL = null;    // su espacio k
  RM.estado.usarReal = false;
  RM.esReal = () => !!(RM.estado.usarReal && RM.estado.REAL);
  RM.base = () => (RM.esReal() ? RM.estado.REAL : RM.estado.IMG);

  // Espacio k de la imagen de base (se guarda para no recalcular)
  RM.getK = () => (RM.esReal() ? (RM.estado.KREAL ||= RM.toK(RM.estado.REAL)) : (RM.estado.KIMG ||= RM.toK(RM.estado.IMG)));

  // Valor máximo de la imagen de base (la real ya viene normalizada: su percentil 99,8 vale 1)
  RM.maxIMG = () => { if (RM.esReal()) return 1; const I = RM.estado.IMG; let mx = 0; for (let i = 0; i < N * N; i++) if (I[i] > mx) mx = I[i]; return mx; };

  // Largo del objeto en la dirección de fase (mm): la cabeza del fantoma mide ≈ 222 mm
  RM.largoFase = () => {
    if (!RM.esReal()) return RM.LARGO_ANAT || (RM.anat === "rodilla" ? 240 : 222); // lo calcula rodilla.js para cada corte; si toca el borde, 240
    if (RM.estado.LARGO_REAL) return RM.estado.LARGO_REAL;
    const I = RM.estado.REAL; let y0 = -1, y1 = -1;
    for (let y = 0; y < N; y++) { let m = 0; for (let x = 0; x < N; x++) if (I[y * N + x] > m) m = I[y * N + x]; if (m > 0.12) { if (y0 < 0) y0 = y; y1 = y; } }
    return (RM.estado.LARGO_REAL = y0 < 0 ? 0 : Math.round((y1 - y0 + 1) * (RM.estado.MMPX_REAL || RM.PX))); // MMPX_REAL: del DICOM (0028,0030)
  };

  // Ruido gaussiano complejo fijo (semilla 7): pares re, im por píxel
  RM.NOISE = (() => {
    const r = RM.rng(7), a = new Float32Array(N * N * 2);
    for (let i = 0; i < a.length; i += 2) { const u = r() || 1e-9, v = r(); const m = Math.sqrt(-2 * Math.log(u)); a[i] = m * Math.cos(2 * Math.PI * v); a[i + 1] = m * Math.sin(2 * Math.PI * v); }
    return a;
  })();
})();
