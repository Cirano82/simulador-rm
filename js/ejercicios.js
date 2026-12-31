/* ejercicios.js — pestaña 6: "Ejercicios guiados" (práctica, con ayudas). Paso 24, pedido de Roman (07/12/2026).
   Cada ejercicio muestra: objetivo, consigna, parámetros iniciales, resultado esperado, evaluación automática,
   explicación de los errores y fundamento físico. Se puede reintentar sin límite. No se guarda nada.
   - Reusa los desafíos de la evaluación (RM.evaluacion.D: mismos setup y check) y les agrega lo que faltaba.
   - Suma dos casos con restricciones (solo práctica; el banco del examen, aprobado por Roman, no cambia):
     implante en rodilla a 1,5 T y recuperar la SNR de un T1 a 0,55 T.
   Va después de evaluacion.js. */
"use strict";
(() => {
  const { $, nf } = RM, f0 = (v) => nf(0).format(v), f1 = (v) => nf(1).format(v);
  const D = RM.evaluacion.D;
  const TABS = { contraste: "1 · Contraste", parametros: "2 · Parámetros y SNR", artefactos: "4 · Artefactos" };
  const tis = (k) => RM.TIS.find((t) => t.k === k) || RM.tejCerebro(k), S = (k) => RM.senal(tis(k));
  const tiempo = (s) => { s = Math.round(s); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  const preset = (i) => document.querySelector(`#presets button[data-i="${i}"]`).click(); // 0 T1, 1 T2, 2 DP, 3 FLAIR, 4 STIR, 5 T1 GRE, 6 bSSFP
  const anat = (a) => { RM.usarAnatomia(a, false, false); RM.actualizarImagen(); }; // la pestaña Evaluación fuerza el cerebro: se elige directo
  const avisoReal = () => { RM.vistas.contraste.mostrar(); return !$("#avisoC").hidden; };
  // Lista de errores: cada par [condición de error, explicación]; devuelve solo los que se cumplen
  const errores = (...pares) => pares.filter(([mal]) => mal).map(([, txt]) => txt);

  /* ---------- lo que se agrega a cada desafío del examen ---------- */
  const EXTRA = {
    "P-D1": { niv: "Principiante", obj: "Entender qué parámetros dan el contraste T1.", ini: "1,5 T, cerebro, T2 TSE (TR 4000 ms, TE 100 ms, ETL 16).",
      esp: "Spin eco con TR ≤ 800 ms y TE efectivo ≤ 20 ms; sustancia blanca más brillante que la gris, y la gris más que el LCR.",
      err: () => errores(
        [RM.C.seq !== "SE", "La secuencia tiene que ser spin eco / TSE."],
        [RM.C.TR > 800, `TR ${f0(RM.C.TR)} ms es largo: con TR largo todos los tejidos se recuperan y el T1 deja de marcar diferencias. Bajalo a 800 ms o menos.`],
        [RM.teEf() > 20, `TE efectivo ${f0(RM.teEf())} ms es largo: entra el T2 en el contraste. Bajá el TE (o el ETL, que en TSE sube el TE efectivo).`],
        [!(S("SB") > S("SG") && S("SG") > S("LCR")), "El orden de brillo no es el de un T1 (sust. blanca > sust. gris > LCR)."]) },
    "P-D2": { niv: "Principiante", obj: "Entender qué parámetros dan el contraste T2.", ini: "1,5 T, cerebro, T1 TSE (TR 450 ms, TE 10 ms, ETL 3).",
      esp: "Spin eco con TR ≥ 2500 ms y TE efectivo ≥ 80 ms; el LCR, lo más brillante.",
      err: () => errores(
        [RM.C.seq !== "SE", "La secuencia tiene que ser spin eco / TSE."],
        [RM.C.TR < 2500, `TR ${f0(RM.C.TR)} ms es corto: queda ponderación T1. Subilo a 2500 ms o más.`],
        [RM.teEf() < 80, `TE efectivo ${f0(RM.teEf())} ms es corto: todavía no se separan los T2. Subilo a 80 ms o más.`],
        [!(S("LCR") > S("SB") && S("LCR") > S("SG")), "El LCR no es lo más brillante."]) },
    "P-D3": { niv: "Principiante", obj: "Usar el TI para anular un tejido por su T1.", ini: "1,5 T, cerebro, IR con TR 8000 ms y TI 800 ms.",
      esp: "Inversión-recuperación con el LCR por debajo del 5 % de la señal de la sustancia gris.",
      err: () => errores(
        [RM.C.seq !== "IR", "La secuencia tiene que ser inversión-recuperación."],
        [RM.C.seq === "IR" && S("LCR") >= 0.05 * S("SG"), `El LCR todavía da ${f1(S("LCR") / S("SG") * 100)} % de la sustancia gris: el TI (${f0(RM.C.TI)} ms) no cae en su cruce por cero. Con TR muy largo, TI ≈ 0,69 × T1 del LCR.`]) },
    "P-D4": { niv: "Principiante", obj: "Negociar tiempo contra SNR.", ini: "1,5 T, T2 TSE, protocolo de referencia de la pestaña 2 (FOV 230, 256 × 256, 5 mm, NEX 2, 150 Hz/píxel).",
      esp: "Tiempo ≤ 1:30 con SNR ≥ 80 % de la referencia.",
      err: () => { const c = RM.calcP(); return errores(
        [c.secs > 90, `El tiempo es ${tiempo(c.secs)}: falta bajar (NEX, matriz de fase o más ETL).`],
        [c.rel < 0.8, `La SNR quedó en ${f0(c.rel * 100)} %: recuperala con vóxel más grande (espesor, FOV) o menos ancho de banda.`]); } },
    "P-D5": { niv: "Principiante", obj: "Reconocer y corregir el aliasing.", ini: "1,5 T, cerebro, FOV de fase 190 mm sin sobremuestreo.",
      esp: "La anatomía entra entera en la dirección de fase (FOV de fase ≥ largo de la cabeza, sobremuestreo, o fase por el lado más corto).",
      err: () => { const A = RM.artefactos.A, L = RM.artefactos.largo(); return errores(
        [!A.os && A.fovP < L, `El FOV de fase (${A.fovP} mm) es menor que lo que mide la anatomía en esa dirección (≈ ${L} mm).`]); } },
    "V-D1": { niv: "Avanzado", obj: "Armar un T2 TSE realista dentro de un tiempo.", ini: "1,5 T, cerebro, T2 TSE con ETL 4 y protocolo de referencia.",
      esp: "TSE con TE efectivo entre 80 y 110 ms, tiempo ≤ 2:00 y sin carteles de \"un equipo real no lo permitiría\".",
      err: () => { const c = RM.calcP(), te = RM.teEf(); return errores(
        [!RM.esTSE(), "Tiene que ser TSE (spin eco o IR)."],
        [te < 80 || te > 110, `TE efectivo ${f0(te)} ms, fuera de 80-110 ms: el TE efectivo es el eco central × ESP.`],
        [c.secs > 120, `Tiempo ${tiempo(c.secs)}: subí el ETL o bajá NEX / matriz de fase.`],
        [avisoReal(), "Hay un cartel de \"un equipo real no lo permitiría\": por ejemplo, el tren no entra en el TR."]); } },
    "V-D2": { niv: "Avanzado", obj: "Ver que el TI de anulación depende del campo.", ini: "Paso 1 a 0,55 T con STIR (TR 4000, TI 500); paso 2 a 1,5 T con tu TI.",
      esp: "Grasa < 5 % de la sustancia blanca a 0,55 T y después a 1,5 T.",
      err: () => errores(
        [RM.C.seq !== "IR", "Tiene que ser inversión-recuperación."],
        [RM.C.seq === "IR" && S("GR") >= 0.05 * S("SB"), `La grasa da ${f1(S("GR") / S("SB") * 100)} % de la sust. blanca a ${RM.tesla()}: ajustá el TI al T1 de la grasa en este campo.`]) },
    "V-D3": { niv: "Avanzado", obj: "Controlar el desplazamiento químico sin desperdiciar SNR.", ini: "1,5 T, protocolo de referencia (150 Hz/píxel).",
      esp: "Desplazamiento ≤ 1 píxel con ancho de banda ≤ 260 Hz/píxel.",
      err: () => { const px = RM.hzGrasa() / RM.P.BW; return errores(
        [px > 1, `Desplazamiento ${nf(2).format(px)} píxeles: subí el ancho de banda (≈ 217 Hz/píxel a 1,5 T da 1 píxel).`],
        [RM.P.BW > 260, `${RM.P.BW} Hz/píxel es más de lo necesario: la SNR cae con √ancho de banda.`]); } },
    "V-D4": { niv: "Avanzado", obj: "Relacionar ancho de banda, tiempo de lectura y TR.", ini: "1,5 T, bSSFP TR 5 ms con 100 Hz/píxel.",
      esp: "Ancho de banda entre 200 y 250 Hz/píxel, TR 5 ms, sin el aviso de lectura.",
      err: () => errores(
        [RM.C.seq !== "SSFP" || RM.C.TRb !== 5, "El ejercicio es con el bSSFP de TR 5 ms: no cambies la secuencia ni el TR."],
        [RM.P.BW < 200, `Con ${RM.P.BW} Hz/píxel la lectura dura ${f1(1000 / RM.P.BW)} ms y no entra en 5 ms.`],
        [RM.P.BW > 250, `${RM.P.BW} Hz/píxel entra, pero pierde SNR de más: buscá el mínimo que entra.`]) },
    "V-D5": { niv: "Avanzado", obj: "Saber qué parámetro manda en el SAR.", ini: "1,5 T, T2 TSE con refoco de 180°.",
      esp: "SAR ≤ 50 % del inicial con el mismo TE efectivo.",
      err: () => { const q = D["V-D5"], s = RM.seguridad().sar / q.sar0; return errores(
        [s > 0.5 + 1e-9, `El SAR quedó al ${f0(s * 100)} % del inicial: probá bajar el ángulo de refoco (el SAR va con el cuadrado del ángulo).`],
        [RM.teEf() !== q.te0, `El TE efectivo cambió (${f0(RM.teEf())} ms, era ${f0(q.te0)}).`]); } },
    "V-D6": { niv: "Avanzado", obj: "Distinguir entre esconder el Gibbs y corregirlo.", ini: "1,5 T, Gibbs con matriz de fase 96, sin filtro.",
      esp: "Matriz de fase ≥ 192 sin filtro.",
      err: () => { const A = RM.artefactos.A; return errores(
        [A.gFil, "El filtro esconde las líneas pero borronea: es justo la resolución que se pedía no perder."],
        [A.gNy < 192, `Matriz de fase ${A.gNy}: subila a 192 o más para que las líneas queden finas y pegadas al borde.`]); } },
  };

  /* ---------- casos con restricciones (solo práctica) ---------- */
  const NUEVOS = {
    "E-IMP": { niv: "Avanzado", tab: "contraste", tit: "Implante en la rodilla a 1,5 T",
      obj: "Elegir secuencia y parámetros para reducir el artefacto metálico sin pasarse de tiempo.",
      consigna: "Paciente con implante metálico en la rodilla, equipo de 1,5 T. Armá un protocolo que reduzca el artefacto del metal en 3:00 o menos.",
      ini: "1,5 T, rodilla sagital, T1 en eco de gradiente (TR 250, TE 5, 70°), protocolo de referencia (150 Hz/píxel, NEX 2).",
      esp: "Spin eco o STIR (TSE, no eco de gradiente), ancho de banda ≥ 300 Hz/píxel (el doble de la referencia: la mitad de distorsión), tiempo ≤ 3:00 y SNR ≥ 50 % de la referencia. Las dos últimas cifras son reglas del ejercicio, no valores medidos.",
      explic: "El metal cambia el campo alrededor: el eco de gradiente pierde señal (no tiene 180° que reenfoque) y todas las secuencias se distorsionan en la dirección de frecuencia, tanto más cuanto menor el ancho de banda (distorsión = Δf ÷ ancho de banda por píxel). Por eso se recomiendan TSE, ancho de banda alto y STIR en lugar de saturación grasa espectral (Hargreaves y col., AJR 2011). Un campo más bajo también ayuda: Δf es proporcional a B0.",
      pasos: [{ setup: () => { RM.aplicarCampo(1.5); anat("rodilla"); preset(5); Object.assign(RM.P, RM.P_REF); RM.vistas.contraste.mostrar(); },
        check: () => { const c = RM.calcP(); return { ok: RM.esTSE() && RM.P.BW >= 300 && c.secs <= 180 && c.rel >= 0.5,
          det: `Tu protocolo: ${RM.C.seq === "GRE" ? "eco de gradiente" : RM.C.seq === "SSFP" ? "bSSFP" : RM.C.seq === "IR" ? "IR (TSE)" : "spin eco (TSE)"}, ${RM.P.BW} Hz/píxel, tiempo ${tiempo(c.secs)}, SNR ${f0(c.rel * 100)} %.` }; } }],
      err: () => { const c = RM.calcP(); return errores(
        [!RM.esTSE(), "El eco de gradiente no tiene pulso de 180°: el desfase que produce el metal no se reenfoca y queda un agujero de señal grande. Pasá a spin eco o STIR."],
        [RM.P.BW < 300, `Con ${RM.P.BW} Hz/píxel la distorsión es grande: subí el ancho de banda (pestaña 2).`],
        [c.secs > 180, `Tiempo ${tiempo(c.secs)}: bajá NEX, matriz de fase o subí el ETL.`],
        [c.rel < 0.5, `SNR ${f0(c.rel * 100)} %: subir el ancho de banda cuesta SNR; recuperala con vóxel algo más grande o más NEX si el tiempo da.`]); } },
    "E-T1B": { niv: "Principiante", tab: "parametros", tit: "Recuperar la SNR de un T1 a 0,55 T",
      obj: "Compensar la menor señal del bajo campo con parámetros, sin perder resolución.",
      consigna: "A 0,55 T el T1 de referencia tiene poca SNR. Llevala al 80 % de la referencia de 1,5 T, en 4:00 o menos, con píxel ≤ 1,2 mm y espesor ≤ 6 mm.",
      ini: "0,55 T, cerebro, T1 TSE (TR 450, TE 10, ETL 3), protocolo de referencia.",
      esp: "SNR ≥ 80 %, tiempo ≤ 4:00, píxel en el plano ≤ 1,2 mm, espesor ≤ 6 mm. Son reglas del ejercicio.",
      explic: "La SNR crece con el volumen del vóxel y con √(matriz de fase × NEX ÷ ancho de banda), y en el simulador es proporcional al campo. A bajo campo el desplazamiento químico es menor (≈ 80 Hz), así que se puede bajar mucho el ancho de banda y ganar SNR casi gratis; después, más NEX (cuesta tiempo) y un poco más de espesor.",
      pasos: [{ setup: () => { RM.aplicarCampo(0.55); anat("cerebro"); preset(0); Object.assign(RM.P, RM.P_REF); RM.vistas.parametros.mostrar(); },
        check: () => { const c = RM.calcP(); return { ok: c.rel >= 0.8 && c.secs <= 240 && Math.max(c.dx, c.dy) <= 1.2 + 1e-9 && RM.P.Th <= 6,
          det: `SNR ${f0(c.rel * 100)} %, tiempo ${tiempo(c.secs)}, píxel ${nf(2).format(c.dx)} × ${nf(2).format(c.dy)} mm, espesor ${f1(RM.P.Th)} mm, ${RM.P.BW} Hz/píxel, NEX ${RM.P.NEX}.` }; } }],
      err: () => { const c = RM.calcP(); return errores(
        [c.rel < 0.8, `SNR ${f0(c.rel * 100)} %: probá primero bajar el ancho de banda (a 0,55 T el químico casi no molesta) y después subir NEX.`],
        [c.secs > 240, `Tiempo ${tiempo(c.secs)}: te pasaste; NEX y matriz de fase alargan.`],
        [Math.max(c.dx, c.dy) > 1.2 + 1e-9, `Píxel de ${nf(2).format(Math.max(c.dx, c.dy))} mm: perdiste resolución (FOV ÷ matriz).`],
        [RM.P.Th > 6, `Espesor ${f1(RM.P.Th)} mm: más de 6 mm.`]); } },
  };

  const LISTA = [...Object.keys(NUEVOS), ...Object.keys(EXTRA)];
  const ej = (id) => (NUEVOS[id] ? { id, ...NUEVOS[id] } : { id, ...D[id], ...EXTRA[id] });

  /* ---------- interfaz ---------- */
  let cur = null; // { id, paso }
  function lista() {
    $("#ejLista").innerHTML = LISTA.map((id) => { const e = ej(id); return `<button class="ej-item" data-id="${id}"><span class="sub">${e.niv}${NUEVOS[id] ? " · con restricciones" : ""}</span><b>${e.tit}</b><span class="mute">${e.obj}</span></button>`; }).join("");
  }
  function ficha(id) {
    const e = ej(id);
    $("#ejFicha").innerHTML = `<h3>${e.tit}</h3>
      <dl class="ej-dl"><dt>Objetivo</dt><dd>${e.obj}</dd><dt>Consigna</dt><dd>${e.consigna}</dd>
      <dt>Parámetros iniciales</dt><dd>${e.ini}</dd><dt>Resultado esperado</dt><dd>${e.esp}</dd>
      <dt>Dónde se hace</dt><dd>Pestaña <b>${TABS[e.tab]}</b> (podés usar las otras).</dd></dl>
      <div class="seg"><button class="btn pri" id="ejIr">Preparar el simulador y empezar</button><button class="btn" id="ejCerrar">Volver a la lista</button></div>`;
    $("#ejFicha").hidden = false; $("#ejLista").hidden = true;
    $("#ejIr").onclick = () => empezar(id); $("#ejCerrar").onclick = cerrar;
  }
  function banda() {
    const e = ej(cur.id), p = e.pasos[cur.paso];
    $("#ejBandaTit").textContent = `Ejercicio · ${e.tit}${e.pasos.length > 1 ? ` · paso ${cur.paso + 1} de ${e.pasos.length}` : ""}`;
    $("#ejBandaTxt").innerHTML = `${p.aviso ? `<b>${p.aviso}</b> ` : ""}${e.consigna}`;
    $("#ejRes").hidden = true; $("#ejBanda").hidden = false; document.body.classList.add("ev-desafio");
  }
  function empezar(id) { cur = { id, paso: 0 }; ej(id).pasos[0].setup(); banda(); location.hash = "#" + ej(id).tab; }
  function comprobar() {
    const e = ej(cur.id), r = e.pasos[cur.paso].check(), errs = r.ok ? [] : e.err();
    const ultimo = cur.paso >= e.pasos.length - 1;
    $("#ejRes").innerHTML = (r.ok ? `<p class="ej-ok"><b>✔ Bien.</b> ${r.det}</p>` : `<p class="ej-mal"><b>✘ Todavía no.</b> ${r.det}</p>${errs.length ? `<ul>${errs.map((x) => `<li>${x}</li>`).join("")}</ul>` : ""}`)
      + (r.ok && ultimo ? `<p><b>Fundamento:</b> ${e.explic}</p>` : "")
      + `<div class="seg">${r.ok && !ultimo ? '<button class="btn pri" id="ejSig">Siguiente paso</button>' : ""}${!r.ok ? '<button class="btn" id="ejFund">Ver el fundamento</button>' : ""}<button class="btn" id="ejSalir2">Terminar</button></div>`;
    $("#ejRes").hidden = false;
    const sig = document.getElementById("ejSig"); if (sig) sig.onclick = () => { cur.paso++; e.pasos[cur.paso].setup(); banda(); location.hash = "#" + e.tab; };
    const fu = document.getElementById("ejFund"); if (fu) fu.onclick = () => { $("#ejRes").insertAdjacentHTML("afterbegin", `<p><b>Fundamento:</b> ${e.explic}</p>`); fu.remove(); };
    document.getElementById("ejSalir2").onclick = salir;
  }
  function salir() { cerrar(); cur = null; $("#ejBanda").hidden = true; document.body.classList.remove("ev-desafio"); location.hash = "#evaluacion"; }
  function cerrar() { $("#ejFicha").hidden = true; $("#ejLista").hidden = false; }
  $("#ejLista").onclick = (e) => { const b = e.target.closest(".ej-item"); if (b) ficha(b.dataset.id); };
  $("#ejComprobar").onclick = comprobar; $("#ejSalir").onclick = salir;
  lista();

  RM.ejercicios = { NUEVOS, EXTRA, ej, cancelar: () => { if (cur) { cur = null; $("#ejBanda").hidden = true; document.body.classList.remove("ev-desafio"); } }, comprobar, empezar }; // para pruebas y para la evaluación
})();
