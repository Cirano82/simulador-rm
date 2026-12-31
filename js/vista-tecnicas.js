/* vista-tecnicas.js — pestaña 5: difusión, saturación grasa espectral, Dixon, angio TOF (corte y MIP) y colangio (paso 19, fantoma en colangio.js).
   Modelos didácticos simplificados (ver los comentarios de cada técnica). */
"use strict";
(() => {
  const { $, N, TIS, FR, CAMPO, NOISE, VASOS, WILLIS, SANGRE, EQUIPO, nf, col, draw, lineChart } = RM;

  const TECS = [{ k: "dwi", n: "Difusión" }, { k: "fs", n: "Saturación grasa" }, { k: "dixon", n: "Dixon" }, { k: "tof", n: "Angio TOF" }, { k: "cprm", n: "Colangio" }];
  // Cómo se llama cada técnica en el equipo del servicio (verificado en su guía de referencia, ver RM.enElEquipo)
  const EQUIPO_TEC = {
    dwi: "<b>EPI2D_Diff</b> (EPI espín eco de toma única)",
    fs: "parámetro <b>Contraste grasa-agua</b> = <b>Saturación de la grasa</b>",
    dixon: "<b>TSE_Dixon</b> (da en fase, fase opuesta, agua y grasa)",
    tof: "angiografía <b>Time-Of-Flight</b>: se ajusta en la tarjeta <b>Contraste › Angio</b>",
    cprm: "<b>SPACE</b> (TSE 3D) con <b>MIP radial</b> para la colangio 3D; la de corte grueso es un <b>HASTE</b> con un <b>grupo de cortes radiales</b>",
  };
  const DEF = { b: 1000, vistaD: "dwi", nex: 4, fsD: true, fsOn: true, fsBW: 70, ppm: 2, cmp: false, dixMet: "fase", tofModo: "corte", tr: 25, fa: 25, vel: 30, satV: true, esp: 3, ang: 0, tone: 100, bloques: 1, cModo: "mip", cTE: 680, cTR: 1800, cFs: true, cAng: 0, cCor: 0, cEsp: 40, cResp: "disparo", cPer: 6.2, cAmp: 17, cVen: 2, cIrr: 10 };
  const T = { ...DEF };
  let tec = "dwi", giro = null, cModoPrev = "mip";
  // TR/TE de partida de cada colangio: 3D FSE 1800/678 y HASTE de corte grueso (40 mm) 4500/752 (Griffin 2012, tabla 1)
  const C_DEF = { tres: { cTE: 680, cTR: 1800 }, radial: { cTE: 750, cTR: 4500 } };
  const GAMMA = 42.58; // MHz/T (= Hz/ppm/T ×… : ppm × 42,58 × B0 = Hz)
  const FAT_PPM = 3.4;

  /* ---------- controles (se arman con atributos data-key; un solo manejador para todos) ---------- */
  const FMT = {
    b: (v) => `${v} s/mm²`, nex: (v) => v, ppm: (v) => nf(1).format(v) + " ppm", fsBW: (v) => v + " Hz", vel: (v) => v + " cm/s",
    tr: (v) => v + " ms", fa: (v) => v + "°", esp: (v) => nf(1).format(v) + " mm", ang: (v) => v + "°",
    tone: (v) => (v === 100 ? "sin rampa" : v + " %"), bloques: (v) => v,
    cTE: (v) => v + " ms", cTR: (v) => nf(0).format(v) + " ms", cAng: (v) => v + "°", cCor: (v) => (v > 0 ? "+" : "") + v + " mm", cEsp: (v) => v + " mm",
    cPer: (v) => nf(1).format(v) + " s", cAmp: (v) => v + " mm", cVen: (v) => "± " + nf(1).format(v) + " mm", cIrr: (v) => v + " %",
  };
  const fila = (k, label, min, max, step, adv) => `<div class="row${adv ? " avz" : ""}"><label for="t_${k}">${label}</label><input id="t_${k}" data-key="${k}" type="range" min="${min}" max="${max}" step="${step}" value="${T[k]}"><output id="o_${k}"></output></div>`;
  const grupo = (k, ops, adv) => `<div class="seg${adv ? " avz" : ""}" data-grupo="${k}">${ops.map(([v, n]) => `<button data-v="${v}">${n}</button>`).join("")}</div>`;
  const tog = (k, label) => `<button class="btn" data-tog="${k}">${label}</button>`;
  const segTog = (adv, ...b) => `<div class="seg${adv ? " avz" : ""}" style="margin-top:8px">${b.join("")}</div>`;

  $("#tecs").innerHTML = TECS.map((t) => `<button data-k="${t.k}">${t.n}</button>`).join("");
  $("#tecs").onclick = (e) => { const b = e.target.closest("button"); if (b) { tec = b.dataset.k; buildT(); } };

  function buildT() {
    if (RM.anatTec) RM.anatTec(tec); // difusión y TOF, siempre en el cerebro (rodilla.js)
    pararGiro();
    [...$("#tecs").children].forEach((b) => b.setAttribute("aria-pressed", b.dataset.k === tec));
    $("#tecEquipo").innerHTML = RM.enElEquipo(EQUIPO_TEC[tec]);
    let h = "";
    if (tec === "dwi") {
      h = grupo("b", [[0, "b = 0"], [500, "b = 500"], [1000, "b = 1000"]]) + fila("b", "Valor b", 0, 2000, 50, true)
        + grupo("vistaD", [["dwi", "Imagen DWI"], ["b0", "Imagen b = 0"], ["adc", "Mapa ADC"]])
        + fila("nex", "Promedios (NEX)", 1, 8, 1, true) + segTog(true, tog("fsD", "Saturación grasa"));
    } else if (tec === "fs") {
      h = segTog(false, tog("fsOn", "Saturación grasa"))
        + fila("ppm", "Inhomogeneidad máx.", 0, 6, 0.5) + fila("fsBW", "Ancho del pulso de sat.", 30, 200, 5, true);
    } else if (tec === "dixon") {
      h = grupo("dixMet", [["fase", "Con corrección de fase"], ["mag", "Solo magnitud (2 puntos simple)"]], true)
        + fila("ppm", "Inhomogeneidad máx.", 0, 6, 0.5, true);
    } else if (tec === "cprm") {
      if ((cModoPrev === "radial") !== (T.cModo === "radial")) Object.assign(T, C_DEF[T.cModo === "radial" ? "radial" : "tres"]);
      cModoPrev = T.cModo;
      const girar = `<div class="seg" style="margin-top:8px"><button class="btn pri" id="tGiro">▶ Girar</button></div>`;
      h = grupo("cModo", [["mip", "3D: MIP"], ["fuente", "3D: corte fino"], ["radial", "HASTE radial (corte grueso)"]])
        + fila("cTE", "TE efectivo", 80, 1200, 20) + fila("cTR", "TR", 1000, 6000, 100, true) + segTog(true, tog("cFs", "Saturación grasa"))
        + (T.cModo === "mip" ? fila("cAng", "Rotación", 0, 355, 5) + girar
          : T.cModo === "fuente" ? fila("cCor", "Posición del corte (atrás / adelante)", -30, 40, 2)
            : fila("cAng", "Ángulo del corte radial", 0, 165, 15) + fila("cEsp", "Espesor del corte", 10, 80, 5) + girar)
        // Control respiratorio (paso 27, js/respiracion.js): solo el 3D; el HASTE de corte grueso va en apnea
        + (T.cModo !== "radial" ? `<div class="sub" style="margin-top:14px">Control respiratorio</div>` + grupo("cResp", [["des", "Des."], ["disparo", "Disparo (2D PACE)"]])
          + fila("cPer", "Período respiratorio", 2.5, 10, 0.1) + fila("cAmp", "Movimiento del diafragma", 0, 30, 1) + fila("cVen", "Ventana de aceptac. ±", 1, 10, 0.5, true) + fila("cIrr", "Irregularidad de la respiración", 0, 60, 5)
          + `<div class="nav-caja"><canvas id="cNav" height="150"></canvas><div class="mute" id="cNavInfo"></div></div>` : "");
    } else {
      const girarT = fila("ang", "Rotación", 0, 355, 5) + `<div class="seg" style="margin-top:8px"><button class="btn pri" id="tGiro">▶ Girar</button></div>`;
      h = grupo("tofModo", [["corte", "Corte: efecto de entrada"], ["mip2d", "MIP 2D (cortes finos)"], ["mip", "MIP 3D"]])
        + fila("vel", "Velocidad arterial", 5, 80, 1) + fila("tr", "TR", 10, 60, 1) + fila("fa", "Ángulo (flip)", 10, 70, 1, true)
        + (T.tofModo === "corte" ? fila("esp", "Espesor de corte", 1, 8, 0.5, true) + segTog(false, tog("satV", "Banda de saturación venosa"))
          : T.tofModo === "mip2d" ? fila("esp", "Espesor de corte", 1, 8, 0.5) + girarT
            : fila("tone", "Rampa TONE", 30, 100, 5) + fila("bloques", "Bloques (MOTSA)", 1, 4, 1) + girarT);
    }
    const ctl = $("#tCtl"); ctl.innerHTML = h;
    ctl.querySelectorAll("input[data-key]").forEach((el) => { el.oninput = () => { T[el.dataset.key] = +el.value; if (el.dataset.key === "ang" || el.dataset.key === "cAng") pararGiro(); syncT(); }; });
    ctl.querySelectorAll("[data-grupo]").forEach((g) => { g.onclick = (e) => { const b = e.target.closest("button"); if (!b) return; const v = b.dataset.v; T[g.dataset.grupo] = isNaN(+v) ? v : +v; buildT(); }; });
    ctl.querySelectorAll("[data-tog]").forEach((b) => { b.onclick = () => { T[b.dataset.tog] = !T[b.dataset.tog]; buildT(); }; });
    const g = $("#tGiro"); if (g) g.onclick = () => (giro ? pararGiro() : iniciarGiro());
    syncT();
    if (RM.casosReales) RM.casosReales.mostrar(tec);
    if (RM.pintarFuentes) RM.pintarFuentes(); // el cuadro de fuentes agrega el abdomen cuando se ve la colangio // bloque "Comparar con un caso real" (js/casos-reales.js)
  }
  function iniciarGiro() {
    $("#tGiro").textContent = "❚❚ Pausar";
    const esCol = tec === "cprm", rad = esCol && T.cModo === "radial", k = esCol ? "cAng" : "ang";
    giro = setInterval(() => {
      const ok = tec === "tof" ? T.tofModo !== "corte" : tec === "cprm" && T.cModo !== "fuente";
      if (RM.estado.ruta !== "tecnicas" || !ok) return pararGiro();
      T[k] = rad ? (T[k] + 15) % 180 : (T[k] + 5) % 360; const s = $("#t_" + k); if (s) s.value = T[k]; syncT();
    }, rad ? 450 : 90);
  }
  function pararGiro() { clearInterval(giro); giro = null; const g = $("#tGiro"); if (g) g.textContent = "▶ Girar"; }

  const fact = (v, l, bad) => `<div class="${bad ? "bad" : ""}"><b>${v}</b><span>${l}</span></div>`;
  const vis = TIS.filter((t) => t.c);
  const n2 = (v) => nf(2).format(v);
  const hzDe = (ppm, b0) => ppm * GAMMA * b0;

  function syncT() {
    // salidas, botones apretados
    const ctl = $("#tCtl");
    ctl.querySelectorAll("input[data-key]").forEach((el) => { const o = $("#o_" + el.dataset.key); if (o) o.textContent = FMT[el.dataset.key](T[el.dataset.key]); });
    ctl.querySelectorAll("[data-grupo]").forEach((g) => [...g.children].forEach((b) => b.setAttribute("aria-pressed", String(T[g.dataset.grupo]) === b.dataset.v)));
    ctl.querySelectorAll("[data-tog]").forEach((b) => b.setAttribute("aria-pressed", !!T[b.dataset.tog]));
    $("#tQuad").hidden = tec !== "dixon";
    const r = { dwi: difusion, fs: satGrasa, dixon, tof: T.tofModo === "corte" ? tofCorte : tofMIP, cprm: colangio }[tec]();
    $("#tagT").textContent = r.tag; $("#tFacts").innerHTML = r.facts; $("#tWhat").innerHTML = r.what; $("#tFix").innerHTML = r.fix;
    $("#tChartTitle").textContent = r.chart.titulo;
    lineChart("fTec", r.chart.xmax, 0, 1, r.chart.series, r.chart.marks || [], r.chart.xfmt, r.chart.yfmt || n2);
  }

  /* ================= DIFUSIÓN =================
     Spin eco EPI, TR 4000. S = S0 · e^(−b·ADC), con S0 = PD·(1−e^(−TR/T1))·e^(−TE/T2).
     El TE mínimo sale del b más alto y del gradiente máximo: b ≈ γ²G²δ²(Δ−δ/3), con Δ ≈ δ.
     EPI: matriz 128 (recorte del espacio k), ruido complejo, grasa corrida en fase si no se satura. */
  const teDWI = (b, Gmax) => { const g = 2.675e8 * Gmax * 1e-3; return 2 * Math.cbrt(1.5 * Math.max(b, 1000) * 1e6 / (g * g)) * 1000 + 28; };
  function epiBaja(img) { const K = RM.toK(img), z = RM.fromK(K, (fx, fy) => (Math.abs(fx) < 64 && Math.abs(fy) < 64 ? 1 : 0)); return z.re; }
  function difusion() {
    const TE = teDWI(T.b, EQUIPO.Gmax), TR = 4000;
    const S0 = TIS.map((t) => t.PD * (1 - Math.exp(-TR / t.T1)) * Math.exp(-TE / t.T2));
    const fsF = T.fsD ? 0.05 : 1, sh = 8; // corrimiento de la grasa en fase (EPI: ≈ 10 Hz/píxel en fase)
    const armar = (b) => {
      const out = new Float32Array(N * N);
      for (let i = 0; i < N * N; i++) { let v = 0; for (let t = 0; t < TIS.length; t++) if (t !== 3) v += FR[t][i] * S0[t] * Math.exp(-b * TIS[t].ADC / 1000); out[i] = v; }
      const f = S0[3] * Math.exp(-b * TIS[3].ADC / 1000) * fsF;
      for (let y = 0; y < N - sh; y++) for (let x = 0; x < N; x++) out[(y + sh) * N + x] += FR[3][y * N + x] * f;
      return epiBaja(out);
    };
    const mx = Math.max(...S0), sigma = mx / 16 / Math.sqrt(T.nex) * (0.55 / RM.B0), off = 99991; // menos ruido con más campo
    const ruido = (img, o) => { const out = new Float32Array(N * N); for (let i = 0; i < N * N; i++) { const j = ((i + o) % (N * N)) * 2; out[i] = Math.hypot(img[i] + NOISE[j] * sigma, NOISE[j + 1] * sigma); } return out; };
    const I0 = ruido(armar(0), off), Ib = T.b ? ruido(armar(T.b), 0) : I0;
    const cv = $("#imgT");
    let adcSB = null, adcSG = null;
    if (T.b > 0) {
      const adc = new Float32Array(N * N); let sSG = 0, nSG = 0, sSB = 0, nSB = 0;
      for (let i = 0; i < N * N; i++) {
        if (I0[i] < 5 * sigma) continue;
        adc[i] = Math.max(0, Math.min(4, Math.log(I0[i] / Math.max(Ib[i], 1e-6)) / T.b * 1000));
        if (FR[1][i] > 0.99) { sSG += adc[i]; nSG++; } if (FR[0][i] > 0.99) { sSB += adc[i]; nSB++; }
      }
      adcSG = sSG / nSG; adcSB = sSB / nSB;
      if (T.vistaD === "adc") draw(cv, adc, N, N, 3.2);
    }
    if (T.vistaD === "dwi") draw(cv, Ib, N, N, mx * 0.9);
    else if (T.vistaD === "b0" || (T.vistaD === "adc" && !T.b)) draw(cv, I0, N, N, mx * 0.9);
    const facts = fact(T.b + " s/mm²", "Valor b") + fact(nf(0).format(TE) + " ms", "TE mínimo (gradientes de ≈ " + EQUIPO.Gmax + " mT/m)")
      + fact(adcSB == null ? "–" : `${n2(adcSB)} / ${n2(adcSG)}`, "ADC medido en sust. blanca / gris (×10⁻³ mm²/s)", false);
    let what;
    if (T.vistaD === "adc") what = T.b ? `<b>Mapa ADC:</b> lo claro difunde mucho (el LCR, ≈ 3,0) y lo oscuro difunde poco (sustancia blanca ≈ ${n2(adcSB)}, gris ≈ ${n2(adcSG)}). Una zona que restringe (por ejemplo, un infarto agudo) sería brillante en DWI y <b>oscura</b> en el ADC; si brilla en las dos, es T2 shine-through.` : "Para calcular el ADC hace falta un b mayor que 0: elegí b = 500 o 1000.";
    else if (T.vistaD === "b0") what = "<b>Imagen b = 0:</b> es un spin eco EPI sin gradientes de difusión, o sea una imagen T2. Sirve de referencia para calcular el ADC.";
    else what = T.b ? `<b>Imagen DWI (b = ${T.b}):</b> se apaga lo que difunde mucho, por eso el LCR queda negro. Lo que difunde poco conserva la señal. Pero la DWI también arrastra el T2 de la imagen de base: algo con T2 largo puede brillar sin restringir (<b>T2 shine-through</b>). Por eso la DWI siempre se mira junto con el mapa ADC.` : "Con b = 0 no hay ponderación de difusión: es una imagen T2.";
    const bRef = Math.max(T.b, 1000), te055 = teDWI(bRef, 26), te15 = teDWI(bRef, 45);
    let fix = `A ${RM.tesla()}, con gradientes típicos de ≈ ${EQUIPO.Gmax} mT/m, un b de ${bRef} pide TE ≈ ${nf(0).format(TE)} ms (un equipo típico de 0,55 T, con ≈ 26 mT/m, necesita ≈ ${nf(0).format(te055)} ms; uno de 1,5 T con ≈ 45 mT/m, ≈ ${nf(0).format(te15)} ms). Más TE y menos campo = menos señal: por eso a bajo campo la difusión se promedia más (NEX) y con matriz más chica. A cambio, a bajo campo la distorsión de la EPI por susceptibilidad es mucho menor.`;
    if (!T.fsD) fix += " <b>Sin saturación grasa:</b> en EPI el ancho de banda en la dirección de fase es muy bajo (≈ 10 Hz/píxel), así que la grasa del cuero cabelludo aparece corrida varios píxeles en fase.";
    const mS = Math.max(...vis.map((t) => t.PD * (1 - Math.exp(-TR / t.T1)) * Math.exp(-TE / t.T2)));
    return {
      tag: `DWI EPI · b ${T.b} · TE ${nf(0).format(TE)} · NEX ${T.nex} · ${{ dwi: "imagen DWI", b0: "imagen b = 0", adc: "mapa ADC" }[T.vistaD]}`, facts, what, fix,
      chart: {
        titulo: "Caída de la señal de cada tejido con el valor b (con el TE de la secuencia)", xmax: 2000, xfmt: (v) => nf(0).format(v),
        series: vis.filter((t) => t.k !== "GR").map((t) => ({ name: t.name, color: col(t.c), f: (b) => t.PD * (1 - Math.exp(-TR / t.T1)) * Math.exp(-TE / t.T2) * Math.exp(-b * t.ADC / 1000) / mS })),
        marks: [{ x: T.b, label: "b" }],
      },
    };
  }

  /* ================= SATURACIÓN GRASA ESPECTRAL =================
     Base T1 SE (TR 500, TE 15). Pulso de saturación centrado en la frecuencia nominal de la grasa,
     con perfil de techo plano. Cada píxel tiene su corrimiento por la inhomogeneidad (RM.CAMPO);
     el ensanchamiento del pico dentro del vóxel se simula promediando ±12 Hz. */
  function satGrasa() {
    const b0 = RM.B0, fo = -FAT_PPM * GAMMA * b0, bw = T.fsBW, hzMax = hzDe(T.ppm, b0);
    const perfil = (f) => 1 / (1 + ((f - fo) / (bw / 2)) ** 6);
    const resto = (f) => (T.fsOn ? 1 - 0.95 * (perfil(f - 12) + perfil(f) + perfil(f + 12)) / 3 : 1);
    const S = TIS.map((t) => RM.signal(t, { seq: "SE", TR: 500, TE: 15 }));
    const out = new Float32Array(N * N); let mx = 0;
    for (let i = 0; i < N * N; i++) {
      const hz = T.ppm * CAMPO[i] * GAMMA * b0; let agua = 0, grasa = 0, sin = 0;
      for (let t = 0; t < TIS.length; t++) { const v = FR[t][i] * S[t]; agua += v * (1 - TIS[t].ff); grasa += v * TIS[t].ff; sin += v; }
      out[i] = agua * resto(hz) + grasa * resto(fo + hz); if (sin > mx) mx = sin;
    }
    draw($("#imgT"), out, N, N, mx * 0.92);
    const quedaG = resto(fo + hzMax), aguaPerdida = 1 - resto(hzMax);
    const facts = fact(nf(0).format(-fo) + " Hz", `Separación agua-grasa a ${RM.tesla()}`) + fact(nf(0).format(hzMax) + " Hz", "Corrimiento del campo en el peor punto")
      + fact(T.fsOn ? nf(0).format(Math.max(quedaG, aguaPerdida) * 100) + " %" : "–", quedaG >= aguaPerdida ? "Grasa sin suprimir en el peor punto" : "Agua suprimida por error en el peor punto", T.fsOn && Math.max(quedaG, aguaPerdida) > 0.3);
    const what = T.fsOn ? `<b>Lo que ves:</b> un T1 con saturación grasa espectral. Antes de cada excitación, un pulso apuntado a la frecuencia de la grasa la satura. Donde el campo no es homogéneo (${RM.anat === "rodilla" ? "lejos del centro del imán, hacia los bordes" : "en la zona frontal, por el aire de los senos, y hacia los bordes"}) las frecuencias se corren: la grasa queda fuera de la banda del pulso y <b>no se suprime</b>, o el agua cae adentro y se <b>suprime por error</b>.`
      : "<b>Sin saturación:</b> la grasa del cuero cabelludo y de la diploe brilla en T1. Activá la saturación y subí la inhomogeneidad para ver cómo falla.";
    const fix = `A ${RM.tesla()} agua y grasa están separadas ≈ ${nf(0).format(-fo)} Hz (≈ 80 Hz a 0,55 T, ≈ 217 Hz a 1,5 T). La inhomogeneidad en ppm crece con el campo en la misma proporción, pero el ensanchamiento de los picos (shim pobre, T2* corto) no: a bajo campo los picos quedan más pegados, el pulso tiene que ser muy selectivo y se mezclan agua y grasa con más facilidad. Por eso a bajo campo se usa mucho <b>STIR</b> (no depende de la frecuencia) o <b>Dixon</b>. A cualquier campo ayuda un buen shim y centrar bien la frecuencia. Cambiá el campo arriba y mirá el espectro.`;
    const lo = fo - 140, hi = Math.max(120, hzMax + 60), L = (f, c) => 1 / (1 + ((f - c) / 8) ** 2);
    return {
      tag: `T1 SE ${T.fsOn ? "con" : "sin"} saturación grasa · ${RM.tesla()} · inhomogeneidad ${nf(1).format(T.ppm)} ppm`, facts, what, fix,
      chart: {
        titulo: "Espectro: dónde están el agua y la grasa, y la banda del pulso de saturación", xmax: hi - lo, xfmt: (x) => nf(0).format(x + lo) + " Hz",
        series: [
          { name: "Agua", color: col("--s1"), f: (x) => L(x + lo, 0) },
          { name: "Grasa", color: col("--s4"), f: (x) => 0.9 * L(x + lo, fo) },
          { name: "Agua, peor punto", color: col("--s3"), f: (x) => L(x + lo, hzMax) },
          { name: "Grasa, peor punto", color: col("--s5"), f: (x) => 0.9 * L(x + lo, fo + hzMax) },
          ...(T.fsOn ? [{ name: "Pulso de sat.", color: col("--warn"), f: (x) => perfil(x + lo) }] : []),
        ],
        marks: [{ x: -lo, label: "0 Hz" }],
      },
    };
  }

  /* ================= DIXON (2 puntos) =================
     GRE T1 (TR 10, flip 12°). En fase: |A+G|, fase opuesta: |A−G| (con caída T2* de cada tejido, t.T2s).
     Agua = (EF + FO)/2, grasa = (EF − FO)/2. Solo magnitud: intercambio donde G > A.
     Con corrección de fase: acierta salvo donde la inhomogeneidad desfasa más de 90° al TE de fase opuesta. */
  function dixon() {
    const b0 = RM.B0, fF = FAT_PPM * GAMMA * b0, teO = 1000 / (2 * fF), teI = 2 * teO;
    const S = TIS.map((t) => RM.signal(t, { seq: "GRE", TR: 10, TE: 0, FA: 12 }));
    const ppm = RM.modo === "principiante" ? DEF.ppm : T.ppm;
    const Q = [new Float32Array(N * N), new Float32Array(N * N), new Float32Array(N * N), new Float32Array(N * N)];
    let swaps = 0, mx = 0;
    for (let i = 0; i < N * N; i++) {
      let Wi = 0, Fi = 0, Wo = 0, Fo = 0;
      for (let t = 0; t < TIS.length; t++) {
        const v = FR[t][i] * S[t]; if (!v) continue;
        const t2s = TIS[t].T2s, di = Math.exp(-teI / t2s), dO = Math.exp(-teO / t2s);
        Wi += v * (1 - TIS[t].ff) * di; Fi += v * TIS[t].ff * di; Wo += v * (1 - TIS[t].ff) * dO; Fo += v * TIS[t].ff * dO;
      }
      const ip = Wi + Fi, op = Math.abs(Wo - Fo);
      let ops;
      if (T.dixMet === "mag") ops = op;
      else { const psi = 2 * Math.PI * ppm * CAMPO[i] * GAMMA * b0 * teO / 1000, ok = Math.cos(psi) > 0; ops = op * Math.sign(Wo - Fo || 1) * (ok ? 1 : -1); if (!ok && ip > 0.05) swaps++; }
      Q[0][i] = ip; Q[1][i] = op; Q[2][i] = Math.max(0, (ip + ops) / 2); Q[3][i] = Math.max(0, (ip - ops) / 2);
      if (ip > mx) mx = ip;
    }
    const W2 = 2 * N, out = new Float32Array(W2 * W2);
    Q.forEach((q, k) => { const ox = (k % 2) * N, oy = Math.floor(k / 2) * N; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) out[(oy + y) * W2 + ox + x] = q[y * N + x]; });
    draw($("#imgT"), out, W2, W2, mx * 0.92);
    const facts = fact(nf(1).format(teO) + " ms", "TE de fase opuesta") + fact(nf(1).format(teI) + " ms", "TE en fase") + fact(nf(0).format(fF) + " Hz", `Separación agua-grasa a ${RM.tesla()}`);
    let what = "<b>Lo que ves:</b> arriba, las dos adquisiciones (en fase y fase opuesta); abajo, lo que se calcula: solo agua y solo grasa. En <b>fase opuesta</b> los vóxeles con mitad agua y mitad grasa se anulan: aparece un <b>borde negro</b> entre la grasa y el agua (artefacto de tinta china).";
    if (T.dixMet === "mag") what += " <b>Solo magnitud:</b> el cálculo no sabe si en cada vóxel domina el agua o la grasa. Donde hay más grasa (cuero cabelludo) la grasa termina en la imagen de agua: es el <b>intercambio agua-grasa</b>.";
    else if (swaps > 0) what += ` Con este nivel de inhomogeneidad la corrección de fase falla en algunas zonas (${RM.anat === "rodilla" ? "lejos del centro del imán" : "en la zona frontal"}) y ahí <b>se intercambian</b> agua y grasa.`;
    const fix = `A ${RM.tesla()} la grasa está a ≈ ${nf(0).format(fF)} Hz del agua, así que los TE son ${nf(1).format(teO)} ms (fase opuesta) y ${nf(1).format(teI)} ms (en fase). Cuanto menor el campo, más largos: a 0,55 T son 6,3 y 12,6 ms; a 1,5 T, 2,3 y 4,6 ms. Con TE largos hay más caída T2* y el TR no puede ser tan corto. Aun así, Dixon es muy útil a bajo campo porque no depende de que un pulso espectral acierte la frecuencia de la grasa, y a cualquier campo da cuatro contrastes en una sola adquisición.`;
    // T2* de la sustancia blanca y de la grasa al campo elegido (antes estaban fijos en los de 1,5 T)
    const t2a = TIS[0].T2s, t2g = TIS[3].T2s, curva = (ff) => (t) => { const a = (1 - ff) * Math.exp(-t / t2a), g = ff * Math.exp(-t / t2g), ph = 2 * Math.PI * fF * t / 1000; return Math.hypot(a + g * Math.cos(ph), g * Math.sin(ph)); };
    const xmax = Math.ceil(teI * 2.2);
    return {
      tag: `Dixon 2 puntos · ${RM.tesla()} · ${T.dixMet === "mag" ? "solo magnitud" : "con corrección de fase"}`, facts, what, fix,
      chart: {
        titulo: "Señal de un vóxel según el TE: la grasa entra y sale de fase con el agua", xmax, xfmt: (v) => nf(1).format(v) + " ms",
        series: [{ name: "Solo agua", color: col("--s1"), f: curva(0) }, { name: "20 % grasa", color: col("--s2"), f: curva(0.2) }, { name: "50 % grasa", color: col("--s4"), f: curva(0.5) }],
        marks: [{ x: teO, label: "FO" }, { x: teI, label: "EF" }],
      },
    };
  }

  /* ================= ANGIO TOF =================
     GRE spoiled. El tejido quieto recibe todos los pulsos y queda saturado (Ernst).
     La sangre que entra al corte recibe n = espesor ÷ (velocidad × TR) pulsos antes de salir:
     se promedia su magnetización mientras se satura. Venas: flujo a 1/3 de la velocidad arterial;
     con banda de saturación entran ya saturadas (se recuperan solo en los 10 mm hasta el corte). */
  const TE_TOF = 4;
  function sangre(v, mz0, a, esp, TR) {
    const E1 = Math.exp(-TR / SANGRE.T1), q = Math.cos(a) * E1, mss = (1 - E1) / (1 - q);
    const n = v > 0 ? 100 * esp / (v * TR) : 1e9;
    const media = n <= 1 ? mz0 : mss + (mz0 - mss) * (1 - q ** n) / (n * (1 - q));
    return SANGRE.PD * Math.sin(a) * media * Math.exp(-TE_TOF / SANGRE.T2s);
  }
  const mz0Vena = (v) => (T.satV ? 1 - Math.exp(-(1000 / Math.max(v, 0.1)) / SANGRE.T1) : 1);
  function tofCorte() {
    const a = T.fa * Math.PI / 180, vv = T.vel / 3;
    const S = TIS.map((t) => RM.signal(t, { seq: "GRE", TR: T.tr, TE: TE_TOF, FA: T.fa }));
    const sa = sangre(T.vel, 1, a, T.esp, T.tr), sv = sangre(vv, mz0Vena(vv), a, T.esp, T.tr);
    const out = new Float32Array(N * N);
    for (let i = 0; i < N * N; i++) {
      let v = 0; for (let t = 0; t < TIS.length; t++) v += FR[t][i] * S[t];
      const fa = VASOS.art[i], fv = VASOS.ven[i];
      out[i] = v * (1 - fa - fv) + fa * sa + fv * sv;
    }
    draw($("#imgT"), out, N, N, Math.max(sa, sv, ...S) * 0.95);
    const n = 100 * T.esp / (T.vel * T.tr), rel = sa / S[1];
    const facts = fact(nf(1).format(rel) + "×", "Arteria / sustancia gris", rel < 1.5) + fact(n <= 1 ? "1" : nf(1).format(n), "Pulsos que recibe la sangre en el corte") + fact(T.satV ? "Saturadas" : "Visibles", "Venas (flujo hacia abajo)");
    const what = `<b>Lo que ves:</b> con TR corto el tejido quieto recibe un pulso tras otro y queda <b>saturado</b> (gris oscuro). La sangre que entra al corte llega fresca y <b>brilla</b>: es el efecto de entrada. Si la sangre es lenta o el corte es grueso, recibe varios pulsos antes de salir y se apaga.${T.satV ? " La <b>banda de saturación</b> arriba del corte satura la sangre que baja: las venas desaparecen y quedan solo las arterias." : " Sin banda de saturación, las venas (que bajan) también brillan."}`;
    const fix = "Para más contraste: TR corto y flip moderado, cortes finos y perpendiculares al flujo, y banda de saturación del lado venoso. El flujo lento o paralelo al corte se satura y puede parecer una estenosis u oclusión. Los vasos y velocidades de este fantoma son sintéticos.";
    const mx = Math.max(sangre(80, 1, a, T.esp, T.tr), 1e-6);
    return {
      tag: `TOF 2D · TR ${T.tr} · ${T.fa}° · ${nf(1).format(T.esp)} mm · ${T.vel} cm/s`, facts, what, fix,
      chart: {
        titulo: "Señal según la velocidad de la sangre (relativa a la sangre totalmente fresca)", xmax: 80, xfmt: (v) => nf(0).format(v) + " cm/s",
        series: [
          { name: "Arteria", color: col("--s2"), f: (v) => sangre(v, 1, a, T.esp, T.tr) / mx },
          { name: "Vena" + (T.satV ? " (con banda)" : ""), color: col("--s1"), f: (v) => sangre(v / 3, mz0Vena(v / 3), a, T.esp, T.tr) / mx },
          { name: "Tejido quieto", color: col("--mute"), f: () => S[1] / mx },
        ],
        marks: [{ x: T.vel, label: "v" }],
      },
    };
  }
  /* MIP del polígono de Willis (paso 20: MIP 2D de cortes, Rampa TONE y varios bloques).
     Cada punto de los vasos recibe n = s_ef ÷ (v · TR) pulsos, donde s_ef es el camino recorrido desde que la sangre
     entró al bloque (3D) o al corte (2D) donde está ese punto: la sangre que viene de afuera llega fresca.
     Con un solo bloque, s_ef = la distancia desde que entró al volumen (el modelo de antes).
     Rampa TONE (definición de la guía del equipo): el ángulo nominal queda en el centro del bloque y la rampa es el
     cociente entre los ángulos de los dos bordes (60 % con 20° → de 15° a 25°), menor donde entra la sangre.
     Varios bloques (MOTSA): el volumen se parte en bloques más finos, adquiridos uno por vez (sin superposición).
     MIP 2D: cortes axiales finos, uno por vez; la sangre se satura solo mientras corre dentro del corte, así que un vaso
     horizontal (que corre a lo largo del corte) se apaga; la altura se ve en escalones del espesor del corte. */
  const sEfCache = {};
  function sEfectiva(L) {                    // L = alto del bloque o espesor del corte (mm)
    if (sEfCache[L]) return sEfCache[L];
    const P = WILLIS.pts, z0 = WILLIS.zMin, idx = (z) => Math.min(Math.floor((z - z0) / L), Math.floor((WILLIS.zMax - z0) / L - 1e-9));
    const out = new Float32Array(P.length), entra = new Float32Array(P.length);
    for (let i = 0; i < P.length; i++) {
      const b = idx(P[i][2]); let j = i, k = P[i][5];
      while (k >= 0 && idx(P[k][2]) === b) { j = k; k = P[k][5]; }
      // k ≥ 0: la sangre entró a este bloque (o corte) desde el punto k; si no, viene desde la entrada al volumen
      out[i] = k >= 0 ? P[i][4] - P[k][4] : P[i][4]; entra[i] = k >= 0 ? P[k][2] : P[j][2];
    }
    return (sEfCache[L] = { s: out, zEntra: entra });
  }
  function tofMIP() {
    const dosD = T.tofModo === "mip2d", nB = dosD ? 1 : T.bloques, alto = WILLIS.zMax - WILLIS.zMin;
    const L = dosD ? T.esp : alto / nB, rampa = dosD ? 1 : T.tone / 100;
    const E1 = Math.exp(-T.tr / SANGRE.T1), dec = SANGRE.PD * Math.exp(-TE_TOF / SANGRE.T2s), vmm = T.vel / 100; // mm/ms
    const aEn = 2 * T.fa / (1 + rampa) * rampa, aSal = 2 * T.fa / (1 + rampa);       // ángulos en los bordes del bloque
    const z0 = WILLIS.zMin, baseDe = (z) => z0 + Math.min(Math.floor((z - z0) / L), Math.floor(alto / L - 1e-9)) * L;
    const angEn = (z) => (aEn + (aSal - aEn) * Math.max(0, Math.min(1, (z - baseDe(z)) / L))) * Math.PI / 180;
    // señal de la sangre que recorrió s mm dentro del bloque, desde la altura zE hasta z
    const sangreEn = (s, zE, z, aFijo) => {
      const n = Math.round(s / (vmm * T.tr));
      if (aFijo != null || rampa === 1) { const a = (aFijo ?? T.fa) * Math.PI / 180, q = Math.cos(a) * E1, m = (1 - E1) / (1 - q); return dec * Math.sin(a) * (m + (1 - m) * q ** (s / (vmm * T.tr))); }
      let mz = 1; for (let k = 0; k < n; k++) mz = mz * Math.cos(angEn(zE + (z - zE) * k / Math.max(n, 1))) * E1 + 1 - E1;
      return dec * Math.sin(angEn(z)) * mz;
    };
    const fondo = RM.signal(TIS[1], { seq: "GRE", TR: T.tr, TE: TE_TOF, FA: T.fa }) * 0.8;
    const out = new Float32Array(N * N), px = 170 / N, th = T.ang * Math.PI / 180, c = Math.cos(th), s = Math.sin(th);
    for (let i = 0; i < N * N; i++) out[i] = fondo * (0.85 + 0.15 * Math.abs(NOISE[2 * i]));
    const sE = sEfectiva(L), P = WILLIS.pts, Ipt = new Float32Array(P.length);
    // MIP 2D (paso 32): antes cada corte se pintaba como un bloque del alto del espesor y se veía pixelado. Ahora cada
    // punto se dibuja cerca de su altura real, corrido un 35 % hacia el centro de su corte (queda un escalonado leve),
    // con un borde suave; un vaso fino en un corte grueso pierde algo de brillo (volumen parcial).
    for (let p = 0; p < P.length; p++) {
      const [x, y, z, r] = P[p], I = sangreEn(sE.s[p], sE.zEntra[p], z); Ipt[p] = I;
      const zd = dosD ? z + 0.35 * (baseDe(z) + L / 2 - z) : z;      // 2D: corrido hacia el centro del corte (escalón leve)
      const cx = N / 2 + (x * c + y * s) / px, cy = N / 2 - (zd - 5) / px, rp = r / px, ry = dosD ? rp + 0.12 * L / px : rp, k = Math.min(1, rp * 0.9) * (dosD ? Math.min(1, 2 * r / L + 0.35) : 1);
      for (let yy = Math.floor(cy - ry - 1); yy <= cy + ry + 1; yy++) for (let xx = Math.floor(cx - rp - 1); xx <= cx + rp + 1; xx++) {
        if (xx < 0 || yy < 0 || xx >= N || yy >= N) continue;
        const dx = xx - cx, dy = dosD ? Math.max(0, Math.abs(yy - cy) - (ry - rp)) : yy - cy;
        const w = Math.max(0, Math.min(1, rp + 0.5 - Math.hypot(dx, dy)));
        const v = Math.max(fondo, I * k) * w + out[yy * N + xx] * (1 - w);
        if (v > out[yy * N + xx]) out[yy * N + xx] = v;
      }
    }
    draw($("#imgT"), out, N, N, dec * Math.sin(Math.max(T.fa, 25) * Math.PI / 180)); // blanco = sangre fresca con este ángulo
    // señal media por vaso (frente a la carótida al entrar)
    const media = (nom) => { let a = 0, n = 0; P.forEach((p, i) => { if (WILLIS.nombres[p[6]] === nom) { a += Ipt[i]; n++; } }); return a / n; };
    const s0 = sangreEn(0, z0, z0), sd = media("Rama de la cerebral media"), cm = media("Cerebral media");
    const facts = dosD
      ? fact(nf(0).format(cm / s0 * 100) + " %", "Cerebral media (corre a lo largo del corte) frente a la sangre fresca", cm / s0 < 0.4) + fact(nf(1).format(L) + " mm", "Espesor de cada corte (escalones en la MIP)") + fact(T.ang + "°", "Rotación")
      : fact(nf(0).format(sd / s0 * 100) + " %", "Señal en las ramas distales (frente a la entrada)", sd / s0 < 0.4)
        + fact(rampa < 1 ? `${nf(0).format(aEn)}° → ${nf(0).format(aSal)}°` : `${T.fa}°`, rampa < 1 ? "Ángulo de la entrada a la salida de cada bloque (Rampa TONE)" : "Ángulo (igual en todo el bloque)")
        + fact(nB === 1 ? "1 bloque" : `${nB} de ${nf(0).format(L)} mm`, "Bloques (cada uno recibe sangre fresca)");
    let what, fix;
    if (dosD) {
      what = "<b>MIP de cortes 2D:</b> los cortes axiales finos se adquieren uno por vez. La sangre que sube cruza cada corte en poco tiempo y llega fresca: la carótida y la basilar brillan de punta a punta, sin apagarse arriba. Pero un vaso que <b>corre a lo largo del corte</b> (como la cerebral media, horizontal) queda adentro muchos pulsos y <b>se satura</b>. Y como cada corte es grueso, la MIP se ve <b>en escalones</b>.";
      fix = "El 2D sirve para flujo lento y para cubrir mucho largo (carótidas del cuello, venas), siempre con los cortes perpendiculares al vaso. Para el polígono de Willis, con vasos chicos y en todas direcciones, conviene el 3D: vóxeles finos y sin escalones, a cambio de saturación a lo largo del bloque. Achicá el espesor y mirá cómo se suavizan los escalones (en el equipo eso cuesta tiempo y señal).";
    } else {
      what = "<b>MIP del 3D</b> (proyección de máxima intensidad): de cada rayo se queda el punto más brillante, así se ve el árbol vascular entero. La sangre entra fresca por las carótidas y las vertebrales; a medida que avanza dentro del bloque recibe más pulsos y <b>se satura</b>: las ramas distales se apagan.";
      if (rampa < 1) what += ` Con la <b>Rampa TONE</b> el ángulo es menor donde entra la sangre (${nf(0).format(aEn)}°) y mayor donde sale (${nf(0).format(aSal)}°): se satura menos al principio y le queda más magnetización para el final, así la señal es más pareja a lo largo del bloque.`;
      if (nB > 1) what += ` Con <b>${nB} bloques</b> la sangre llega fresca a cada uno, pero dentro de cada bloque igual se va apagando: en los bordes aparecen <b>cambios de brillo en escalón</b> (el artefacto de límite de bloque o de persiana veneciana; se reduce superponiendo los bloques).`;
      fix = "Para que las ramas distales no se apaguen: rampa TONE (en el equipo, parámetro <b>Rampa TONE</b> de la tarjeta Contraste › Angio), varios bloques finos (parámetro <b>Bloques</b>), flip moderado y, en el equipo, supresión del fondo por transferencia de magnetización. El polígono de Willis de este fantoma es sintético, los bloques no se superponen y la velocidad se supone constante (en la realidad la sangre se frena en las ramas, lo que empeora la saturación).";
    }
    // gráfico: un vaso que sube derecho por todo el volumen (señal según la altura)
    const sube = (nb, rp, a) => (h) => {
      const Lb = alto / nb, b = Math.min(Math.floor(h / Lb), nb - 1), zE = z0 + b * Lb, z = z0 + h;
      if (rp === 1 && a != null) return sangreEnFijo(h - b * Lb, a);
      const aE = 2 * T.fa / (1 + rp) * rp, aS = 2 * T.fa / (1 + rp), ang = (zz) => (aE + (aS - aE) * (zz - zE) / Lb) * Math.PI / 180;
      const n = Math.round((z - zE) / (vmm * T.tr)); let mz = 1;
      for (let k = 0; k < n; k++) mz = mz * Math.cos(ang(zE + (z - zE) * k / Math.max(n, 1))) * E1 + 1 - E1;
      return dec * Math.sin(ang(z)) * mz;
    };
    const sangreEnFijo = (sx, a) => { const ar = a * Math.PI / 180, q = Math.cos(ar) * E1, m = (1 - E1) / (1 - q); return dec * Math.sin(ar) * (m + (1 - m) * q ** (sx / (vmm * T.tr))); };
    const mxS = sangreEnFijo(0, 70);
    const series = dosD ? [
      { name: "2D: vaso que sube (cruza cada corte)", color: col("--s2"), f: (h) => sangreEnFijo(T.esp / 2, T.fa) / mxS },
      { name: "2D: vaso a lo largo del corte", color: col("--s5"), f: (h) => sangreEnFijo(h, T.fa) / mxS },
      { name: "3D, 1 bloque", color: col("--s1"), f: (h) => sangreEnFijo(h, T.fa) / mxS },
      { name: "Tejido de fondo", color: col("--mute"), f: () => fondo / mxS },
    ] : [
      { name: "1 bloque, sin rampa", color: col("--s1"), f: (h) => sangreEnFijo(h, T.fa) / mxS },
      { name: `Rampa TONE ${rampa < 1 ? T.tone : 60} %`, color: col("--s4"), f: (h) => sube(1, rampa < 1 ? rampa : 0.6)(h) / mxS },
      { name: `${nB > 1 ? nB : 4} bloques${rampa < 1 ? " + rampa" : ""}`, color: col("--s2"), f: (h) => sube(nB > 1 ? nB : 4, rampa)(h) / mxS },
      { name: "Tejido de fondo", color: col("--mute"), f: () => fondo / mxS },
    ];
    return {
      tag: dosD ? `TOF 2D · MIP de cortes de ${nf(1).format(L)} mm · TR ${T.tr} · ${T.fa}° · ${T.vel} cm/s` : `TOF 3D · MIP · TR ${T.tr} · ${T.fa}°${rampa < 1 ? ` · rampa TONE ${T.tone} %` : ""} · ${nB} bloque${nB > 1 ? "s" : ""} · ${T.vel} cm/s`, facts, what, fix,
      chart: {
        titulo: dosD ? "Señal de la sangre según el camino recorrido dentro del corte o del bloque" : "Señal de una arteria que sube derecho por el volumen, según la altura", xmax: Math.round(alto), xfmt: (v) => nf(0).format(v) + " mm",
        series,
      },
    };
  }


  /* ================= COLANGIO-RM =================
     TSE muy pesado en T2 (TE efectivo largo): solo el líquido quieto conserva señal. Fantoma 3D en colangio.js.
     3D (SPACE): volumen de vóxeles finos; se mira como MIP girable o como corte fino (la imagen fuente).
     HASTE radial: cada corte grueso (≈ 40 mm) es una proyección del espesor entero, en apnea; se repite en abanico. */
  function colangio() {
    const C = RM.colangio, b0 = RM.B0, rad = T.cModo === "radial";
    // Control respiratorio: con Disparo el TR real es el período respiratorio; con Des., el diafragma se mueve entre bloques
    const R = !rad && RM.resp ? RM.resp.simular(T) : null, TRef = R ? R.TRef : T.cTR;
    const r = C.imagen({ modo: T.cModo, TR: TRef, TE: T.cTE, fs: T.cFs, ang: T.cAng, cor: T.cCor, esp: T.cEsp });
    if (R) { r.img = RM.resp.mover(r.img, r.w, r.h, R.despl); RM.resp.animar(T, R); }
    draw($("#imgT"), r.img, r.w, r.h, r.escala);
    const t = (k) => C.tej(k, b0), S = (k, TE = T.cTE) => C.senal(t(k), TRef, TE) * (k === "GR" && T.cFs ? 0.05 : 1);
    const rel = S("BIL") / S("HIG"), ves = S("BILV") / S("BIL");
    let facts = fact(rel > 100 ? "> 100×" : nf(rel < 10 ? 1 : 0).format(rel) + "×", "Bilis de los conductos / hígado", rel < 5)
      + fact(nf(0).format(ves * 100) + " %", "Bilis de la vesícula frente a la de los conductos (T2 más corto)")
      + (T.cModo === "mip" ? fact(T.cAng + "°", "Rotación de la MIP") : T.cModo === "fuente" ? fact(nf(0).format(T.cCor) + " mm", "Corte fino (0 = colédoco)") : fact(T.cEsp + " mm", `Espesor del corte · ángulo ${T.cAng}°`));
    let what;
    if (T.cModo === "mip") what = "<b>MIP del volumen 3D:</b> con un TE efectivo tan largo, todo lo que no es líquido quieto se apaga y queda el <b>árbol biliar</b>: conductos intrahepáticos, hepático común, colédoco, cístico, vesícula y el <b>Wirsung</b>. Pero también brilla todo otro líquido quieto: el duodeno y el estómago pueden tapar el colédoco distal. Girá la MIP para despegarlos.";
    else if (T.cModo === "fuente") what = "<b>Corte fino del mismo volumen</b> (la imagen fuente). Se ve menos árbol de una vez, pero sin superposición: un cálculo chico dentro del colédoco se vería como un defecto oscuro rodeado de bilis, que en la MIP o en un corte grueso puede quedar tapado por el líquido de alrededor. Mové la posición del corte para recorrer el volumen.";
    else what = `<b>HASTE de corte grueso</b> (${T.cEsp} mm): cada imagen es la suma de todo el espesor, adquirida en una apnea de pocos segundos. Se repite en abanico alrededor del colédoco (el <b>grupo de cortes radiales</b>): cada ángulo despeja distinto el duodeno y la vesícula. Es rápido y casi no se mueve, pero con un corte grueso el volumen parcial esconde lo chico.`;
    if (R) {
      const mx = Math.max(...R.despl.map(Math.abs)), tiempo = (x) => `${Math.floor(x / 60)}:${String(Math.round(x % 60)).padStart(2, "0")}`;
      facts += fact(tiempo(R.TA), R.des ? `Tiempo de adquisición (${RM.resp.DISPAROS} bloques × TR)` : `Tiempo de adquisición (${RM.resp.DISPAROS} disparos${R.perdidos ? `, ${R.perdidos} respiraciones sin disparo` : ""})`, !R.des && R.perdidos > 10)
        + fact(nf(1).format(mx) + " mm", "Corrimiento máximo del diafragma entre bloques", mx > 3);
      what += R.des
        ? ` <b>Sin control respiratorio:</b> cada bloque de datos se adquiere cada TR, sin mirar la respiración, con el diafragma en cualquier posición (hasta ${nf(0).format(mx)} mm). Como cada bloque llena otras líneas del espacio k, la vía biliar se borronea y aparecen copias (fantasmas) en la dirección de fase. Es rápido (${tiempo(R.TA)}), pero inservible si el paciente respira.`
        : ` <b>Con Disparo (2D PACE):</b> el navegador mira el diafragma (curva de abajo); después de ${RM.resp.APRENDIZAJE} respiraciones de aprendizaje, cada vez que entra en la <b>ventana de aceptación</b> al final de la espiración se adquiere un bloque (ventana de adquisición ${nf(1).format(RM.resp.VENT_ADQ)} s). Todos los bloques ven al diafragma casi en el mismo lugar (≤ ${nf(1).format(mx)} mm): imagen nítida. El precio es el tiempo: una respiración por bloque (${tiempo(R.TA)})${R.perdidos ? `, y ${R.perdidos} respiraciones no llegaron a la ventana y no dispararon (respiración irregular)` : ""}. El TR real pasa a ser el período respiratorio (≈ ${nf(1).format(R.periodo)} s).`;
    }
    if (!T.cFs) what += " <b>Sin saturación grasa</b> la grasa del abdomen todavía tiene algo de señal con este TE y aparece como un velo de fondo.";
    if (T.cTE < 300) what += " <b>Con un TE corto</b> el hígado, el bazo y el páncreas todavía tienen señal y los conductos se pierden en el fondo.";
    const fix = `Por qué funciona: la bilis tiene un T2 de ≈ ${nf(0).format(t("BIL").T2)} ms y el hígado de ≈ ${nf(0).format(t("HIG").T2)} ms (a ${RM.tesla()}): con TE de varios cientos de ms solo queda el líquido. Errores típicos: el líquido del duodeno o del estómago tapa conductos (por eso el ayuno), un cálculo chico se pierde en la MIP o en el corte grueso (siempre mirar los cortes finos) y la bilis espesa de la vesícula (T2 más corto) se ve más oscura. A 0,55 T hay menos señal: se compensa con más promedios o vóxeles algo más grandes. TR y TE de partida de la tabla de Griffin 2012; los valores del hígado a 0,55 T son medidos y el resto estimados (ver fuentes al pie). Fantoma sintético: formas esquemáticas.`;
    const mS = S("BIL", 0);
    return {
      tag: `${rad ? "HASTE de corte grueso, radial" : T.cModo === "mip" ? "TSE 3D (SPACE) · MIP" : "TSE 3D (SPACE) · corte fino"} · TR ${nf(0).format(TRef)} · TE ${T.cTE}${T.cFs ? " · sat. grasa" : ""}${R ? (R.des ? " · sin control respiratorio" : " · disparo respiratorio") : ""} · ${RM.tesla()}`, facts, what, fix,
      chart: {
        titulo: "Señal de cada tejido según el TE efectivo (relativa a la bilis con TE 0)", xmax: 1200, xfmt: (v) => nf(0).format(v) + " ms",
        series: [
          { name: "Bilis (conductos)", color: col("--s3"), f: (x) => S("BIL", x) / mS },
          { name: "Bilis (vesícula)", color: col("--s2"), f: (x) => S("BILV", x) / mS },
          { name: "Bazo", color: col("--s5"), f: (x) => S("BAZ", x) / mS },
          { name: "Hígado", color: col("--s1"), f: (x) => S("HIG", x) / mS },
          { name: "Grasa" + (T.cFs ? " (saturada)" : ""), color: col("--s4"), f: (x) => S("GR", x) / mS },
        ],
        marks: [{ x: T.cTE, label: "TE" }],
      },
    };
  }

  // Al pasar a Principiante, lo que se oculta vuelve a valores normales
  const modo = (m) => {
    if (m !== "principiante") return;
    Object.assign(T, { nex: DEF.nex, fsD: true, fsBW: DEF.fsBW, dixMet: "fase", fa: DEF.fa, esp: DEF.esp, cFs: true, cTR: C_DEF[T.cModo === "radial" ? "radial" : "tres"].cTR });
    if (![0, 500, 1000].includes(T.b)) T.b = DEF.b; // Principiante solo tiene los botones b 0 / 500 / 1000
  };
  const ro = new ResizeObserver(() => { if (RM.estado.ruta === "tecnicas") syncT(); });
  ro.observe($("#fTec"));

  // Al cambiar el campo, el ancho del pulso de saturación grasa vuelve al típico de ese campo
  // (≈ 70 Hz a 0,55 T, proporcional al campo: la separación agua-grasa también lo es)
  const fsBWde = (b0) => Math.min(200, Math.round(70 * b0 / 0.55 / 5) * 5);
  const campo = (b0) => { T.fsBW = DEF.fsBW = fsBWde(b0); };

  RM.vistas.tecnicas = { mostrar: buildT, modo, campo };
  // Para la evaluación: estado de los controles y elegir una técnica (dibuja en #imgT aunque la pestaña esté oculta)
  RM.tecnicas = { T, actual: () => tec, elegir: (k) => { tec = k; buildT(); } };
})();
