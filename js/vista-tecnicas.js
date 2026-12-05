/* vista-tecnicas.js — pestaña 5: difusión, saturación grasa espectral, Dixon y angio TOF (corte y MIP).
   Modelos didácticos simplificados (ver los comentarios de cada técnica). */
"use strict";
(() => {
  const { $, N, TIS, FR, CAMPO, NOISE, VASOS, WILLIS, SANGRE, EQUIPO, nf, col, draw, lineChart } = RM;

  const TECS = [{ k: "dwi", n: "Difusión" }, { k: "fs", n: "Saturación grasa" }, { k: "dixon", n: "Dixon" }, { k: "tof", n: "Angio TOF" }];
  // Cómo se llama cada técnica en el equipo del servicio (verificado en su guía de referencia, ver RM.enElEquipo)
  const EQUIPO_TEC = {
    dwi: "<b>EPI2D_Diff</b> (EPI espín eco de toma única)",
    fs: "parámetro <b>Contraste grasa-agua</b> = <b>Saturación de la grasa</b>",
    dixon: "<b>TSE_Dixon</b> (da en fase, fase opuesta, agua y grasa)",
    tof: "angiografía <b>Time-Of-Flight</b>: se ajusta en la tarjeta <b>Contraste › Angio</b>",
  };
  const DEF = { b: 1000, vistaD: "dwi", nex: 4, fsD: true, fsOn: true, fsBW: 70, ppm: 2, cmp: false, dixMet: "fase", tofModo: "corte", tr: 25, fa: 25, vel: 30, satV: true, esp: 3, ang: 0 };
  const T = { ...DEF };
  let tec = "dwi", giro = null;
  const GAMMA = 42.58; // MHz/T (= Hz/ppm/T ×… : ppm × 42,58 × B0 = Hz)
  const FAT_PPM = 3.4;

  /* ---------- controles (se arman con atributos data-key; un solo manejador para todos) ---------- */
  const FMT = {
    b: (v) => `${v} s/mm²`, nex: (v) => v, ppm: (v) => nf(1).format(v) + " ppm", fsBW: (v) => v + " Hz", vel: (v) => v + " cm/s",
    tr: (v) => v + " ms", fa: (v) => v + "°", esp: (v) => nf(1).format(v) + " mm", ang: (v) => v + "°",
  };
  const fila = (k, label, min, max, step, adv) => `<div class="row${adv ? " avz" : ""}"><label for="t_${k}">${label}</label><input id="t_${k}" data-key="${k}" type="range" min="${min}" max="${max}" step="${step}" value="${T[k]}"><output id="o_${k}"></output></div>`;
  const grupo = (k, ops, adv) => `<div class="seg${adv ? " avz" : ""}" data-grupo="${k}">${ops.map(([v, n]) => `<button data-v="${v}">${n}</button>`).join("")}</div>`;
  const tog = (k, label) => `<button class="btn" data-tog="${k}">${label}</button>`;
  const segTog = (adv, ...b) => `<div class="seg${adv ? " avz" : ""}" style="margin-top:8px">${b.join("")}</div>`;

  $("#tecs").innerHTML = TECS.map((t) => `<button data-k="${t.k}">${t.n}</button>`).join("");
  $("#tecs").onclick = (e) => { const b = e.target.closest("button"); if (b) { tec = b.dataset.k; buildT(); } };

  function buildT() {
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
    } else {
      h = grupo("tofModo", [["corte", "Corte: efecto de entrada"], ["mip", "MIP 3D"]])
        + fila("vel", "Velocidad arterial", 5, 80, 1) + fila("tr", "TR", 10, 60, 1) + fila("fa", "Ángulo (flip)", 10, 70, 1, true)
        + (T.tofModo === "corte" ? fila("esp", "Espesor de corte", 1, 8, 0.5, true) + segTog(false, tog("satV", "Banda de saturación venosa"))
          : fila("ang", "Rotación", 0, 355, 5) + `<div class="seg" style="margin-top:8px"><button class="btn pri" id="tGiro">▶ Girar</button></div>`);
    }
    const ctl = $("#tCtl"); ctl.innerHTML = h;
    ctl.querySelectorAll("input[data-key]").forEach((el) => { el.oninput = () => { T[el.dataset.key] = +el.value; if (el.dataset.key === "ang") pararGiro(); syncT(); }; });
    ctl.querySelectorAll("[data-grupo]").forEach((g) => { g.onclick = (e) => { const b = e.target.closest("button"); if (!b) return; const v = b.dataset.v; T[g.dataset.grupo] = isNaN(+v) ? v : +v; buildT(); }; });
    ctl.querySelectorAll("[data-tog]").forEach((b) => { b.onclick = () => { T[b.dataset.tog] = !T[b.dataset.tog]; buildT(); }; });
    const g = $("#tGiro"); if (g) g.onclick = () => (giro ? pararGiro() : iniciarGiro());
    syncT();
    if (RM.casosReales) RM.casosReales.mostrar(tec); // bloque "Comparar con un caso real" (js/casos-reales.js)
  }
  function iniciarGiro() {
    $("#tGiro").textContent = "❚❚ Pausar";
    giro = setInterval(() => {
      if (RM.estado.ruta !== "tecnicas" || tec !== "tof" || T.tofModo !== "mip") return pararGiro();
      T.ang = (T.ang + 5) % 360; const s = $("#t_ang"); if (s) s.value = T.ang; syncT();
    }, 70);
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
    const r = { dwi: difusion, fs: satGrasa, dixon, tof: T.tofModo === "mip" ? tofMIP : tofCorte }[tec]();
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
    const what = T.fsOn ? `<b>Lo que ves:</b> un T1 con saturación grasa espectral. Antes de cada excitación, un pulso apuntado a la frecuencia de la grasa la satura. Donde el campo no es homogéneo (junto al seno frontal y hacia los bordes) las frecuencias se corren: la grasa queda fuera de la banda del pulso y <b>no se suprime</b>, o el agua cae adentro y se <b>suprime por error</b>.`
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
    else if (swaps > 0) what += " Con este nivel de inhomogeneidad la corrección de fase falla en algunas zonas (junto al seno frontal) y ahí <b>se intercambian</b> agua y grasa.";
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
  function tofMIP() {
    const a = T.fa * Math.PI / 180, E1 = Math.exp(-T.tr / SANGRE.T1), q = Math.cos(a) * E1, mss = (1 - E1) / (1 - q);
    const dec = SANGRE.PD * Math.sin(a) * Math.exp(-TE_TOF / SANGRE.T2s), vmm = T.vel / 100; // mm/ms
    const senal = (s, aa = a) => { const e = Math.exp(-T.tr / SANGRE.T1), qq = Math.cos(aa) * e, m = (1 - e) / (1 - qq); return SANGRE.PD * Math.sin(aa) * Math.exp(-TE_TOF / SANGRE.T2s) * (m + (1 - m) * qq ** (s / (vmm * T.tr))); };
    const fondo = RM.signal(TIS[1], { seq: "GRE", TR: T.tr, TE: TE_TOF, FA: T.fa }) * 0.8;
    const out = new Float32Array(N * N), px = 170 / N, th = T.ang * Math.PI / 180, c = Math.cos(th), s = Math.sin(th);
    for (let i = 0; i < N * N; i++) out[i] = fondo * (0.85 + 0.15 * Math.abs(NOISE[2 * i]));
    for (const [x, y, z, r, dist] of WILLIS.pts) {
      const I = dec * (mss + (1 - mss) * q ** (dist / (vmm * T.tr))), cx = N / 2 + (x * c + y * s) / px, cy = N / 2 - (z - 5) / px, rp = r / px, k = Math.min(1, rp * 0.9);
      for (let yy = Math.floor(cy - rp - 1); yy <= cy + rp + 1; yy++) for (let xx = Math.floor(cx - rp - 1); xx <= cx + rp + 1; xx++) {
        if (xx < 0 || yy < 0 || xx >= N || yy >= N) continue;
        const w = Math.max(0, Math.min(1, rp + 0.5 - Math.hypot(xx - cx, yy - cy)));
        const v = Math.max(fondo, I * k) * w + out[yy * N + xx] * (1 - w);
        if (v > out[yy * N + xx]) out[yy * N + xx] = v;
      }
    }
    draw($("#imgT"), out, N, N, 0.55);
    const s0 = senal(0), sd = senal(WILLIS.sMax);
    const facts = fact(nf(0).format(sd / s0 * 100) + " %", "Señal en las ramas distales (frente a la entrada)", sd / s0 < 0.4) + fact(nf(1).format(s0 / fondo) + "×", "Sangre fresca / fondo") + fact(T.ang + "°", "Rotación");
    const what = "<b>MIP</b> (proyección de máxima intensidad): de cada rayo se queda el punto más brillante, así se ve el árbol vascular entero. La sangre entra fresca por las carótidas y las vertebrales; a medida que avanza dentro del volumen recibe más pulsos y <b>se satura</b>: las ramas distales se apagan. Con flip alto lo proximal se ve muy bien pero lo distal se pierde; con flip bajo, al revés.";
    const fix = "En el equipo se compensa con pulsos de flip variable a lo largo del volumen (rampa, tipo TONE), varios slabs finos superpuestos (MOTSA) y supresión del fondo por transferencia de magnetización. El polígono de Willis de este fantoma es sintético y la velocidad se supone constante (en la realidad la sangre se frena en las ramas, lo que empeora la saturación).";
    const mxS = senal(0, 70 * Math.PI / 180);
    return {
      tag: `TOF 3D · MIP · TR ${T.tr} · ${T.fa}° · ${T.vel} cm/s`, facts, what, fix,
      chart: {
        titulo: "Señal de la sangre según la distancia que recorrió dentro del volumen", xmax: Math.round(WILLIS.sMax), xfmt: (v) => nf(0).format(v) + " mm",
        series: [
          { name: `Flip ${T.fa}° (actual)`, color: col("--s2"), f: (d) => senal(d) / mxS },
          { name: "Flip 15°", color: col("--s1"), f: (d) => senal(d, 15 * Math.PI / 180) / mxS },
          { name: "Flip 45°", color: col("--s4"), f: (d) => senal(d, 45 * Math.PI / 180) / mxS },
          { name: "Tejido de fondo", color: col("--mute"), f: () => fondo / mxS },
        ],
      },
    };
  }

  // Al pasar a Principiante, lo que se oculta vuelve a valores normales
  const modo = (m) => {
    if (m !== "principiante") return;
    Object.assign(T, { nex: DEF.nex, fsD: true, fsBW: DEF.fsBW, dixMet: "fase", fa: DEF.fa, esp: DEF.esp });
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
