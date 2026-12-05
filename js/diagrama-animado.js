/* diagrama-animado.js — pestaña 1: recorre el diagrama de la secuencia de izquierda a derecha
   con un cursor. Lo que ya pasó queda encendido, lo que falta queda tenue, y abajo se explica
   el bloque por el que va pasando. Solo mira el dibujo de diagrama.js (no cambia ningún valor).
   Velocidad constante en pantalla: los tramos cortados (//) pasan rápido, como en el dibujo. */
"use strict";
(() => {
  const { $, esc } = RM;
  const DURA = 9000, PAUSA = 1200; // ms por recorrido y pausa antes de repetir
  let anim = null, t0 = 0;
  const fig = $("#fSeq"), btn = $("#btnAnimar"), paso = $("#seqPaso");
  const ORDEN = { "RF": 0, "G corte": 1, "G fase": 2, "G lectura": 3, "ADC": 4 };

  function cuadro(ahora) {
    const s = fig.querySelector("svg"), base = s.querySelector("line");
    if (!base || !fig.offsetParent) { anim = requestAnimationFrame(cuadro); return; }
    const xa = +base.getAttribute("x1"), xb = +base.getAttribute("x2");
    let f = (ahora - t0) / DURA;
    if (f > 1 + PAUSA / DURA) { t0 = ahora; f = 0; }
    const x = xa + Math.min(f, 1) * (xb - xa);
    let cur = s.querySelector(".diag-cursor");
    if (!cur) {
      cur = document.createElementNS("http://www.w3.org/2000/svg", "line"); cur.setAttribute("class", "diag-cursor");
      cur.setAttribute("y1", 4); cur.setAttribute("y2", s.clientHeight - 4); s.appendChild(cur);
    }
    cur.setAttribute("x1", x); cur.setAttribute("x2", x);
    let activo = null, yActivo = Infinity;
    s.querySelectorAll("g[data-tip]").forEach((g) => {
      const b = g.getBBox(), dentro = x >= b.x && x <= b.x + b.width;
      g.classList.toggle("diag-futuro", b.x > x);
      g.classList.toggle("diag-activo", dentro);
      if (dentro && b.y < yActivo) { activo = g; yActivo = b.y; } // el de más arriba (RF primero)
    });
    if (activo) paso.innerHTML = `<b>${esc(activo.dataset.tit)}.</b> ${esc(activo.dataset.tip)}`;
    else if (f >= 1) paso.innerHTML = "<b>Fin del recorrido.</b> Vuelve a empezar en un momento.";
    anim = requestAnimationFrame(cuadro);
  }
  function parar() {
    cancelAnimationFrame(anim); anim = null;
    const s = fig.querySelector("svg");
    s.querySelector(".diag-cursor")?.remove();
    s.querySelectorAll(".diag-futuro,.diag-activo").forEach((g) => g.classList.remove("diag-futuro", "diag-activo"));
    paso.hidden = true; btn.textContent = "▶ Animar la secuencia"; btn.classList.remove("pri");
  }
  btn.onclick = () => {
    if (anim) return parar();
    t0 = performance.now(); paso.hidden = false; paso.innerHTML = "&nbsp;";
    btn.textContent = "■ Detener"; btn.classList.add("pri");
    anim = requestAnimationFrame(cuadro);
  };
  addEventListener("hashchange", () => { if (anim) parar(); });
})();
