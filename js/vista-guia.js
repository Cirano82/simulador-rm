/* vista-guia.js — pestaña 6: Guía de secuencias (idea 1 de IDEAS.md, 12/12/2026).
   Una ficha por secuencia: qué muestra bien, qué se le escapa, con qué se complementa, notas por zona
   y (solo Avanzado) por qué se ve así. El botón "Verlo en el simulador" lleva a la pestaña 1 o 5 con la secuencia cargada.
   Los textos y las referencias son los de GUIA-SECUENCIAS.md, aprobados por Roman: si se cambia uno acá, cambiarlo también ahí.
   "Física de la secuencia" = explicación de definición, sin números, que no necesita cita. */
"use strict";
(() => {
  const { $ } = RM;
  const FIS = "física de la secuencia";

  const REF = {
    1: "Radiopaedia. MRI sequences (basic).",
    2: "Radiopaedia. T1 weighted image.",
    3: "Radiopaedia. Fluid attenuated inversion recovery.",
    4: "Del Grande F y col. Fat-suppression techniques for 3-T MR imaging of the musculoskeletal system. Radiographics 2014;34:217-233.",
    5: "Chavhan GB y col. Steady-state MR imaging sequences: physics, classification, and clinical applications. Radiographics 2008;28:1147-1160.",
    6: "Chavhan GB y col. Principles, techniques, and applications of T2*-based MR imaging and its special applications. Radiographics 2009;29:1433-1449.",
    7: "Radiopaedia. Diffusion-weighted imaging.",
    8: "Radiopaedia. In-phase and out-of-phase sequences.",
    9: "Rutman AM y col. Incidental vascular findings on brain magnetic resonance angiography. Br J Radiol 2023;96:20220135.",
    10: "Villari E y col. Bone marrow edema of the knee: a narrative review. Arch Orthop Trauma Surg 2024;144:2305-2316.",
    11: "Magee T, Williams D. 3.0-T MRI of meniscal tears. AJR 2006;187:371-375.",
    12: "Halefoglu AM, Yousem DM. Susceptibility weighted imaging: clinical applications and future directions. World J Radiol 2018;10:30-45.",
    13: "Drake-Pérez M y col. Clinical applications of diffusion weighted imaging in neuroradiology. Insights Imaging 2018;9:535-547.",
    14: "Griffin N y col. Magnetic resonance cholangiopancreatography: the ABC of MRCP. Insights Imaging 2012;3:11-21.",
    15: "Nitz WR. Fast and ultrafast non-echo-planar MR imaging techniques. Eur Radiol 2002;12:2866-2882.",
    16: "Sugahara T y col. Comparison of HASTE and segmented-HASTE sequences with a T2-weighted fast spin-echo sequence in the screening evaluation of the brain. AJR 1997;169:1401-1410.",
    17: "Tsui YK y col. Susceptibility-weighted imaging for differential diagnosis of cerebral vascular pathology: a pictorial review. J Neurol Sci 2009;287:7-16.",
    18: "Kurz FT y col. Principles and applications of susceptibility weighted imaging. Radiologe 2016;56:124-136.",
    19: "Hsu CC y col. Susceptibility-weighted imaging of glioma: update on current imaging status and future directions. J Neuroimaging 2016;26:383-390.",
    20: "Tang Y y col. Ultrafast T2-weighted imaging of the abdomen and pelvis: use of single shot fast spin-echo imaging. J Magn Reson Imaging 1998;8:384-390.",
  };

  // grupo: 1 = se prueba en la pestaña 1; 5 = en la pestaña 5; 0 = solo lectura
  // ver: preset (botón de "Ponderaciones típicas"), seq (botón de "Secuencia") o tec (botón de técnica, con modo de la colangio)
  const FICHAS = [
    { k: "t1", n: "T1", tit: "T1 (spin eco / TSE)", g: 1,
      muestra: "la anatomía; la grasa se ve brillante. Con gadolinio, lo que capta (tumores, inflamación, infección) se pone brillante. [1] [2]",
      escapa: `el líquido y el edema quedan oscuros (${FIS}), así que una lesión con edema se nota poco. En la rodilla, el edema de la médula ósea queda gris oscuro (señal intermedia o baja) dentro de la médula grasa brillante. [10]`,
      comp: "T2 o FLAIR para el edema; en la rodilla, DP con saturación grasa o STIR para la médula ósea. [1] [10]",
      zona: [["En cerebro", "anatomía y estudio con contraste. [1] [2]"], ["En rodilla", "anatomía de la médula ósea; el edema se busca en las secuencias con saturación grasa. [10]"]],
      porque: `TR corto y TE corto. Con TR corto, los tejidos de T1 corto (grasa) recuperan más magnetización entre pulsos y dan más señal; con TE corto, el T2 casi no pesa. El gadolinio acorta el T1 del agua que lo rodea. (${FIS})`,
      ver: { tipo: "preset", v: "T1", anat: "cerebro" } },
    { k: "t2", n: "T2", tit: "T2 (TSE)", g: 1,
      muestra: "el líquido brillante. Con saturación grasa, el edema de los tejidos blandos. [1]",
      escapa: "en cerebro, una lesión pegada al LCR se confunde con él porque los dos son brillantes. [1] [3]",
      comp: "FLAIR (apaga el LCR); T1 para la anatomía. [1] [3]",
      zona: [["En cerebro", "líquido y edema; para lesiones junto a los ventrículos se agrega FLAIR. [1] [3]"], ["En rodilla", "con saturación grasa, edema (ver DP con sat. grasa y STIR). [1] [10]"]],
      porque: `TR largo (casi no pesa el T1) y TE largo: al leer, los tejidos de T2 largo (líquido) todavía conservan señal y los de T2 corto ya la perdieron. (${FIS})`,
      ver: { tipo: "preset", v: "T2", anat: "cerebro" } },
    { k: "dp", n: "DP", tit: "DP (densidad protónica)", g: 1,
      muestra: "el contraste entre líquido, cartílago hialino y fibrocartílago: por eso se usa en articulaciones. [1]",
      escapa: "sin saturación grasa, el edema de la médula ósea se pierde en la grasa brillante. [10]",
      comp: "DP con saturación grasa o STIR para el edema óseo, en los tres planos. [10]",
      zona: [["En rodilla", "es la base del estudio; meniscos en sagital DP. [1] [11]"]],
      porque: `TR largo y TE corto: se apagan los efectos de T1 y de T2 y queda, sobre todo, cuántos protones hay. (${FIS})`,
      ver: { tipo: "preset", v: "DP", anat: "rodilla" } },
    { k: "flair", n: "FLAIR", tit: "FLAIR", g: 1,
      muestra: "el edema del parénquima con el LCR oscuro; lesiones periventriculares y periféricas (esclerosis múltiple); con contraste, meningitis y enfermedad leptomeníngea. [1] [3]",
      escapa: "el ACV en las primeras horas: el FLAIR se altera recién entre 1 y 4 horas después; la difusión lo muestra en minutos. [13]",
      comp: "difusión en la sospecha de ACV (si la difusión es positiva y el FLAIR todavía normal, el ACV es reciente). [13]",
      zona: [["En cerebro", "secuencia de base para la sustancia blanca. [3]"]],
      porque: `inversión con un TI que pasa justo cuando la magnetización del LCR cruza por cero; el resto de la imagen es un T2. (${FIS})`,
      ver: { tipo: "preset", v: "FLAIR", anat: "cerebro" } },
    { k: "stir", n: "STIR", tit: "STIR", g: 1,
      muestra: "el edema; anula la grasa aunque haya metal, el campo sea poco homogéneo, el FOV sea grande o la zona esté lejos del centro. [4] [1]",
      escapa: `no sirve después del gadolinio: anula todo lo que tenga T1 corto, también lo que realza. [4] Tiene menos señal que un T2 con sat. grasa (${FIS}: la inversión resta magnetización a todos los tejidos).`,
      comp: "saturación grasa espectral o Dixon para el T1 con contraste. [4] [8]",
      zona: [["En rodilla", "edema de la médula ósea (o DP con sat. grasa). [10]"]],
      porque: `inversión con un TI corto que pasa cuando la magnetización de la grasa cruza por cero. Anula por T1, no por frecuencia: por eso no le importa el campo. (${FIS})`,
      ver: { tipo: "preset", v: "STIR", anat: "rodilla" } },
    { k: "t1gre", n: "T1 GRE", tit: "T1 GRE (gradiente eco spoiled)", g: 1,
      muestra: "un T1 rápido; se usa después del gadolinio. [2]",
      escapa: "es sensible a las diferencias de campo (cerca de aire o metal pierde señal), porque no tiene pulso de 180°. [6]",
      comp: "saturación grasa para que se note el realce. [4]",
      porque: `TR muy corto y ángulo moderado; el spoiling borra la magnetización transversal que queda, así que el contraste depende del T1. (${FIS})`,
      ver: { tipo: "preset", v: "T1 GRE", anat: "cerebro" } },
    { k: "gre", n: "GRE T2*", tit: "GRE T2* (gradiente eco «para sangre»)", g: 1,
      muestra: "hemorragia, microsangrados, cavernomas, lesión axonal difusa, calcio y hierro (se ven negros). [6]",
      escapa: "con la magnitud sola no se distingue sangre de calcio. Para restos de sangre y calcio, la SWI detecta más. [12] [18]",
      comp: "SWI (usa también la fase). [6] [12]",
      zona: [["En cerebro", "sangrado y calcio. [6]"]],
      porque: "sin 180°, el desfase por las diferencias de campo dentro del vóxel no se recupera (T2*). Se pesa en T2* con ángulo bajo, TE largo y TR largo. [6]",
      ver: { tipo: "seq", v: "GRE", anat: "cerebro", consigna: "Al llegar, subí el TE y bajá el ángulo: así se pesa en T2* (no hay un protocolo con fuente para fijar los valores). [6]" } },
    { k: "bssfp", n: "bSSFP", tit: "bSSFP / GRE balanceado", g: 1, avz: true,
      muestra: "estándar para la función cardíaca (cine); también estudios fetales y de abdomen. Rápida, con buena señal. [5]",
      escapa: `donde el campo no es homogéneo aparecen bandas oscuras (${FIS}; el simulador las muestra).`,
      comp: "según el estudio; en cerebro y rodilla no es secuencia de base.",
      porque: "todos los gradientes balanceados y TR muy corto: la magnetización transversal se recicla y el contraste depende de T2/T1 (líquido y grasa brillantes). [5]",
      ver: { tipo: "preset", v: "bSSFP", anat: "cerebro" } },
    { k: "dwi", n: "Difusión", tit: "Difusión (DWI y mapa ADC)", g: 5,
      muestra: "el ACV isquémico agudo, desde los primeros minutos; es la secuencia más sensible para el ACV. También tumores muy celulares (linfoma, meduloblastoma) y abscesos (pus). [7] [13]",
      escapa: ["brillar en la DWI no siempre es restricción: un T2 muy largo también brilla («T2 shine-through»); hay que mirar el ADC. [13]",
        "falsos negativos, más frecuentes en ACV de la circulación posterior. [13]",
        "cerca de aire y hueso (base de cráneo) la EPI se deforma y deja artefactos. [13]"],
      comp: "mapa ADC (siempre), FLAIR (para fechar el ACV) y T2* (coágulo, sangrado). [13]",
      zona: [["En cerebro", "ACV, tumores, infección. [13]"]],
      porque: "dos lóbulos de gradiente: el agua quieta recupera la fase y conserva señal; la que se mueve no. Se lee con EPI porque es rápida y poco sensible al movimiento, a cambio de deformarse donde cambia el campo. [13]",
      ver: { tipo: "tec", v: "dwi" }, real: true },
    { k: "fs", n: "Sat. grasa", tit: "Saturación grasa espectral", g: 5,
      muestra: "T1 con contraste y artrografía: el realce se separa de la grasa. Mejora la visibilidad de las lesiones de la médula ósea. [4]",
      escapa: "falla donde el campo no es homogéneo (metal, bordes, FOV grande): la grasa queda sin suprimir. [4]",
      comp: "STIR o Dixon cuando hay metal o el campo no es parejo. [4] [8]",
      zona: [["En rodilla", "DP con sat. grasa para edema óseo y articulación. [10]"]],
      porque: "un pulso que excita solo la frecuencia de la grasa y la satura antes de cada excitación. Agua y grasa están separadas 3,4 ppm; si el campo local corre la grasa fuera del pulso, no se suprime. A menor campo, menos hertz de separación. [4]",
      ver: { tipo: "tec", v: "fs" }, real: true },
    { k: "dixon", n: "Dixon", tit: "Dixon", g: 5,
      muestra: "en fase / fase opuesta: hígado graso, adenoma suprarrenal, fracturas vertebrales benignas o tumorales. Agua sola: separación agua-grasa que tolera metal y campos grandes. [8] [4]",
      escapa: `si el cálculo de la fase falla, intercambia agua y grasa en una zona (${FIS}; en la pestaña 5 se ve con «Solo magnitud»).`,
      comp: "según el estudio; reemplaza a la sat. grasa espectral cuando esta falla. [4]",
      porque: `agua y grasa giran a distinta frecuencia; con dos TE elegidos (en fase y en oposición) se suman y se restan y salen las imágenes de agua y de grasa. (${FIS})`,
      ver: { tipo: "tec", v: "dixon" }, real: true },
    { k: "tof", n: "Angio TOF", tit: "Angio TOF", g: 5,
      muestra: "aneurismas (y su control sin radiación), estenosis y malformaciones arteriovenosas, sin contraste. [9]",
      escapa: "es menos sensible que la angio-TC para las MAV. [9]",
      comp: "angio con contraste o angio-TC cuando hace falta. [9]",
      zona: [["En cerebro", "polígono de Willis. [9]"]],
      porque: `TR corto: el tejido quieto queda saturado y la sangre que entra al corte llega con su magnetización entera. Una banda de saturación apaga la sangre venosa. (${FIS})`,
      ver: { tipo: "tec", v: "tof" }, real: true },
    { k: "cprm", n: "Colangio", tit: "Colangio (colangiopancreatografía por RM)", g: 5,
      muestra: "la vía biliar y el conducto pancreático brillantes sobre un fondo oscuro, sin contraste: cálculos (de hasta 2 mm), estrecheces, variantes anatómicas, páncreas divisum. [14]",
      escapa: ["en el corte grueso y en la MIP, el volumen parcial puede tapar cálculos chicos o exagerar o achicar una estrechez: siempre se miran también los cortes finos. [14]",
        "el movimiento respiratorio puede hacer que un conducto parezca estrecho, cortado o duplicado. [14]",
        "una arteria que cruza puede simular una estrechez; el líquido del duodeno puede tapar parte de la vía. [14]",
        "no muestra bien la pared de los conductos ni el parénquima. [14]"],
      comp: "T1 3D con sat. grasa antes y después del contraste para la pared y el parénquima. [14]",
      zona: [["En abdomen", "es la única zona de esta técnica (el simulador usa un fantoma propio)."]],
      porque: "T2 muy pesado (TE muy largo): solo el líquido quieto conserva señal. [14]",
      ver: { tipo: "tec", v: "cprm", cModo: "mip" } },
    { k: "haste", n: "HASTE", tit: "HASTE (TSE de un solo disparo)", g: 5,
      muestra: "el líquido, con cada corte adquirido de una sola vez (un corte grueso de colangio sale en una apnea de 1 a 2 s): es la que menos sufre el movimiento. Muy usada en abdomen; en cerebro sirve con pacientes que no colaboran (por ejemplo, niños sin sedar). [14] [16] [20]",
      escapa: "es la más borrosa. Frente al T2 TSE, se pierden lesiones chicas (brillantes u oscuras) y se ve peor el límite entre sustancia gris y blanca. [16]",
      comp: "T2 TSE «normal» (varios disparos) cuando el paciente colabora y se necesita detalle. [16]",
      zona: [["En abdomen", "colangio de corte grueso y estudio del hígado en apnea. [14] [20]"], ["En cerebro", "solo como recurso si el paciente se mueve; puede pasar por alto lesiones chicas. [16]"]],
      porque: `todo el espacio k (poco más de la mitad, el resto por simetría) se llena con un solo tren de ecos larguísimo: rápido, pero las líneas de los extremos llegan con poca señal (borroneado). [15] [16] Es todo spin eco: los 180° recuperan el desfase por las diferencias de campo (${FIS}).`,
      ver: { tipo: "tec", v: "cprm", cModo: "radial" } },
    { k: "swi", n: "SWI", tit: "SWI (imagen ponderada en susceptibilidad)", g: 0,
      muestra: "venas chicas, microsangrados, calcio y hierro; malformaciones vasculares de bajo flujo; trauma, ACV, enfermedades neurodegenerativas y tumores. Detecta restos de sangre y calcificaciones mejor que las secuencias convencionales. [12] [17] [18]",
      escapa: "con la imagen de magnitud sola, sangre y calcio se ven igual de negros; para separarlos hay que mirar la fase. [12] [19]",
      comp: "su propia imagen de fase (sangre o calcio), T2* GRE y, según el caso, TC. [12] [19]",
      zona: [["En cerebro", "es su uso principal. [12]"]],
      porque: "gradiente eco 3D de alta resolución con compensación de flujo; combina la magnitud con una máscara hecha con la fase, y se muestra en minIP (proyección de mínima intensidad) para seguir las venas a través de los cortes. [17] [12]",
      ver: null },
  ];
  const GRUPOS = [[1, "Se prueban en la pestaña 1 (Contraste)"], [5, "Se prueban en la pestaña 5 (Técnicas)"], [0, "Solo para leer (el simulador todavía no la hace)"]];

  let actual = "t1";

  // [n] → número de referencia chico; "(física de la secuencia…)" en gris
  const fmt = (s) => s.replace(/\((física de la secuencia[^)]*)\)/g, '<span class="g-fis">($1)</span>').replace(/\[(\d+)\]/g, '<sup class="g-ref">[$1]</sup>');
  const refsDe = (f) => [...new Set(JSON.stringify(f).match(/\[(\d+)\]/g) || [])].map((x) => +x.slice(1, -1)).sort((a, b) => a - b);

  // Lista de botones, agrupada
  $("#guiaLista").innerHTML = GRUPOS.map(([g, t]) => `<div class="sub">${t}</div><div class="seg">${FICHAS.filter((f) => f.g === g)
    .map((f) => `<button data-k="${f.k}" data-ayuda="Abre la ficha: para qué sirve, qué se le escapa y con qué se complementa."${f.avz ? ' class="avz"' : ""}>${f.n}</button>`).join("")}</div>`).join("");
  $("#guiaLista").onclick = (e) => { const b = e.target.closest("button[data-k]"); if (b) { actual = b.dataset.k; pintar(); } };

  function pintar() {
    let f = FICHAS.find((x) => x.k === actual);
    if (f.avz && RM.modo === "principiante") f = FICHAS[0], actual = f.k; // el bSSFP solo se ve en Avanzado
    [...$("#guiaLista").querySelectorAll("button")].forEach((b) => b.setAttribute("aria-pressed", b.dataset.k === actual));
    const escapa = Array.isArray(f.escapa) ? `<ul>${f.escapa.map((x) => `<li>${fmt(x)}</li>`).join("")}</ul>` : fmt(f.escapa);
    const zona = f.zona ? `<div class="g-fila"><b>Por zona:</b><ul>${f.zona.map(([z, t]) => `<li><i>${z}:</i> ${fmt(t)}</li>`).join("")}</ul></div>` : "";
    const fija = document.body.classList.contains("ev-desafio");
    let ver;
    if (!f.ver) ver = `<p class="mute">Todavía no se puede ver en el simulador.</p>`;
    else {
      const dest = f.g === 1 ? "pestaña 1" : "pestaña 5";
      ver = `<div class="seg"><button class="btn pri" id="guiaVer"${fija ? " disabled" : ""} data-ayuda="Lleva a la ${dest} con esta secuencia cargada.">Verlo en el simulador</button></div>`
        + (fija ? `<p class="mute">Durante un ejercicio guiado el botón queda desactivado para no cambiar lo que estás resolviendo.</p>` : "")
        + (f.ver.consigna ? `<p class="note">${fmt(f.ver.consigna)}</p>` : "")
        + (f.real ? `<p class="mute">Si elegiste la carpeta de casos reales, debajo de la técnica aparece «Comparar con un caso real».</p>` : "");
    }
    const refs = refsDe(f);
    $("#guiaFicha").innerHTML = `<h2>${f.tit}</h2>
      <div class="g-fila"><b>Muestra bien:</b> ${fmt(f.muestra)}</div>
      <div class="g-fila"><b>Se le escapa:</b> ${escapa}</div>
      <div class="g-fila"><b>Se complementa con:</b> ${fmt(f.comp)}</div>
      ${zona}
      <div class="g-fila avz"><b>Por qué se ve así:</b> ${fmt(f.porque)}</div>
      <div class="g-ver">${ver}</div>
      ${refs.length ? `<details class="g-refs"><summary>Referencias de esta ficha</summary><ol>${refs.map((n) => `<li value="${n}">${REF[n]}</li>`).join("")}</ol></details>` : ""}`;
    const b = $("#guiaVer"); if (b) b.onclick = () => verlo(f.ver);
  }

  // Va a la pestaña y, cuando ya está a la vista, hace lo mismo que el alumno: tocar el botón de la ponderación, la secuencia o la técnica
  function irA(ruta, accion) {
    if (location.hash === "#" + ruta) { accion(); return; }
    addEventListener("hashchange", () => setTimeout(accion), { once: true });
    location.hash = "#" + ruta;
  }
  const tocar = (sel) => { const b = document.querySelector(sel); if (b) b.click(); };
  // Durante un ejercicio guiado o un desafío no se cambia nada
  function verlo(v) {
    if (document.body.classList.contains("ev-desafio")) return;
    if (v.tipo === "tec") {
      irA("tecnicas", () => {
        if (v.cModo) RM.tecnicas.T.cModo = v.cModo;
        tocar(`#tecs button[data-k="${v.v}"]`); // saturación grasa y Dixon pasan solas a la rodilla (rodilla.js)
        scrollTo(0, 0);
      });
      return;
    }
    irA("contraste", () => {
      if (RM.anat !== v.anat) { RM.usarAnatomia(v.anat); dispatchEvent(new HashChangeEvent("hashchange")); }
      const b = v.tipo === "preset" ? [...document.querySelectorAll("#presets button")].find((x) => x.textContent.trim() === v.v) : document.querySelector(`#seqs button[data-k="${v.v}"]`);
      if (b) b.click();
      scrollTo(0, 0);
    });
  }

  RM.vistas.guia = { mostrar: pintar, modo: pintar };
  RM.guia = { FICHAS, verlo };
})();
