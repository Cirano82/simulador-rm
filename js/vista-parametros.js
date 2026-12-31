/* vista-parametros.js — pestaña 2: FOV, matriz, espesor, NEX, ancho de banda, ETL → SNR, tiempo y vóxel.
   SNR ∝ volumen del vóxel × √(matriz de fase × NEX ÷ ancho de banda por píxel)
   Tiempo = TR × NEX × concatenaciones × trenes por corte (18/12/2026, paso 39)
     trenes = líneas medidas ÷ ETL, redondeado para arriba
     líneas medidas = matriz de fase × (1 + sobremuestreo); con iPAT R: (líneas − 32) ÷ R + 32 (32 líneas de referencia)
   Calibrado contra los tiempos que da el equipo en 139 protocolos TSE 2D del Free.Star del servicio (FUENTES.md, ref. 34):
   mediana del error 3 %, 123 de 139 dentro del 10 %. No incluye Fourier parcial, FOV de fase rectangular ni preparación.
   SNR: el sobremuestreo suma líneas (× √(1 + sobremuestreo)); el iPAT las saca (÷ √R) y además pierde por el factor g
   de la bobina, que acá no se simula (refs. 41 y 42 de FUENTES.md).
   Cortes por TR (30/12/2026, paso 43; solo spin eco y TSE): cada corte ocupa ≈ tren de ecos (ETL × ESP, o el TE si no hay tren)
     + 15 ms de pulsos y gradientes (el mismo tiempo por corte que usa el SAR en fisica.js). Los 15 ms son una ESTIMACIÓN,
     no un dato de Siemens: con el t2_tse_sag lumbar del servicio (TR 3930, 15 cortes, turbo 17, ESP 13,8 ms) no pueden
     pasar de ≈ 27 ms. Si los cortes de cada concatenación no entran en el TR, se avisa (el equipo no deja medir así).
   La resolución se simula recortando el espacio k y la SNR agregando ruido complejo. */
