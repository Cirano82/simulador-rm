/* fuentes.js — cuadro "Valores de los tejidos y sus fuentes" del pie de página.
   Muestra cada valor al campo elegido con el número de su referencia (FUENTES.md),
   o "sin fuente" en rojo cuando todavía no hay una medición publicada. */
"use strict";
(() => {
  const { $, nf } = RM;
  const COLS = [["T1", "T1 (ms)"], ["T2", "T2 (ms)"], ["T2s", "T2* (ms)"], ["PD", "Agua (PD)"], ["ADC", "ADC (×10⁻³ mm²/s)"]];

  function celda(t, k) {
    const v = t[k], f = t.fuente[k];
    if (v == null || f === undefined) return "<td class=\"mute\">–</td>";
    const txt = k === "PD" || k === "ADC" ? nf(2).format(v) : nf(0).format(v);
    if (f === null) return `<td class="sf" title="Sin fuente publicada: valor provisorio">${txt} <small>sin fuente</small></td>`;
    if (f === "interp") return `<td title="Interpolado entre 0,55 y 1,5 T">${txt} <small>interp.</small></td>`;
    if (f === "agua") return `<td title="Agua casi pura">${txt}</td>`;
    if (RM.EST && RM.EST[f]) return `<td class="est" title="${RM.EST[f]}">${txt} <small>estimado</small></td>`;
    return `<td>${txt} <sup>[${RM.REF[f].n}]</sup></td>`;
  }

  function pintar() {
    const fila = (t) => `<tr><th>${t.name}</th>${COLS.map(([k]) => celda(t, k)).join("")}</tr>`;
    // con la colangio a la vista se agregan los tejidos de su fantoma de abdomen (colangio.js)
    const abd = RM.colangio && RM.estado && RM.estado.ruta === "tecnicas" && RM.tecnicas && RM.tecnicas.actual() === "cprm";
    const filas = (RM.anat === "rodilla" ? [...RM.TIS] : [...RM.TIS, RM.SANGRE]).map(fila).join("")
      + (abd ? `<tr><th colspan="${COLS.length + 1}">Fantoma de abdomen (colangio)</th></tr>` + RM.colangio.filas().map(fila).join("") : "");
    const refs = Object.values(RM.REF).sort((a, b) => a.n - b.n)
      .map((r) => `<li value="${r.n}">${r.txt}${r.doi ? ` · <a href="https://doi.org/${r.doi}" target="_blank" rel="noopener">doi.org/${r.doi}</a>` : r.url ? ` · <a href="${r.url}" target="_blank" rel="noopener">${r.url.replace("https://", "")}</a>` : ""}</li>`).join("");
    $("#fuentesTabla").innerHTML = `<p>Valores a <b>${RM.tesla()}</b>. Mediciones humanas in vivo publicadas; el número es la referencia. `
      + `<span class="sf">Sin fuente</span> = valor provisorio, todavía sin una medición publicada que lo respalde. `
      + (RM.anat === "rodilla" || abd ? `<b>Estimado</b> = no hay medición a ese campo: se calculó con una regla publicada (pasá el mouse por el valor para ver cuál). ` : "")
      + `Cuando un T2* no tiene fuente se usa 0,6 × T2, que también es una aproximación sin fuente.</p>`
      + `<div class="tablaF"><table><thead><tr><th>Tejido</th>${COLS.map(([, n]) => `<th>${n}</th>`).join("")}</tr></thead><tbody>${filas}</tbody></table></div>`
      + `<p>También sin fuente todavía: la fracción de grasa del tejido graso (Dixon y saturación grasa), los gradientes de cada campo (${RM.EQUIPO.Gmax} mT/m y ${RM.EQUIPO.Smax} T/m/s a ${RM.tesla()}) y la calibración del SAR y del PNS.</p>`
      + `<ol class="refs">${refs}</ol>`;
  }

  RM.vistas.fuentes = { campo: pintar };
  RM.pintarFuentes = pintar;
})();
