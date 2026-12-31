/* protocolos-servicio.js — pestaña 1: presets con los protocolos del equipo del servicio (paso 26).
   Fuente: exportación de protocolos del MAGNETOM Free.Star 0,55 T del servicio (PROTOCOLOS.exar1, que trajo Roman
   el 07/12/2026; programas "Cerebro" y "Rodilla"). Valores leídos del bloque ASCCONV de cada protocolo:
     TR alTR[0], TE alTE[0] (TE efectivo), TI alTI[0], refoco adFlipAngleDegree[0], ETL sFastImaging.lTurboFactor,
     FOV dReadoutFOV, matriz lBaseResolution × dPhaseResolution, espesor dThickness, NEX lAverages,
     ancho de banda = 1 / (alDwellTime[0] × 2 × matriz) (el tiempo de muestreo es con sobremuestreo ×2 en lectura),
     tiempo en el equipo lTotalScanTimeSec, iPAT sPat.lAccelFactPE, concatenaciones sSliceArray.lConc,
     sobremuestreo de fase sKSpace.dPhaseOversamplingForDialog (en %; agregado el 18/12/2026, paso 39).
   Redondeos para entrar en los controles: TI y refoco a 5, matriz de fase a 16, ancho de banda a 10.
   El espaciado entre ecos (ESP) NO está en el archivo: se elige el que da el TE efectivo del protocolo.
   Solo 0,55 T: los de 1,5 T quedan pendientes (con protocolos publicados). */
