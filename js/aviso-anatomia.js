/* aviso-anatomia.js — el simulador tiene un solo fantoma (cerebro axial). Cuando la secuencia elegida
   no es de uso habitual en cerebro, muestra debajo de la imagen dónde se usa en la práctica, con fuente.
   No cambia valores ni imágenes. Fuentes en USOS-CLINICOS.md. */
"use strict";
(() => {
  const { $, C } = RM;
  const RP = (p, t) => `<a href="https://radiopaedia.org/articles/${p}" target="_blank" rel="noopener">${t}</a>`;
  const F = {
    basicas: RP("mri-sequences-basic", "Radiopaedia, secuencias básicas"),
    dp: RP("pd-weighted-spin-echo-images", "Radiopaedia, DP"),
    desm: RP("demyelination-protocol-mri", "Radiopaedia, protocolo de desmielinización"),
    ciss: `<a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC3137865" target="_blank" rel="noopener">Hingwala y col., Indian J Radiol Imaging 2011</a>`,
    fase: RP("in-phase-and-out-of-phase-sequences-1", "Radiopaedia, fase y fase opuesta"),
    delg: `<a href="https://doi.org/10.1148/rg.341135130" target="_blank" rel="noopener">Del Grande y col., RadioGraphics 2014</a>`,
    chav: `<a href="https://doi.org/10.1148/rg.284075031" target="_blank" rel="noopener">Chavhan y col., RadioGraphics 2008</a>`,
  };
  const SOLO = "<b>Solo para ver el contraste:</b> en cerebro no es de uso habitual. ";
  const SOLO_R = "<b>Solo para ver el contraste:</b> en rodilla no es de uso habitual. ";
  const AVISOS_ROD = {
    FLAIR: SOLO_R + `El FLAIR (DarkFluid) se usa en cerebro: apaga el LCR para ver el edema del parénquima. Fuente: ${F.basicas}.`,
    SSFP: SOLO_R + `El bSSFP (TrueFISP) se usa sobre todo para la función cardíaca (cine) y, en cerebro, como 3D fino para pares craneales. Fuentes: ${F.chav}; ${F.ciss}.`,
    dixon: `<b>Ojo:</b> en rodilla, del Dixon se usa sobre todo la imagen <b>solo agua</b>, como una saturación grasa pareja (también con metal o fuera del centro del imán). La fase opuesta es típica de abdomen. Fuentes: ${F.delg}; ${F.fase}.`,
  };
  const AVISOS = {
    DP: SOLO + `En la práctica la DP se usa en articulaciones (distingue líquido, cartílago hialino y fibrocartílago) y, en esclerosis múltiple, en médula espinal; en cerebro la reemplazó el FLAIR. Fuentes: ${F.basicas}; ${F.dp}; ${F.desm}.`,
    STIR: SOLO + `En la práctica el STIR (TIRM) se usa para ver edema en partes blandas y hueso, y en esclerosis múltiple en médula espinal. Fuentes: ${F.basicas}; ${F.desm}.`,
    SSFP: `<b>Ojo:</b> en cerebro el bSSFP (TrueFISP; CISS es su variante) se usa como adquisición 3D de cortes muy finos para pares craneales, conducto auditivo interno y cisternas, no como un axial de todo el cerebro. Fuente: ${F.ciss}.`,
    fs: SOLO + `En el cerebro casi no hay grasa. La saturación grasa se usa sobre todo en partes blandas, en general después del contraste, y en musculoesquelético. Fuente: ${F.basicas}.`,
    dixon: SOLO + `La imagen en fase y fase opuesta es típica de abdomen (hígado graso, adenoma suprarrenal). Fuente: ${F.fase}.`,
  };

  function claveContraste() {
    const tag = ($("#tagC") || {}).textContent || "";
    if (C.seq === "SSFP") return "SSFP";
    if (RM.anat === "rodilla") return C.seq === "IR" && C.TI >= 400 ? "FLAIR" : null;
    if (C.seq === "IR" && C.TI < 400) return "STIR";
    const te = +((tag.match(/TE (\d+)/) || [])[1] || C.TE);
    if (C.seq === "SE" && C.TR >= 2000 && te <= 30) return "DP";
    return null;
  }
  function claveTecnica() {
    const k = RM.tecnicas && RM.tecnicas.actual();
    if (RM.anat === "rodilla") return k === "dixon" ? k : null;
    return k === "fs" || k === "dixon" ? k : null;
  }

  function caja(id, despuesDe) {
    let p = document.getElementById(id);
    if (!p) {
      p = document.createElement("p"); p.id = id; p.className = "uso-anat"; p.hidden = true;
      // la imagen y el aviso van juntos en una misma columna (si no, el aviso ocupa una columna propia de la grilla)
      const w = document.createElement("div"); despuesDe.before(w); w.append(despuesDe, p);
    }
    return p;
  }
  function poner(p, k) { const t = k ? (RM.anat === "rodilla" ? AVISOS_ROD[k] : AVISOS[k]) || "" : ""; k = t ? k : null; if (p.innerHTML !== t) p.innerHTML = t; p.hidden = !k; }

  function iniciar() {
    const cmp = $("#cmpC"), imgT = $("#imgT") && $("#imgT").closest(".img");
    if (cmp) { const p = caja("usoC", cmp); const f = () => poner(p, claveContraste()); new MutationObserver(f).observe($("#tagC"), { childList: true, characterData: true, subtree: true }); f(); }
    const dF = $("#descFantoma"); // al cambiar de anatomía (rodilla.js) también se revisa
    if (dF) new MutationObserver(() => { if (cmp) poner($("#usoC"), claveContraste()); if (imgT) poner($("#usoT"), claveTecnica()); }).observe(dF, { childList: true, characterData: true, subtree: true });
    if (imgT) { const p = caja("usoT", imgT); const f = () => poner(p, claveTecnica()); new MutationObserver(f).observe($("#tagT"), { childList: true, characterData: true, subtree: true }); f(); }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar); else iniciar();
})();
