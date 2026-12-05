/* vista-parametros.js — pestaña 2: FOV, matriz, espesor, NEX, ancho de banda, ETL → SNR, tiempo y vóxel.
   SNR ∝ volumen del vóxel × √(matriz de fase × NEX ÷ ancho de banda por píxel)
   Tiempo = TR × matriz de fase × NEX ÷ ETL
   La resolución se simula recortando el espacio k y la SNR agregando ruido complejo. */
"use strict";
(() => {
  const { $, N, PX, C, NOISE, nf, getK, fromK, draw } = RM;

  const REF = { FOV: 230, Nx: 256, Ny: 256, Th: 5, NEX: 2, BW: 150 }; // protocolo de referencia (100 % de SNR)
  const REF_ETL = 16;
  const P = RM.P = { ...REF }; // compartido: la pestaña 1 lo usa para estimar el PNS y para los avisos de lectura
  RM.P_REF = REF;              // la pestaña 1 vuelve al ancho de banda de referencia al elegir un preset
  const pIds = { FOV: "pFOV", Nx: "pNx", Ny: "pNy", Th: "pTh", NEX: "pNEX", BW: "pBW" };
  for (const [k, id] of Object.entries(pIds)) document.getElementById(id).oninput = (e) => { P[k] = +e.target.value; syncP(false); };
  // El ETL es el mismo de la pestaña 1: cambia el tiempo y también el borroneado de la imagen
  $("#pETL").oninput = (e) => { C.ETL = +e.target.value; RM.actualizarImagen(); syncP(false); };
  $("#pRef").onclick = () => { Object.assign(P, REF); if (C.ETL !== REF_ETL) { C.ETL = REF_ETL; RM.actualizarImagen(); } syncP(); };

  // SNR relativa, tiempo y vóxel (también los usa la evaluación para corregir los desafíos)
  RM.calcP = () => {
    const tse = RM.esTSE(), etl = tse ? C.ETL : 1, TR = RM.trActual();
    const dx = P.FOV / P.Nx, dy = P.FOV / P.Ny, vox = dx * dy * P.Th;
    // La referencia es el mismo protocolo a 1,5 T; la SNR de base crece ≈ en proporción al campo
    const rel = vox / ((REF.FOV / REF.Nx) * (REF.FOV / REF.Ny) * REF.Th) * Math.sqrt((P.Ny * P.NEX / P.BW) / (REF.Ny * REF.NEX / REF.BW)) * (RM.B0 / 1.5);
    return { tse, etl, dx, dy, vox, rel, secs: TR * P.Ny * P.NEX / etl / 1000 };
  };

  function syncP(setInputs = true) {
    if (setInputs) { for (const [k, id] of Object.entries(pIds)) document.getElementById(id).value = P[k]; $("#pETL").value = C.ETL; }
    const { tse, etl, dx, dy, vox, rel, secs } = RM.calcP(); $("#rETL").style.display = tse ? "" : "none";
    $("#oFOV").textContent = P.FOV + " mm"; $("#oNx").textContent = P.Nx; $("#oNy").textContent = P.Ny; $("#oTh").textContent = nf(1).format(P.Th) + " mm";
    $("#oNEX").textContent = P.NEX; $("#oBW").textContent = P.BW + " Hz/px"; $("#oETL").textContent = etl;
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
    if (rel < 0.6) notes.push("<b>SNR baja:</b> subí el espesor, los NEX o bajá el ancho de banda; o achicá la matriz.");
    $("#pNote").innerHTML = notes.join("<br>"); $("#pNote").classList.toggle("warn", alias || rel < 0.6);
  }

  // Al pasar a Principiante el ancho de banda (oculto) vuelve al de referencia
  const modo = (m) => { if (m === "principiante") P.BW = REF.BW; };

  RM.vistas.parametros = { mostrar: syncP, modo };
})();
