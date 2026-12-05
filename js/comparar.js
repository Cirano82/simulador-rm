/* comparar.js — pestaña 1: fija la imagen actual al lado de la que se va calculando,
   para comparar dos secuencias, dos parámetros o dos campos. Solo copia lo que ya se ve
   (no recalcula nada). Va después de vista-contraste.js. */
"use strict";
(() => {
  const { $ } = RM;
  $("#btnFijar").onclick = () => {
    const src = $("#imgC"), dst = $("#imgRef");
    dst.width = src.width; dst.height = src.height; dst.style.aspectRatio = src.style.aspectRatio;
    dst.getContext("2d").drawImage(src, 0, 0);
    $("#tagRef").textContent = `${$("#tagC").textContent} · ${RM.tesla()}`;
    $("#refC").hidden = false; $("#cmpC").classList.add("doble");
    $("#btnQuitar").hidden = false; $("#btnFijar").textContent = "Fijar de nuevo";
    $("#cmpNota").textContent = "A la izquierda, la imagen que se va calculando; a la derecha, la fijada.";
  };
  $("#btnQuitar").onclick = () => {
    $("#refC").hidden = true; $("#cmpC").classList.remove("doble");
    $("#btnQuitar").hidden = true; $("#btnFijar").textContent = "Fijar para comparar";
    $("#cmpNota").textContent = "Fijá la imagen, cambiá la secuencia, un parámetro o el campo, y mirá las dos lado a lado.";
  };
})();
