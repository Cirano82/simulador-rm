/* vista-contraste.js — pestaña 1: secuencia y parámetros, barras de señal, curvas T1/T2
   y un tercer gráfico que cambia según la secuencia:
   TSE → tren de ecos; GRE spoiled → camino al estado estacionario; bSSFP → perfil de bandas. */
"use strict";
(() => {
  const { $, TIS, C, nf, ms, col, tiNull, draw, lineChart, epg, tesla } = RM;
  const T1 = (k) => RM.tej(k).T1; // T1 del campo elegido, en la anatomía activa (rodilla.js)
  // T1 de sustancia blanca, gris y grasa a 0,55 o 1,5 T, tomados de la tabla con fuentes (tejidos.js)
  const t1De = (b0, ks = ["SB", "SG", "GR"]) => ks.map((k) => nf(0).format(RM.DATOS[k].T1[b0 === 0.55 ? 0 : 1][0])).join(", ").replace(/, ([^,]*)$/, " y $1");

  // Presets ilustrativos (pendiente: reemplazar por los protocolos reales del servicio)
  const PRESETS = [
    { n: "T1", p: { seq: "SE", TR: 450, TE: 10, ETL: 3 } }, { n: "T2", p: { seq: "SE", TR: 4000, TE: 100, ETL: 16 } },
    { n: "DP", p: { seq: "SE", TR: 3000, TE: 10, ETL: 7 } }, { n: "FLAIR", p: { seq: "IR", TR: 8000, TE: 100, ETL: 16, TI: "csf" } },
    { n: "STIR", p: { seq: "IR", TR: 4000, TE: 40, ETL: 12, TI: "fat" } }, { n: "T1 GRE", p: { seq: "GRE", TR: 250, TE: 5, FA: 70 } },
    { n: "bSSFP", p: { seq: "SSFP", TRb: 5, FA: 60 }, BW: 500 }, // con 150 Hz/píxel la lectura (6,7 ms) no entra en el TR de 5 ms
  ];
  // En la rodilla, la DP se hace como en los protocolos clínicos de rodilla: TE ≈ 30 ms (Jordan y col. 2013, DP TSE TR 3000, TE 29, ETL 6)
  const PRESET_ROD = { DP: { seq: "SE", TR: 3000, TE: 30, ETL: 6 } };
  const SEQS = [{ k: "SE", n: "Spin eco / TSE" }, { k: "IR", n: "Inversión-recuperación (TSE)" }, { k: "GRE", n: "GRE spoiled" }, { k: "SSFP", n: "GRE balanceado (bSSFP)" }];
  // Cómo se llama cada secuencia en el equipo del servicio (verificado en su guía de referencia, ver RM.enElEquipo)
  const EQUIPO_SEQ = {
    SE: () => (C.ETL > 1 ? "<b>TSE</b> (Turbo SE)" : "<b>SE</b> (con un solo eco por TR)"),
    IR: () => "<b>TSE</b> con <b>Preparación magn.</b> = IR",
    GRE: () => "<b>FLASH</b> (GRE con las pérdidas de RF, el <i>spoiling</i>, activadas)",
    SSFP: () => "<b>TrueFISP</b>",
  };
  const SLIDERS = ["TE", "TI", "FA", "ETL", "ESP", "ALFA", "PPM"];
  let preset = "T2";

  // bSSFP solo aparece en el modo Avanzado (clase "avz")
  $("#presets").innerHTML = PRESETS.map((p, i) => `<button data-i="${i}"${p.p.seq === "SSFP" ? ' class="avz"' : ""}>${p.n}</button>`).join("");
  $("#seqs").innerHTML = SEQS.map((s) => `<button data-k="${s.k}"${s.k === "SSFP" ? ' class="avz"' : ""}>${s.n}</button>`).join("");
  $("#presets").onclick = (e) => {
    const b = e.target.closest("button"); if (!b) return;
    const p = PRESETS[+b.dataset.i]; preset = p.n; Object.assign(C, { ESP: 10, ALFA: 180 }, RM.anat === "rodilla" && PRESET_ROD[p.n] ? PRESET_ROD[p.n] : p.p);
    // Cada preset es un protocolo: también fija el ancho de banda (pestaña 2); el de referencia salvo que diga otro
    RM.P.BW = p.BW || RM.P_REF.BW;
    // "csf" / "fat": el TI se calcula para anular el LCR o la grasa con el tiempo de recuperación real
    if (p.p.TI === "csf") C.TI = Math.round(tiNull(T1("LCR"), RM.trRec()) / 5) * 5;
    if (p.p.TI === "fat") C.TI = Math.round(tiNull(T1("GR"), RM.trRec()) / 5) * 5;
    syncC();
  };
  $("#seqs").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; C.seq = b.dataset.k; preset = null; ajustarTren(); syncC(); };
  $("#cTR").oninput = (e) => { C[C.seq === "SSFP" ? "TRb" : "TR"] = +e.target.value; preset = null; syncC(false); };
  for (const k of SLIDERS) $("#c" + k).oninput = (e) => { C[k] = +e.target.value; preset = null; ajustarTren(); syncC(false); };

  // Principiante no ve el ETL: si el TE pedido cae después del último eco del tren, el tren se alarga
  // solo para que el eco central quede en ese TE (si no, el TE se quedaba "trabado" sin explicación).
  function ajustarTren() {
    if (RM.modo !== "principiante" || !RM.esTSE() || C.ETL <= 1) return;
    const hace = Math.round(C.TE / C.ESP);
    if (hace > C.ETL) C.ETL = Math.min(+$("#cETL").max, hace);
  }

  // El slider de TR cambia de escala en bSSFP (milisegundos, no segundos)
  function configTR() {
    const s = $("#cTR");
    if (C.seq === "SSFP") { s.min = 3; s.max = 20; s.step = 0.5; s.value = C.TRb; }
    else { s.min = 50; s.max = 10000; s.step = 10; s.value = C.TR; }
  }
  const show = (id, on) => { $(id).style.display = on ? "" : "none"; };

  function syncC(setInputs = true) {
    const tse = RM.esTSE(), ssfp = C.seq === "SSFP", gre = C.seq === "GRE";
    if (setInputs) { configTR(); for (const k of SLIDERS) $("#c" + k).value = C[k]; }
    const teEf = RM.teEf(), nc = RM.ecoCentral(), dur = RM.durTren();

    $("#oTR").textContent = ssfp ? nf(1).format(C.TRb) + " ms" : ms(C.TR);
    $("#oTE").textContent = teEf + " ms"; $("#oTI").textContent = C.TI + " ms"; $("#oFA").textContent = C.FA + "°";
    $("#oETL1").textContent = C.ETL; $("#oESP").textContent = nf(1).format(C.ESP) + " ms"; $("#oALFA").textContent = C.ALFA + "°";
    $("#oPPM").textContent = nf(1).format(C.PPM) + " ppm";
    show("#rTE", !ssfp); show("#rTI", C.seq === "IR"); show("#rFA", gre || ssfp);
    show("#rETL1", tse); show("#rESP", tse && C.ETL > 1); show("#rALFA", tse); show("#rPPM", ssfp);
    [...$("#seqs").children].forEach((b) => b.setAttribute("aria-pressed", b.dataset.k === C.seq));
    $("#seqEquipo").innerHTML = RM.enElEquipo(EQUIPO_SEQ[C.seq]());
    [...$("#presets").children].forEach((b) => b.setAttribute("aria-pressed", PRESETS[+b.dataset.i].n === preset));

    // Nueva imagen de contraste: las otras pestañas parten de esta
    RM.actualizarImagen();
    draw($("#imgC"), RM.estado.IMG);
    const nombre = SEQS.find((s) => s.k === C.seq).n;
    $("#tagC").textContent = ssfp ? `bSSFP · TR ${nf(1).format(C.TRb)} · TE ${nf(2).format(C.TRb / 2)} · ${C.FA}°`
      : `${nombre} · TR ${C.TR} · TE ${tse ? teEf : C.TE}` + (C.seq === "IR" ? ` · TI ${C.TI}` : "") + (gre ? ` · ${C.FA}°` : "") + (tse && C.ETL > 1 && RM.modo !== "principiante" ? ` · ETL ${C.ETL}` : "") + (tse && C.ALFA < 180 ? ` · refoco ${C.ALFA}°` : "");

    // Barras de señal por tejido (la del centro del espacio k)
    const vis = TIS.filter((t) => t.c), S = vis.map((t) => RM.senal(t)), mx = Math.max(...S) || 1;
    $("#bars").innerHTML = vis.map((t, i) => `<div class="b"><span><em style="background:var(${t.c})"></em>${t.name}</span><i style="width:${(S[i] / mx * 100).toFixed(1)}%;background:var(${t.c})"></i><span class="num">${nf(0).format(S[i] / mx * 100)}</span></div>`).join("");

    // Texto explicativo
    const order = vis.map((t, i) => [t.name, S[i]]).sort((a, b) => b[1] - a[1]);
    let txt = `Más brillante: <b>${order[0][0]}</b>. Más oscuro: <b>${order[order.length - 1][0]}</b>. `;
    const rec = RM.trRec(), rod = RM.anat === "rodilla";
    if (C.seq === "IR") txt += `Con TR ${ms(C.TR)} (y ${ms(rec)} de recuperación después del tren), el TI que anula la grasa es ≈ <b>${nf(0).format(tiNull(T1("GR"), rec))} ms</b> y el que anula ${RM.nombreLiquido()} ≈ <b>${ms(tiNull(T1("LCR"), rec))}</b> (a ${tesla()}). `;
    else if (gre) txt += `En eco de gradiente el decaimiento es por T2*, más rápido que el T2: con TE largo la imagen se oscurece rápido. `;
    else if (ssfp) txt += rod ? `En bSSFP el contraste depende del cociente T2/T1: el líquido y la grasa brillan; el músculo y el cartílago quedan más oscuros. El TE es la mitad del TR. ` : `En bSSFP el contraste depende del cociente T2/T1: el LCR y la grasa brillan; la sustancia gris y la blanca quedan oscuras, con poco contraste entre ellas. El TE es la mitad del TR. `;
    else txt += C.TR < 900 && teEf < 30 ? (rod ? "TR y TE cortos: domina el T1 (la grasa y la médula ósea brillan, el líquido queda oscuro). " : "TR y TE cortos: domina el T1 (la grasa y la sustancia blanca brillan, el LCR queda oscuro). ") : C.TR > 2500 && teEf > 70 ? (rod ? "TR y TE largos: domina el T2 (el líquido brilla). " : "TR y TE largos: domina el T2 (el LCR brilla). ") : C.TR > 2500 && teEf <= 30 ? "TR largo y TE corto: domina la densidad protónica. " : "Contraste mixto: ni TR ni TE están en la zona típica de una ponderación pura. ";
    const avz = RM.modo !== "principiante"; // los detalles del tren de ecos solo en Avanzado
    if (avz && tse && C.ETL > 1) {
      txt += `<br>TE efectivo <b>${teEf} ms</b>: el eco ${nc} de ${C.ETL} cae en el centro del espacio k. El tren dura ${dur} ms. `;
      if (nc < C.ETL / 2 - 0.5) txt += "Los ecos tardíos (con menos señal) llenan la periferia: los tejidos de T2 corto pierden detalle y se <b>borronean en fase</b>. ";
      else if (nc > C.ETL / 2 + 1.5) txt += "Los primeros ecos (con más señal) llenan la periferia: los <b>bordes se realzan</b> y puede aparecer un ribete. ";
    }
    if (avz && tse && C.ALFA < 180) txt += `<br>Refocos de ${C.ALFA}°: el primer eco baja a ${nf(0).format(Math.sin(C.ALFA * Math.PI / 360) ** 2 * 100)} % y los <b>ecos estimulados</b> sostienen la señal después. El SAR de los refocos baja a ≈ ${nf(0).format((C.ALFA / 180) ** 2 * 100)} % del de 180°. `;
    avisos(tse, gre, ssfp, dur, rec, teEf, avz);
    if (avz && gre) txt += "La señal se calcula pulso a pulso con EPG, con spoiling de RF: mirá abajo cuántos pulsos tarda en estabilizarse.";
    if (ssfp) txt += `Donde el campo no es homogéneo aparecen <b>bandas oscuras</b>, separadas cada ${nf(0).format(1000 / C.TRb)} Hz. Con TR más corto se separan más.`;
    // SAR y PNS (estimación): semáforo en Principiante, números en Avanzado
    const seg = RM.seguridad(), nivel = (v) => (v < 50 ? ["ok", "Bajo"] : v < 90 ? ["med", "Medio"] : ["bad", "Alto"]);
    const [cS, tS] = nivel(seg.sar), [cP, tP] = nivel(seg.pns);
    $("#segFacts").innerHTML = avz
      ? `<div class="${cS}"><b>${nf(0).format(seg.sar)} %</b><span>SAR estimado a ${tesla()}: % del límite, modo normal (educativo, no calibrado)</span></div><div class="${nivel(seg.sarOtro)[0]}"><b>${nf(0).format(seg.sarOtro)} %</b><span>El mismo protocolo a ${tesla(seg.otro)}</span></div><div class="${cP}"><b>${nf(0).format(seg.pns)} %</b><span>PNS estimado: % del umbral (educativo, no calibrado) · ${nf(0).format(seg.usada)} T/m/s</span></div>`
      : `<div class="${cS}"><b>${tS}</b><span>SAR (calentamiento por RF)</span></div><div class="${cP}"><b>${tP}</b><span>PNS (estimulación nerviosa)</span></div><div><b>×${nf(seg.otro > RM.B0 ? 1 : 2).format((seg.otro / RM.B0) ** 2)}</b><span>SAR del mismo protocolo a ${tesla(seg.otro)}</span></div>`;
    // Por encima del límite: el equipo no lo corre (la estimación no tiene fuente, por eso va acá y no en el cartel de avisos)
    const pasa = [seg.sar >= 100 ? "el SAR" : "", seg.pns >= 100 ? "el PNS" : ""].filter(Boolean);
    $("#segPasa").hidden = !pasa.length;
    const curaSAR = gre || ssfp ? "bajar el ángulo (flip) o subir el TR" : avz ? "bajar el ángulo de refoco o el ETL, o subir el TR" : "subir el TR";
    const curaPNS = avz ? "bajar el ancho de banda o agrandar el FOV (pestaña 2)" : "agrandar el FOV (pestaña 2)";
    const curas = [seg.sar >= 100 ? curaSAR : "", seg.pns >= 100 ? curaPNS : ""].filter(Boolean).join("; y para el PNS, ");
    $("#segPasa").innerHTML = pasa.length ? `<b>Por encima del límite (${pasa.join(" y ")}):</b> un equipo real no dejaría correr este protocolo. Habría que ${curas}. Es una estimación aproximada.` : "";
    const relSAR = nf(1).format((1.5 / 0.55) ** 2);
    txt += `<span class="txt-seg"><br>${avz ? `<b>Seguridad (estimación):</b> el SAR crece con el cuadrado del campo y del ángulo: con el mismo protocolo, a 0,55 T es ≈ ${relSAR} veces menor que a 1,5 T. El PNS depende de la pendiente de los gradientes: el de lectura acá es de ${nf(1).format(seg.G)} mT/m${seg.limitada ? `, y para entrar en el tiempo pediría ${nf(0).format(seg.pendiente)} T/m/s: un equipo típico de ${tesla()} (≈ ${RM.EQUIPO.Smax} T/m/s) no llega, así que alargaría el ESP o el TE mínimo` : ""}.` : `El SAR es cuánto calienta la radiofrecuencia al paciente: crece con el cuadrado del campo (a 0,55 T es ≈ ${relSAR} veces menor que a 1,5 T). El PNS es el cosquilleo por los gradientes.`}</span>`;
    // Nota del campo: cómo cambia el T1
    const tiG = nf(0).format(T1("GR") * Math.LN2);
    $("#campoNota").innerHTML = rod
      ? `A <b>${tesla()}</b> el T1 del músculo es ≈ ${T1("MU")} ms, el del cartílago ≈ ${T1("CA")} ms y el de la grasa ≈ ${T1("GR")} ms. Con menos campo el T1 es más corto (a 0,55 T: ${t1De(0.55, ["MU", "CA", "GR"])}; a 1,5 T: ${t1De(1.5, ["MU", "CA", "GR"])} ms; algunos son estimados, ver fuentes al pie): el T1 se logra con TR más cortos y el TI que anula la grasa en el STIR baja (acá ≈ ${tiG} ms con recuperación completa).`
      : `A <b>${tesla()}</b> el T1 de la sustancia blanca es ≈ ${T1("SB")} ms, el de la gris ≈ ${T1("SG")} ms y el de la grasa ≈ ${T1("GR")} ms. Con menos campo el T1 es más corto (a 0,55 T: ${t1De(0.55)}; a 1,5 T: ${t1De(1.5)} ms; fuentes al pie): el T1 se logra con TR más cortos y el TI que anula la grasa en el STIR baja (acá ≈ ${tiG} ms con recuperación completa). Cambiá el campo arriba y mirá cómo se mueven las curvas.`;
    $("#nullInfo").innerHTML = txt;
    RM.diagrama.dibujar();
    drawCurves();
  }

  /* Cartel "Un equipo real no lo permitiría" (idea 6, decidida por Roman el 05/12/2026: dejar y avisar).
     El simulador calcula igual la combinación imposible y explica por qué el equipo no la aceptaría.
     Solo física de definición, sin valores que necesiten fuente:
     tiempo de lectura Ts = 1 ÷ ancho de banda por píxel (pestaña 2). En SE el medio eco antes del centro
     tiene que entrar entre el refoco y el eco (TE/2 ≥ Ts/2 → ESP o TE ≥ Ts); en GRE, entre la excitación y
     el eco (TE ≥ Ts/2) y, la otra mitad, antes del siguiente pulso (TR ≥ TE + Ts/2); en bSSFP, TR ≥ Ts.
     Son mínimos: el equipo real suma la duración de los pulsos y las rampas. */
  function avisos(tse, gre, ssfp, dur, rec, teEf, avz) {
    const L = [], f1 = (v) => nf(1).format(v) + " ms";
    // 1. El tren de ecos (o el TI más el tren) no entra en el TR
    if (tse && dur >= C.TR) L.push(`<b>El tren de ecos no entra en el TR.</b> ${C.ETL > 1 ? `${C.ETL} ecos × ${f1(C.ESP)} = ${ms(dur)}` : `El eco llega a los ${ms(dur)}`} y el TR es de ${ms(C.TR)}: el siguiente pulso de 90° llegaría antes de terminar. El equipo sube el TR solo o no deja aceptar el protocolo: subí el TR${C.ETL > 1 ? (avz ? " o bajá el ETL o el ESP" : "") : " o bajá el TE"}.`);
    else if (C.seq === "IR" && C.TI >= rec) L.push(`<b>El TI y el tren de ecos no entran en el TR.</b> Después del tren quedan ${ms(rec)} hasta el TR, y el pulso de inversión tiene que ir ${ms(C.TI)} antes del 90°: no hay lugar. El equipo sube el TR o no deja aceptar el protocolo: subí el TR o bajá el TI${avz ? ", el ETL o el ESP" : ""}.`);
    // 2. GRE con TE igual o mayor que el TR
    if (gre && C.TE >= C.TR) L.push(`<b>El TE es más largo que el TR.</b> En eco de gradiente el eco tiene que formarse antes del siguiente pulso: con TR ${ms(C.TR)} el TE no puede ser ${ms(C.TE)}. El equipo sube el TR o no deja aceptar el protocolo.`);
    if (avz) {
      // 3. TSE: TE pedido fuera del tren de ecos
      if (tse && C.ETL > 1) {
        const n = Math.round(C.TE / C.ESP);
        if (n < 1 || n > C.ETL) L.push(`<b>No hay ningún eco en el TE pedido (${ms(C.TE)}).</b> Con ESP ${f1(C.ESP)} y ETL ${C.ETL}, los ecos caen cada ${f1(C.ESP)}, entre ${f1(C.ESP)} y ${ms(dur)}. El TE efectivo solo puede ser uno de esos ecos: el equipo usa el más cercano (${ms(teEf)}). Para otro TE, cambiá el ESP o el ETL.`);
      }
      // 4. La lectura no entra
      const BW = RM.P.BW, Ts = 1000 / BW, lect = `A ${BW} Hz/píxel la lectura de cada eco dura ${f1(Ts)} (1 ÷ ancho de banda por píxel)`;
      const fin = " Es un mínimo: el equipo además suma los pulsos y las rampas de los gradientes. Subí el ancho de banda (pestaña 2), con más ruido.";
      if (tse && C.ETL > 1 && C.ESP < Ts) L.push(`<b>La lectura no entra entre dos refocos.</b> ${lect}, y el ESP es de ${f1(C.ESP)}: el eco tiene que leerse entero entre un pulso de 180° y el siguiente. Es un mínimo: el equipo además suma los pulsos y las rampas de los gradientes. Subí el ESP, o el ancho de banda (pestaña 2), con más ruido.`);
      else if (tse && C.ETL === 1 && C.TE < Ts) L.push(`<b>La lectura no entra en el TE.</b> ${lect}: la mitad del eco se lee antes del centro, así que el TE tiene que ser al menos ${f1(Ts)} (la mitad entre el 90° y el 180° y la otra entre el 180° y el eco).${fin}`);
      if (gre && C.TE < Ts / 2) L.push(`<b>La lectura no entra en el TE.</b> ${lect}: la mitad se lee antes del centro del eco, así que el TE tiene que ser al menos ${f1(Ts / 2)}.${fin}`);
      else if (gre && C.TE < C.TR && C.TR < C.TE + Ts / 2) L.push(`<b>La lectura no termina antes del siguiente pulso.</b> ${lect}: después del TE (${ms(C.TE)}) falta leer ${f1(Ts / 2)}, y el TR es de ${ms(C.TR)}.${fin}`);
      if (ssfp && C.TRb < Ts) L.push(`<b>La lectura no entra en el TR.</b> ${lect} y el TR del bSSFP es de ${f1(C.TRb)}: en cada TR hay que leer un eco entero.${fin}`);
    }
    const el = $("#avisoC");
    el.hidden = !L.length;
    el.innerHTML = L.length ? `<h3>Un equipo real no lo permitiría</h3><ul>${L.map((x) => `<li>${x}</li>`).join("")}</ul><p class="mute" style="margin:6px 0 0">El simulador calcula la imagen igual, para que veas qué pasaría.</p>` : "";
  }

  const ms0 = (v) => nf(0).format(v) + " ms", n2 = (v) => nf(2).format(v);
  // Interpola linealmente una lista de puntos [x, y] (para dibujar series discretas)
  const interp = (pts) => (x) => {
    if (x <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; return y0 + (y1 - y0) * (x - x0) / (x1 - x0 || 1); }
    return pts[pts.length - 1][1];
  };

  function drawCurves() {
    const vis = TIS.filter((t) => t.c), tse = RM.esTSE(), ssfp = C.seq === "SSFP", gre = C.seq === "GRE";
    show("#curvesBox", !ssfp); show("#trenBox", !tse || C.ETL > 1);

    if (!ssfp) {
      if (C.seq === "IR") {
        $("#t1title").textContent = "Recuperación desde la inversión: dónde está cada tejido al llegar el TI";
        const xm = Math.min(10000, Math.max(1500, C.TI * 1.8));
        lineChart("fT1", xm, -1, 1, vis.map((t) => ({ name: t.name, color: col(t.c), f: (x) => t.PD * (1 - 2 * Math.exp(-x / t.T1)) })), [{ x: C.TI, label: "TI" }], ms, n2);
      } else {
        $("#t1title").textContent = "Recuperación T1: cuánto se recuperó cada tejido al llegar el TR";
        const xm = Math.min(10000, Math.max(1500, C.TR * 1.4));
        lineChart("fT1", xm, 0, 1, vis.map((t) => ({ name: t.name, color: col(t.c), f: (x) => t.PD * (1 - Math.exp(-x / t.T1)) })), [{ x: C.TR, label: "TR" }], ms, n2);
      }
      const te = RM.teEf(), xm2 = Math.max(200, te * 1.6);
      $("#t2title").textContent = gre ? "Decaimiento T2*: cuánto queda de cada tejido al momento del TE" : "Decaimiento T2: cuánto queda de cada tejido al momento del TE";
      lineChart("fT2", xm2, 0, 1, vis.map((t) => {
        const m0 = tse ? RM.mPrep(t) : t.PD * (1 - Math.exp(-C.TR / t.T1)), t2 = gre ? t.T2s : t.T2;
        return { name: t.name, color: col(t.c), f: (x) => m0 * Math.exp(-x / t2) };
      }), [{ x: te, label: tse && C.ETL > 1 ? "TE ef." : "TE" }], ms0, n2);
    }

    if (tse && C.ETL > 1) {
      $("#trenTitle").textContent = "Tren de ecos: la señal de cada tejido eco por eco";
      lineChart("fTren", C.ETL * C.ESP, 0, 1, vis.map((t) => {
        const m = RM.mPrep(t), e = RM.ecos(t), pts = [[0, m]];
        e.forEach((v, n) => pts.push([(n + 1) * C.ESP, m * v]));
        return { name: t.name, color: col(t.c), f: interp(pts) };
      }), [{ x: RM.teEf(), label: "TE ef." }], ms0, n2);
      $("#trenNote").innerHTML = `El eco que cae en el centro del espacio k (línea punteada) define el contraste; los demás llenan el resto de las líneas. Si la señal cambia mucho a lo largo del tren, la imagen se borronea (o se realzan los bordes). Con refocos de 180° la curva sigue el T2; con menos de 180° el primer eco cae y los siguientes se recuperan por los ecos estimulados.`;
    } else if (gre) {
      const npl = Math.max(20, Math.min(200, Math.ceil(3000 / C.TR)));
      $("#trenTitle").textContent = "Camino al estado estacionario: la señal pulso a pulso";
      lineChart("fTren", (npl - 1) * C.TR, 0, 1, vis.map((t) => {
        const r = epg.greSpoiled(t.T1, t.T2, C.TR, C.FA), f2 = t.PD * Math.exp(-C.TE / t.T2s), pts = [];
        for (let n = 0; n < npl; n++) pts.push([n * C.TR, f2 * r.trans[n]]);
        return { name: t.name, color: col(t.c), f: interp(pts) };
      }), [], ms, n2);
      $("#trenNote").innerHTML = `Los primeros pulsos dan mucha más señal que el estado estacionario: por eso el equipo descarta unos pulsos iniciales (pulsos <i>dummy</i>) antes de adquirir. Los tejidos de T1 largo (LCR) tardan más en estabilizarse. Con ángulos grandes el estado estacionario llega antes.`;
    } else if (ssfp) {
      const fmax = 1000 / C.TRb, hzMax = C.PPM * 42.58 * RM.B0, otro = RM.otroCampo();
      $("#trenTitle").textContent = "Perfil de bandas: la señal según el corrimiento de frecuencia del píxel";
      const marks = [{ x: fmax, label: "0 Hz" }];
      if (hzMax > 0 && hzMax < fmax) marks.push({ x: fmax + hzMax, label: "peor punto" });
      lineChart("fTren", 2 * fmax, 0, 1, vis.map((t) => ({
        name: t.name, color: col(t.c), f: (x) => t.PD * epg.ssfp(t.T1, t.T2, C.TRb, C.FA, 2 * Math.PI * (x - fmax) * C.TRb / 1000),
      })), marks, (x) => nf(0).format(x - fmax) + " Hz", n2);
      $("#trenNote").innerHTML = `La señal cae a cero cada vez que el corrimiento de frecuencia llega a ±${nf(0).format(fmax / 2)} Hz (medio ciclo por TR): ahí aparece una banda oscura. En esta imagen (${tesla()}) el peor punto está corrido ${nf(0).format(hzMax)} Hz. A ${tesla(otro)} la misma inhomogeneidad en ppm serían ${nf(0).format(C.PPM * 42.58 * otro)} Hz: los Hz crecen con el campo, por eso a bajo campo el bSSFP tiene muchas menos bandas.`;
    }
  }

  // Redibujar las curvas si cambia el tamaño de la ventana
  const ro = new ResizeObserver(() => { if (RM.estado.ruta === "contraste") { drawCurves(); RM.diagrama.dibujar(); } });
  ro.observe($("#fT1")); ro.observe($("#fT2")); ro.observe($("#fTren")); ro.observe($("#fSeq"));

  // Al volver a la pestaña se resincroniza todo (el ETL puede haber cambiado en la pestaña 2)
  // Al pasar a Principiante: lo que no se ve vuelve a valores normales (refoco 180°, ESP 10 ms, sin bSSFP)
  function modo(m) {
    if (m !== "principiante") return;
    Object.assign(C, { ALFA: 180, ESP: 10 });
    if (C.seq === "SSFP") { Object.assign(C, PRESETS[1].p); preset = "T2"; }
    ajustarTren();
    RM.actualizarImagen();
  }

  // Al cambiar el campo: si el preset tiene un TI calculado (FLAIR, STIR), se recalcula con los T1 nuevos
  function campo() {
    const p = PRESETS.find((x) => x.n === preset);
    if (p && p.p.TI) C.TI = Math.round(tiNull(T1(p.p.TI === "csf" ? "LCR" : "GR"), RM.trRec()) / 5) * 5;
  }

  RM.vistas.contraste = { iniciar: syncC, mostrar: syncC, modo, campo };
  RM.contraste = { soltarPreset: () => { preset = null; } }; // los protocolos del servicio (protocolos-servicio.js) no son un preset de esta lista
})();
