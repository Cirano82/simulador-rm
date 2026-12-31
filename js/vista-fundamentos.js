/* vista-fundamentos.js — pestaña 0: el vector de magnetización.
   Ecuaciones de Bloch resueltas en forma exacta entre pulsos instantáneos (rotación alrededor de x′),
   para un conjunto de isocromatas (grupos de espines) con frecuencias desplazadas Δω.
   - Relajación de cada isocromata: Mxy·e^(−t/T2), Mz → M0 con e^(−t/T1).
   - Desfase T2*: los Δω siguen una lorentziana de ancho 1/T2′, con 1/T2* = 1/T2 + 1/T2′
     → la suma decae como e^(−t/T2*) y un 180° la refocaliza (eco de espín).
   - Se usan 1000 isocromatas para la señal (cuantiles de la lorentziana) y 12 para el dibujo.
   T1, T2 y T2* salen de RM.TIS (cuadro de fuentes). */
"use strict";
(() => {
  const { $, nf, col, esc, lineChart } = RM;

  const NS = 1000, ND = 12;   // isocromatas para la señal y para el dibujo
  const PULSO_S = 1.5;       // segundos de animación que dura cada pulso
  const VUELTAS_LAB = 1;     // vueltas por segundo de la precesión "en cámara lenta" (sistema de laboratorio)
  const DEF = { ang: 90, ref: 180, TE: 100 };
  const F = { esc: 1, tej: "SB", marco: "rot", inh: 0, ...DEF }; // inh = inhomogeneidad extra del campo (Hz, semiancho de la lorentziana)
  const TEJ = ["SB", "SG", "LCR", "GR"];
  // Esta pestaña usa siempre el cerebro: con la rodilla cargada, RM.TIS no tiene SB, SG ni LCR (paso 34)
  const tejido = (k) => (RM.tejCerebro && RM.tejCerebro(k)) || RM.TIS.find((t) => t.k === k);
  const ESCENAS = [
    { n: 1, nom: "1 · Equilibrio" },
    { n: 2, nom: "2 · Pulso de excitación" },
    { n: 3, nom: "3 · Desfase (T2*)" },
    { n: 4, nom: "4 · Eco de espín" },
    { n: 5, nom: "5 · Relajación T1 y T2" },
    { n: 6, nom: "6 · Eco estimulado", avz: true },
  ];

  let tis, T2p, T2ef, dw, pulsos = [], ecos = [], tEnd = 1, segs = [], total = 1, curvas = null;
  let p = 0, jugando = false, ultimo = 0, raf = 0, arrastrando = false;
  let az = -0.65, el = 0.32;   // cámara del dibujo 3D (radianes)

  const rad = (g) => g * Math.PI / 180;
  const avz = () => RM.modo !== "principiante";
  const msTxt = (v) => (tEnd >= 2000 ? nf(1).format(v / 1000) + " s" : nf(tEnd < 30 ? 1 : 0).format(v) + " ms");

  /* ---------- simulación ---------- */
  function equilibrio() {
    const n = NS + ND;
    return { x: new Float64Array(n), y: new Float64Array(n), z: new Float64Array(n).fill(1) };
  }
  // Precesión libre durante dt (ms) con relajación exacta
  function libre(S, dt) {
    if (dt <= 0) return;
    const E1 = Math.exp(-dt / tis.T1), E2 = Math.exp(-dt / tis.T2);
    for (let k = 0; k < dw.length; k++) {
      const f = -dw[k] * dt, c = Math.cos(f), s = Math.sin(f), x = S.x[k], y = S.y[k];
      S.x[k] = E2 * (x * c - y * s); S.y[k] = E2 * (x * s + y * c); S.z[k] = 1 + (S.z[k] - 1) * E1;
    }
  }
  // Pulso instantáneo de a grados alrededor de x′ (de +z hacia +y′)
  function pulso(S, a) {
    const c = Math.cos(rad(a)), s = Math.sin(rad(a));
    for (let k = 0; k < dw.length; k++) { const y = S.y[k], z = S.z[k]; S.y[k] = y * c + z * s; S.z[k] = -y * s + z * c; }
  }
  // Estado en el tiempo t; "parcial" = {i, f}: el pulso i va por la fracción f de su ángulo
  function estadoEn(t, parcial) {
    const S = equilibrio(); let tc = 0;
    for (let i = 0; i < pulsos.length; i++) {
      const P = pulsos[i]; if (P.t > t) break;
      libre(S, P.t - tc); tc = P.t;
      if (parcial && parcial.i === i) { pulso(S, P.a * parcial.f); return S; }
      pulso(S, P.a);
    }
    libre(S, t - tc); return S;
  }
  function media(S) {
    let x = 0, y = 0, z = 0;
    for (let k = 0; k < NS; k++) { x += S.x[k]; y += S.y[k]; z += S.z[k]; }
    return { x: x / NS, y: y / NS, z: z / NS, xy: Math.hypot(x, y) / NS };
  }
  // Curvas Mz y |Mxy| muestreadas en n puntos (una sola pasada hacia adelante)
  function simular(n = 801) {
    const S = equilibrio(), mz = new Float64Array(n), mxy = new Float64Array(n);
    let tc = 0, pi = 0;
    for (let i = 0; i < n; i++) {
      const t = tEnd * i / (n - 1);
      while (pi < pulsos.length && pulsos[pi].t <= t) { libre(S, pulsos[pi].t - tc); tc = pulsos[pi].t; pulso(S, pulsos[pi].a); pi++; }
      libre(S, t - tc); tc = t;
      const m = media(S); mz[i] = m.z; mxy[i] = m.xy;
    }
    return { n, mz, mxy };
  }
  const interp = (arr, x) => {
    const u = Math.max(0, Math.min(1, x / tEnd)) * (arr.length - 1), i = Math.min(arr.length - 2, Math.floor(u)), f = u - i;
    return arr[i] * (1 - f) + arr[i + 1] * f;
  };

  /* ---------- escena: pulsos, ventana de tiempo y línea de tiempo de la animación ---------- */
  function armar() {
    tis = tejido(F.tej);
    // T2′ = parte reversible del T2*: la del tejido más la inhomogeneidad extra (semiancho Δf → 2π·Δf)
    const R2p = Math.max(0, 1 / tis.T2s - 1 / tis.T2) + 2 * Math.PI * F.inh / 1000;
    T2p = 1 / R2p; T2ef = 1 / (1 / tis.T2 + R2p);        // T2* efectivo
    const ok = Number.isFinite(T2p) && T2p > 0;
    dw = new Float64Array(NS + ND);
    for (let k = 0; k < NS; k++) dw[k] = ok ? Math.tan(Math.PI * ((k + 0.5) / NS - 0.5)) / T2p : 0;
    for (let j = 0; j < ND; j++) dw[NS + j] = ok ? Math.tan(Math.PI * (0.04 + 0.92 * j / (ND - 1) - 0.5)) / T2p : 0;

    const a = avz() ? F.ang : 90, ref = avz() ? F.ref : 180, TE = avz() ? F.TE : DEF.TE;
    let D; ecos = [];
    switch (F.esc) {
      case 1: pulsos = []; tEnd = 1000; D = 3; break;
      case 2: pulsos = [{ t: 0, a }]; tEnd = Math.max(2, Math.round(0.15 * T2ef)); D = 1.5; break;
      case 3: pulsos = [{ t: 0, a }]; tEnd = 3 * T2ef; D = 6; break;
      case 4: pulsos = [{ t: 0, a }, { t: TE / 2, a: ref }]; tEnd = 1.8 * TE; D = 8; ecos = [{ t: TE, nom: "eco (TE)" }]; break;
      case 5: pulsos = [{ t: 0, a }]; tEnd = 5 * tis.T1; D = 8; break;
      case 6: pulsos = [{ t: 0, a: 90 }, { t: TE / 2, a: 90 }, { t: 2.5 * TE, a: 90 }]; tEnd = 3.6 * TE; D = 10;
        ecos = [{ t: TE, nom: "eco de espín" }, { t: 3 * TE, nom: "eco estimulado" }]; break;
    }
    segs = []; let tc = 0;
    pulsos.forEach((P, i) => {
      if (P.t > tc) segs.push({ tipo: "libre", t0: tc, t1: P.t, dur: D * (P.t - tc) / tEnd });
      segs.push({ tipo: "pulso", i, dur: PULSO_S }); tc = P.t;
    });
    if (tEnd > tc) segs.push({ tipo: "libre", t0: tc, t1: tEnd, dur: D * (tEnd - tc) / tEnd });
    total = segs.reduce((s, g) => s + g.dur, 0);
    curvas = simular();
  }
  // Progreso de la animación (segundos) → tiempo simulado y pulso en curso
  function ubicar(prog) {
    let acc = 0;
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      if (prog < acc + s.dur || i === segs.length - 1) {
        const f = s.dur ? Math.max(0, Math.min(1, (prog - acc) / s.dur)) : 1;
        if (s.tipo === "pulso") return { t: pulsos[s.i].t, parcial: { i: s.i, f }, enPulso: s.i };
        return { t: s.t0 + (s.t1 - s.t0) * f };
      }
      acc += s.dur;
    }
    return { t: 0 };
  }

  /* ---------- dibujo 3D ---------- */
  function dibujar() {
    const cv = $("#cvF"), W = cv.clientWidth || 512, dpr = window.devicePixelRatio || 1;
    if (cv.width !== Math.round(W * dpr)) { cv.width = cv.height = Math.round(W * dpr); }
    const ctx = cv.getContext("2d"); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, W);
    const u = ubicar(p), S = estadoEn(u.t, u.parcial), m = media(S);
    const lab = F.marco === "lab", th = lab ? -2 * Math.PI * VUELTAS_LAB * p : 0, ct = Math.cos(th), st = Math.sin(th);
    const giro = (v) => [v[0] * ct - v[1] * st, v[0] * st + v[1] * ct, v[2]];
    const cx = W / 2, cy = W * 0.56, R = W * 0.34, ca = Math.cos(az), sa = Math.sin(az), ce = Math.cos(el), se = Math.sin(el);
    const P = (v) => { const xr = v[0] * ca - v[1] * sa, yr = v[0] * sa + v[1] * ca; return [cx + R * xr, cy - R * (v[2] * ce + yr * se)]; };
    const linea = (a, b, color, w = 1, dash = null) => {
      const A = P(a), B = P(b); ctx.beginPath(); ctx.setLineDash(dash || []); ctx.strokeStyle = color; ctx.lineWidth = w;
      ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke(); ctx.setLineDash([]);
    };
    const flecha = (v, color, w, punta) => {
      const A = P([0, 0, 0]), B = P(v), dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy);
      ctx.beginPath(); ctx.strokeStyle = color; ctx.lineWidth = w; ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke();
      if (L > punta * 1.5) {
        const ux = dx / L, uy = dy / L; ctx.beginPath(); ctx.fillStyle = color;
        ctx.moveTo(B[0], B[1]); ctx.lineTo(B[0] - punta * ux - punta * 0.5 * uy, B[1] - punta * uy + punta * 0.5 * ux);
        ctx.lineTo(B[0] - punta * ux + punta * 0.5 * uy, B[1] - punta * uy - punta * 0.5 * ux); ctx.closePath(); ctx.fill();
      }
    };
    const texto = (v, s, color) => { const A = P(v); ctx.fillStyle = color; ctx.font = "13px 'IBM Plex Sans',system-ui,sans-serif"; ctx.fillText(s, A[0] + 4, A[1] - 4); };

    // Ejes y plano transversal
    const gris = "#56616d", tenue = "#2c343d";
    ctx.beginPath(); ctx.strokeStyle = tenue; ctx.lineWidth = 1;
    for (let i = 0; i <= 72; i++) { const a = 2 * Math.PI * i / 72, Q = P([Math.cos(a), Math.sin(a), 0]); i ? ctx.lineTo(Q[0], Q[1]) : ctx.moveTo(Q[0], Q[1]); }
    ctx.stroke();
    linea([-1.15, 0, 0], [1.15, 0, 0], gris); linea([0, -1.15, 0], [0, 1.15, 0], gris); linea([0, 0, -1.1], [0, 0, 1.25], gris);
    texto([1.18, 0, 0], lab ? "x" : "x′", "#9aa6b2"); texto([0, 1.18, 0], lab ? "y" : "y′", "#9aa6b2"); texto([0, 0, 1.27], "z (B0)", "#9aa6b2");

    // Pulso en curso: B1 sobre x′ (en el laboratorio gira con la precesión)
    if (u.enPulso != null) { const b = giro([0.8, 0, 0]); flecha(b, col("--s5"), 3, 10); const A = P(b); ctx.fillStyle = col("--s5"); ctx.font = "600 13px 'IBM Plex Sans',system-ui,sans-serif"; ctx.fillText("B1", A[0] - 8, A[1] + 18); }

    if (F.esc === 1) {
      // Dibujo clásico: espines en un cono alrededor de z, con fases repartidas (su suma queda sobre z)
      const g = rad(25);
      for (let j = 0; j < ND; j++) { const f = 2 * Math.PI * j / ND; flecha(giro([Math.sin(g) * Math.cos(f), Math.sin(g) * Math.sin(f), Math.cos(g) * 0.9]), "rgba(151,161,173,.75)", 1.2, 6); }
    } else {
      const c1 = col("--s1"), c2 = col("--s2");
      for (let j = 0; j < ND; j++) { const k = NS + j; flecha(giro([S.x[k], S.y[k], S.z[k]]), j < ND / 2 ? c1 : c2, 1.4, 7); }
    }
    // M neta, con su proyección en el plano transversal
    const M = giro([m.x, m.y, m.z]);
    if (m.xy > 0.02) { linea([0, 0, 0], [M[0], M[1], 0], col("--acc"), 1.5, [4, 4]); linea([M[0], M[1], 0], M, col("--acc"), 1, [2, 4]); }
    flecha(M, col("--acc"), 4, 13); texto(M, "M", col("--acc"));

    $("#tagF").textContent = `t = ${msTxt(u.t)} · Mz = ${nf(2).format(m.z)} · Mxy = ${nf(2).format(m.xy)}`;
    // Cursor del gráfico y barra de tiempo
    const d = $("#fGraf")._d, cur = $("#fCur");
    if (d && cur) { cur.setAttribute("x1", d.X(u.t)); cur.setAttribute("x2", d.X(u.t)); }
    if (!arrastrando) $("#fT").value = Math.round(p / total * 1000);
    $("#oFT").textContent = msTxt(u.t);
  }

  /* ---------- gráfico ---------- */
  function grafico() {
    const a = avz() ? F.ang : 90;
    const series = [
      { name: "Mz", color: col("--s1"), f: (x) => interp(curvas.mz, x) },
      { name: "Mxy (señal)", color: col("--s2"), f: (x) => interp(curvas.mxy, x) },
    ];
    if (F.esc === 3 || F.esc === 4) series.push({ name: "Solo T2", color: col("--mute"), f: (x) => Math.abs(Math.sin(rad(a))) * Math.exp(-x / tis.T2) });
    const marks = pulsos.map((P) => ({ x: P.t, label: P.a + "°" })).concat(ecos.map((e) => ({ x: e.t, label: e.nom })));
    let mn = 0; for (const v of curvas.mz) if (v < mn) mn = v;
    lineChart("fGraf", tEnd, mn < -0.15 ? -1 : 0, 1, series, marks, msTxt, (v) => nf(2).format(v));
    const svg = $("#fGraf svg"), H = svg.clientHeight;
    if (H) svg.insertAdjacentHTML("beforeend", `<line id="fCur" y1="12" y2="${H - 28}" stroke="${col("--acc")}" stroke-width="2"/>`);
  }

  /* ---------- textos ---------- */
  const fuente = (f) => (f && RM.REF[f] ? `<sup>[${RM.REF[f].n}]</sup>` : f === "interp" ? " <small>interp.</small>" : ' <small class="sf">sin fuente</small>');
  const fact = (v, l) => `<div><b>${v}</b><span>${l}</span></div>`;

  function textos() {
    const t = tis, nom = t.name.toLowerCase(), F2 = t.fuente, a = avz() ? F.ang : 90, ref = avz() ? F.ref : 180, TE = avz() ? F.TE : DEF.TE;
    $("#fFacts").innerHTML = fact(`${nf(0).format(t.T1)} ms${fuente(F2.T1)}`, `T1 de ${nom} a ${RM.tesla()}`)
      + fact(`${nf(0).format(t.T2)} ms${fuente(F2.T2)}`, "T2") + fact(`${nf(0).format(t.T2s)} ms${fuente(F2.T2s)}`, "T2*");
    const larmor = nf(1).format(42.58 * RM.B0), at = (x) => media(estadoEn(x));
    let h = "";
    switch (F.esc) {
      case 1:
        h = `Dentro del imán, los protones se orientan apenas más a favor de B0 (el eje z) que en contra y precesan alrededor de él a la frecuencia de Larmor: 42,58 MHz/T × B0 = <b>${larmor} MHz a ${RM.tesla()}</b>. Como cada uno tiene una fase distinta, en el plano transversal se cancelan: queda solo la magnetización neta <b>M0</b> sobre z. Sin componente transversal no hay señal: la antena no recibe nada.`;
        if (avz()) h += ` M0 es proporcional a la densidad de protones y, aproximadamente, a B0: es una de las razones por las que la SNR crece con el campo.`;
        h += ` <span class="mute">(Las flechas grises son el dibujo clásico de los espines en un cono: es una imagen simplificada; lo que se mide es la suma.)</span>`;
        break;
      case 2: {
        h = `El pulso de RF (campo <b>B1</b>, a la frecuencia de Larmor) inclina M desde z hacia el plano transversal. En el sistema rotante se ve como un giro alrededor de B1; en el de laboratorio, como una espiral. Con ${a}° queda`;
        h += a === 90 ? ` toda la magnetización acostada: Mxy = M0 y Mz = 0. Al girar, induce la señal en la antena.` : ` Mxy = M0·sen ${a}° = ${nf(2).format(Math.abs(Math.sin(rad(a))))} y Mz = M0·cos ${a}° = ${nf(2).format(Math.cos(rad(a)))}.`;
        if (avz() && a > 90) h += ` Con más de 90° Mz queda negativa: así arranca la inversión-recuperación (180°).`;
        break;
      }
      case 3:
        h = `Después del pulso, cada grupo de espines (flechas finitas) gira a una frecuencia apenas distinta por las diferencias de campo dentro del vóxel: se abren como un abanico y la suma Mxy cae. Esa señal que se apaga es la <b>FID</b> y su constante es el <b>T2*</b> (${nf(0).format(t.T2s)} ms en ${nom}`
          + (F.inh ? `; con la inhomogeneidad que agregaste, ${nf(0).format(T2ef)} ms` : "") + `), más corta que el T2 (${nf(0).format(t.T2)} ms): la curva gris muestra lo que se perdería solo por T2.`
          + (F.inh ? "" : " Subí la inhomogeneidad del campo y mirá cómo el abanico se abre más rápido.");
        if (avz()) h += ` 1/T2* = 1/T2 + 1/T2′; acá T2′ = ${nf(0).format(T2p)} ms. El GRE lee la señal durante esta caída, sin refocalizar: por eso pondera T2*.`;
        break;
      case 4: {
        const e = at(TE).xy;
        h = `En TE/2 = ${nf(0).format(TE / 2)} ms un pulso de ${ref}° da vuelta el abanico: los espines que iban adelante quedan atrás y siguen a la misma velocidad, así que se vuelven a juntar en <b>TE = ${nf(0).format(TE)} ms</b>: el <b>eco de espín</b>. Se recupera el desfase por diferencias de campo, que son fijas; lo perdido por T2 no, porque sale de interacciones al azar entre espines. Por eso el eco llega a la curva gris: Mxy = ${nf(2).format(e)}`;
        h += ref === 180 && a === 90 ? ` (e^(−TE/T2) = ${nf(2).format(Math.exp(-TE / t.T2))}).` : ".";
        if (T2p >= t.T2) h += ` <b>Ojo:</b> con el campo homogéneo, el T2* de ${nom} no es mucho más corto que su T2, así que en el gráfico el eco casi no sobresale como pico (en el dibujo sí se ve cómo se cierra el abanico). Subí la inhomogeneidad del campo: la FID cae más rápido y el eco aparece como un pico que vuelve a tocar la curva gris.`;
        if (avz() && ref < 180) h += ` Con refoco de ${ref}° una parte de la magnetización no se refocaliza (queda en z o sigue desfasada) y el eco baja; en un TSE, esa parte vuelve después como ecos estimulados.`;
        break;
      }
      case 5: {
        const r1 = 1 - Math.exp(-1);
        h = `Al mismo tiempo, Mz vuelve hacia M0 con la constante <b>T1</b> (${nf(0).format(t.T1)} ms en ${nom}): a 1 T1 recuperó el ${nf(0).format(r1 * 100)} % y a 3 T1 el ${nf(0).format((1 - Math.exp(-3)) * 100)} %. Mxy desaparece mucho antes (T2* y T2). Son dos procesos distintos que ocurren a la vez: el T1 es la recuperación longitudinal y decide cuánto hay disponible para el próximo pulso (el TR); el T2, la pérdida transversal (el TE). Cambiá de tejido y compará: el LCR tarda mucho más en recuperarse.`;
        if (a !== 90) h += ` Con ${a}° la recuperación arranca desde Mz = ${nf(2).format(Math.cos(rad(a)))}.`;
        break;
      }
      case 6: {
        const e = at(3 * TE).xy, teo = 0.5 * Math.exp(-2 * TE / t.T1) * Math.exp(-TE / t.T2);
        h = `Con tres pulsos de 90° aparecen varios ecos. El de TE (${nf(0).format(TE)} ms) es un eco de espín: el 2.º pulso hace de refoco. Además, el 2.º pulso "guarda" en z la mitad de la magnetización desfasada, con su fase anotada; ahí se relaja con T1, no con T2, durante TM = ${nf(0).format(2 * TE)} ms. El 3.er pulso la devuelve al plano y a TE/2 se vuelve a juntar: el <b>eco estimulado</b>, en ${nf(0).format(3 * TE)} ms. Solo, mediría ½·e^(−TM/T1)·e^(−TE/T2) = ${nf(2).format(teo)}; acá da ${nf(2).format(e)} porque en el mismo momento llegan otras señales: la FID del 3.er pulso (lo que Mz recuperó durante TM) y, si el abanico no terminó de abrirse antes del 2.º pulso, restos de los otros ecos. En el equipo esos caminos se separan con gradientes (crushers), que acá no están. Es el mismo mecanismo que mezcla ecos estimulados en un TSE con refoco menor de 180°.`;
        break;
      }
    }
    $("#fTexto").innerHTML = h;
    $("#fMarcoNota").innerHTML = F.marco === "lab"
      ? `<b>Sistema de laboratorio:</b> así lo vería alguien quieto junto al imán. La precesión real es de ${larmor} millones de vueltas por segundo a ${RM.tesla()}; acá va a una vuelta por segundo para poder verla.`
      : `<b>Sistema rotante:</b> los ejes x′ e y′ giran a la frecuencia de Larmor, así que la precesión desaparece y se ve solo lo que cambia: el efecto del pulso, el desfase entre grupos de espines y la relajación. Es como miran la resonancia los libros y la consola.`;
  }

  /* ---------- controles ---------- */
  function sync() {
    $("#fEsc").innerHTML = ESCENAS.map((e) => `<button data-e="${e.n}" aria-pressed="${e.n === F.esc}"${e.avz ? ' class="avz"' : ""}>${esc(e.nom)}</button>`).join("");
    $("#fTej").innerHTML = TEJ.map((k) => `<button data-t="${k}" aria-pressed="${k === F.tej}">${esc(tejido(k).name)}</button>`).join("");
    $("#fMarco").querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.m === F.marco));
    $("#fAng").value = F.ang; $("#oFAng").textContent = F.ang + "°";
    $("#fRef").value = F.ref; $("#oFRef").textContent = F.ref + "°";
    $("#fTE").value = F.TE; $("#oFTE").textContent = F.TE + " ms";
    $("#fInh").value = F.inh; $("#oFInh").textContent = F.inh + " Hz"; $("#rFInh").hidden = ![3, 4, 6].includes(F.esc);
    $("#rFAng").hidden = F.esc === 1 || F.esc === 6; $("#rFRef").hidden = F.esc !== 4; $("#rFTE").hidden = F.esc !== 4 && F.esc !== 6;
  }
  function rehacer(desdeCero = true) {
    pausar(); armar(); sync();
    if (desdeCero) p = 0; else p = Math.min(p, total);
    if (RM.estado.ruta !== "fundamentos") return;
    grafico(); textos(); dibujar(); botonPlay();
  }
  function botonPlay() { $("#fPlay").textContent = jugando ? "❚❚ Pausa" : p >= total - 1e-9 ? "↺ Repetir" : "▶ Reproducir"; }
  function bucle(ts) {
    if (!jugando) return;
    if (RM.estado.ruta !== "fundamentos") { pausar(); return; }
    const dt = ultimo ? Math.min(0.1, (ts - ultimo) / 1000) : 0; ultimo = ts;
    p = Math.min(total, p + dt); dibujar();
    if (p >= total) { pausar(); return; }
    raf = requestAnimationFrame(bucle);
  }
  function reproducir() { if (p >= total - 1e-9) p = 0; jugando = true; ultimo = 0; botonPlay(); raf = requestAnimationFrame(bucle); }
  function pausar() { jugando = false; cancelAnimationFrame(raf); if ($("#fPlay")) botonPlay(); }

  $("#fPlay").onclick = () => (jugando ? pausar() : reproducir());
  $("#fIni").onclick = () => { pausar(); p = 0; dibujar(); botonPlay(); };
  $("#fPaso").onclick = () => {
    pausar(); let acc = 0;
    for (const s of segs) { acc += s.dur; if (acc > p + 1e-6) { p = acc; break; } }
    dibujar(); botonPlay();
  };
  $("#fT").oninput = (e) => { pausar(); arrastrando = true; p = +e.target.value / 1000 * total; dibujar(); arrastrando = false; botonPlay(); };
  $("#fEsc").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; F.esc = +b.dataset.e; rehacer(); reproducir(); };
  $("#fTej").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; F.tej = b.dataset.t; rehacer(); reproducir(); };
  $("#fMarco").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; F.marco = b.dataset.m; sync(); textos(); dibujar(); };
  [["fAng", "ang"], ["fRef", "ref"], ["fTE", "TE"], ["fInh", "inh"]].forEach(([id, k]) => { $("#" + id).oninput = (e) => { F[k] = +e.target.value; rehacer(false); }; });

  // Girar el dibujo con el mouse o el dedo
  const cv = $("#cvF"); cv.style.touchAction = "none"; cv.style.cursor = "grab";
  let ptr = null;
  cv.addEventListener("pointerdown", (e) => { ptr = { x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); cv.style.cursor = "grabbing"; });
  cv.addEventListener("pointermove", (e) => {
    if (!ptr) return;
    az -= (e.clientX - ptr.x) * 0.01; el = Math.max(-0.3, Math.min(1.5, el + (e.clientY - ptr.y) * 0.01));
    ptr = { x: e.clientX, y: e.clientY }; if (!jugando) dibujar();
  });
  const soltar = () => { ptr = null; cv.style.cursor = "grab"; };
  cv.addEventListener("pointerup", soltar); cv.addEventListener("pointercancel", soltar);
  addEventListener("resize", () => { if (RM.estado.ruta === "fundamentos") { grafico(); dibujar(); } });

  // Al pasar a Principiante: ángulos y TE vuelven a los de siempre y se sale del eco estimulado
  const modo = (m) => { if (m === "principiante") { Object.assign(F, DEF); if (F.esc === 6) F.esc = 1; } armar(); sync(); };
  // Los tejidos salen siempre del cerebro (RM.tejCerebro, rodilla.js), aunque haya otra anatomía a la vista
  const campo = () => { armar(); sync(); };
  const mostrar = () => { armar(); sync(); p = Math.min(p, total); grafico(); textos(); dibujar(); botonPlay(); };

  armar(); sync();
  RM.vistas.fundamentos = { mostrar, modo, campo };
})();