"use strict";
(() => {
  const { $, nf } = RM;
  const PROT = [
    {"n": "t1_tse_tra", "anat": "cerebro", "plano": "axial", "seq": "SE", "TR": 415, "TE": 11, "ALFA": 180, "ETL": 4, "FOV": 240, "Nx": 240, "Ny": 192, "Th": 5.0, "NEX": 1, "BW": 150, "ta": 127, "pat": 2, "fase": 80, "fovP": 240, "fs": false, "BWexacto": 150, "cortes": 25, "os": 200, "conc": 4},
    {"n": "t2_tse_tra_p2", "anat": "cerebro", "plano": "axial", "seq": "SE", "TR": 6330, "TE": 108, "ALFA": 180, "ETL": 15, "FOV": 230, "Nx": 320, "Ny": 256, "Th": 5.0, "NEX": 1, "BW": 100, "ta": 107, "pat": 2, "fase": 80, "fovP": 198, "fs": false, "BWexacto": 100, "cortes": 25, "os": 100, "conc": 1},
    {"n": "t2_tse_dark-fluid_tra_p3", "anat": "cerebro", "plano": "axial", "seq": "IR", "TR": 8000, "TE": 108, "TI": 2350, "ALFA": 150, "ETL": 15, "FOV": 230, "Nx": 208, "Ny": 160, "Th": 5.0, "NEX": 1, "BW": 100, "ta": 135, "pat": 3, "fase": 80, "fovP": 206, "fs": false, "TIexacto": 2347.8, "BWexacto": 100, "cortes": 25, "os": 100, "conc": 2},
    {"n": "pd_tse_fs_sag", "anat": "rodilla", "plano": "sagital", "seq": "SE", "TR": 2220, "TE": 29, "ALFA": 180, "ETL": 6, "FOV": 170, "Nx": 256, "Ny": 208, "Th": 3.0, "NEX": 1, "BW": 100, "ta": 170, "pat": 3, "fase": 80, "fovP": 170, "fs": true, "BWexacto": 100, "cortes": 30, "os": 200, "conc": 2},
    {"n": "pd_tse_fs_cor", "anat": "rodilla", "plano": "coronal", "seq": "SE", "TR": 2370, "TE": 29, "ALFA": 180, "ETL": 6, "FOV": 170, "Nx": 256, "Ny": 208, "Th": 3.0, "NEX": 1, "BW": 100, "ta": 182, "pat": 3, "fase": 80, "fovP": 170, "fs": true, "BWexacto": 100, "cortes": 32, "os": 200, "conc": 2},
    {"n": "pd_tse_fs_tra", "anat": "rodilla", "plano": "axial", "seq": "SE", "TR": 3280, "TE": 43, "ALFA": 180, "ETL": 8, "FOV": 170, "Nx": 256, "Ny": 208, "Th": 3.0, "NEX": 1, "BW": 100, "ta": 192, "pat": 3, "fase": 80, "fovP": 170, "fs": true, "BWexacto": 100, "cortes": 35, "os": 200, "conc": 2},
    {"n": "t1_tse_cor", "anat": "rodilla", "plano": "coronal", "seq": "SE", "TR": 569, "TE": 14, "ALFA": 180, "ETL": 3, "FOV": 170, "Nx": 304, "Ny": 240, "Th": 3.0, "NEX": 1, "BW": 120, "ta": 152, "pat": 3, "fase": 80, "fovP": 170, "fs": false, "BWexacto": 120, "cortes": 32, "os": 200, "conc": 3},
    {"n": "t2_tse_sag", "anat": "rodilla", "plano": "sagital", "seq": "SE", "TR": 5590, "TE": 73, "ALFA": 180, "ETL": 11, "FOV": 170, "Nx": 304, "Ny": 240, "Th": 3.0, "NEX": 1, "BW": 100, "ta": 141, "pat": 3, "fase": 80, "fovP": 170, "fs": false, "BWexacto": 100, "cortes": 30, "os": 200, "conc": 1},
    {"n": "t2_tse_stir_sag_p4", "anat": "rodilla", "plano": "sagital", "seq": "IR", "TR": 4560, "TE": 40, "TI": 130, "ALFA": 180, "ETL": 11, "FOV": 170, "Nx": 224, "Ny": 176, "Th": 3.0, "NEX": 1, "BW": 120, "ta": 175, "pat": 3, "fase": 80, "fovP": 170, "fs": false, "TIexacto": 130.0, "BWexacto": 120, "cortes": 30, "os": 200, "conc": 2},
    {"n": "t2_tse_stir_cor_p4", "anat": "rodilla", "plano": "coronal", "seq": "IR", "TR": 4560, "TE": 40, "TI": 130, "ALFA": 180, "ETL": 11, "FOV": 170, "Nx": 224, "Ny": 176, "Th": 3.0, "NEX": 1, "BW": 120, "ta": 175, "pat": 3, "fase": 80, "fovP": 170, "fs": false, "TIexacto": 130.0, "BWexacto": 120, "cortes": 32, "os": 200, "conc": 2},
    {"n": "t2_tse_stir_tra_p4", "anat": "rodilla", "plano": "axial", "seq": "IR", "TR": 5130, "TE": 40, "TI": 130, "ALFA": 180, "ETL": 11, "FOV": 170, "Nx": 224, "Ny": 176, "Th": 3.0, "NEX": 1, "BW": 120, "ta": 196, "pat": 3, "fase": 80, "fovP": 170, "fs": false, "TIexacto": 130.0, "BWexacto": 120, "cortes": 35, "os": 200, "conc": 2}

  ];
  RM.PROT_SERVICIO = PROT;
  const PLANO = { axial: "axial", sagital: "sagital", coronal: "coronal" };
  const tiempo = (s) => { s = Math.round(s); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

  // ESP (paso 0,5 ms, 5-20 ms) con el que el eco central cae en el TE del protocolo; si hay varios, el más cercano a 10 ms
  function esp(TE, ETL) {
    let mejor = null;
    for (let s = 5; s <= 20; s += 0.5) {
      const k = Math.max(1, Math.min(ETL, Math.round(TE / s))), err = Math.abs(k * s - TE), d = Math.abs(s - 10);
      if (!mejor || err < mejor.err - 1e-9 || (Math.abs(err - mejor.err) < 1e-9 && d < mejor.d)) mejor = { s, err, d };
    }
    return mejor.s;
  }

  const caja = document.createElement("div");
  caja.id = "protServBox";
  caja.innerHTML = `<div class="sub">Protocolos del servicio · Free.Star 0,55 T</div><div class="seg" id="protServ"></div><div class="prot-nota" id="protNota" hidden></div>`;
  $("#presets").after(caja);

  let elegido = null;
  function pintar() {
    const lista = PROT.filter((p) => p.anat === RM.anat);
    $("#protServ").innerHTML = lista.map((p) => `<button data-n="${p.n}" aria-pressed="${elegido === p.n}">${p.n}</button>`).join("");
    if (!lista.some((p) => p.n === elegido)) { elegido = null; $("#protNota").hidden = true; }
  }

  function aplicar(p) {
    if (RM.B0 !== 0.55) RM.aplicarCampo(0.55);
    if (p.anat === "rodilla") { RM.plano.rodilla = p.plano; RM.usarAnatomia("rodilla"); }
    const ESP = p.ETL > 1 ? esp(p.TE, p.ETL) : 10;
    Object.assign(RM.C, { seq: p.seq, TR: p.TR, TE: p.TE, ETL: p.ETL, ESP, ALFA: p.ALFA }, p.TI ? { TI: p.TI } : {});
    Object.assign(RM.P, { FOV: Math.max(160, p.FOV), Nx: p.Nx, Ny: p.Ny, Th: p.Th, NEX: p.NEX, BW: p.BW, OS: p.os, R: p.pat, Conc: p.conc, Cortes: p.cortes });
    if (RM.contraste) RM.contraste.soltarPreset();
    elegido = p.n;
    RM.vistas.contraste.mostrar();
    if (RM.vistas.parametros) RM.vistas.parametros.mostrar();
    const c = RM.calcP(), te = RM.teEf();
    const no = [];
    if (p.fs) no.push("la <b>saturación grasa</b> (en esta pestaña no se simula: mirala en 5 · Técnicas › Saturación grasa)");
    if (p.fovP !== p.FOV) no.push(`el FOV de fase rectangular (${p.fovP} mm)`);
    $("#protNota").innerHTML = `<b>${p.n}</b> (${PLANO[p.plano]}, ${p.cortes} cortes): TR ${nf(0).format(p.TR)} ms · TE ${p.TE} ms${p.TI ? ` · TI ${nf(0).format(p.TIexacto)} ms` : ""} · refoco ${p.ALFA}° · turbo ${p.ETL} · FOV ${p.FOV} mm · matriz ${p.Nx} con ${p.fase} % de resolución de fase · ${nf(1).format(p.Th)} mm · NEX ${p.NEX} · ${p.BWexacto} Hz/píxel · sobremuestreo de fase ${p.os} % · iPAT ×${p.pat}${p.conc > 1 ? ` · ${p.conc} concatenaciones` : ""}.`
      + `<br>Tiempo en el equipo: <b>${tiempo(p.ta)}</b>. Con la cuenta del simulador (pestaña 2: TR × NEX × concatenaciones × trenes por corte, con sobremuestreo, iPAT y líneas de referencia): <b>${tiempo(c.secs)}</b>${Math.abs(te - p.TE) > 0.5 ? ` · TE efectivo ${te} ms (el ESP no está en el archivo)` : ""}.`
      + `${p.fovP !== p.FOV ? " La diferencia viene sobre todo del FOV de fase rectangular, que el simulador no tiene (en el equipo mide menos líneas)." : ""}`
      + `<br><span class="mute">${no.length ? `Tampoco se reproduce ${no.join("; ")}. ` : ""}Fuente: exportación de protocolos del equipo del servicio (0,55 T).</span>`;
    $("#protNota").hidden = false;
    pintar();
  }
  $("#protServ").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; const p = PROT.find((x) => x.n === b.dataset.n); if (p) aplicar(p); };
  // Si se toca otro preset, una secuencia o cualquier parámetro, el protocolo deja de estar "elegido"
  document.addEventListener("click", (e) => { if (elegido && e.target.closest("#presets button, #seqs button, #campoSeg button")) { elegido = null; $("#protNota").hidden = true; pintar(); } }, true);
  document.addEventListener("input", (e) => { if (elegido && e.target.closest("#v-contraste, #v-parametros")) { elegido = null; $("#protNota").hidden = true; pintar(); } });
  // Cambio de anatomía (o de plano): otra lista
  new MutationObserver(pintar).observe(document.getElementById("anatSeg"), { attributes: true, subtree: true, attributeFilter: ["aria-pressed"] });
  pintar();
})();
