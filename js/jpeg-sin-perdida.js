/* jpeg-sin-perdida.js — decodificador JPEG Lossless (proceso 14, ITU-T T.81 anexo H), sin librerías.
   Es la compresión que usa el PACS al exportar DICOM (sintaxis 1.2.840.10008.1.2.4.70 y .57).
   Solo escala de grises (un componente), 2 a 16 bits, predictores 1 a 7, transformación de punto e
   intervalos de reinicio. Devuelve los valores enteros sin signo (el DICOM decide si son con signo). */
"use strict";
(() => {
  function decodificar(u8) {
    let p = 0;
    const u16 = () => { const v = (u8[p] << 8) | u8[p + 1]; p += 2; return v; };
    if (u16() !== 0xFFD8) throw new Error("jpeg");
    let prec = 0, alto = 0, ancho = 0, ri = 0, comps = 0;
    const tablas = [];
    for (;;) {
      while (p < u8.length && u8[p] !== 0xFF) p++;
      while (u8[p] === 0xFF) p++; // relleno
      if (p >= u8.length) throw new Error("jpeg");
      const m = 0xFF00 | u8[p++];
      if (m === 0xFFD9) throw new Error("jpeg");
      const largo = u16(), finSeg = p + largo - 2;
      if (m === 0xFFC3) { prec = u8[p]; alto = (u8[p + 1] << 8) | u8[p + 2]; ancho = (u8[p + 3] << 8) | u8[p + 4]; comps = u8[p + 5]; }
      else if (m >= 0xFFC0 && m <= 0xFFCF && m !== 0xFFC4 && m !== 0xFFC8 && m !== 0xFFCC) throw new Error("jpeg-no-sin-perdida");
      else if (m === 0xFFC4) {
        let q = p;
        while (q < finSeg) {
          const th = u8[q] & 15, cuenta = u8.subarray(q + 1, q + 17); q += 17;
          // Tabla canónica: código máximo y posición del primer símbolo por largo
          const maxc = new Int32Array(18).fill(-1), valp = new Int32Array(17), minc = new Int32Array(17), simb = [];
          let cod = 0, k = 0;
          for (let l = 1; l <= 16; l++) {
            valp[l] = k; minc[l] = cod;
            for (let i = 0; i < cuenta[l - 1]; i++) { simb.push(u8[q++]); cod++; k++; }
            maxc[l] = cuenta[l - 1] ? cod - 1 : -1; cod <<= 1;
          }
          tablas[th] = { maxc, valp, minc, simb };
        }
      } else if (m === 0xFFDD) ri = (u8[p] << 8) | u8[p + 1];
      else if (m === 0xFFDA) {
        if (comps !== 1 || u8[p] !== 1) throw new Error("jpeg-color");
        const td = u8[p + 2] >> 4, pred = u8[p + 3], pt = u8[p + 5] & 15; // Ss = predictor, Al = transformación de punto
        p = finSeg;
        return { ancho, alto, prec, datos: escanear(u8, p, ancho, alto, prec, pred, pt, ri, tablas[td]) };
      }
      p = finSeg;
    }
  }

  function escanear(u8, p, ancho, alto, prec, pred, pt, ri, H) {
    if (!H) throw new Error("jpeg");
    const out = new Uint16Array(ancho * alto), mascara = 0xFFFF, n = u8.length;
    let buf = 0, nb = 0, marca = false;
    const bit = () => {
      if (nb === 0) {
        let b = 0;
        if (!marca && p < n) {
          b = u8[p++];
          if (b === 0xFF) { const s = u8[p]; if (s === 0) p++; else { marca = true; p--; b = 0; } }
        }
        buf = b; nb = 8;
      }
      nb--; return (buf >> nb) & 1;
    };
    const decHuff = () => {
      let cod = bit(), l = 1;
      while (l <= 16 && cod > H.maxc[l]) { cod = (cod << 1) | bit(); l++; }
      if (l > 16) return 0;
      return H.simb[H.valp[l] + cod - H.minc[l]];
    };
    const recibir = (s) => { let v = 0; for (let i = 0; i < s; i++) v = (v << 1) | bit(); return v; };
    // Reinicio: se alinea al byte y se saltea el marcador RSTn
    const reiniciar = () => {
      nb = 0; marca = false;
      while (p < n - 1 && !(u8[p] === 0xFF && u8[p + 1] >= 0xD0 && u8[p + 1] <= 0xD7)) p++;
      p += 2;
    };
    const inicial = 1 << (prec - pt - 1);
    // T.81 H.1.2.1: el primer píxel de la imagen y el de cada intervalo de reinicio usan 2^(P−Pt−1);
    // el resto de esa primera línea usa el de la izquierda (Ra); el primer píxel de las demás líneas, el de arriba (Rb).
    let cuenta = 0, filaIni = 0;
    for (let y = 0; y < alto; y++) {
      for (let x = 0; x < ancho; x++) {
        let primero = y === 0 && x === 0;
        if (ri && cuenta === ri) { reiniciar(); cuenta = 0; filaIni = y; primero = true; }
        const i = y * ancho + x;
        let pr;
        if (primero) pr = inicial;
        else if (y === filaIni) pr = out[i - 1];
        else if (x === 0) pr = out[i - ancho];
        else {
          const a = out[i - 1], b = out[i - ancho], c = out[i - ancho - 1];
          pr = pred === 1 ? a : pred === 2 ? b : pred === 3 ? c : pred === 4 ? a + b - c : pred === 5 ? a + ((b - c) >> 1) : pred === 6 ? b + ((a - c) >> 1) : (a + b) >> 1;
        }
        const s = decHuff();
        let d = 0;
        if (s === 16) d = 32768;
        else if (s) { d = recibir(s); if (d < 1 << (s - 1)) d -= (1 << s) - 1; }
        out[i] = (pr + d) & mascara;
        cuenta++;
      }
    }
    if (pt) for (let i = 0; i < out.length; i++) out[i] = (out[i] << pt) & mascara;
    return out;
  }

  RM.jpegSinPerdida = decodificar;
})();