"use strict";
(() => {
  const { $, N, PX, C, NOISE, nf, getK, fromK, draw } = RM;

  const REF = { FOV: 230, Nx: 256, Ny: 256, Th: 5, NEX: 2, BW: 150, OS: 0, R: 1, Conc: 1, Cortes: 20 }; // protocolo de referencia (100 % de SNR)
  const REF_LIN = 32; // líneas de referencia del iPAT: las que usan la mayoría de los protocolos del servicio (ref. 34)
  const REF_ETL = 16;
  const T_PULSOS = 15; // ms por corte para pulsos y gradientes fuera del tren: ESTIMADO (ver arriba), no es dato de Siemens
  const P = RM.P = { ...REF }; // compartido: la pestaña 1 lo usa para estimar el PNS y para los avisos de lectura
  RM.P_REF = REF;              // la pestaña 1 vuelve al ancho de banda de referencia al elegir un preset
  const pIds = { FOV: "pFOV", Nx: "pNx", Ny: "pNy", Th: "pTh", NEX: "pNEX", BW: "pBW", OS: "pOS", R: "pR", Conc: "pConc", Cortes: "pCortes" };
  for (const [k, id] of Object.entries(pIds)) document.getElementById(id).oninput = (e) => { P[k] = +e.target.value; syncP(false); };
  // El ETL es el mismo de la pestaña 1: cambia el tiempo y también el borroneado de la imagen
  $("#pETL").oninput = (e) => { C.ETL = +e.target.value; RM.actualizarImagen(); syncP(false); };
  $("#pRef").onclick = () => { Object.assign(P, REF); if (C.ETL !== REF_ETL) { C.ETL = REF_ETL; RM.actualizarImagen(); } syncP(); };

  // SNR relativa, tiempo y vóxel (también los usa la evaluación para corregir los desafíos)
  RM.calcP = () => {
    const tse = RM.esTSE(), etl = tse ? C.ETL : 1, TR = RM.trActual();
    const dx = P.FOV / P.Nx, dy = P.FOV / P.Ny, vox = dx * dy * P.Th;
    // La referencia es el mismo protocolo a 1,5 T; la SNR de base crece ≈ en proporción al campo
    const os = (P.OS || 0) / 100, R = P.R || 1, conc = P.Conc || 1;
    const rel = vox / ((REF.FOV / REF.Nx) * (REF.FOV / REF.Ny) * REF.Th) * Math.sqrt((P.Ny * P.NEX / P.BW) / (REF.Ny * REF.NEX / REF.BW)) * (RM.B0 / 1.5)
      * Math.sqrt((1 + os) / R);
    const lineas = P.Ny * (1 + os), medidas = R > 1 ? (lineas - REF_LIN) / R + REF_LIN : lineas;
    const trenes = Math.ceil(medidas / etl - 1e-9);
    // Cortes por TR (solo spin eco y TSE): tiempo por corte estimado = tren de ecos + 15 ms
    const cortes = P.Cortes || REF.Cortes, tCorte = tse ? RM.durTren() + T_PULSOS : 0;
    const porTR = tse ? Math.max(1, Math.floor(TR / tCorte)) : Infinity, porConc = Math.ceil(cortes / conc);
    const noEntran = tse && porConc > porTR;
    return { tse, etl, dx, dy, vox, rel, lineas, medidas, trenes, secs: TR * P.NEX * conc * trenes / 1000,
      cortes, tCorte, porTR, porConc, noEntran, trMin: porConc * tCorte, concMin: tse ? Math.ceil(cortes / porTR) : 1 };
  };

  function syncP(setInputs = true) {
    if (setInputs) { for (const [k, id] of Object.entries(pIds)) document.getElementById(id).value = P[k]; $("#pETL").value = C.ETL; }
    const { tse, etl, dx, dy, vox, rel, medidas, trenes, secs, cortes, tCorte, porTR, porConc, noEntran, trMin, concMin } = RM.calcP(); $("#rETL").style.display = tse ? "" : "none";
    $("#oFOV").textContent = P.FOV + " mm"; $("#oNx").textContent = P.Nx; $("#oNy").textContent = P.Ny; $("#oTh").textContent = nf(1).format(P.Th) + " mm";
    $("#oNEX").textContent = P.NEX; $("#oBW").textContent = P.BW + " Hz/px"; $("#oETL").textContent = etl;
    $("#oOS").textContent = P.OS ? P.OS + " %" : "no"; $("#oR").textContent = P.R > 1 ? "× " + P.R : "no"; $("#oConc").textContent = P.Conc; $("#oCortes").textContent = P.Cortes;
    $("#fSNR b").textContent = nf(0).format(rel * 100) + " %"; $("#fSNR").classList.toggle("bad", rel < 0.6);
    const sTot = Math.round(secs); // se redondea antes de separar minutos y segundos (si no, 59,7 s daba "0:60")
    $("#fTime").textContent = `${Math.floor(sTot / 60)}:${String(sTot % 60).padStart(2, "0")}`;
    $("#fVox").textContent = `${nf(2).format(dx)}×${nf(2).format(dy)}×${nf(1).format(P.Th)}`;

    // Imagen: recorte del espacio k + ruido complejo (queda Rician en magnitud)
    const K = getK(), kx = Math.min(N / 2, (N * PX / dx) / 2), ky = Math.min(N / 2, (N * PX / dy) / 2);
    const Z = fromK(K, (fx, fy) => (Math.abs(fx) < kx && Math.abs(fy) < ky ? 1 : 0));
    const mx = RM.maxIMG();
    const sigma = mx / (40 * rel); // referencia a 1,5 T casi limpia; a 0,55 T, con el mismo protocolo, se nota el granulado
    const out = new Float32Array(N * N); for (let i = 0; i < N * N; i++) out[i] = Math.hypot(Z.re[i] + NOISE[2 * i] * sigma, Z.im[i] + NOISE[2 * i + 1] * sigma);
    draw($("#imgP"), out, N, N, mx * 0.92);
    $("#tagP").textContent = `${RM.esReal() ? "Imagen real · " : ""}${RM.tesla()} · SNR ${nf(0).format(rel * 100)} % · ${$("#fTime").textContent} · vóxel ${nf(1).format(vox)} mm³`;

    // Notas
    const csh = RM.hzGrasa() / P.BW, otro = RM.otroCampo(), notes = [];
    if (RM.B0 < 1.5) notes.push(`A ${RM.tesla()} la SNR de base es ≈ ${nf(0).format(RM.B0 / 1.5 * 100)} % de la de 1,5 T: con el protocolo de referencia ya arrancás más abajo. Se compensa con vóxel más grande, más NEX o menos ancho de banda (a bajo campo el desplazamiento químico es chico y lo permite).`);
    notes.push(`Desplazamiento químico agua-grasa a ${RM.tesla()}: ${nf(2).format(csh)} píxeles (${nf(1).format(csh * dx)} mm). A ${RM.tesla(otro)}, con el mismo ancho de banda, serían ${nf(2).format(RM.hzGrasa(otro) / P.BW)} píxeles.`);
    const largo = RM.largoFase(), alias = P.FOV < largo;
    if (alias) notes.push(`<b>Atención:</b> con FOV de ${P.FOV} mm ${RM.esReal() ? `lo que se ve en la imagen (≈ ${largo} mm de alto)` : "la cabeza (≈ 22 cm de largo)"} no entra en la dirección de fase y va a aparecer aliasing. Mirá la pestaña Artefactos.`);
    if (RM.esReal()) notes.push("Con imagen real cambian la resolución, el ruido y el tiempo; el contraste es el de la imagen cargada (el ETL acá solo cambia el tiempo).");
    else if (RM.modo !== "principiante" && tse && etl > 1) notes.push(`Con ETL ${etl} el tiempo baja ${etl} veces, pero el tren dura ${nf(0).format(RM.durTren())} ms: si es largo frente al T2, la imagen se borronea (comparalo en la pestaña 1).`);
    if (RM.modo !== "principiante") {
      const tr = nf(0).format(RM.trActual()), nC = P.Conc > 1 ? ` × ${P.Conc} concatenaciones` : "";
      notes.push(`Tiempo = TR (${tr} ms) × NEX (${P.NEX})${nC} × ${trenes} ${etl > 1 ? "trenes de ecos" : "líneas"} por corte. Se miden ${nf(0).format(medidas)} líneas de fase${P.OS ? ` (con ${P.OS} % de sobremuestreo)` : ""}${P.R > 1 ? `, con iPAT × ${P.R} y ${REF_LIN} líneas de referencia` : ""}${etl > 1 ? `, ${etl} por tren` : ""}. Con los protocolos del equipo del servicio, esta cuenta da casi siempre el tiempo de la consola con menos de 10 % de diferencia; no incluye Fourier parcial ni FOV de fase rectangular.`);
      if (tse && !RM.esReal()) {
        const tc = nf(0).format(tCorte), tren = etl > 1 ? `tren de ${etl} ecos × ${nf(1).format(RM.C.ESP)} ms` : `TE de ${nf(0).format(RM.C.TE)} ms`;
        if (noEntran) notes.push(`<b>No entran los cortes:</b> cada corte ocupa ≈ ${tc} ms (${tren} + ${T_PULSOS} ms de pulsos y gradientes, estimado) y en un TR de ${tr} ms entran ${porTR}. Pedís ${porConc} por ${P.Conc > 1 ? "concatenación" : "TR"}. El equipo no deja medir así: subí el TR a ${nf(0).format(Math.ceil(trMin / 10) * 10)} ms o más (cambia el contraste), bajá a ${porTR * P.Conc} cortes o usá ${concMin} concatenaciones (el tiempo se multiplica).`);
        else notes.push(`Cortes: ${cortes} en ${P.Conc > 1 ? P.Conc + " concatenaciones (" + porConc + " por TR)" : "un TR"}. Cada corte ocupa ≈ ${tc} ms (${tren} + ${T_PULSOS} ms de pulsos y gradientes, estimado; no es un dato de Siemens): en este TR entran hasta ${porTR}.`);
      }
      if (P.R > 1) notes.push(`El iPAT × ${P.R} mide menos líneas: ahorra tiempo y la SNR cae al menos √${P.R} (más, según la bobina: el factor g no se simula). Hace falta una bobina con varios elementos.`);
    }
    if (rel < 0.6) notes.push("<b>SNR baja:</b> subí el espesor, los NEX o bajá el ancho de banda; o achicá la matriz.");
    $("#pNote").innerHTML = notes.join("<br>"); $("#pNote").classList.toggle("warn", alias || rel < 0.6 || (noEntran && RM.modo !== "principiante" && !RM.esReal()));
  }

  // Al pasar a Principiante el ancho de banda, el sobremuestreo, el iPAT, las concatenaciones y los cortes (ocultos) vuelven a los de referencia
  const modo = (m) => { if (m === "principiante") Object.assign(P, { BW: REF.BW, OS: REF.OS, R: REF.R, Conc: REF.Conc, Cortes: REF.Cortes }); };

  RM.vistas.parametros = { mostrar: syncP, modo };
})();
