/* indicadores.js — pestaña 1: barra de color debajo del SAR y del PNS, que se mueve en vivo.
   Solo dibuja lo que ya calcula vista-contraste.js (lee el texto de cada recuadro): no agrega
   valores. Avanzado: barra proporcional al % (tope en 100 %). Principiante: semáforo de 3 luces. */
"use strict";
(() => {
  const caja = document.getElementById("segFacts");
  const NIV = { Bajo: 1, Medio: 2, Alto: 3 };
  let ocupado = false; const antes = {}; // último ancho de cada barra, para que se deslice de un valor al otro
  const decorar = () => {
    if (ocupado) return; ocupado = true;
    caja.querySelectorAll(":scope > div").forEach((d, idx) => {
      const b = d.querySelector("b"); if (!b || d.querySelector(".medidor")) return;
      const t = b.textContent.trim(), m = t.match(/^(\d+(?:[.,]\d+)?)\s*%$/), n = NIV[t];
      if (!m && !n) return;
      const med = document.createElement("span"); med.className = "medidor"; med.setAttribute("aria-hidden", "true");
      if (m) {
        const v = parseFloat(m[1].replace(".", "").replace(",", "."));
        const w = Math.min(v, 100), i = document.createElement("i");
        i.style.width = (antes[idx] ?? w) + "%"; med.appendChild(i); antes[idx] = w;
        requestAnimationFrame(() => requestAnimationFrame(() => { i.style.width = w + "%"; }));
      } else {
        med.classList.add("luces"); med.innerHTML = [1, 2, 3].map((k) => `<i class="${k <= n ? "on" : ""}"></i>`).join("");
      }
      d.insertBefore(med, b.nextSibling);
    });
    ocupado = false;
  };
  new MutationObserver(decorar).observe(caja, { childList: true });
  decorar();
})();
