/* epg.js — simulación por grafos de pulsos extendidos (EPG) y Bloch en estado estacionario.
   - trenTSE: tren CPMG de un TSE con refocos de ángulo α (ecos estimulados incluidos).
   - greSpoiled: GRE con spoiling por gradiente y de RF (incremento cuadrático de 117°), pulso a pulso.
   - ssfp: GRE balanceado (bSSFP), estado estacionario exacto de Bloch con fase alternada 0-180°.
   Simplificaciones (didácticas): perfil de corte ideal (el α es el mismo en todo el espesor),
   sin difusión ni flujo, y en el TSE no se cuenta la recuperación T1 durante el tren. */
"use strict";
(() => {
  const cache = new Map();
  const memo = (key, fn) => {
    if (cache.has(key)) return cache.get(key);
    if (cache.size > 3000) cache.clear();
    const v = fn(); cache.set(key, v); return v;
  };

  /* ---------- TSE (CPMG) ----------
     Excitación de 90° y refocos de α° en fase con la magnetización (condición CPMG).
     Con esa elección todos los estados son reales: F+ y F− (guardado conjugado) reales, Z imaginario (se guarda z = Z/i).
     Devuelve la amplitud de cada eco, relativa a la magnetización justo después de la excitación. */
  function trenTSE(T1, T2, ETL, ESP, alfa) {
    return memo(`t${T1}|${T2}|${ETL}|${ESP}|${alfa}`, () => {
      const K = 2 * ETL + 4, Fp = new Float64Array(K), Fm = new Float64Array(K), Z = new Float64Array(K), out = new Float64Array(ETL);
      const a = alfa * Math.PI / 180, c2 = Math.cos(a / 2) ** 2, s2 = Math.sin(a / 2) ** 2, sa = Math.sin(a), ca = Math.cos(a);
      const E2 = Math.exp(-ESP / 2 / T2), E1 = Math.exp(-ESP / 2 / T1);
      Fp[0] = Fm[0] = 1;
      const relajarYDesfasar = () => { // medio espaciado entre ecos: relajación + gradiente crusher
        for (let k = 0; k < K; k++) { Fp[k] *= E2; Fm[k] *= E2; Z[k] *= E1; }
        for (let k = K - 1; k > 0; k--) Fp[k] = Fp[k - 1];
        for (let k = 0; k < K - 1; k++) Fm[k] = Fm[k + 1];
        Fm[K - 1] = 0; Fp[0] = Fm[0];
      };
      for (let n = 0; n < ETL; n++) {
        relajarYDesfasar();
        for (let k = 0; k < K; k++) {
          const p = Fp[k], m = Fm[k], z = Z[k];
          Fp[k] = c2 * p + s2 * m + sa * z;
          Fm[k] = s2 * p + c2 * m - sa * z;
          Z[k] = -0.5 * sa * p + 0.5 * sa * m + ca * z;
        }
        relajarYDesfasar();
        out[n] = Fp[0];
      }
      return out;
    });
  }

  /* ---------- GRE spoiled ----------
     EPG complejo con spoiling de RF. Arranca desde la magnetización en equilibrio (Mz = 1)
     y devuelve { ss: señal en estado estacionario, trans: señal de los primeros pulsos }.
     Las señales son justo después del pulso (TE = 0): el T2* del TE se aplica afuera. */
  function greSpoiled(T1, T2, TR, FA) {
    return memo(`g${T1}|${T2}|${TR}|${FA}`, () => {
      const NTR = 600, K = 160, NTRANS = 200;
      const fpr = new Float64Array(K), fpi = new Float64Array(K), fmr = new Float64Array(K), fmi = new Float64Array(K), zr = new Float64Array(K), zi = new Float64Array(K);
      const a = FA * Math.PI / 180, c2 = Math.cos(a / 2) ** 2, s2 = Math.sin(a / 2) ** 2, sa = Math.sin(a), ca = Math.cos(a), h = sa / 2;
      const E1 = Math.exp(-TR / T1), E2 = Math.exp(-TR / T2), dphi = 117 * Math.PI / 180;
      const trans = new Float64Array(NTRANS); let phi = 0, inc = 0, suma = 0, nsuma = 0;
      zr[0] = 1;
      for (let n = 0; n < NTR; n++) {
        const c = Math.cos(phi), s = Math.sin(phi), cc = Math.cos(2 * phi), ss = Math.sin(2 * phi);
        const kmax = Math.min(K, n + 1);
        for (let k = 0; k < kmax; k++) {
          const pr = fpr[k], pi = fpi[k], mr = fmr[k], mi = fmi[k], wr = zr[k], wi = zi[k];
          fpr[k] = c2 * pr + s2 * (cc * mr - ss * mi) + sa * (s * wr + c * wi);
          fpi[k] = c2 * pi + s2 * (cc * mi + ss * mr) + sa * (s * wi - c * wr);
          fmr[k] = s2 * (cc * pr + ss * pi) + c2 * mr + sa * (s * wr - c * wi);
          fmi[k] = s2 * (cc * pi - ss * pr) + c2 * mi + sa * (s * wi + c * wr);
          zr[k] = h * (-s * pr + c * pi) + h * (-s * mr - c * mi) + ca * wr;
          zi[k] = h * (-s * pi - c * pr) + h * (-s * mi + c * mr) + ca * wi;
        }
        const sig = Math.hypot(fpr[0], fpi[0]);
        if (n < NTRANS) trans[n] = sig;
        if (n >= NTR - 30) { suma += sig; nsuma++; }
        // relajación durante el TR
        for (let k = 0; k < kmax; k++) { fpr[k] *= E2; fpi[k] *= E2; fmr[k] *= E2; fmi[k] *= E2; zr[k] *= E1; zi[k] *= E1; }
        zr[0] += 1 - E1;
        // gradiente spoiler: cada estado se desfasa un orden más
        for (let k = K - 1; k > 0; k--) { fpr[k] = fpr[k - 1]; fpi[k] = fpi[k - 1]; }
        for (let k = 0; k < K - 1; k++) { fmr[k] = fmr[k + 1]; fmi[k] = fmi[k + 1]; }
        fmr[K - 1] = fmi[K - 1] = 0; fpr[0] = fmr[0]; fpi[0] = -fmi[0];
        inc += dphi; phi += inc;
      }
      return { ss: suma / nsuma, trans };
    });
  }

  /* ---------- bSSFP ----------
     Estado estacionario de Bloch (matriz 3×3) con fase de RF alternada 0-180°.
     beta = desfase acumulado en un TR por la inhomogeneidad (radianes). Señal a TE = TR/2. */
  function ssfp(T1, T2, TR, FA, beta) {
    const a = FA * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
    const th = beta + Math.PI, ct = Math.cos(th), st = Math.sin(th);
    const E1 = Math.exp(-TR / T1), E2 = Math.exp(-TR / T2);
    // A = E · Rz(th) · Rx(a)
    const R = [[ct, st * ca, st * sa], [-st, ct * ca, ct * sa], [0, -sa, ca]];
    const A = [[E2 * R[0][0], E2 * R[0][1], E2 * R[0][2]], [E2 * R[1][0], E2 * R[1][1], E2 * R[1][2]], [E1 * R[2][0], E1 * R[2][1], E1 * R[2][2]]];
    const M = [[1 - A[0][0], -A[0][1], -A[0][2]], [-A[1][0], 1 - A[1][1], -A[1][2]], [-A[2][0], -A[2][1], 1 - A[2][2]]];
    const b = [0, 0, 1 - E1];
    const det = (m) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
    const D = det(M), col = (j) => M.map((r, i) => r.map((v, k) => (k === j ? b[i] : v)));
    const mx = det(col(0)) / D, my = det(col(1)) / D, mz = det(col(2)) / D; // justo antes del pulso
    const px = mx, py = ca * my + sa * mz;                                   // justo después (Rx)
    return Math.hypot(px, py) * Math.exp(-TR / 2 / T2);
  }

  // Perfil de bSSFP tabulado en nb valores de beta entre −π y π (para pintar la imagen rápido)
  function ssfpPerfil(T1, T2, TR, FA, nb) {
    return memo(`s${T1}|${T2}|${TR}|${FA}|${nb}`, () => {
      const out = new Float64Array(nb);
      for (let i = 0; i < nb; i++) out[i] = ssfp(T1, T2, TR, FA, -Math.PI + 2 * Math.PI * (i + 0.5) / nb);
      return out;
    });
  }

  RM.epg = { trenTSE, greSpoiled, ssfp, ssfpPerfil };
})();
