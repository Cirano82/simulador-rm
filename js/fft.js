/* fft.js — FFT 2D radix-2 propia (sin librerías) y utilidades de espacio k. */
"use strict";
(() => {
  const N = RM.N;
  const rev = new Uint16Array(N);
  for (let i = 0; i < N; i++) { let r = 0, x = i; for (let b = 0; b < 8; b++) { r = (r << 1) | (x & 1); x >>= 1; } rev[i] = r; }
  const cs = new Float64Array(N / 2), sn = new Float64Array(N / 2);
  for (let i = 0; i < N / 2; i++) { cs[i] = Math.cos(2 * Math.PI * i / N); sn[i] = Math.sin(2 * Math.PI * i / N); }

  function fft1(re, im, inv) {
    for (let i = 0; i < N; i++) { const j = rev[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (let size = 2; size <= N; size <<= 1) {
      const half = size >> 1, step = N / size;
      for (let i = 0; i < N; i += size) for (let j = 0; j < half; j++) {
        const k = j * step, wr = cs[k], wi = inv ? sn[k] : -sn[k];
        const a = i + j, b = a + half, tr = re[b] * wr - im[b] * wi, ti = re[b] * wi + im[b] * wr;
        re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
      }
    }
  }

  const tr = new Float64Array(N), ti = new Float64Array(N);
  // FFT 2D en el lugar; inv = true para la inversa
  function fft2(re, im, inv) {
    for (let y = 0; y < N; y++) { const o = y * N; for (let x = 0; x < N; x++) { tr[x] = re[o + x]; ti[x] = im[o + x]; } fft1(tr, ti, inv); for (let x = 0; x < N; x++) { re[o + x] = tr[x]; im[o + x] = ti[x]; } }
    for (let x = 0; x < N; x++) { for (let y = 0; y < N; y++) { tr[y] = re[y * N + x]; ti[y] = im[y * N + x]; } fft1(tr, ti, inv); for (let y = 0; y < N; y++) { re[y * N + x] = tr[y]; im[y * N + x] = ti[y]; } }
    if (inv) { const s = 1 / (N * N); for (let i = 0; i < N * N; i++) { re[i] *= s; im[i] *= s; } }
  }

  RM.fft2 = fft2;
  // Índice de FFT → frecuencia centrada (−N/2 … N/2−1)
  RM.kf = (i) => (i < N / 2 ? i : i - N);
  // Imagen → espacio k
  RM.toK = (img) => { const re = Float64Array.from(img), im = new Float64Array(N * N); fft2(re, im, false); return { re, im }; };
  // Espacio k → imagen; keep(fx, fy, y) da el peso de cada punto (0 = no adquirido)
  RM.fromK = (K, keep) => {
    const re = Float64Array.from(K.re), im = Float64Array.from(K.im);
    if (keep) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; const w = keep(RM.kf(x), RM.kf(y), y); if (w !== 1) { re[i] *= w; im[i] *= w; } }
    fft2(re, im, true); return { re, im };
  };
  // Magnitud de una imagen compleja
  RM.mag = (Z) => { const o = new Float32Array(N * N); for (let i = 0; i < N * N; i++) o[i] = Math.hypot(Z.re[i], Z.im[i]); return o; };
})();
