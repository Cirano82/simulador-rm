/* ayudas.js — ayuda de una línea al dejar el mouse quieto (1,5 s) sobre cada parámetro y, en Principiante, sobre cada botón.
   En pantallas táctiles: tocar el nombre de un parámetro, o mantener apretado un botón (medio segundo).
   Solo texto conceptual, sin valores numéricos. Va después de las vistas (las filas
   de Artefactos y Técnicas se arman al vuelo; por eso se busca la ayuda al pasar el mouse). */
"use strict";
(() => {
  const AYUDA = {
    // 0 · Fundamentos
    fT: "Mueve el tiempo de la escena: mirá qué le pasa a M en cada instante.",
    fInh: "Agrega diferencias de campo entre los espines: se desfasan más rápido (T2* más corto).",
    fAng: "Cuánto inclina el pulso de excitación a la magnetización.",
    fRef: "Ángulo del pulso que da vuelta los espines para formar el eco.",
    fTE: "Tiempo desde la excitación hasta el centro del eco.",
    // 1 · Contraste
    cTR: "Tiempo entre una excitación y la siguiente: corto pesa el T1, largo lo borra.",
    cTE: "Tiempo hasta el eco: largo pesa el T2 (en GRE, el T2*).",
    cTI: "Tiempo de inversión: elegido justo, anula la señal de un tejido (grasa o LCR).",
    cFA: "Cuánto se inclina la magnetización en cada TR del gradiente.",
    cETL: "Cuántos ecos se adquieren por cada excitación: más ecos, menos tiempo y más borroneado.",
    cESP: "Tiempo entre un eco y el siguiente del tren.",
    cALFA: "Ángulo de los pulsos de refoco: menos de 180° baja el SAR y cambia la señal del tren.",
    cPPM: "Cuánto varía el campo dentro del corte: en bSSFP aparecen las bandas oscuras.",
    // 2 · Parámetros y SNR
    pFOV: "Tamaño del campo de visión: más chico da vóxeles más chicos y menos señal.",
    pNx: "Puntos en la dirección de frecuencia: más puntos, más resolución y menos SNR.",
    pNy: "Líneas de fase: más líneas, más resolución, más tiempo y menos SNR por vóxel.",
    pTh: "Espesor del corte: más grueso, más señal y más volumen parcial.",
    pNEX: "Veces que se repite la adquisición: sube la SNR (con la raíz) y alarga el tiempo.",
    pBW: "Ancho de banda de recepción: más ancho, lectura más rápida y menos desplazamiento químico, pero entra más ruido (menos SNR).",
    pETL: "Ecos por excitación: acorta el tiempo de adquisición y aumenta el borroneado.",
    pOS: "Mide líneas de fase de más a los dos lados del FOV para que no se doble la imagen: alarga el tiempo en la misma proporción y sube un poco la SNR.",
    pR: "Imagen en paralelo (iPAT/GRAPPA): saltea líneas de fase y las recalcula con la bobina. Menos tiempo, menos SNR.",
    pCortes: "Cuántos cortes tiene el estudio. En spin eco y TSE los cortes se miden uno tras otro dentro de cada TR: si no entran, hay que subir el TR, sacar cortes o agregar concatenaciones.",
    pConc: "Reparte los cortes en varias tandas, cada una con su TR: el tiempo se multiplica por el número de concatenaciones.",
    fCorte: "Elegí qué imagen de la serie cargada se usa como base.",
    // 3 · Espacio k
    kR: "Qué parte del espacio k se conserva: el centro da el contraste, la periferia los bordes.",
    kL: "Cuántas líneas del espacio k ya se llenaron.",
    // 4 · Artefactos
    aF: "Campo de visión en la dirección de fase: si la cabeza no entra, lo de afuera se dobla.",
    aM: "Cuánto se mueve el paciente durante la adquisición: aparecen fantasmas en fase.",
    aB: "Ancho de banda: más angosto, más se corre la grasa respecto del agua.",
    aTE: "Tiempo de eco: más largo, más pérdida de señal cerca del aire y del metal (sobre todo en GRE).",
    aGNy: "Líneas de fase adquiridas: con pocas aparecen anillos en los bordes (Gibbs).",
    aRD: "A qué distancia del centro del k cae la espiga: define qué tan finas son las rayas.",
    aRA: "Dirección de la espiga en el k: define hacia dónde van las rayas.",
    aRI: "Qué tan fuerte es la espiga comparada con el centro del k.",
    aZX: "Dónde cae la interferencia en la dirección de frecuencia.",
    aZI: "Qué tan fuerte es la interferencia (zipper).",
    // 5 · Técnicas
    t_b: "Valor b: cuánto pesa la difusión; más alto, más se apaga lo que difunde.",
    t_nex: "Promedios: más promedios, menos ruido en la imagen de difusión.",
    t_ppm: "Cuánto varía el campo en el corte: donde se corre mucho, la grasa no se suprime.",
    t_fsBW: "Ancho del pulso de saturación grasa: más angosto, más selectivo y más sensible al campo.",
    t_vel: "Velocidad de la sangre arterial: más rápida, más sangre fresca entra al corte.",
    t_tr: "TR de la TOF: más corto, más se satura el tejido quieto (y también la sangre lenta).",
    t_fa: "Ángulo de la TOF: más grande, más contraste… y más saturación de la sangre que se queda.",
    t_esp: "Espesor del corte: más grueso, la sangre recibe más pulsos y se satura.",
    t_ang: "Gira la reconstrucción MIP del polígono de Willis.",
    t_tone: "Ángulo menor donde entra la sangre y mayor donde sale: la señal queda más pareja en el bloque.",
    t_bloques: "Parte el volumen en bloques finos: la sangre llega fresca a cada uno.",
    t_cTE: "TE efectivo de la colangio: muy largo, solo queda el líquido quieto.",
    t_cTR: "Tiempo entre excitaciones: largo, el líquido se recupera del todo.",
    t_cAng: "Gira la vista alrededor del colédoco para despegar lo que se superpone.",
    t_cCor: "Recorre el volumen 3D de atrás hacia adelante, de a un corte fino.",
    t_cEsp: "Espesor del corte grueso: más grueso, más árbol junto y más superposición.",
    t_cPer: "Cuánto dura cada respiración. Con disparo, cada bloque espera una respiración: más lenta, más tiempo.",
    t_cAmp: "Cuánto sube y baja el diafragma al respirar. Sin control respiratorio, más movimiento, más fantasmas.",
    t_cVen: "Tolerancia alrededor del fin de la espiración: más ancha, menos respiraciones perdidas pero más movimiento residual.",
    t_cIrr: "Respiración despareja: algunas respiraciones no llegan a la ventana y no disparan; el estudio se alarga.",
    // 8 · Planificador
    plN: "Cuántos cortes tiene el bloque: más cortes cubren más, pero en 2D alargan el TR o el estudio.",
    plEsp: "Espesor de cada corte: más grueso cubre más con menos cortes, con más volumen parcial.",
    plSep: "Espacio sin cortar entre un corte y el siguiente, en % del espesor.",
    plFov: "Tamaño del campo de visión de cada corte: tiene que entrar todo el cerebro.",
  };
  // Ayuda de los botones: solo en modo Principiante. Clave = texto del botón,
  // o "contenedor::texto" cuando el mismo texto significa otra cosa en otro lugar.
  const BOTON = {
    // encabezado
    "0,55 T": "Simula un equipo de bajo campo: cambian los T1 de los tejidos y la señal es menor.",
    "1,5 T": "Simula un equipo de 1,5 T, el campo más común en los servicios.",
    // pestaña 0
    "1 · Equilibrio": "El paciente dentro del imán: la magnetización queda alineada con el campo, sin señal.",
    "2 · Pulso de excitación": "El pulso de radiofrecuencia acuesta la magnetización: aparece señal.",
    "3 · Desfase (T2*)": "Los espines se abren como un abanico y la señal cae rápido.",
    "4 · Eco de espín": "Un pulso de refoco junta de nuevo los espines y la señal vuelve: el eco.",
    "5 · Relajación T1 y T2": "La magnetización vuelve a pararse (T1) mientras la señal transversal se pierde (T2).",
    "6 · Eco estimulado": "Con tres pulsos aparece un eco extra que depende también del T1.",
    "▶ Reproducir": "Reproduce la escena en cámara lenta.",
    "Paso ⏭": "Avanza un poquito la escena para mirarla cuadro a cuadro.",
    "↺ Desde el principio": "Vuelve la escena al comienzo.",
    "Sust. blanca": "Elige sustancia blanca: T1 corto y T2 corto dentro del cerebro.",
    "Sust. gris": "Elige sustancia gris: T1 y T2 algo más largos que la blanca.",
    "LCR": "Elige líquido cefalorraquídeo: T1 y T2 muy largos (agua libre).",
    "Grasa": "Elige grasa: T1 muy corto, por eso brilla en T1.",
    "Sistema rotante": "Mira los espines como si giraras con ellos: se ve solo lo que cambia.",
    "Sistema de laboratorio": "Mira desde afuera: se ve también el giro de precesión.",
    // pestaña 1
    "T1": "Carga un protocolo T1: TR y TE cortos. Grasa brillante, LCR oscuro.",
    "T2": "Carga un protocolo T2: TR y TE largos. El LCR y el agua brillan.",
    "DP": "Densidad protónica: TR largo y TE corto. Muestra cuántos protones hay.",
    "FLAIR": "Inversión que anula el LCR: un T2 con el líquido oscuro.",
    "STIR": "Inversión que anula la grasa.",
    "T1 GRE": "T1 con eco de gradiente: rápido, se usa mucho con contraste.",
    "bSSFP": "Gradiente balanceado: mucha señal, contraste T2/T1, el líquido brilla.",
    "Spin eco / TSE": "Secuencia con pulsos de refoco: la base de T1, T2 y DP.",
    "Inversión-recuperación (TSE)": "Agrega un pulso de inversión antes: sirve para anular un tejido (FLAIR, STIR).",
    "GRE spoiled": "Eco de gradiente: sin pulso de refoco, más rápido y sensible al T2*.",
    "GRE balanceado (bSSFP)": "Eco de gradiente balanceado: mucha señal, sensible a la inhomogeneidad (bandas).",
    "Fijar para comparar": "Deja esta imagen quieta al lado, para compararla con lo que cambies después.",
    "Fijar de nuevo": "Reemplaza la imagen fijada por la que se ve ahora.",
    "Quitar comparación": "Vuelve a mostrar una sola imagen.",
    "▶ Animar la secuencia": "Recorre el diagrama en el tiempo y explica cada pulso y gradiente a medida que pasa.",
    "■ Detener": "Detiene la animación del diagrama.",
    // base de las pestañas 2, 3 y 4
    "Fantoma": "Usa el cerebro del fantoma digital BrainWeb.",
    "Imagen real": "Usa la imagen anonimizada que cargaste.",
    "Cargar imágenes…": "Elegí imágenes anonimizadas (PNG, JPG o DICOM) para usarlas de base.",
    "Volver al protocolo de referencia": "Deja FOV, matriz, espesor, NEX y ancho de banda como al principio.",
    // pestaña 3
    "Completo": "Usa todo el espacio k: imagen completa.",
    "Solo el centro": "Usa solo el centro del k: queda el contraste, se pierden los bordes.",
    "Solo la periferia": "Usa solo los bordes del k: quedan los contornos, se pierde el contraste.",
    "Llenado línea por línea": "Mirá cómo se va llenando el espacio k y cómo aparece la imagen.",
    "Modificar": "Tocá el espacio k y mirá qué le pasa a la imagen: borrar, anular, espigas, fantasma N/2.",
    "Borrar la periferia": "Saca los bordes del espacio k: la imagen se borronea pero mantiene el contraste.",
    "Anular el centro": "Saca el centro del espacio k: se pierde el contraste y quedan solo los bordes.",
    "Agregar una espiga": "Un punto con un valor erróneo: aparecen rayas en toda la imagen. También podés tocar el espacio k.",
    "Fantasma N/2": "Líneas pares e impares con distinta fase, como en el EPI: aparece una copia corrida medio FOV.",
    "Restaurar": "Vuelve al espacio k completo, sin modificaciones.",
    "Intercambiar fase y frecuencia": "Gira la codificación 90°: los artefactos de fase cambian de dirección. Útil para sacarlos de la zona de interés.",
    // pestaña 4
    "Aliasing": "La parte que queda fuera del FOV aparece doblada del otro lado.",
    "Movimiento": "El paciente se mueve: aparecen fantasmas en la dirección de fase.",
    "Desplazamiento químico": "La grasa se dibuja corrida respecto del agua.",
    "Susceptibilidad": "Pérdida de señal y distorsión cerca del aire o del metal.",
    "Gibbs (truncamiento)": "Anillos en los bordes bruscos cuando se adquieren pocas líneas.",
    "Espiga / zipper": "Rayas por un punto falso en el k (espiga) o una línea por interferencia (zipper).",
    "Sobremuestreo de fase": "Adquiere más allá del FOV para que no se doble la imagen: tarda más.",
    "Periódico (respiración, pulso)": "Movimiento que se repite: fantasmas ordenados.",
    "Aleatorio (paciente inquieto)": "Movimiento sin ritmo: borroneado en toda la fase.",
    "aFS::Saturación grasa": "Suprime la grasa: así desaparece la grasa corrida.",
    "Eco de gradiente": "Sin pulso de refoco: el artefacto es mucho mayor.",
    "Turbo spin eco": "Con pulsos de refoco: el artefacto se reduce mucho.",
    "Zoom ×2": "Agranda la imagen para ver mejor los anillos.",
    "Filtro de suavizado": "Suaviza los bordes del k: menos anillos, imagen menos nítida.",
    "Espiga": "Un punto con señal falsa en el k: rayas en toda la imagen.",
    "Zipper": "Una interferencia de radiofrecuencia: una línea punteada en la fase.",
    "Ver la imagen": "Muestra la imagen con el artefacto.",
    "Ver el espacio k": "Muestra el espacio k: ahí se ve de dónde sale el artefacto.",
    // pestaña 5
    "Difusión": "Imagen que muestra cuánto se mueve el agua en el tejido.",
    "tecs::Saturación grasa": "Pulso que apaga la señal de la grasa antes de adquirir.",
    "Dixon": "Separa agua y grasa con imágenes en fase y fase opuesta.",
    "Angio TOF": "Angiografía sin contraste: la sangre que entra al corte brilla.",
    "b = 0": "Sin peso de difusión: es casi un T2.",
    "b = 500": "Peso de difusión intermedio.",
    "b = 1000": "Peso de difusión habitual en cerebro.",
    "Imagen DWI": "La imagen de difusión: lo que difunde poco queda brillante.",
    "Imagen b = 0": "La imagen sin difusión, para comparar.",
    "Mapa ADC": "Mapa calculado: lo que difunde poco se ve oscuro (sin efecto T2).",
    "tCtl::Saturación grasa": "Suprime la grasa en la imagen.",
    "Con corrección de fase": "Dixon que distingue bien agua y grasa.",
    "Solo magnitud (2 puntos simple)": "Dixon simple: donde domina la grasa puede confundirla con agua.",
    "Corte: efecto de entrada": "Un corte: la sangre que entra fresca brilla.",
    "MIP 3D": "Proyección de máxima intensidad: el polígono de Willis entero.",
    "MIP 2D (cortes finos)": "MIP de muchos cortes 2D finos adquiridos uno por vez.",
    "Banda de saturación venosa": "Apaga la sangre que entra desde arriba (venas).",
    "▶ Girar": "Gira la MIP para verla desde distintos ángulos.",
    "Colangio": "Vía biliar y conducto pancreático sin contraste: el líquido quieto brilla.",
    "3D: MIP": "Proyección de máxima intensidad del volumen 3D: el árbol biliar entero.",
    "3D: corte fino": "Un corte fino del volumen 3D: sin superposición, para buscar cálculos chicos.",
    "HASTE radial (corte grueso)": "Cortes gruesos rápidos, en apnea, en abanico alrededor del colédoco.",
    "Des.": "Control respiratorio apagado: se adquiere sin mirar la respiración.",
    "Disparo (2D PACE)": "El navegador mira el diafragma y adquiere un bloque al final de cada espiración.",
    "Elegir la carpeta de imágenes…": "Elegí la carpeta de casos reales anonimizados.",
    // pestaña 6
    "Empezar la evaluación": "Arranca las preguntas. Mientras dura, el campo y el modo quedan fijos.",
    "Entregar": "Corrige el desafío con lo que dejaste en el simulador.",
  };
  const tip = document.createElement("div");
  tip.className = "ayuda"; tip.setAttribute("role", "tooltip"); tip.hidden = true;
  document.body.appendChild(tip);
  // Para qué se usa cada secuencia o técnica (pedido por Roman el 05/12/2026). Se ve en los dos modos.
  // Solo lo que dice la fuente citada; las referencias completas están en USOS-CLINICOS.md
  // (si se cambia un texto acá, cambiarlo también ahí).
  const USO = {
    "T1": ["Anatomía; la grasa brilla. Después del gadolinio, los tumores y las zonas de inflamación o infección captan y se ven más brillantes.", "Radiopaedia: «MRI sequences (basic)» y «T1 weighted image»"],
    "T2": ["El líquido brilla. Con supresión grasa, sirve para ver edema en los tejidos blandos.", "Radiopaedia: «MRI sequences (basic)»"],
    "DP": ["Buen contraste entre líquido, cartílago hialino y fibrocartílago: se usa sobre todo para evaluar articulaciones.", "Radiopaedia: «MRI sequences (basic)»"],
    "FLAIR": ["Edema del parénquima cerebral sin el LCR brillante: lesiones cerca de los ventrículos y en la periferia de los hemisferios (por ejemplo, esclerosis múltiple). Con contraste, enfermedad leptomeníngea como la meningitis.", "Radiopaedia: «MRI sequences (basic)» y «Fluid attenuated inversion recovery»"],
    "STIR": ["Edema en tejidos blandos. Suprime bien la grasa con metal, campos grandes (columna entera) o zonas lejos del centro. No sirve después del contraste.", "Del Grande y col., RadioGraphics 2014; Radiopaedia «MRI sequences (basic)»"],
    "T1 GRE": ["T1 rápido; es una de las secuencias de T1 que se usan después del gadolinio.", "Radiopaedia: «T1 weighted image»"],
    "bSSFP": ["Estándar para la función cardíaca (cine); también se usa en estudios fetales y de abdomen.", "Chavhan y col., RadioGraphics 2008"],
    "GRE spoiled": ["Sensible al T2*: muestra sangre (hemorragia, microsangrados, cavernomas, lesión axonal difusa), calcio y depósito de hierro.", "Chavhan y col., RadioGraphics 2009"],
    "GRE balanceado (bSSFP)": ["Estándar para la función cardíaca (cine); también se usa en estudios fetales y de abdomen.", "Chavhan y col., RadioGraphics 2008"],
    "Inversión-recuperación (TSE)": ["Es la base de FLAIR (anula el LCR: edema cerebral) y de STIR (anula la grasa: edema en tejidos blandos).", "Radiopaedia: «MRI sequences (basic)»"],
    "Difusión": ["El ACV isquémico agudo, los tumores muy celulares (linfoma, glioma de alto grado) y el pus restringen la difusión: brillan en DWI con ADC bajo.", "Radiopaedia: «Diffusion-weighted imaging» y «MRI sequences (basic)»"],
    "tecs::Saturación grasa": ["Habitual en T1 con contraste y en artrografía (rodilla, mano, muñeca). Es sensible a la inhomogeneidad del campo: con metal conviene STIR o Dixon.", "Del Grande y col., RadioGraphics 2014"],
    "Dixon": ["Fase y fase opuesta: hígado graso, adenoma suprarrenal y fracturas vertebrales benignas o tumorales. Separación agua-grasa útil con metal y campos grandes.", "Radiopaedia «In-phase and out-of-phase»; Del Grande y col., RadioGraphics 2014"],
    "Colangio": ["Ver sin contraste la vía biliar (intra y extrahepática) y el conducto pancreático; en pacientes de alto riesgo puede dar imágenes equivalentes a la CPRE para el diagnóstico.", "Radiopaedia «Magnetic resonance cholangiopancreatography (MRCP)»; Griffin y col., Insights Imaging 2012"],
    "Angio TOF": ["Angiografía cerebral sin contraste: aneurismas (también para controles, sin radiación), estenosis y malformaciones arteriovenosas (con menos sensibilidad que la angio-TC).", "Rutman y col., Br J Radiol 2023"],
  };
  // Cómo se llama en el equipo del servicio (Siemens MAGNETOM Free.Star, 0,55 T; pedido por Roman el 05/12/2026).
  // Nombres de los manuales del equipo (carpeta MANUAL RESO): Guía de referencia syngo MR XA80 y Glosario de RM de Siemens.
  const EQ = {
    "T1": "TSE (con TR y TE cortos)", "T2": "TSE (con TR y TE largos)", "DP": "TSE (TR largo, TE corto)",
    "FLAIR": "DarkFluid (FLAIR): TSE con inversión-recuperación (TIR)",
    "STIR": "TIRM (también llamada STIR)",
    "T1 GRE": "FLASH", "bSSFP": "TrueFISP",
    "Spin eco / TSE": "TSE (Turbo SE)", "Inversión-recuperación (TSE)": "TSE con Preparación magn. = IR (TIR / TIRM)",
    "GRE spoiled": "FLASH", "GRE balanceado (bSSFP)": "TrueFISP",
    "Difusión": "EPI2D_Diff", "tecs::Saturación grasa": "Contraste grasa-agua = Saturación de la grasa",
    "Dixon": "TSE_Dixon", "Angio TOF": "Time-Of-Flight (tarjeta Contraste › Angio)",
    "Colangio": "SPACE 3D con MIP radial; o HASTE con un grupo de cortes radiales (corte grueso)",
    "3D: MIP": "SPACE + MIP radial", "3D: corte fino": "SPACE (imágenes fuente)", "HASTE radial (corte grueso)": "HASTE, grupo de cortes radiales",
  };
  const ESPERA = 1500; // ms con el mouse quieto encima antes de mostrar la ayuda
  const textoDe = (el) => {
    const lb = el.closest(".row label");
    if (lb) { const row = lb.closest(".row"), inp = row.querySelector("input"); return inp && AYUDA[inp.id] ? [lb, AYUDA[inp.id]] : [null, null]; }
    const b = el.closest("button");
    if (b && !b.disabled && b.dataset.ayuda) // ayuda propia del botón (guía de secuencias): solo en Principiante
      return document.body.classList.contains("modo-principiante") ? [b, b.dataset.ayuda, null, null] : [null, null];
    if (b && !b.disabled) {
      const t = b.textContent.trim(), c = b.closest("[id]"), id = c ? c.id + "::" + t : "";
      const a = document.body.classList.contains("modo-principiante") ? BOTON[id] || BOTON[t] : null;
      const u = USO[id] || USO[t] || null, q = EQ[id] || EQ[t] || null;
      if (a || u || q) return [b, a, u, q];
    }
    return [null, null];
  };
  const mostrar = (ancla, t, u, q) => {
    if (document.body.classList.contains("modo-examen")) return; // modo examen: ayudas bloqueadas
    tip.textContent = "";
    if (t) { const p = document.createElement("div"); p.textContent = t; tip.appendChild(p); }
    if (q) { const p = document.createElement("div"); p.className = "uso"; p.innerHTML = "<b>En nuestro equipo (Free.Star):</b> "; p.append(q); tip.appendChild(p); }
    if (u) {
      const p = document.createElement("div"); p.className = "uso"; p.innerHTML = "<b>Se usa para:</b> "; p.append(u[0]); tip.appendChild(p);
      const f = document.createElement("div"); f.className = "fte"; f.textContent = "Fuente: " + u[1]; tip.appendChild(f);
    }
    tip.classList.toggle("ancha", !!(u || q)); tip.hidden = false;
    const r = ancla.getBoundingClientRect();
    const x = Math.min(r.left + window.scrollX, window.scrollX + document.documentElement.clientWidth - tip.offsetWidth - 8);
    let y = r.top + window.scrollY - tip.offsetHeight - 8;
    if (r.top - tip.offsetHeight - 8 < 0) y = r.bottom + window.scrollY + 8; // si no entra arriba, va abajo
    tip.style.left = Math.max(8, x) + "px"; tip.style.top = y + "px";
    requestAnimationFrame(() => tip.classList.add("on"));
  };
  let reloj = null, actual = null, porFoco = false;
  const ocultar = () => { porFoco = false; clearTimeout(reloj); reloj = null; actual = null; tip.classList.remove("on"); tip.hidden = true; };
  const marcar = () => document.querySelectorAll(".row").forEach((row) => {
    const inp = row.querySelector("input"), lb = row.querySelector("label");
    if (inp && lb && AYUDA[inp.id]) lb.classList.add("con-ayuda");
  });
  new MutationObserver(marcar).observe(document.body, { childList: true, subtree: true });
  marcar();
  document.addEventListener("pointerover", (e) => {
    if (!e.target.closest || e.pointerType === "touch") return; // el toque se maneja abajo
    const [ancla, t, u, q] = textoDe(e.target);
    if (ancla === actual) return;
    ocultar();
    if (!ancla) return;
    actual = ancla; reloj = setTimeout(() => mostrar(ancla, t, u, q), ESPERA);
  });
  document.addEventListener("pointerout", (e) => { if (e.pointerType !== "touch" && actual && !actual.contains(e.relatedTarget)) ocultar(); });
  // Táctil: tocar una etiqueta muestra su ayuda; mantener apretado un botón muestra la del botón
  // (y ese toque largo no aprieta el botón). La ayuda se va sola a los 6 s o con el próximo toque.
  let largo = null, comerClick = false, auto = null;
  const mostrarTactil = (ancla, t, u, q) => { ocultar(); mostrar(ancla, t, u, q); clearTimeout(auto); auto = setTimeout(ocultar, 6000); };
  document.addEventListener("pointerdown", (e) => {
    ocultar(); clearTimeout(largo); comerClick = false;
    if (e.pointerType !== "touch" || !e.target.closest) return;
    const [ancla, t, u, q] = textoDe(e.target);
    if (!ancla) return;
    if (ancla.matches("label")) { mostrarTactil(ancla, t, u, q); return; }
    largo = setTimeout(() => { comerClick = true; mostrarTactil(ancla, t, u, q); }, 500);
  });
  document.addEventListener("pointerup", () => clearTimeout(largo));
  document.addEventListener("pointercancel", () => clearTimeout(largo));
  document.addEventListener("click", (e) => { if (comerClick) { comerClick = false; e.preventDefault(); e.stopPropagation(); } }, true);
  document.addEventListener("contextmenu", (e) => { if (e.target.closest && e.target.closest("button")) e.preventDefault(); });
  document.addEventListener("focusin", (e) => { if (!e.target.matches(":focus-visible")) return; const [ancla, t, u, q] = textoDe(e.target.matches("input") ? e.target.closest(".row")?.querySelector("label") || e.target : e.target); if (ancla) { ocultar(); porFoco = true; mostrar(ancla, t, u, q); } });
  document.addEventListener("focusout", () => { if (porFoco) ocultar(); });
  window.addEventListener("scroll", ocultar, { passive: true });
})();
