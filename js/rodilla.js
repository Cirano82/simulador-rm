/* rodilla.js — fantoma sintético de rodilla sagital y cambio de anatomía (cerebro / rodilla).
   Pedido de Roman (05/12/2026): cada secuencia sobre la anatomía donde se usa (DP, STIR y saturación grasa en rodilla).
   - Esquema didáctico: formas y medidas aproximadas, no anatomía exacta. Anterior a la izquierda.
   - Valores de los tejidos: medidos donde hay fuente; donde no, "estimado" con una regla publicada (Roman eligió
     esa opción) o "sin fuente". Detalle en FUENTES.md. La grasa y el hueso son los mismos objetos de datos que el
     cerebro (GR y HU de tejidos.js): cualquier cambio de esos valores vale para las dos anatomías.
   - El cambio de anatomía reemplaza EN EL LUGAR el contenido de RM.TIS, RM.FR y RM.CAMPO (las pestañas guardan
     referencias a esos mismos arreglos). Índice 3 = grasa en las dos anatomías (lo usan el desplazamiento químico,
     la saturación grasa y el Dixon).
   - Pestañas que usan siempre el cerebro: Fundamentos, Artefactos, Evaluación, y en Técnicas la difusión y el TOF
     (para la rodilla no hay ADC con fuente y el TOF es del polígono de Willis). */
