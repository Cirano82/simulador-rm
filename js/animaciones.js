/* animaciones.js — botón «Animaciones» del encabezado: abre las escenas de animacion.html encima del simulador (pedido de Roman, 31/12/2026).
   Van en un marco aparte (iframe): si una escena falla, el simulador sigue andando, y al volver queda todo como estaba.
   En simulador.html las escenas viajan adentro (RM.ANIMACION_HTML, lo pone herramientas/armar-un-archivo.py); si no, se abre animacion.html.
   El botón se oculta durante la evaluación (estilos.css). */
"use strict";
(() => {
  const { $ } = RM;
  const capa = $("#animCapa"), btn = $("#btnAnimaciones");
  let marco = null;

  function mostrar(si) {
    capa.hidden = !si;
    document.body.classList.toggle("con-animacion", si);
    [...document.body.children].forEach((e) => { if (e !== capa) e.inert = si; });
    if (si) marco.focus(); else btn.focus();
  }
  btn.onclick = () => {
    if (!marco) { // se carga recién la primera vez; después conserva la escena en la que quedó
      marco = document.createElement("iframe");
      marco.title = "Animaciones: cómo se forma la imagen"; marco.allow = "fullscreen *"; // con «*»: abierto con doble clic (file://) el navegador trata al marco como de otro sitio y sin eso bloquea la pantalla completa
      if (RM.ANIMACION_HTML) marco.srcdoc = RM.ANIMACION_HTML; else marco.src = "animacion.html";
      marco.onload = () => { if (!capa.hidden) marco.focus(); }; // para que anden las flechas y el presentador
      capa.appendChild(marco);
    }
    history.pushState({ animacion: true }, ""); // así el «atrás» del celular vuelve al simulador
    mostrar(true);
  };
  $("#animVolver").onclick = () => history.back();
  addEventListener("popstate", () => { if (!capa.hidden) mostrar(false); });
})();
