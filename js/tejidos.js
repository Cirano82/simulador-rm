/* tejidos.js — parámetros de los tejidos según el campo (0,55 o 1,5 T; el de 1 T se sacó el 05/12/2026), con su fuente.
   Criterio (pedido por Roman): mediciones humanas in vivo publicadas. Detalle y referencias en FUENTES.md.
   Cada valor es [valor, fuente]; fuente null = SIN FUENTE (valor anterior que queda solo hasta conseguirla,
   y se marca en la interfaz). Los pares por campo son [a 0,55 T, a 1,5 T].
   - porCampo() todavía sabe interpolar a un campo intermedio (ley de potencia, como Rooney 2007), pero
     hoy la interfaz solo ofrece 0,55 y 1,5 T, así que nunca se usa.
   - T2*: medido donde hay fuente; si no, 0,6 × T2 (aproximación SIN FUENTE).
   El orden importa: el fantoma (fantoma.js) usa el índice de cada tejido.
   c = color de la barra/curva (variable del CSS); null = no se muestra en las barras.
   La lesión se sacó (05/12/2026): no tenía valores publicados. */
"use strict";
(() => {
  // Referencias (número = el de FUENTES.md)
  const REF = {
    CW19: { n: 1, txt: "Campbell-Washburn y col., Radiology 2019 (in vivo, 0,55 T; T2 a 1,5 T: punto medio del rango de la tabla 1)", doi: "10.1148/radiol.2019190452" },
    RO07: { n: 2, txt: "Rooney y col., Magn Reson Med 2007 (in vivo, 0,2 a 7 T)", doi: "10.1002/mrm.21122" },
    WR08: { n: 3, txt: "Wright y col., MAGMA 2008 (in vivo, 1,5 T)", doi: "10.1007/s10334-008-0104-8" },
    WH97: { n: 6, txt: "Whittall y col., Magn Reson Med 1997 (contenido de agua in vivo, 1,5 T)", doi: "10.1002/mrm.1910370107" },
    HE02: { n: 8, txt: "Helenius y col., AJNR 2002 (ADC in vivo, 1,5 T, 80 sanos)", doi: null },
  };
  RM.REF = REF;

  const SF = null; // sin fuente
  // T2 a 1,5 T de SB, SG, GR y SANGRE: punto medio del rango bibliográfico de la tabla 1 de CW19 (54–96, 93–109, 53–84, 254–290 ms); 07/12/2026, auditoría #8.
  // T1 y T2 en ms; T2s = T2* (null en el valor = se usa 0,6 × T2); PD = contenido de agua relativo; ADC en ×10⁻³ mm²/s
  const DATOS = {
    SB:  { T1: [[493, "CW19"], [646, "WR08"]], T2: [[89, "CW19"], [75, "CW19"]], T2s: [[72, "CW19"], [null, SF]], PD: [.71, "WH97"], ADC: [.70, "HE02"] },
    SG:  { T1: [[717, "CW19"], [1197, "WR08"]], T2: [[112, "CW19"], [101, "CW19"]], T2s: [[86, "CW19"], [null, SF]], PD: [.83, "WH97"], ADC: [.89, "HE02"] },
    LCR: { T1: [[4300, "RO07"], [4300, "RO07"]], T2: [[1800, SF], [1800, SF]], T2s: [[null, SF], [null, SF]], PD: [1.0, "agua"], ADC: [3.0, SF] },
    GR:  { T1: [[187, "CW19"], [260, SF]], T2: [[93, "CW19"], [69, "CW19"]], T2s: [[null, SF], [null, SF]], PD: [.90, SF], ADC: [.02, SF] },
    HU:  { T1: [[300, SF], [400, SF]], T2: [[5, SF], [5, SF]], T2s: [[null, SF], [null, SF]], PD: [.03, SF], ADC: [.30, SF] },
    SANGRE: { T1: [[1122, "CW19"], [1550, "RO07"]], T2: [[263, "CW19"], [272, "CW19"]], T2s: [[null, SF], [null, SF]], PD: [.95, SF] },
  };
  RM.DATOS = DATOS;

  RM.TIS = [
    { k: "SB",  name: "Sust. blanca", ff: 0,   c: "--s1" }, // 0
    { k: "SG",  name: "Sust. gris",   ff: 0,   c: "--s2" }, // 1
    { k: "LCR", name: "LCR",          ff: 0,   c: "--s3" }, // 2
    { k: "GR",  name: "Grasa",        ff: 0.9, c: "--s4" }, // 3  ff: fracción de grasa (Dixon y sat. grasa), SIN FUENTE
    { k: "HU",  name: "Hueso",        ff: 0,   c: null   }, // 4
  ];
  RM.SANGRE = { k: "SANGRE", name: "Sangre arterial" }; // para la angio TOF

  // Gradientes típicos de un equipo de cada campo: SIN FUENTE (dependen del modelo; ver FUENTES.md)
  const GRADIENTES = { 0.55: { Gmax: 26, Smax: 45 }, 1: { Gmax: 33, Smax: 100 }, 1.5: { Gmax: 45, Smax: 200 } };

  RM.CAMPOS = [0.55, 1, 1.5];
  RM.EQUIPO = { Gmax: 0, Smax: 0 }; // mT/m y T/m/s (se completa al elegir el campo)

  // Diferencia de frecuencia agua-grasa (Hz) a un campo dado: 3,4 ppm × 42,58 MHz/T × B0
  RM.hzGrasa = (b0 = RM.B0) => 3.4 * 42.58 * b0;

  // Valor de un par [0,55 T, 1,5 T] al campo b0 → { v, f } (f = fuente; "interp" solo para un campo intermedio, hoy sin uso)
  function porCampo([[a, fa], [b, fb]], b0) {
    if (b0 === 0.55) return { v: a, f: fa };
    if (b0 === 1.5) return { v: b, f: fb };
    if (a == null || b == null) return { v: null, f: SF };
    const k = Math.log(b0 / 0.55) / Math.log(1.5 / 0.55);
    return { v: Math.round(a * (b / a) ** k), f: fa && fb ? "interp" : SF };
  }

  // Cambia el campo: recalcula T1, T2, T2*, PD y ADC de todos los tejidos y de la sangre, y los gradientes.
  // t.fuente guarda de dónde sale cada valor (para el cuadro de fuentes de la interfaz).
  RM.setCampo = (b0) => {
    RM.B0 = b0;
    for (const t of [...RM.TIS, RM.SANGRE]) {
      const d = DATOS[t.k], T1 = porCampo(d.T1, b0), T2 = porCampo(d.T2, b0), T2s = porCampo(d.T2s, b0);
      t.T1 = T1.v; t.T2 = T2.v; t.PD = d.PD[0];
      t.T2s = T2s.v ?? Math.round(0.6 * T2.v);
      if (d.ADC) t.ADC = d.ADC[0];
      t.fuente = { T1: T1.f, T2: T2.f, T2s: T2s.v == null ? SF : T2s.f, PD: d.PD[1], ADC: d.ADC ? d.ADC[1] : undefined };
    }
    Object.assign(RM.EQUIPO, GRADIENTES[b0]);
  };
  RM.setCampo(1.5); // arranca en 1,5 T
})();
