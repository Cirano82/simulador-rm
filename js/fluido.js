/* fluido.js — sliders fluidos (paso 25): mientras se arrastra un control deslizante, el recálculo
   se hace como mucho una vez por cuadro (requestAnimationFrame), con el último valor. Así, en una PC lenta,
   el control no se "traba" esperando cálculos que ya quedaron viejos.
   Funciona para todos los sliders sin tocar las pestañas: frena el evento "input" del usuario en la fase de
   captura y lo vuelve a disparar en el cuadro siguiente. Los eventos generados por código pasan directo. */
"use strict";
(() => {
  const pend = new Set();
  window.addEventListener("input", (e) => {
    const el = e.target;
    if (e._fluido || !e.isTrusted || !(el instanceof HTMLInputElement) || el.type !== "range") return;
    e.stopImmediatePropagation();
    if (pend.has(el)) return;
    pend.add(el);
    requestAnimationFrame(() => { pend.delete(el); const ev = new Event("input", { bubbles: true }); ev._fluido = true; el.dispatchEvent(ev); });
  }, true);
})();