"use strict";
(() => {
  const { N, PX, DATOS, REF } = RM;
  const SF = null;

  // Referencias nuevas (número = el de FUENTES.md)
  Object.assign(REF, {
    HG03: { n: 21, txt: "Han, Gold y col., ISMRM 2003, resumen 0450 (rodilla in vivo, 1,5 y 3 T)", doi: null, url: "https://cds.ismrm.org/ismrm-2003/0450.pdf" },
    NB24: { n: 22, txt: "Cartílago de rodilla in vivo a 0,55 T, NMR Biomed 2024 (equipo de 1,5 T modificado a 0,55 T)", doi: "10.1002/nbm.5250" },
    MI19: { n: 23, txt: "Mittal y col., Pol J Radiol 2019 (menisco in vivo, 3 T)", doi: "10.5114/pjr.2019.91375" },
    MA19: { n: 24, txt: "Ma y col., Magn Reson Med 2019 (T1 de tendones y ligamentos in vivo, 3 T)", doi: "10.1002/mrm.27510" },
    WU20: { n: 25, txt: "Wu y col., NMR Biomed 2020 (T1 y T2* de la rodilla in vivo, 3 T)", doi: "10.1002/nbm.4214" },
    JO13: { n: 26, txt: "Jordan y col., Eur J Radiol 2013 (protocolo clínico de rodilla a 3 T: DP TSE con TR 3000, TE 29, ETL 6)", doi: "10.1016/j.ejrad.2011.09.021" },
    MP18: { n: 27, txt: "McPherson y col., BMC Musculoskelet Disord 2018 (ADC del músculo de la pierna in vivo, 20 sanos, 3 T: promedio 1,615 ×10⁻³ mm²/s)", doi: "10.1186/s12891-018-2361-7" },
  });
  // Estimaciones (cada una dice con qué regla se calculó; se muestran como "estimado")
  RM.EST = {
    estCW: "Estimado: a 0,55 T el T1 es en promedio 32 % más corto y el T2 26 % más largo que a 1,5 T (Campbell-Washburn 2019, promedio de otros tejidos)",
    estLiq: "Estimado: igual que a 1,5 T (el T1 y el T2 del agua libre casi no cambian con el campo; así se tomó también el LCR, Rooney 2007)",
    estMSK: "Estimado desde 3 T con el cociente 1,5 T / 3 T de músculo y cartílago de Han y Gold 2003 (T1 × 0,82; T2 × 1,13); a 0,55 T, además, la regla de Campbell-Washburn 2019",
    est3T: "Medido a 3 T (Wu 2020): a menor campo el T2* suele ser algo más largo",
    estT2s: "El T2 no está medido (es demasiado corto para las secuencias comunes): se usa el T2* medido a 3 T (Wu 2020); el T2 real es algo mayor",
  };

  // T1 y T2 en ms, pares [0,55 T, 1,5 T]; PD = agua visible relativa (SIN FUENTE salvo el líquido)
  Object.assign(DATOS, {
    MU:  { T1: [[768, "estCW"], [1130, "HG03"]], T2: [[44, "estCW"], [35, "HG03"]], T2s: [[31, "est3T"], [31, "est3T"]], PD: [.75, SF], ADC: [1.6, "MP18"] }, // ADC: casi no cambia con el campo
    CA:  { T1: [[528, "NB24"], [1060, "HG03"]], T2: [[54, "NB24"], [42, "HG03"]], T2s: [[32, "est3T"], [32, "est3T"]], PD: [.75, SF] },
    LIQ: { T1: [[2850, "estLiq"], [2850, "HG03"]], T2: [[1210, "estLiq"], [1210, "HG03"]], T2s: [[null, SF], [null, SF]], PD: [1.0, "agua"] },
    // Menisco a 3 T: T1 ≈ 803 y T2 ≈ 21,8 (Mittal 2019, promedio medial y lateral); T2* 9,0 (Wu 2020)
    ME:  { T1: [[449, "estMSK"], [660, "estMSK"]], T2: [[31, "estMSK"], [25, "estMSK"]], T2s: [[9, "est3T"], [9, "est3T"]], PD: [.5, SF] },
    // Tendón rotuliano a 3 T: T1 ≈ 642 (Wu 2020; Ma 2019 656); T2* 5,7 (Wu 2020)
    TE:  { T1: [[358, "estMSK"], [526, "estMSK"]], T2: [[6, "estT2s"], [6, "estT2s"]], T2s: [[6, "est3T"], [6, "est3T"]], PD: [.5, SF] },
  });

  const TIS_ROD = [
    { k: "MU",  name: "Músculo",               ff: 0,   c: "--s1" }, // 0
    { k: "CA",  name: "Cartílago",             ff: 0,   c: "--s2" }, // 1
    { k: "LIQ", name: "Líquido articular",     ff: 0,   c: "--s3" }, // 2
    { k: "GR",  name: "Grasa y médula",        ff: 0.9, c: "--s4" }, // 3  mismos datos que la grasa del cerebro
    { k: "HU",  name: "Hueso cortical",        ff: 0,   c: null   }, // 4
    { k: "ME",  name: "Menisco",               ff: 0,   c: "--s5" }, // 5
    { k: "TE",  name: "Tendones",              ff: 0,   c: "--s6" }, // 6
  ];

  /* ---------- geometría (mm; x hacia atrás, y hacia abajo; 0,0 = centro de la articulación) ---------- */
  /* Paso 15 (07/12/2026): formas más anatómicas, mismo corte parasagital (por los meniscos; los cruzados
     se ven en el corte del medio, por eso no están). Cambia solo la forma: cóndilo más grande atrás,
     metáfisis que se ensanchan, platillo con inclinación posterior, tuberosidad, cicatrices fisarias,
     rótula con polo inferior, músculos con su forma y tabiques en la grasa de Hoffa. Medidas esquemáticas. */
  const RCON = (X, Y) => 26 + 2.2 * Math.cos(Math.atan2(Y + 22, X));          // radio del cóndilo (más grande atrás)
  const rCon = (X, Y) => Math.hypot(X, Y + 22) * 26 / RCON(X, Y);               // radio "normalizado" a 26 mm
  const fémur = (X, Y) => (Y < -30 && Math.abs(X + 2) < 14 + 10 * Math.exp(-Math.max(0, -30 - Y) / 14)) || rCon(X, Y) < 26;
  const yP = (X, Y) => Y - 0.07 * X;                                            // platillo con inclinación posterior
  const tibia = (X, Y) => {
    const yp = yP(X, Y); if (yp < 10 || Y > 128) return false;
    const k = Math.exp(-Math.max(0, yp - 14) / 16), cx = 4 * (1 - k);
    return Math.abs(X - cx) < 14.5 + 15.5 * k || ((X + 19) / 5.5) ** 2 + ((Y - 34) / 9) ** 2 < 1;   // + tuberosidad
  };
  const rótula = (X, Y) => { const rx = 10 * (1 - 0.35 * Math.max(0, (Y + 38) / 21)); return ((X + 44) / rx) ** 2 + ((Y + 38) / 21) ** 2 < 1; };
  const hueso = (X, Y) => fémur(X, Y) || tibia(X, Y) || rótula(X, Y);
  const dSeg = (X, Y, ax, ay, bx, by) => {
    const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((X - ax) * dx + (Y - ay) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(X - ax - t * dx, Y - ay - t * dy);
  };
  const enElipse = (X, Y, cx, cy, rx, ry, rot = 0) => {
    const c = Math.cos(rot), s = Math.sin(rot), u = (X - cx) * c + (Y - cy) * s, v = -(X - cx) * s + (Y - cy) * c;
    return (u / rx) ** 2 + (v / ry) ** 2 < 1;
  };
  // textura (trabéculas, estrías, tabiques): planos.js, compartida con el coronal y el axial
  const { ruido, sstep, trab, estria, tabique } = RM.texRod;

  function tejido(X, Y, der = false) {
    const ant = -58 - 8 * Math.exp(-(((Y + 35) / 22) ** 2)) + 30 * sstep(25, 95, Y) + 0.7 * (ruido(0, Y, 14, 5) - 0.5);
    const post = 62 - 7 * Math.exp(-(((Y - 2) / 26) ** 2)) + 5 * Math.exp(-(((Y - 75) / 45) ** 2)) + 0.7 * (ruido(9, Y, 14, 6) - 0.5);
    if (X < ant || X > post) return -1;                                   // aire
    if (hueso(X, Y)) {                                                    // cortical (borde) o médula grasa
      const diaf = (fémur(X, Y) && Y < -55) || (tibia(X, Y) && Y > 60);
      const e = diaf ? 1.2 + 2.2 * sstep(55, 100, Math.abs(Y)) : 0.9;    // cortical fina en la epífisis, gruesa en la diáfisis
      if (!(hueso(X + e, Y) && hueso(X - e, Y) && hueso(X, Y + e) && hueso(X, Y - e))) return 4;
      if (tibia(X, Y) && Math.abs(yP(X, Y) - 24 - 1.5 * Math.sin(X / 5)) < 0.5) return 4;      // cicatriz fisaria tibial
      if (fémur(X, Y) && rCon(X, Y) > 14 && Math.abs(Y + 38 - 2 * Math.sin(X / 6)) < 0.5) return 4; // cicatriz fisaria femoral
      if (trab(X, Y, diaf ? 0.25 : 1)) return 4;                          // trabéculas
      return 3;
    }
    if (Y < -56 && Math.abs(X - (-42 + 0.08 * (Y + 59))) < 4) return 6;  // tendón del cuádriceps
    if (dSeg(X, Y, -46, -17, -23, 32) < 2.8) return 6;                     // tendón rotuliano (hasta la tuberosidad)
    const r = rCon(X, Y), ax = Math.abs(X), yp = yP(X, Y);
    if (r >= 26 && r < 28.6 && Y > -34) return 1;                          // cartílago femoral
    if (yp >= 7.4 && yp < 10 && ax < 29) return 1;                         // cartílago tibial
    const pe = ((X + 44) / 12.8) ** 2 + ((Y + 38) / 23.8) ** 2;
    if (pe < 1 && X > -44) return 1;                                       // cartílago rotuliano
    // meniscos: triángulos con la base afuera y el vértice hacia el centro (el cuerno posterior es más grande)
    if (ax >= 11 && ax <= 31 && yp < 7.4 && r >= 28.6 && yp > 7.4 - (X > 0 ? 7 : 5.5) * (ax - 11) / 20) return 5;
    if (der) {                                                             // derrame: el líquido distiende los recesos
      if (((X + 28) / 9) ** 2 + ((Y + 66) / 24) ** 2 < 1 && X > -37) return 2;            // receso suprarrotuliano
      if (r >= 28.6 && r < 35 && X > 10 && Y > -42 && Y < -4) return 2;                  // receso posterior
      if (pe < 1.7 && r < 34) return 2;                                                   // femoropatelar
    }
    if (r >= 28.6 && yp < 7.4 && ax < 11 && Y > -10) return 2;             // líquido entre las superficies
    if (pe < 1.35 && r < 32) return 2;                                     // líquido femoropatelar
    if (X >= -23 && X <= -20.5 && Y >= -80 && Y <= -44) return 2;          // receso suprarrotuliano
    if (r >= 28.6 && r < 30.5 && X > 15 && Y > -35 && Y < -10) return 2;   // receso posterior
    if (r >= 28.6 && r < 30.2 && X > 6 && Y > -30 && Y < 8) return 6;      // cápsula posterior
    const sub = X < ant + 5.5 + 1.5 * ruido(X, Y, 20, 7) || X > post - 6.5 - 1.5 * ruido(X, Y, 20, 8);
    if (sub) return tabique(X, Y) ? 6 : 3;                                 // grasa subcutánea con tabiques
    // músculos (cada vientre con su forma; entre ellos queda grasa)
    let m = -1, inc = 0;
    if (X < 0 && Y < -50 && X > -40 && !(X > -38 && X < -23.5 && Y > -66 + 0.6 * (X + 38))) { m = 0; inc = 0.12; }   // cuádriceps
    else if (enElipse(X, Y, 37, -82, 15, 52, 0.12) && Y < -22) { m = 0; inc = -0.1; }                                  // semimembranoso
    else if (enElipse(X, Y, 45, 62, 13.5, 66, -0.06) || dSeg(X, Y, 27, -30, 41, 2) < 5.5) { m = 0; inc = -0.15; }      // gemelo interno (nace del cóndilo)
    else if (enElipse(X, Y, 24, 102, 10, 48, 0.05) && X > 15) { m = 0; inc = 0.1; }                                     // sóleo
    else if (enElipse(X, Y, 15, 33, 6, 14, -0.9)) { m = 0; inc = 0.9; }                                                  // poplíteo
    if (m === 0) return estria(X, Y, inc) ? 3 : 0;
    if (dSeg(X, Y, 33, -24, 21, 17) < 1.8) return 6;                       // tendón del semimembranoso
    if (X > -40 && X < -12 && Y > -22 && Y < 9 && tabique(X * 1.6, Y)) return 6; // tabiques de Hoffa
    return 3;                                                              // grasa de Hoffa, poplítea y alrededores
  }
  const conDerrame = (der) => (x, y) => tejido((x - 128) * PX, (y - 128) * PX, der);
  const fracciones = (tAt, n = TIS_ROD.length) => {
    const FR = Array.from({ length: n }, () => new Float32Array(N * N));
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++)
      for (let sy = 0; sy < 3; sy++) for (let sx = 0; sx < 3; sx++) {
        const t = tAt(x + (sx + .5) / 3 - .5, y + (sy + .5) / 3 - .5);
        if (t >= 0) FR[t][y * N + x] += 1 / 9;
      }
    return FR;
  };
  const tissueAt = conDerrame(false);
  const FR_ROD = fracciones(tissueAt);
  let FR_DER = null; // con derrame articular (pedido de Roman): se calcula la primera vez que se usa
  // Inhomogeneidad (sintética): la rodilla queda fuera del centro del imán; sin aire cerca
  const CAMPO_ROD = new Float32Array(N * N);
  { let mx = 0;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const v = 0.6 * (x - 128) / 128 + 0.35 * ((y - 128) / 128) ** 2; CAMPO_ROD[y * N + x] = v; mx = Math.max(mx, Math.abs(v)); }
    for (let i = 0; i < N * N; i++) CAMPO_ROD[i] /= mx; }

  // Lo del cerebro, tal como lo dejaron tejidos.js y fantoma.js, más el músculo (temporales y cuello; paso 16).
  // El músculo usa los mismos datos que el de la rodilla (DATOS.MU, con sus fuentes).
  RM.TIS.push({ k: "MU", name: "Músculo", ff: 0, c: "--s5" });            // índice 5 en el cerebro
  const CER = { TIS: [...RM.TIS], FR: [...RM.FR], CAMPO: Float32Array.from(RM.CAMPO), tissueAt: RM.tissueAt };
  const ROD = { TIS: TIS_ROD, FR: FR_ROD, CAMPO: CAMPO_ROD, tissueAt };

  // setCampo recalcula también la anatomía que no está activa
  const setCampo0 = RM.setCampo;
  RM.setCampo = (b0) => {
    const activos = [...RM.TIS];
    RM.TIS.splice(0, RM.TIS.length, ...CER.TIS, ...TIS_ROD);
    setCampo0(b0);
    RM.TIS.splice(0, RM.TIS.length, ...activos);
  };
  RM.setCampo(RM.B0);

  /* ---------- planos (paso 16): la rodilla tiene sagital, coronal y axial; el cerebro, solo axial (paso 17, decisión de Roman) ---------- */
  RM.plano = { cerebro: "axial", rodilla: "sagital" };
  const NOMBRE_PLANO = { axial: "Axial", coronal: "Coronal", sagital: "Sagital" };
  // Largo del objeto en la dirección de fase (vertical), para el aliasing: si toca el borde, sigue más allá del FOV
  function largo(FR) {
    let y0 = -1, y1 = -1;
    for (let y = 0; y < N; y++) { let s = 0; for (const f of FR) for (let x = 0; x < N; x++) s += f[y * N + x]; if (s > 0.5) { if (y0 < 0) y0 = y; y1 = y; } }
    return y0 <= 0 || y1 >= N - 1 ? 240 : Math.round((y1 - y0 + 1) * PX);
  }
  const CACHE = {};
  function geometria(a, p, der) {
    const k = `${a}|${p}|${a === "rodilla" && der ? 1 : 0}`;
    if (CACHE[k]) return CACHE[k];
    let G;
    if (a === "cerebro" && p === "axial") G = { FR: CER.FR, CAMPO: CER.CAMPO, tAt: CER.tissueAt };
    else if (p === "sagital") { const t = conDerrame(der); G = { FR: der ? fracciones(t) : FR_ROD, CAMPO: CAMPO_ROD, tAt: t }; }
    else { const t = RM.PLANOS_EXTRA.rodilla[p](der); G = { FR: fracciones(t), CAMPO: CAMPO_ROD, tAt: t }; }
    G.largo = largo(G.FR);
    return (CACHE[k] = G);
  }

  RM.anat = "cerebro";
  const NOMBRE = { cerebro: "Cerebro", rodilla: "Rodilla" };
  RM.derrame = false;
  let clave = "cerebro|axial|0", soloAxial = false;
  RM.LARGO_ANAT = geometria("cerebro", "axial", false).largo;
  RM.planoActual = () => (RM.anat === "cerebro" ? "axial" : RM.plano[RM.anat]);
  // a = anatomía; forzar = rehacer aunque no cambie; axial = la pestaña o técnica usa siempre el cerebro axial
  function usar(a, forzar = false, axial = soloAxial) {
    soloAxial = axial;
    const p = a === "cerebro" ? "axial" : RM.plano[a], der = a === "rodilla" && RM.derrame;
    const k = `${a}|${p}|${der ? 1 : 0}`;
    if (k === clave && !forzar) { pintarBotones(); return false; }
    const A = a === "rodilla" ? ROD : CER, G = geometria(a, p, der);
    RM.TIS.splice(0, RM.TIS.length, ...A.TIS);
    RM.FR.splice(0, RM.FR.length, ...G.FR);
    RM.CAMPO.set(G.CAMPO);
    RM.tissueAt = G.tAt;
    RM.LARGO_ANAT = G.largo;
    RM.anat = a; clave = k;
    if (RM.olvidarK) RM.olvidarK();
    RM.estado.KIMG = null;
    pintarBotones();
    if (RM.pintarFuentes) RM.pintarFuentes();
    return true;
  }
  RM.usarAnatomia = usar;

  // Tejido por clave en la anatomía activa; "LCR" en la rodilla es el líquido articular; si no está, el del cerebro
  RM.tej = (k) => RM.TIS.find((t) => t.k === k) || (RM.anat === "rodilla" && k === "LCR" && RM.TIS.find((t) => t.k === "LIQ")) || CER.TIS.find((t) => t.k === k);
  RM.tejCerebro = (k) => CER.TIS.find((t) => t.k === k); // Fundamentos y las correcciones usan siempre el cerebro
  RM.nombreLiquido =() => (RM.anat === "rodilla" ? "el líquido articular" : "el LCR");

  /* ---------- qué anatomía usa cada pestaña y cada técnica ---------- */
  const SOLO_CEREBRO = ["fundamentos", "artefactos", "evaluacion"];
  RM.anatRuta = (ruta) => {
    const f = SOLO_CEREBRO.includes(ruta) || (ruta === "tecnicas" && RM.tecnicas && ["dwi", "tof", "cprm"].includes(RM.tecnicas.actual()));
    usar(f ? "cerebro" : RM.anat, false, f);
  };
  // la colangio usa su propio fantoma 3D de abdomen (colangio.js): se bloquean los botones de anatomía
  RM.anatTec = (k) => { const f = k === "dwi" || k === "tof" || k === "cprm"; usar(f ? "cerebro" : RM.anat, false, f); };
  const abdomen = () => RM.estado.ruta === "tecnicas" && RM.tecnicas && RM.tecnicas.actual() === "cprm";

  // Al elegir una ponderación o una técnica, se pasa a la anatomía donde se usa (fuentes en USOS-CLINICOS.md)
  const DONDE_PRESET = { DP: "rodilla", STIR: "rodilla", FLAIR: "cerebro" };
  const DONDE_TEC = { fs: "rodilla", dixon: "rodilla" };
  // Durante un desafío de la evaluación o un ejercicio guiado la anatomía queda fija (la corrección usa el cerebro)
  function fija() { return document.body.classList.contains("ev-desafio"); }
  document.addEventListener("click", (e) => {
    if (RM.estado.ruta === "evaluacion" || fija()) return;
    const p = e.target.closest("#presets button"), t = e.target.closest("#tecs button");
    if (p && DONDE_PRESET[p.textContent.trim()]) usar(DONDE_PRESET[p.textContent.trim()]);
    if (t && DONDE_TEC[t.dataset.k]) usar(DONDE_TEC[t.dataset.k]);
  }, true);

  // Botones del encabezado
  const seg = document.getElementById("anatSeg");
  function pintarBotones() {
    if (!seg) return;
    const f = soloAxial, bD = document.getElementById("btnDerrame");
    if (bD) { bD.hidden = RM.anat !== "rodilla"; bD.setAttribute("aria-pressed", RM.derrame); bD.disabled = f; }
    const nota = document.getElementById("anatNota");
    if (nota) { nota.hidden = !f; nota.textContent = abdomen() ? "Esta técnica usa su propio fantoma (abdomen)" : RM.estado.ruta === "tecnicas" ? "Esta técnica usa el cerebro" : "Esta pestaña usa el cerebro"; }
    seg.querySelectorAll("button").forEach((b) => {
      b.setAttribute("aria-pressed", b.dataset.a === RM.anat);
      b.disabled = fija() || (f && (b.dataset.a !== "cerebro" || abdomen()));
      b.title = fija() ? "Durante el desafío la anatomía no se cambia" : b.disabled ? "Esta pestaña (o técnica) usa siempre el cerebro" : "";
    });
    const sp = document.getElementById("planoSeg"), pa = RM.planoActual();
    if (sp) { sp.hidden = RM.anat !== "rodilla"; sp.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.p === pa)); }
    const d = document.getElementById("descFantoma");
    const ORI = { axial: RM.anat === "rodilla" ? "anterior arriba, lateral a la izquierda" : "anterior arriba",
      coronal: RM.anat === "rodilla" ? "lateral a la izquierda" : "craneal arriba", sagital: "anterior a la izquierda" };
    if (d) d.textContent = abdomen() ? "Fantoma sintético 3D de vía biliar y abdomen superior (esquema; vista coronal, derecha del paciente a la izquierda)" : RM.anat === "rodilla" ? `Fantoma sintético dibujado de rodilla ${pa} (esquema, ${ORI[pa]})` : "Fantoma digital de cerebro axial (BrainWeb, a nivel de los ganglios de la base)";
  }
  const segP = document.getElementById("planoSeg");
  if (segP) segP.onclick = (e) => {
    const b = e.target.closest("button"); if (!b || b.disabled) return;
    RM.plano[RM.anat] = b.dataset.p;
    if (!usar(RM.anat)) return;
    RM.actualizarImagen(); dispatchEvent(new HashChangeEvent("hashchange"));
  };
  if (seg) seg.onclick = (e) => {
    const b = e.target.closest("button"); if (!b || b.disabled || (fija() && b.id !== "btnDerrame")) return;
    if (b.id === "btnDerrame") { RM.derrame = !RM.derrame; usar("rodilla", true); }
    else if (!usar(b.dataset.a)) return;
    RM.actualizarImagen(); dispatchEvent(new HashChangeEvent("hashchange"));
  };
  RM.NOMBRE_ANAT = NOMBRE;
  RM.NOMBRE_PLANO = NOMBRE_PLANO;
})();
