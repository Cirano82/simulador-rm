/* evaluacion.js — pestaña 6: evaluación final (mejora 10). El banco está en EVALUACION.md, aprobado por Roman.
   - Dos evaluaciones (Principiante / Avanzado). Cada una sortea 15 preguntas: 4 desafíos, 4 artefactos,
     5 de opción múltiple y 2 con casos reales (sin carpeta, 2 más de opción múltiple).
   - Desafíos 2 puntos, el resto 1 (las de dos partes, medio punto cada una). Se aprueba con 70 %.
   - Mientras dura, el campo y el modo quedan fijos. No se guarda nada: al final, una pantalla con la corrección.
   - Los desafíos se corrigen con los mismos cálculos que muestran las pestañas (RM.senal, RM.teEf, RM.calcP, avisos…). */
"use strict";
(() => {
  const { $, nf } = RM;
  const MEZCLA = { D: 4, A: 4, M: 5, C: 2 }, APRUEBA = 0.7;
  const TABS = { contraste: "1 · Contraste", parametros: "2 · Parámetros y SNR", artefactos: "4 · Artefactos" };

  /* ---------- utilidades ---------- */
  const mezclar = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const azar = (a) => a[Math.floor(Math.random() * a.length)];
  const tis = (k) => RM.TIS.find((t) => t.k === k) || RM.tejCerebro(k); // si hubiera otra anatomía cargada, se corrige con el cerebro
  const S = (k) => RM.senal(tis(k));
  const f0 = (v) => nf(0).format(v), f1 = (v) => nf(1).format(v);
  const SEQN = { SE: "spin eco / TSE", IR: "inversión-recuperación", GRE: "eco de gradiente", SSFP: "bSSFP" };
  const preset = (i) => document.querySelector(`#presets button[data-i="${i}"]`).click(); // 0 T1, 1 T2, 2 DP, 3 FLAIR, 4 STIR, 5 T1 GRE, 6 bSSFP
  const setC = (o) => { Object.assign(RM.C, o); RM.vistas.contraste.mostrar(); };
  const sinAvisos = () => { RM.vistas.contraste.mostrar(); return $("#avisoC").hidden; };
  const senales = (ks) => { const v = ks.map(S), mx = Math.max(...v, 1e-9); return ks.map((k, i) => `${tis(k).name.toLowerCase()} ${f0(v[i] / mx * 100)} %`).join(", "); };
  const protocolo = () => { const C = RM.C; return `${SEQN[C.seq]}, TR ${C.seq === "SSFP" ? f1(C.TRb) : f0(C.TR)} ms, TE ${f0(RM.teEf())} ms${C.seq === "IR" ? `, TI ${f0(C.TI)} ms` : ""}`; };
  const tiempo = (s) => { s = Math.round(s); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

  /* ================= DESAFÍOS ================= */
  // pasos: cada uno con setup() (deja el simulador listo) y check() → { ok, det }
  const D = {
    "P-D1": { tab: "contraste", tit: "Ponderación T1", consigna: "Con spin eco, armá una imagen ponderada en T1.",
      explic: "Con TR corto, los tejidos de T1 corto (la sustancia blanca) llegan más recuperados al pulso siguiente y dan más señal; el LCR, con T1 muy largo, queda oscuro. El TE corto evita que el T2 se meta en el contraste. Se pedía: sust. blanca > sust. gris > LCR, TR ≤ 800 ms y TE ≤ 20 ms.",
      pasos: [{ setup: () => { RM.aplicarCampo(1.5); preset(1); },
        check: () => ({ ok: RM.C.seq === "SE" && S("SB") > S("SG") && S("SG") > S("LCR") && RM.C.TR <= 800 && RM.teEf() <= 20, det: `Tu protocolo: ${protocolo()}. Señal: ${senales(["SB", "SG", "LCR"])}.` }) }] },
    "P-D2": { tab: "contraste", tit: "Ponderación T2", consigna: "Armá una imagen T2 (spin eco) donde el LCR sea lo más brillante.",
      explic: "Con TR largo todos se recuperan casi por completo y el T1 pesa poco. Con TE largo, los tejidos de T2 corto pierden señal y el LCR, de T2 largo, queda brillante. Se pedía: el LCR con la señal más alta, TR ≥ 2500 ms y TE ≥ 80 ms.",
      pasos: [{ setup: () => { RM.aplicarCampo(1.5); preset(0); },
        check: () => ({ ok: RM.C.seq === "SE" && S("LCR") > S("SB") && S("LCR") > S("SG") && RM.C.TR >= 2500 && RM.teEf() >= 80, det: `Tu protocolo: ${protocolo()}. Señal: ${senales(["SB", "SG", "LCR"])}.` }) }] },
    "P-D3": { tab: "contraste", tit: "Anular el LCR (FLAIR)", consigna: "Con inversión-recuperación, apagá el LCR (movés el TI).",
      explic: "Después del pulso de 180°, la magnetización del LCR pasa por cero en un momento que depende de su T1. Si el pulso de 90° llega justo ahí (ese es el TI), el LCR no da señal. Con TR muy largo, TI ≈ 0,69 × T1; con TR más corto, el TI de anulación es menor. Se pedía: LCR por debajo del 5 % de la sustancia gris.",
      pasos: [{ setup: () => { RM.aplicarCampo(1.5); preset(1); setC({ seq: "IR", TR: 8000, TI: 800 }); },
        check: () => ({ ok: RM.C.seq === "IR" && S("LCR") < 0.05 * S("SG"), det: `Tu protocolo: ${protocolo()}. El LCR quedó en ${f1(S("LCR") / S("SG") * 100)} % de la señal de la sustancia gris.` }) }] },
    "P-D4": { tab: "parametros", tit: "Ahorrar tiempo sin perder demasiada SNR", consigna: "El paciente no aguanta mucho. Bajá el tiempo de adquisición a 1:30 o menos sin que la SNR baje del 80 % de la referencia.",
      explic: "El tiempo es TR × matriz de fase × NEX ÷ ETL. La SNR depende del volumen del vóxel y de √(matriz de fase × NEX ÷ ancho de banda). Bajar el NEX de 2 a 1 ahorra la mitad del tiempo y cuesta poca SNR (× 0,71), que se recupera con un vóxel algo más grande (por ejemplo, espesor de 5 a 6 mm: × 1,2).",
      pasos: [{ setup: () => { RM.aplicarCampo(1.5); preset(1); Object.assign(RM.P, RM.P_REF); RM.vistas.parametros.mostrar(); },
        check: () => { const c = RM.calcP(); return { ok: c.secs <= 90 && c.rel >= 0.8, det: `Tiempo ${tiempo(c.secs)} y SNR ${f0(c.rel * 100)} % (FOV ${RM.P.FOV} mm, matriz ${RM.P.Nx}×${RM.P.Ny}, espesor ${f1(RM.P.Th)} mm, NEX ${RM.P.NEX}).` }; } }] },
    "P-D5": { tab: "artefactos", tit: "Sacar el aliasing", consigna: "En la imagen la cabeza se dobla arriba y abajo. Corregilo.",
      explic: "Lo que queda fuera del FOV en la dirección de fase aparece doblado del lado opuesto. Se corrige agrandando el FOV de fase (la cabeza del fantoma mide ≈ 222 mm) o con el sobremuestreo de fase, que cuesta tiempo o SNR.",
      pasos: [{ setup: () => { RM.aplicarCampo(1.5); Object.assign(RM.artefactos.A, { fovP: 190, os: false, sw: false }); RM.artefactos.elegir("alias"); },
        check: () => { const A = RM.artefactos.A; return { ok: A.fovP >= RM.artefactos.largo() || A.os, det: `FOV de fase ${A.fovP} mm${A.os ? ", con sobremuestreo" : ", sin sobremuestreo"}${A.sw ? ", fase izquierda-derecha" : ""}.` }; } }] }, // vale también girar la fase (paso 23)
    "V-D1": { tab: "contraste", tit: "T2 turbo en tiempo y sin imposibles", consigna: "Armá un T2 TSE con TE efectivo entre 80 y 110 ms, en 2:00 o menos (el tiempo está en la pestaña 2) y sin ningún cartel de \"un equipo real no lo permitiría\".",
      explic: "El ETL baja el tiempo (TR × matriz de fase × NEX ÷ ETL), pero alarga el tren. El TE efectivo es el del eco que cae en el centro del k (eco central × ESP), y el tren tiene que entrar en el TR. Por ejemplo: TR 4000, ETL 16, ESP 10 da TE efectivo 100 ms y 2:08 con NEX 2; con ETL 20 baja a 1:42.",
      pasos: [{ setup: () => { RM.aplicarCampo(1.5); preset(1); setC({ ETL: 4 }); Object.assign(RM.P, RM.P_REF); },
        check: () => { const c = RM.calcP(), te = RM.teEf(), ok = RM.esTSE() && te >= 80 && te <= 110 && c.secs <= 120 && sinAvisos();
          return { ok, det: `Tu protocolo: ${protocolo()}, ETL ${RM.C.ETL}, ESP ${f1(RM.C.ESP)} ms. Tiempo ${tiempo(c.secs)}.${$("#avisoC").hidden ? "" : " Tenía un cartel de \"un equipo real no lo permitiría\"."}` }; } }] },
    "V-D2": { tab: "contraste", tit: "STIR en dos campos", consigna: "Anulá la grasa con STIR (movés el TI).", pts: 2,
      explic: "El TI de anulación depende del T1 de la grasa, y el T1 cambia con el campo: con el mismo TI, a otro campo la grasa ya no se anula. Se pedía la grasa por debajo del 5 % de la sustancia blanca en los dos campos. (El T1 de la grasa a 1,5 T todavía figura \"sin fuente\".)",
      pasos: [
        { aviso: "Paso 1 de 2: el campo está en 0,55 T.", setup: () => { RM.aplicarCampo(0.55); preset(1); setC({ seq: "IR", TR: 4000, TE: 40, ETL: 12, TI: 500 }); },
          check: () => ({ ok: RM.C.seq === "IR" && S("GR") < 0.05 * S("SB"), det: `A 0,55 T: TI ${f0(RM.C.TI)} ms, grasa ${f1(S("GR") / S("SB") * 100)} % de la sust. blanca.` }) },
        { aviso: "Paso 2 de 2: el campo pasó a 1,5 T. Volvé a anular la grasa.", setup: () => { const ti = RM.C.TI; RM.aplicarCampo(1.5); setC({ TI: ti }); }, // el TI queda el del alumno (el campo no lo recalcula)
          check: () => ({ ok: RM.C.seq === "IR" && S("GR") < 0.05 * S("SB"), det: `A 1,5 T: TI ${f0(RM.C.TI)} ms, grasa ${f1(S("GR") / S("SB") * 100)} % de la sust. blanca.` }) }] },
    "V-D3": { tab: "parametros", tit: "Desplazamiento químico mínimo con la mejor SNR", consigna: "A 1,5 T, dejá el desplazamiento químico en 1 píxel o menos, perdiendo la menor SNR posible.",
      explic: "A 1,5 T, agua y grasa están a ≈ 217 Hz (3,4 ppm × 63,9 MHz). Con 217 Hz/píxel o más el corrimiento queda en 1 píxel; más ancho de banda que eso solo cuesta SNR (∝ 1/√ancho de banda). Se pedía ≤ 1 píxel con un ancho de banda ≤ 260 Hz/píxel.",
      pasos: [{ setup: () => { RM.aplicarCampo(1.5); Object.assign(RM.P, RM.P_REF); RM.vistas.parametros.mostrar(); },
        check: () => { const px = RM.hzGrasa() / RM.P.BW; return { ok: px <= 1 && RM.P.BW <= 260, det: `Ancho de banda ${RM.P.BW} Hz/píxel: desplazamiento ${nf(2).format(px)} píxeles.` }; } }] },
    "V-D4": { tab: "contraste", tit: "La lectura del bSSFP", consigna: "Con el bSSFP de TR 5 ms, elegí el menor ancho de banda con el que la lectura entra en el TR (el ancho de banda está en la pestaña 2; el TR no se cambia).",
      explic: "El tiempo de lectura es 1 ÷ ancho de banda por píxel. Para que entre en 5 ms hacen falta al menos 200 Hz/píxel. Más ancho de banda permite TR más corto (bandas más separadas), pero con menos SNR. Se pedía entre 200 y 250 Hz/píxel, sin el aviso de lectura.",
      pasos: [{ setup: () => { RM.aplicarCampo(1.5); preset(6); RM.P.BW = 100; RM.vistas.contraste.mostrar(); },
        check: () => ({ ok: RM.C.seq === "SSFP" && RM.C.TRb === 5 && RM.P.BW >= 200 && RM.P.BW <= 250 && sinAvisos(), det: `Ancho de banda ${RM.P.BW} Hz/píxel (lectura de ${f1(1000 / RM.P.BW)} ms), TR ${f1(RM.C.TRb)} ms.` }) }] },
    "V-D5": { tab: "contraste", tit: "Bajar el SAR a la mitad", consigna: "Partiendo del T2, bajá el SAR a la mitad o menos sin cambiar el TE efectivo.",
      explic: "El SAR crece con el cuadrado del ángulo de los pulsos (y con B0²). Bajar el refoco de 180° a ≈ 125° o menos lo reduce a la mitad. Bajar el ETL casi no ayuda: con multicorte, cada corte dura menos y entran más cortes en el TR. Se corrige en relación al inicial, porque la calibración absoluta del SAR no tiene fuente.",
      pasos: [{ setup: () => { RM.aplicarCampo(1.5); preset(1); D["V-D5"].sar0 = RM.seguridad().sar; D["V-D5"].te0 = RM.teEf(); },
        check: () => { const q = D["V-D5"], s = RM.seguridad().sar / q.sar0; return { ok: s <= 0.5 + 1e-9 && RM.teEf() === q.te0, det: `SAR al ${f0(s * 100)} % del inicial; TE efectivo ${f0(RM.teEf())} ms (era ${f0(q.te0)}); refoco ${RM.C.ALFA}°, ETL ${RM.C.ETL}.` }; } }] },
    "V-D6": { tab: "artefactos", tit: "Sacar el Gibbs sin perder resolución", consigna: "Sacá las líneas de Gibbs manteniendo la mayor resolución posible.",
      explic: "El filtro esconde las líneas suavizando la periferia del k, a costa de resolución. Subir la matriz de fase las vuelve finas y pegadas al borde sin perder detalle, a costa de tiempo. Se pedía matriz de fase ≥ 192 sin filtro.",
      pasos: [{ setup: () => { RM.aplicarCampo(1.5); Object.assign(RM.artefactos.A, { gNy: 96, gFil: false, gZoom: true }); RM.artefactos.elegir("gibbs"); },
        check: () => { const A = RM.artefactos.A; return { ok: A.gNy >= 192 && !A.gFil, det: `Matriz de fase ${A.gNy}${A.gFil ? ", con filtro" : ", sin filtro"}.` }; } }] },
  };

  /* ================= ARTEFACTOS (imágenes generadas por el simulador) ================= */
  const T2STD = { seq: "SE", TR: 4000, TE: 100, ETL: 16, ESP: 10, ALFA: 180 };
  const copia = (src) => { const c = document.createElement("canvas"); c.width = src.width; c.height = src.height; c.getContext("2d").drawImage(src, 0, 0); return c; };
  // Genera la imagen con el estado pedido y deja todo como estaba (imagen T2 de base, fantoma)
  function capturar(fn) {
    const C0 = { ...RM.C }, A0 = { ...RM.artefactos.A }, art0 = RM.artefactos.actual(), real0 = RM.estado.usarReal;
    const T0 = { ...RM.tecnicas.T }, tec0 = RM.tecnicas.actual();
    RM.estado.usarReal = false; Object.assign(RM.C, T2STD); RM.actualizarImagen();
    try { return fn(); } finally {
      Object.assign(RM.C, C0); RM.estado.usarReal = real0; RM.actualizarImagen();
      Object.assign(RM.artefactos.A, A0); RM.artefactos.elegir(art0);
      if (T0.dixMet !== RM.tecnicas.T.dixMet || tec0 !== RM.tecnicas.actual()) { Object.assign(RM.tecnicas.T, T0); RM.tecnicas.elegir(tec0); }
    }
  }
  const artImg = (k, o) => () => capturar(() => { Object.assign(RM.artefactos.A, { sw: false }, o); RM.artefactos.elegir(k); return [{ cv: copia($("#imgA")) }]; });
  const contrasteImg = (o) => () => capturar(() => { Object.assign(RM.C, o); RM.actualizarImagen(); const c = document.createElement("canvas"); RM.draw(c, RM.estado.IMG); return [{ cv: c }]; });

  const NOMBRES = ["Aliasing", "Movimiento", "Desplazamiento químico", "Susceptibilidad", "Gibbs (truncamiento)", "Zipper", "Espiga", "Borroneado del TSE", "Bandas del bSSFP"];
  const cual = (correcto, pool) => ({ preg: "¿Qué artefacto es?", ops: [correcto, ...mezclar(pool.filter((n) => n !== correcto)).slice(0, 3)] });
  const corr = (ops) => ({ preg: "¿Cómo se corrige?", ops });

  const A = {
    "P-A1": { img: artImg("alias", { fovP: 170, os: false }), nombre: "Aliasing",
      corr: ["Agrandar el FOV de fase o activar el sobremuestreo de fase", "Subir el ancho de banda", "Bajar el TE", "Usar saturación grasa"],
      explic: "La parte de la cabeza que no entra en el FOV de fase aparece del otro lado." },
    "P-A2": { img: artImg("mov", { amp: 4, per: true }), nombre: "Movimiento",
      corr: ["Inmovilizar o explicarle al paciente; acortar la secuencia o usar sincronismo", "Subir la matriz de frecuencia", "Cambiar a eco de gradiente", "Subir el ancho de banda"],
      explic: "Copias (fantasmas) en la dirección de fase, porque cada línea de fase se adquiere en otro momento." },
    "P-A3": { img: artImg("chem", { bw: 60, fs: false }), nombre: "Desplazamiento químico", nota: "Zoom ×2 del borde izquierdo de la cabeza, a 1,5 T.",
      corr: ["Subir el ancho de banda o usar saturación grasa", "Bajar el ancho de banda", "Agrandar el FOV de fase", "Subir el NEX"],
      explic: "La grasa resuena a otra frecuencia que el agua y el equipo la ubica corrida en la dirección de frecuencia. Con más ancho de banda por píxel, el corrimiento ocupa menos píxeles." },
    "P-A4": { img: artImg("sus", { te: 40, seqS: "GRE" }), nombre: "Susceptibilidad", nota: "Zoom ×2 de la región frontal, a 1,5 T.",
      corr: ["Pasar a spin eco o turbo spin eco y bajar el TE", "Subir el TE", "Activar el sobremuestreo de fase", "Bajar la matriz"],
      explic: "Junto al aire del seno frontal el campo no es homogéneo y la señal se desfasa. El 180° del spin eco refocaliza ese desfase; el eco de gradiente no." },
    "P-A5": { img: artImg("gibbs", { gNy: 80, gFil: false, gZoom: true }), nombre: "Gibbs (truncamiento)", nota: "Zoom ×2 de la parte de arriba.",
      corr: ["Subir la matriz de fase", "Bajar el TE", "Subir el ancho de banda", "Usar saturación grasa"],
      explic: "Líneas paralelas junto a los bordes de mucho contraste, por cortar el espacio k. Con más matriz se vuelven finas y pegadas al borde." },
    "P-A6": { img: artImg("rf", { rfTipo: "zipper", zX: 40, zI: 40, rfVer: "img" }), nombre: "Zipper",
      corr: ["Cerrar bien la puerta de la sala y sacar los equipos electrónicos no aptos; si sigue, avisar a service", "Subir el NEX", "Cambiar la dirección de fase", "Bajar el FOV"],
      explic: "Una interferencia de radiofrecuencia de frecuencia fija aparece como una línea punteada a lo largo de la fase." },
    "V-A1": { img: contrasteImg({ seq: "SE", TR: 4000, TE: 100, ETL: 32, ESP: 20, ALFA: 180 }), nombre: "Borroneado del TSE",
      corr: ["Bajar el ETL o el ESP (tren más corto)", "Subir el TR", "Subir el NEX", "Activar el sobremuestreo de fase"],
      explic: "Con un tren largo frente al T2 (acá ETL 32 × ESP 20 ms = 640 ms), las líneas de la periferia del k se leen con poca señal y se pierden los bordes." },
    "V-A2": { img: contrasteImg({ seq: "SSFP", TRb: 5, FA: 60, PPM: 8 }), nombre: "Bandas del bSSFP",
      corr: ["Acortar el TR y mejorar el shimming", "Alargar el TR", "Bajar el ángulo a 5°", "Subir el TE"],
      explic: "La señal cae donde el corrimiento de frecuencia acumula media vuelta por TR. Las bandas se repiten cada 1/TR en frecuencia: con TR más corto quedan más separadas." },
  };
  const A_ESPECIALES = {
    "V-A3": () => {
      const inv = Math.random() < 0.5;
      return { enun: "Una de estas imágenes tiene una espiga y la otra un zipper. ¿Cuál es cuál y qué indica cada una?",
        img: () => capturar(() => {
          const sacar = (o) => { Object.assign(RM.artefactos.A, o, { rfVer: "img" }); RM.artefactos.elegir("rf"); return copia($("#imgA")); };
          const esp = sacar({ rfTipo: "espiga", rfD: 24, rfAng: 30, rfI: 30 }), zip = sacar({ rfTipo: "zipper", zX: 40, zI: 40 });
          return inv ? [{ cv: zip, cap: "A" }, { cv: esp, cap: "B" }] : [{ cv: esp, cap: "A" }, { cv: zip, cap: "B" }];
        }),
        partes: [{ preg: "Elegí la opción correcta", ops: [
          inv ? "A es un zipper (interferencia de RF que entra a la sala) y B una espiga (un punto malo del espacio k, por ejemplo una descarga)" : "A es una espiga (un punto malo del espacio k, por ejemplo una descarga) y B un zipper (interferencia de RF que entra a la sala)",
          inv ? "A es una espiga y B un zipper" : "A es un zipper y B una espiga",
          "Las dos son artefactos de movimiento", "Las dos son Gibbs"] }],
        explic: "Las franjas en toda la imagen son la espiga: un solo punto malo del espacio k se reparte por toda la imagen. La línea punteada a lo largo de la fase es el zipper: una interferencia de frecuencia fija que cae siempre en la misma columna." };
    },
    "V-A4": () => ({ enun: "Dixon de 2 puntos calculado con solo magnitud. ¿Por qué el cuero cabelludo aparece brillante en la imagen de \"solo agua\" y oscuro en la de \"solo grasa\"?",
      img: () => capturar(() => { Object.assign(RM.tecnicas.T, { dixMet: "mag" }); RM.tecnicas.elegir("dixon"); return [{ cv: copia($("#imgT")), quad: ["En fase", "Fase opuesta", "Solo agua", "Solo grasa"] }]; }),
      partes: [{ preg: "¿Cuál es la causa?", ops: ["Sin la información de fase, el cálculo no sabe cuál de las dos señales domina en cada vóxel: donde domina la grasa, agua y grasa se intercambian", "Falta saturación grasa", "El TE de fase opuesta está mal elegido", "El paciente se movió"] }],
      explic: "Con solo magnitud, en los vóxeles donde domina la grasa las imágenes de agua y grasa se intercambian. Los Dixon reales usan la fase para resolverlo." }),
  };

  /* ================= OPCIÓN MÚLTIPLE ================= */
  const M = {
    "P-M1": ["¿Qué decide principalmente el TR?", ["Cuánto se recupera la magnetización longitudinal de cada tejido (su T1)", "Cuánta señal se pierde por T2", "La resolución de la imagen", "El desplazamiento químico"], "El TR es el tiempo entre excitaciones. Con TR corto, los tejidos de T1 largo no llegan a recuperarse: eso da el contraste T1."],
    "P-M2": ["¿Qué pasa al alargar el TE en un spin eco?", ["La imagen se pondera más en T2", "La imagen se pondera más en T1", "Sube la SNR", "Baja el tiempo de adquisición"], "El TE es cuándo se lee el eco. Cuanto más tarde, más pesa la diferencia de T2 entre tejidos (y menos señal queda)."],
    "P-M3": ["Después de un pulso de 90°, la señal (FID) cae rápido. ¿Por qué?", ["Los espines se desfasan entre sí por pequeñas diferencias de campo y por T2 (eso es el T2*)", "Los espines vuelven a alinearse con B0", "El equipo deja de transmitir", "Se termina el TR"], "El abanico de espines se abre y la suma transversal cae con el T2* (escena 3 de Fundamentos)."],
    "P-M4": ["¿Qué hace el pulso de 180° de un spin eco?", ["Refocaliza el desfase causado por diferencias de campo fijas y forma el eco en el TE", "Recupera también lo perdido por T2", "Invierte el contraste de la imagen", "Anula la grasa"], "Da vuelta el abanico y los espines se vuelven a juntar. Lo perdido por T2 no se recupera, porque son interacciones al azar."],
    "P-M5": ["Si duplicás el NEX:", ["El tiempo se duplica y la SNR sube 1,41 veces (√2)", "El tiempo se duplica y la SNR se duplica", "El tiempo no cambia y la SNR sube", "Mejora la resolución"], "La señal se suma de forma coherente y el ruido al azar: la SNR crece con la raíz cuadrada de los promedios."],
    "P-M6": ["¿Qué información trae el centro del espacio k?", ["La señal y el contraste de la imagen", "Los bordes y los detalles finos", "Solo el ruido", "La posición en frecuencia de la grasa"], "Mirá \"solo el centro\" en la pestaña 3. La periferia trae los bordes y el detalle."],
    "P-M7": ["¿En qué dirección aparecen los fantasmas por movimiento?", ["En la dirección de fase", "En la dirección de frecuencia", "En las dos por igual", "Depende del TE"], "Cada línea de fase se adquiere en un TR distinto; la lectura en frecuencia dura milisegundos."],
    "P-M8": ["¿Cuál es la frecuencia de Larmor del hidrógeno a 1,5 T?", ["≈ 63,9 MHz", "≈ 42,6 MHz", "≈ 128 MHz", "≈ 23,4 MHz"], "42,58 MHz/T × 1,5 T. A 0,55 T es ≈ 23,4 MHz."],
    "P-M9": ["Al pasar de 1,5 T a 0,55 T, con el mismo protocolo:", ["Baja la SNR y baja el desplazamiento químico (en Hz)", "Sube la SNR y sube el desplazamiento químico", "No cambia nada", "Sube el SAR"], "La SNR de base crece más o menos con el campo, y la diferencia agua-grasa en Hz también (3,4 ppm × la frecuencia de Larmor)."],
    "V-M1": ["¿Qué relación hay entre T2*, T2 y T2′?", ["1/T2* = 1/T2 + 1/T2′", "T2* = T2 + T2′", "T2* = T2 × T2′", "T2* no depende del T2"], "T2′ es la parte reversible (diferencias de campo fijas), la que el 180° refocaliza."],
    "V-M2": ["En un eco estimulado, durante el tiempo de mezcla (TM) la magnetización \"guardada\" se relaja con:", ["T1", "T2", "T2*", "No se relaja"], "Está guardada en z, así que la afecta la relajación longitudinal (escena 6 de Fundamentos)."],
    "V-M3": ["En un TSE, ¿qué es el TE efectivo?", ["El TE del eco que se ubica en el centro del espacio k", "El promedio de todos los ecos", "El TE del primer eco", "ETL × ESP"], "El centro del k define el contraste; por eso el eco que va ahí define la ponderación."],
    "V-M4": ["¿Qué pasa al bajar el ángulo de refoco de un TSE de 180° a 120°?", ["Baja el SAR y aparecen ecos estimulados que modifican la señal del tren", "Sube el SAR", "No cambia nada", "Se anula la grasa"], "El SAR crece con el cuadrado del ángulo. Con refoco menor de 180°, parte de la magnetización pasa por z y vuelve como ecos estimulados."],
    "V-M5": ["En un GRE spoiled, el ángulo que da la máxima señal para un tejido (ángulo de Ernst) cumple:", ["cos α = e^(−TR/T1)", "α = 90° siempre", "sen α = TE/TR", "α = TR/T1"], "Con TR corto conviene un ángulo chico, para no saturar la magnetización longitudinal."],
    "V-M6": ["Con TR muy largo, el TI que anula un tejido en inversión-recuperación es:", ["≈ 0,69 × T1 (T1 × ln 2)", "≈ T1", "≈ 2 × T1", "≈ T2"], "Mz = 1 − 2·e^(−TI/T1) vale cero cuando TI = T1·ln 2. Con TR más corto, el TI de anulación es menor."],
    "V-M7": ["¿Qué TE pone agua y grasa en fase opuesta a 1,5 T, en el primer cruce?", ["≈ 2,3 ms", "≈ 4,6 ms", "≈ 6,3 ms", "≈ 10 ms"], "Agua y grasa difieren en ≈ 217 Hz a 1,5 T; quedan opuestas a 1/(2 × 217 Hz) ≈ 2,3 ms. A 0,55 T (≈ 80 Hz) es ≈ 6,3 ms."],
    "V-M8": ["¿Qué cambio aumenta más la SNR?", ["Duplicar el espesor de corte", "Duplicar el NEX", "Bajar el ancho de banda a la mitad", "Duplicar la matriz de fase con el mismo FOV"], "SNR ∝ volumen del vóxel × √(matriz de fase × NEX ÷ ancho de banda). Duplicar el espesor: × 2. Duplicar el NEX o bajar el ancho de banda a la mitad: × 1,41. Duplicar la matriz de fase achica el vóxel a la mitad y multiplica la raíz por 1,41: en total × 0,71 (baja)."],
    "V-M9": ["Una lesión es brillante en la DWI con b 1000. ¿Qué mirás para saber si es restricción real?", ["El mapa ADC: si es oscuro (ADC bajo), es restricción; si es brillante, puede ser T2 shine-through", "La imagen b 0", "La DWI con b 500", "El T1"], "La DWI también tiene ponderación T2. El ADC la separa."],
    "V-M10": ["¿Por qué un zipper aparece siempre en la misma columna de la imagen?", ["Porque la interferencia tiene una frecuencia fija, y en la dirección de frecuencia la posición es frecuencia", "Porque el paciente se movió", "Porque la bobina está mal conectada", "Porque el FOV es chico"], "Su distancia al centro es la diferencia con Larmor dividida por el ancho de banda por píxel."],
  };

  /* ================= BANCO POR MODO ================= */
  const BANCO = {
    principiante: { D: ["P-D1", "P-D2", "P-D3", "P-D4", "P-D5"], A: ["P-A1", "P-A2", "P-A3", "P-A4", "P-A5", "P-A6"], M: ["P-M1", "P-M2", "P-M3", "P-M4", "P-M5", "P-M6", "P-M7", "P-M8", "P-M9"], C: ["dixon", "fs"] },
    avanzado: { D: ["V-D1", "V-D2", "V-D3", "V-D4", "V-D5", "V-D6", "P-D3", "P-D4"], A: ["V-A1", "V-A2", "V-A3", "V-A4", "P-A1", "P-A2", "P-A3", "P-A4", "P-A5", "P-A6"], M: ["V-M1", "V-M2", "V-M3", "V-M4", "V-M5", "V-M6", "V-M7", "V-M8", "V-M9", "V-M10"], C: ["dwi", "dixon", "tof", "fs"] },
  };

  function preguntaA(id, modo) {
    if (A_ESPECIALES[id]) return { id, tipo: "A", pts: 1, ...A_ESPECIALES[id]() };
    const a = A[id], pool = modo === "avanzado" ? NOMBRES : NOMBRES.slice(0, 7);
    return { id, tipo: "A", pts: 1, enun: "Mirá la imagen." + (a.nota ? ` <span class="mute">${a.nota}</span>` : ""), img: a.img, partes: [cual(a.nombre, pool), corr(a.corr)], explic: a.explic };
  }
  const preguntaM = (id) => ({ id, tipo: "M", pts: 1, enun: M[id][0], partes: [{ preg: "", ops: M[id][1] }], explic: M[id][2] });

  /* ---------- casos reales: se arman con lo que haya en la carpeta ---------- */
  const DIX4 = ["En fase", "Fase opuesta", "Solo agua", "Solo grasa"];
  async function preguntaC(t) {
    const lista = await RM.casosReales.vistasDe(t), N = RM.casosReales.NOTAS, cands = [];
    for (const { vistas } of lista) for (const v of vistas) {
      if (t === "dixon" && DIX4.includes(v.nombre)) cands.push({ v, ok: v.nombre, ops: DIX4, preg: "¿Cuál de las cuatro imágenes del Dixon es?", nota: v.nombre });
      if (t === "fs" && (v.nota === "fs" || v.nota === "nofs")) cands.push({ v, ok: v.nota === "fs" ? "Sí, tiene saturación grasa" : "No, no tiene saturación grasa", ops: ["Sí, tiene saturación grasa", "No, no tiene saturación grasa"], preg: "¿Esta imagen tiene saturación grasa?", nota: v.nota });
      const NB = { b0: "b bajo (b = 0 o 50)", balto: "b alto", adc: "Mapa ADC" };
      if (t === "dwi" && NB[v.nota]) cands.push({ v, ok: NB[v.nota], ops: Object.values(NB), preg: "Difusión: ¿qué imagen es?", nota: v.nota });
      const NT = { tof: "Un corte de origen", mip: "Una MIP (proyección de máxima intensidad)" };
      if (t === "tof" && NT[v.nota]) cands.push({ v, ok: NT[v.nota], ops: Object.values(NT), preg: "Angio TOF: ¿qué es esta imagen?", nota: v.nota });
    }
    // Primero se sortea la respuesta correcta (así todas salen parejas, aunque haya más series de un tipo)
    // y después una imagen de ese tipo; si ninguna se puede leer, se prueba con otra respuesta
    const grupos = new Map(); for (const c of cands) { if (!grupos.has(c.ok)) grupos.set(c.ok, []); grupos.get(c.ok).push(c); }
    const orden = mezclar([...grupos.values()]).flatMap((g) => mezclar(g));
    for (const c of orden) {
      const fs = c.v.files, file = c.v.nota === "mip" ? azar(fs) : fs[Math.floor(fs.length / 2)];
      try { await RM.imagenReal.leer(file); } catch (e) { continue; } // si no se puede leer, probar con otra
      return { id: "C-" + t, tipo: "C", pts: 1, enun: "Caso real del servicio (anonimizado).", partes: [{ preg: c.preg, ops: [c.ok, ...c.ops.filter((o) => o !== c.ok)] }],
        img: async () => { const cv = document.createElement("canvas"); await RM.casosReales.dibujarEn(cv, file); return [{ cv }]; },
        explic: (N[c.nota] || "").replace(/Comparalo con[^.]*\./g, "").trim() };
    }
    return null;
  }

  /* ================= FLUJO ================= */
  let ev = null; // { modo, qs, i, enCurso: {paso}, res: [] }

  function bloquear(on) {
    document.querySelectorAll("#campoSeg button").forEach((b) => { b.disabled = on; });
    $("#btnModo").disabled = on;
    // Modo examen (paso 24): cartel fijo arriba; sin ayudas emergentes, sin "Para empezar" y sin las explicaciones de Artefactos y Espacio k
    document.body.classList.toggle("modo-examen", on); $("#evExamen").hidden = !on;
    if (on && RM.ejercicios) RM.ejercicios.cancelar();
  }

  function intro() {
    const m = RM.modo === "avanzado" ? "Avanzado" : "Principiante";
    $("#evIntro").innerHTML = `Hacela cuando ya hayas recorrido todas las pestañas. Es la evaluación del modo <b>${m}</b> (para la otra, cambiá el modo arriba antes de empezar): <b>15 preguntas al azar</b>, 4 desafíos en el simulador, 4 artefactos, 5 de opción múltiple y 2 con casos reales. Los desafíos valen 2 puntos y el resto 1; se aprueba con el ${f0(APRUEBA * 100)} %. Mientras dura, el campo y el modo quedan fijos. Al final ves la corrección de cada pregunta. <b>No se guarda nada.</b>`;
    $("#evCarpetaEstado").textContent = RM.casosReales.hay() ? "Carpeta cargada: van a aparecer 2 preguntas con casos reales." : "Sin carpeta: esas 2 preguntas se reemplazan por opción múltiple.";
  }

  async function empezar() {
    const modo = RM.modo === "avanzado" ? "avanzado" : "principiante", B = BANCO[modo];
    $("#evEmpezar").disabled = true; $("#evEmpezar").textContent = "Preparando…";
    try {
      bloquear(true);
      const fb = document.querySelector('#fuenteSeg button[data-f="fantoma"]'); if (fb && RM.estado.usarReal) fb.click();
      RM.aplicarCampo(1.5);
      const cs = [];
      if (RM.casosReales.hay()) for (const t of mezclar(B.C)) { if (cs.length >= MEZCLA.C) break; let q = null; try { q = await preguntaC(t); } catch (e) { /* esa técnica no se pudo armar */ } if (q) cs.push(q); }
      const ms = mezclar(B.M).slice(0, MEZCLA.M + (MEZCLA.C - cs.length)).map(preguntaM);
      const ds = mezclar(B.D).slice(0, MEZCLA.D).map((id) => ({ id, tipo: "D", pts: 2, ...D[id] }));
      const as = mezclar(B.A).slice(0, MEZCLA.A).map((id) => preguntaA(id, modo));
      // Orden: mezclado, pero sin dos desafíos seguidos al principio (arranca con una pregunta corta)
      const qs = mezclar([...ds, ...as, ...ms, ...cs]); const k = qs.findIndex((q) => q.tipo !== "D"); if (k > 0) [qs[0], qs[k]] = [qs[k], qs[0]];
      qs.forEach((q) => { if (q.partes) q.partes.forEach((p) => { p.orden = mezclar(p.ops.map((_, j) => j)); p.elegida = null; }); });
      ev = { modo, qs, i: 0, enCurso: null, res: [] };
      $("#evInicio").hidden = true; $("#evFin").hidden = true; $("#evPregunta").hidden = false;
      await pregunta();
    } catch (e) { bloquear(false); ev = null; throw e; }
    finally { $("#evEmpezar").disabled = false; $("#evEmpezar").textContent = "Empezar la evaluación"; }
  }

  const TIPO = { D: "Desafío en el simulador · 2 puntos", A: "Artefacto · 1 punto", M: "Opción múltiple · 1 punto", C: "Caso real · 1 punto" };

  async function pregunta() {
    const q = ev.qs[ev.i], ultima = ev.i === ev.qs.length - 1;
    $("#evProgreso").textContent = `Pregunta ${ev.i + 1} de ${ev.qs.length}`;
    const cuerpo = $("#evCuerpo");
    if (q.tipo === "D") {
      const enCurso = !!ev.enCurso;
      cuerpo.innerHTML = `<div class="ev-tipo">${TIPO.D}</div><p class="ev-enun"><b>${q.tit}.</b> ${q.consigna}</p>
        <p class="mute">Se hace en la pestaña <b>${TABS[q.tab]}</b>. Al tocar "Empezar" el simulador queda preparado y te lleva ahí; abajo vas a tener la consigna y el botón <b>Entregar</b>. Podés moverte por las otras pestañas. Durante los desafíos no están los botones de ponderaciones típicas ni el TI de anulación ya calculado: lo tenés que armar vos.</p>
        <div class="seg">${enCurso ? `<button class="btn pri" id="evIr">Volver a la pestaña ${TABS[q.tab]}</button><button class="btn" id="evEntregar2">Entregar</button>` : `<button class="btn pri" id="evDesafio">Empezar el desafío</button>`}</div>`;
      if (enCurso) { $("#evIr").onclick = () => { location.hash = "#" + q.tab; }; $("#evEntregar2").onclick = entregar; }
      else $("#evDesafio").onclick = () => iniciarDesafio(q);
      return;
    }
    cuerpo.innerHTML = `<div class="ev-tipo">${TIPO[q.tipo]}</div><p class="ev-enun">${q.enun}</p>${q.img ? '<div class="ev-imgs" id="evImgs"><span class="mute">Generando la imagen…</span></div>' : ""}
      ${q.partes.map((p, k) => `${p.preg ? `<div class="sub">${p.preg}</div>` : ""}<div class="ev-opc" data-p="${k}">${p.orden.map((j) => `<button data-j="${j}" aria-pressed="${p.elegida === j}">${p.ops[j]}</button>`).join("")}</div>`).join("")}
      <div class="seg"><button class="btn pri" id="evSig" disabled>${ultima ? "Terminar y ver la corrección" : "Siguiente"}</button></div>`;
    const listo = () => { $("#evSig").disabled = !q.anulada && q.partes.some((p) => p.elegida == null); };
    cuerpo.querySelectorAll(".ev-opc").forEach((g) => { g.onclick = (e) => { const b = e.target.closest("button"); if (!b) return; const p = q.partes[+g.dataset.p]; p.elegida = +b.dataset.j; g.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x === b)); listo(); }; });
    $("#evSig").onclick = () => { const ok = q.partes.filter((p) => p.elegida === 0).length; ev.res[ev.i] = { pts: q.pts * ok / q.partes.length }; siguiente(); };
    listo();
    if (q.img) {
      const yo = ev.i;
      await new Promise((r) => setTimeout(r, 20)); // que se vea "Generando…" antes del cálculo
      let imgs;
      try { imgs = await q.img(); } catch (e) { imgs = null; }
      if (!ev || ev.i !== yo) return;
      if (!imgs) { $("#evImgs").innerHTML = '<span class="mute">No se pudo leer la imagen. Pasá a la siguiente: esta pregunta no cuenta.</span>'; q.anulada = true; $("#evSig").disabled = false; return; }
      q.miniaturas = imgs.map((x) => x.cv.toDataURL());
      const cont = $("#evImgs"); cont.innerHTML = "";
      for (const x of imgs) {
        const fig = document.createElement("figure"); fig.appendChild(x.cv);
        if (x.cap) fig.insertAdjacentHTML("beforeend", `<figcaption>${x.cap}</figcaption>`);
        if (x.quad) fig.insertAdjacentHTML("beforeend", `<div class="ev-quad">${x.quad.map((s) => `<span>${s}</span>`).join("")}</div>`);
        cont.appendChild(fig);
      }
    }
  }

  function banda(q) {
    const paso = q.pasos[ev.enCurso.paso];
    $("#evBandaTit").textContent = `Desafío · pregunta ${ev.i + 1} de ${ev.qs.length}`;
    $("#evBandaTxt").innerHTML = `${paso.aviso ? `<b>${paso.aviso}</b> ` : ""}${q.consigna}`;
    $("#evBanda").hidden = false; document.body.classList.add("ev-desafio");
  }
  function iniciarDesafio(q) {
    ev.enCurso = { paso: 0, dets: [], oks: [] };
    q.pasos[0].setup(); banda(q);
    location.hash = "#" + q.tab;
  }
  function entregar() {
    const q = ev && ev.qs[ev.i]; if (!q || q.tipo !== "D" || !ev.enCurso) return;
    const r = q.pasos[ev.enCurso.paso].check(); ev.enCurso.dets.push(r.det); ev.enCurso.oks.push(r.ok);
    if (ev.enCurso.paso < q.pasos.length - 1) { ev.enCurso.paso++; q.pasos[ev.enCurso.paso].setup(); banda(q); location.hash = "#" + q.tab; return; }
    const oks = ev.enCurso.oks;
    ev.res[ev.i] = { pts: q.pts * oks.filter(Boolean).length / oks.length, det: ev.enCurso.dets.join(" "), oks };
    ev.enCurso = null; $("#evBanda").hidden = true; document.body.classList.remove("ev-desafio");
    if (location.hash !== "#evaluacion") location.hash = "#evaluacion";
    siguiente();
  }
  $("#evEntregar").onclick = entregar;

  function siguiente() { if (ev.i < ev.qs.length - 1) { ev.i++; pregunta(); scrollTo(0, 0); } else fin(); }

  function fin() {
    const vale = (q) => (q.anulada ? 0 : q.pts); // una pregunta cuya imagen no se pudo leer no cuenta
    const tot = ev.qs.reduce((s, q) => s + vale(q), 0), obt = ev.res.reduce((s, r, i) => s + (r && !ev.qs[i].anulada ? r.pts : 0), 0), pc = tot ? obt / tot : 0, ok = pc >= APRUEBA - 1e-9;
    const pts = (v) => nf(1).format(v).replace(/,0$/, "");
    const items = ev.qs.map((q, i) => {
      if (q.anulada) return `<div class="ev-res medio"><div class="sub" style="margin-top:0">${i + 1}. ${TIPO[q.tipo].split(" ·")[0]} · no cuenta</div><p>No se pudo leer la imagen de esta pregunta.</p></div>`;
      const r = ev.res[i] || { pts: 0 }, cls = r.pts >= q.pts - 1e-9 ? "ok" : r.pts > 0 ? "medio" : "mal";
      let h = `<div class="ev-res ${cls}">${q.miniaturas ? `<img src="${q.miniaturas[0]}" alt="">` : ""}<div class="sub" style="margin-top:0">${i + 1}. ${TIPO[q.tipo].split(" ·")[0]} · ${pts(r.pts)} de ${q.pts} ${q.pts === 1 ? "punto" : "puntos"}</div>`;
      if (q.tipo === "D") h += `<p><b>${q.tit}.</b> ${q.consigna}</p><p>${r.det || "No entregado."}</p>`;
      else {
        h += `<p>${q.enun.replace(/<span class="mute">.*<\/span>/, "")}</p>`;
        h += q.partes.map((p) => `${p.preg ? `<b>${p.preg}</b> ` : ""}Elegiste: ${p.elegida == null ? "—" : p.ops[p.elegida]} ${p.elegida === 0 ? "✔" : `✘<br>Correcta: <b>${p.ops[0]}</b>`}`).map((x) => `<p>${x}</p>`).join("");
      }
      return h + `<p class="mute">${q.explic}</p></div>`;
    }).join("");
    $("#evFin").innerHTML = `<h2>Resultado</h2><div class="ev-nota ${ok ? "ok" : "mal"}">${f0(pc * 100)} %</div>
      <p><b>${ok ? "Aprobado" : "No aprobado"}</b> · ${pts(obt)} de ${tot} puntos (se aprueba con el ${f0(APRUEBA * 100)} %). Mostrale esta pantalla al docente: no se guarda en ningún lado.</p>
      <div class="seg"><button class="btn pri" id="evOtra">Hacer otra evaluación</button></div>${items}`;
    $("#evOtra").onclick = reiniciar;
    $("#evPregunta").hidden = true; $("#evFin").hidden = false; bloquear(false); scrollTo(0, 0);
  }

  function reiniciar() {
    ev = null; bloquear(false); $("#evBanda").hidden = true; document.body.classList.remove("ev-desafio");
    $("#evPregunta").hidden = true; $("#evFin").hidden = true; $("#evInicio").hidden = false; intro();
  }

  $("#evEmpezar").onclick = () => empezar();
  $("#evAbandonar").onclick = () => { if (confirm("¿Abandonar la evaluación? Se pierden las respuestas.")) reiniciar(); };
  $("#evCarpeta").onclick = () => $("#tRealArch").click();
  document.addEventListener("casosCargados", () => { if (!ev) intro(); });

  const mostrar = () => { if (!ev) { if ($("#evFin").hidden) { $("#evInicio").hidden = false; intro(); } } else if (!$("#evPregunta").hidden && ev.qs[ev.i].tipo === "D") pregunta(); };
  RM.vistas.evaluacion = { mostrar, modo: () => { if (!ev) intro(); } };
  RM.evaluacion = { D, A, M, BANCO, estado: () => ev, entregar, preguntaC }; // para pruebas
})();
