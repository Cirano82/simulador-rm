/* vista-artefactos.js — pestaña 4: aliasing, movimiento, desplazamiento químico, susceptibilidad,
   Gibbs (truncamiento del espacio k en fase, con filtro de Hann opcional) y espiga / zipper (RF). */
"use strict";
(() => {
  const { $, N, PX, TIS, FR, nf, rng, senal, contrastImage, kf, getK, fft2, mag, draw } = RM;

  const AR = [{ k: "alias", n: "Aliasing" }, { k: "mov", n: "Movimiento" }, { k: "chem", n: "Desplazamiento químico" }, { k: "sus", n: "Susceptibilidad" }, { k: "gibbs", n: "Gibbs (truncamiento)" }, { k: "rf", n: "Espiga / zipper" }];
  let art = "alias";
  const A = {
    fovP: 190, os: false, amp: 3, per: true, bw: 60, fs: false, cmp: false, seqS: "GRE", te: 20,
    gNy: 96, gFil: false, gZoom: true,                                    // Gibbs
    sw: false,                                                              // fase ↔ frecuencia (aliasing, movimiento, químico)
    rfTipo: "espiga", rfD: 24, rfAng: 30, rfI: 30, zX: 40, zI: 40, rfVer: "img", // espiga / zipper
  };

  $("#arts").innerHTML = AR.map((a) => `<button data-k="${a.k}">${a.n}</button>`).join("");
  $("#arts").onclick = (e) => { const b = e.target.closest("button"); if (b) { art = b.dataset.k; buildA(); } };

  const rowA = (id, label, min, max, step, val) => `<div class="row"><label for="${id}">${label}</label><input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${val}"><output id="o_${id}"></output></div>`;
  const tog = (id, label, on) => `<button class="btn" id="${id}" aria-pressed="${on}">${label}</button>`;
  const P_BW = () => RM.P.BW; // ancho de banda por píxel de la pestaña 2
  const fact = (v, l, bad) => `<div class="${bad ? "bad" : ""}"><b>${v}</b><span>${l}</span></div>`;

  // Arma los controles del artefacto elegido
  function buildA() {
    [...$("#arts").children].forEach((b) => b.setAttribute("aria-pressed", b.dataset.k === art));
    const html = {
      alias: rowA("aF", "FOV en fase", 140, 260, 5, A.fovP) + `<div class="seg" style="margin-top:8px">${tog("aOS", "Sobremuestreo de fase", A.os)}</div>` + `<div class="seg" style="margin-top:8px">${tog("aSw", "Intercambiar fase y frecuencia", A.sw)}</div>`,
      mov: rowA("aM", "Movimiento", 0, 10, 0.5, A.amp) + `<div class="seg" style="margin-top:8px">${tog("aPer", "Periódico (respiración, pulso)", A.per)}${tog("aRnd", "Aleatorio (paciente inquieto)", !A.per)}</div>` + `<div class="seg" style="margin-top:8px">${tog("aSw", "Intercambiar fase y frecuencia", A.sw)}</div>`,
      chem: rowA("aB", "Ancho de banda", 30, 400, 5, A.bw) + `<div class="seg" style="margin-top:8px">${tog("aFS", "Saturación grasa", A.fs)}</div>` + `<div class="seg" style="margin-top:8px">${tog("aSw", "Intercambiar fase y frecuencia", A.sw)}</div>`,
      sus: rowA("aTE", "TE", 4, 60, 1, A.te) + rowA("aB", "Ancho de banda", 30, 400, 5, A.bw) + `<div class="seg" style="margin-top:8px">${tog("aGRE", "Eco de gradiente", A.seqS === "GRE")}${tog("aTSE", "Turbo spin eco", A.seqS === "TSE")}</div>`,
      gibbs: rowA("aGNy", "Matriz de fase", 64, 256, 16, A.gNy) + `<div class="seg" style="margin-top:8px">${tog("aGZ", "Zoom ×2", A.gZoom)}<button class="btn avz" id="aGF" aria-pressed="${A.gFil}">Filtro de suavizado</button></div>`,
      rf: `<div class="seg">${tog("aEsp", "Espiga", A.rfTipo === "espiga")}${tog("aZip", "Zipper", A.rfTipo === "zipper")}</div>`
        + (A.rfTipo === "espiga"
          ? rowA("aRD", "Distancia al centro del k", 2, 120, 1, A.rfD) + rowA("aRA", "Dirección", 0, 175, 5, A.rfAng) + rowA("aRI", "Intensidad", 5, 100, 5, A.rfI)
          : rowA("aZX", "Posición en frecuencia", -110, 110, 1, A.zX) + rowA("aZI", "Intensidad", 5, 100, 5, A.zI))
        + `<div class="seg" style="margin-top:8px">${tog("aVI", "Ver la imagen", A.rfVer === "img")}${tog("aVK", "Ver el espacio k", A.rfVer === "k")}</div>`,
    }[art];
    $("#aCtl").innerHTML = html;
    const on = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener(el.type === "range" ? "input" : "click", fn); };
    on("aF", (e) => { A.fovP = +e.target.value; syncA(); }); on("aOS", () => { A.os = !A.os; buildA(); }); on("aSw", () => { A.sw = !A.sw; buildA(); });
    on("aM", (e) => { A.amp = +e.target.value; syncA(); }); on("aPer", () => { A.per = true; buildA(); }); on("aRnd", () => { A.per = false; buildA(); });
    on("aB", (e) => { A.bw = +e.target.value; syncA(); }); on("aFS", () => { A.fs = !A.fs; buildA(); });
    on("aTE", (e) => { A.te = +e.target.value; syncA(); }); on("aGRE", () => { A.seqS = "GRE"; buildA(); }); on("aTSE", () => { A.seqS = "TSE"; buildA(); });
    on("aGNy", (e) => { A.gNy = +e.target.value; syncA(); }); on("aGZ", () => { A.gZoom = !A.gZoom; buildA(); }); on("aGF", () => { A.gFil = !A.gFil; buildA(); });
    on("aEsp", () => { A.rfTipo = "espiga"; buildA(); }); on("aZip", () => { A.rfTipo = "zipper"; buildA(); });
    on("aRD", (e) => { A.rfD = +e.target.value; syncA(); }); on("aRA", (e) => { A.rfAng = +e.target.value; syncA(); }); on("aRI", (e) => { A.rfI = +e.target.value; syncA(); });
    on("aZX", (e) => { A.zX = +e.target.value; syncA(); }); on("aZI", (e) => { A.zI = +e.target.value; syncA(); });
    on("aVI", () => { A.rfVer = "img"; buildA(); }); on("aVK", () => { A.rfVer = "k"; buildA(); });
    syncA();
  }

  // Trasponer (cambiar filas por columnas): así "fase en horizontal" usa el mismo cálculo que "fase en vertical"
  const tr = (a, w = N, h = N) => { const o = new a.constructor(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) o[x * h + y] = a[y * w + x]; return o; };
  // Ancho del objeto (mm), para el aliasing con la fase en horizontal
  const anchoObj = (I) => { let mx = 0; for (let i = 0; i < N * N; i++) if (I[i] > mx) mx = I[i]; let x0 = -1, x1 = -1;
    for (let x = 0; x < N; x++) { let m = 0; for (let y = 0; y < N; y++) if (I[y * N + x] > m) m = I[y * N + x]; if (m > 0.12 * mx) { if (x0 < 0) x0 = x; x1 = x; } }
    return x0 < 0 ? 0 : Math.round((x1 - x0 + 1) * (RM.estado.MMPX_REAL || PX)); };

  // Calcula la imagen y los textos del artefacto elegido
  function syncA() {
    const cv = $("#imgA"), IMG = RM.base(), real = RM.esReal(); let facts = "", what = "", fix = "";

    if (art === "alias") {
      $("#o_aF").textContent = A.fovP + " mm";
      // Lo que cae fuera del FOV de fase se suma del lado opuesto (módulo F)
      const F = Math.round(A.fovP / PX), c0 = Math.round(N / 2 - F / 2), out = new Float32Array(N * F), src = A.sw ? tr(IMG) : IMG;
      for (let y = 0; y < N; y++) {
        let yy = y - c0; if (A.os) { if (yy < 0 || yy >= F) continue; } else yy = ((yy % F) + F) % F;
        for (let x = 0; x < N; x++) out[yy * N + x] += src[y * N + x];
      }
      if (A.sw) draw(cv, tr(out, N, F), F, N); else draw(cv, out, N, F);
      const largo = A.sw ? anchoObj(IMG) : RM.largoFase(), fits = A.fovP >= largo;
      facts = fact(A.fovP + " mm", "FOV en fase") + fact("≈ " + largo + " mm", A.sw ? (real ? "Ancho de lo que se ve en la imagen" : "Ancho de la cabeza") : (real ? "Alto de lo que se ve en la imagen" : "Largo de la cabeza")) + fact(A.os ? "+ " + nf(0).format(Math.max(0, largo / A.fovP - 1) * 100) + " %" : "0 %", "Tiempo extra por sobremuestreo", false);
      what = fits || A.os ? "La anatomía entra completa en el FOV de fase: no hay aliasing." : `<b>Lo que ves:</b> la parte ${real ? "de la anatomía" : "de la cabeza"} que queda fuera del FOV en fase (${A.sw ? "a los costados" : "arriba y abajo"}) aparece doblada del lado opuesto. La señal fuera del FOV no desaparece: se codifica con una fase que el equipo confunde con una posición de adentro.`;
      fix = "<b>Cómo se corrige:</b> agrandar el FOV, activar el sobremuestreo de fase (más tiempo o menos SNR), girar la dirección de fase para que vaya por el lado más corto, o saturar la anatomía de afuera. En frecuencia el equipo ya sobremuestrea solo.";
      $("#tagA").textContent = `FOV fase ${A.fovP} mm` + (A.os ? " · con sobremuestreo" : "") + (A.sw ? " · fase izquierda-derecha" : "");

    } else if (art === "mov") {
      $("#o_aM").textContent = nf(1).format(A.amp) + " mm";
      // Cada línea de fase ve al objeto corrido dys[y] píxeles → error de fase en el espacio k
      const r = rng(42), amp = A.amp / PX, dys = Array.from({ length: N }, (_, y) => (A.per ? amp * Math.sin(2 * Math.PI * 9 * y / N) : amp * (r() * 2 - 1)));
      const K = getK(), re = A.sw ? tr(K.re) : Float64Array.from(K.re), im = A.sw ? tr(K.im) : Float64Array.from(K.im);
      for (let y = 0; y < N; y++) { const ph = -2 * Math.PI * kf(y) * dys[y] / N, c = Math.cos(ph), s = Math.sin(ph); for (let x = 0; x < N; x++) { const i = y * N + x, a = re[i], b = im[i]; re[i] = a * c - b * s; im[i] = a * s + b * c; } }
      fft2(re, im, true);
      const mm = mag({ re, im });
      draw(cv, A.sw ? tr(mm) : mm, N, N, RM.maxIMG() * 0.92);
      facts = fact(nf(1).format(A.amp) + " mm", "Desplazamiento") + fact(A.sw ? "Fase ↔" : "Fase ↕", "Dirección del artefacto") + fact(A.per ? "Fantasmas" : "Borroneado", "Patrón");
      what = A.amp === 0 ? "Sin movimiento: imagen limpia." : A.per ? "<b>Lo que ves:</b> copias (fantasmas) de la cabeza repetidas en la dirección de <b>fase</b>, a intervalos regulares. El movimiento periódico (respiración, latido, flujo) produce fantasmas separados según su frecuencia." : "<b>Lo que ves:</b> borroneado y rayas en la dirección de <b>fase</b>. Siempre en fase, porque cada línea de fase se adquiere en un momento distinto; la frecuencia se lee en milisegundos y casi no se entera.";
      fix = "<b>Cómo se corrige:</b> inmovilizar y explicarle al paciente; secuencias más rápidas (más ETL, menos NEX o matriz de fase); sincronismo respiratorio o cardíaco; bandas de saturación sobre lo que se mueve; secuencias radiales tipo BLADE; o cambiar la dirección de fase para sacar los fantasmas de la zona de interés.";
      $("#tagA").textContent = (A.amp ? `Movimiento ${A.per ? "periódico" : "aleatorio"} de ${nf(1).format(A.amp)} mm` : "Sin movimiento") + (A.sw ? " · fase izquierda-derecha" : "");

    } else if (art === "chem") {
      $("#o_aB").textContent = A.bw + " Hz/px";
      // La grasa (tejido 3) se corre sh píxeles en frecuencia; el resto queda en su lugar
      const hz = Math.round(RM.hzGrasa()), sh = hz / A.bw, S = TIS.map((t) => senal(t)), out = new Float32Array(N * N);
      for (let i = 0; i < N * N; i++) { let v = 0; for (let t = 0; t < TIS.length; t++) if (t !== 3) v += FR[t][i] * S[t]; out[i] = v; }
      const fs = A.fs ? 0.05 : 1, x0 = Math.floor(sh), fr = sh - x0;
      // Frecuencia horizontal (normal) o vertical (con fase y frecuencia intercambiadas)
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const f = FR[3][y * N + x] * S[3] * fs; if (!f) continue;
        if (A.sw) { const a = y + x0, b = a + 1; if (a < N) out[a * N + x] += f * (1 - fr); if (b < N) out[b * N + x] += f * fr; }
        else { const a = x + x0, b = a + 1; if (a < N) out[y * N + a] += f * (1 - fr); if (b < N) out[y * N + b] += f * fr; }
      }
      const view = new Float32Array(N * N); // zoom 2x sobre el borde izquierdo del cráneo (o el de arriba, si la frecuencia es vertical)
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) view[y * N + x] = A.sw ? out[Math.floor(4 + y / 2) * N + Math.floor(64 + x / 2)] : out[Math.min(N - 1, Math.floor(64 + y / 2)) * N + Math.floor(20 + x / 2)];
      draw(cv, view);
      facts = fact(nf(2).format(sh) + " px", "Desplazamiento de la grasa", sh > 1.5) + fact(hz + " Hz", "Diferencia agua-grasa a " + RM.tesla()) + fact(A.sw ? "Frec. ↕" : "Frec. ↔", "Dirección");
      what = `<b>Lo que ves</b> (zoom ×2 del borde ${A.sw ? "de arriba" : "izquierdo"} de la cabeza): la grasa del cuero cabelludo y de la diploe se corre ${nf(2).format(sh)} píxeles en la dirección de <b>frecuencia</b>, dejando un borde negro de un lado y uno blanco del otro. La diferencia agua-grasa crece con el campo: ≈ 80 Hz a 0,55 T y ≈ 217 Hz a 1,5 T. A bajo campo podés usar anchos de banda bajos, ganar SNR y casi no ver este artefacto; a 1,5 T hace falta más ancho de banda para el mismo desplazamiento. Cambiá el campo arriba para comparar.`;
      fix = "<b>Cómo se corrige:</b> subir el ancho de banda (cuesta SNR), usar saturación grasa o STIR, o girar la dirección de frecuencia.";
      $("#tagA").textContent = `${RM.tesla()} · ${A.bw} Hz/px` + (A.fs ? " · saturación grasa" : "") + (A.sw ? " · frecuencia arriba-abajo" : "");

    } else if (art === "gibbs") {
      $("#o_aGNy").textContent = A.gNy;
      // Se adquieren solo A.gNy líneas de fase (las del centro del k); con filtro, ventana de Hann sobre esas líneas
      const half = A.gNy / 2, filtro = A.gFil && RM.modo !== "principiante";
      const Z = RM.fromK(getK(), (fx, fy) => (fy < -half || fy >= half ? 0 : filtro ? 0.5 * (1 + Math.cos(Math.PI * fy / half)) : 1));
      const img = mag(Z), mx = RM.maxIMG();
      if (A.gZoom) { // zoom ×2 de la mitad de arriba
        const view = new Float32Array(N * N);
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) view[y * N + x] = img[Math.floor(y / 2) * N + Math.floor(64 + x / 2)];
        draw(cv, view, N, N, mx * 0.92);
      } else draw(cv, img, N, N, mx * 0.92);
      const pxF = N * PX / A.gNy;
      facts = fact(A.gNy, "Líneas de fase adquiridas") + fact(nf(2).format(pxF) + " mm", "Píxel adquirido en fase", !filtro && A.gNy <= 128)
        + fact(filtro ? "Con filtro" : "Fase ↕", filtro ? "Suavizado del espacio k" : "Dirección de las líneas");
      what = `<b>Lo que ves</b>${A.gZoom ? " (zoom ×2 de la parte de arriba)" : ""}: junto a los bordes de mucho contraste (cuero cabelludo, calota, ventrículos) aparecen líneas finas paralelas al borde, que se repiten cada ≈ ${nf(1).format(pxF)} mm (un píxel adquirido) y se van apagando al alejarse. Es el <b>truncamiento</b>: el espacio k se corta en algún lugar y un borde nítido no se puede armar con un número finito de frecuencias. Acá se recorta solo la fase; en el equipo también pasa en frecuencia si esa matriz es chica. Al subir la matriz las líneas quedan más finas y más pegadas al borde, pero la primera oscilación no baja de ≈ 9 % del salto de señal (es una propiedad matemática del corte). En un sagital T2 de columna cervical pueden simular una siringe.`
        + (filtro ? " <b>Con el filtro</b> las líneas casi desaparecen, pero la imagen pierde nitidez: el filtro achica la periferia del espacio k, como si la matriz fuera más chica." : "");
      fix = "<b>Cómo se corrige:</b> subir la matriz en la dirección afectada (en fase cuesta tiempo), achicar el píxel, o aplicar un filtro de suavizado del espacio k (pierde resolución). Ante una línea en la médula, mirar si se repite paralela a otros bordes: el Gibbs acompaña al borde; una siringe no.";
      $("#tagA").textContent = `Matriz de fase ${A.gNy}` + (filtro ? " · con filtro" : "") + (real ? " · imagen real" : "");

    } else if (art === "rf") {
      const K = getK(), re = Float64Array.from(K.re), im = Float64Array.from(K.im), K0 = Math.hypot(K.re[0], K.im[0]), mx = RM.maxIMG();
      let pie;
      if (A.rfTipo === "espiga") {
        $("#o_aRD").textContent = A.rfD; $("#o_aRA").textContent = A.rfAng + "°"; $("#o_aRI").textContent = A.rfI + " %";
        // Un solo punto del k con un valor de más: amplitud = fracción del punto central (= señal media de la imagen)
        const a = A.rfAng * Math.PI / 180, kx = Math.round(A.rfD * Math.cos(a)), ky = Math.round(A.rfD * Math.sin(a)), i = ((ky + N) % N) * N + ((kx + N) % N);
        re[i] += A.rfI / 100 * K0;
        fft2(re, im, true);
        const per = N * PX / Math.hypot(kx, ky);
        facts = fact(nf(1).format(per) + " mm", "Separación de las franjas") + fact(A.rfAng + "°", "Dirección del punto en el k") + fact(A.rfI + " %", "Intensidad (de la señal media)");
        what = `<b>Lo que ves:</b> un solo punto del espacio k con un valor fuera de lugar (una descarga, un dato mal leído) se reparte por <b>toda</b> la imagen como franjas paralelas: el patrón en espiga o "de tela". Cuanto más lejos del centro del k está el punto, más finas son las franjas (acá ${nf(1).format(per)} mm); su orientación es perpendicular a la dirección del punto desde el centro. Sobre la anatomía se ven las franjas; en el fondo, con una sola antena y un solo punto, queda un velo parejo. Pasá a "Ver el espacio k" para encontrar el punto.`;
        fix = "<b>Qué hacer:</b> repetir la serie. Si vuelve a aparecer, avisar a service: suele ser una descarga eléctrica (una conexión floja, una bobina dañada, un componente del equipo) o electricidad estática. Algunos equipos detectan y corrigen el punto antes de reconstruir.";
        pie = `Espiga · distancia ${A.rfD} · ${A.rfAng}°`;
      } else {
        $("#o_aZX").textContent = nf(0).format(A.zX * PX) + " mm"; $("#o_aZI").textContent = A.zI + " %";
        fft2(re, im, true);
        // Interferencia de frecuencia fija: cae siempre en la misma columna (frecuencia), con fase distinta en cada línea de fase
        const r = rng(7), x0 = N / 2 + A.zX, amp = A.zI / 100 * mx;
        for (let y = 0; y < N; y++) {
          const u = Math.max(1e-9, r()), v = r(), g = Math.sqrt(-2 * Math.log(u)), i = y * N + x0;
          re[i] += amp * g * Math.cos(2 * Math.PI * v) / Math.SQRT2; im[i] += amp * g * Math.sin(2 * Math.PI * v) / Math.SQRT2;
        }
        const df = A.zX * P_BW();
        facts = fact(nf(0).format(A.zX * PX) + " mm", "Posición (frecuencia ↔)") + fact("Fase ↕", "Dirección de la línea") + fact(`${df >= 0 ? "+" : "−"}${nf(1).format(Math.abs(df) / 1000)} kHz`, "Distancia a Larmor (con " + P_BW() + " Hz/px)");
        what = `<b>Lo que ves:</b> una línea punteada que cruza toda la imagen en la dirección de <b>fase</b>. Es una interferencia de radiofrecuencia que entra a la sala (puerta abierta, equipo electrónico no apto) con una frecuencia fija: el equipo la lee en todas las líneas de fase y la ubica siempre en la misma posición de frecuencia, con fase al azar, por eso se ve punteada. La posición depende de cuánto se aleja esa frecuencia de la de Larmor (${nf(1).format(42.58 * RM.B0)} MHz a ${RM.tesla()}): con ${P_BW()} Hz por píxel, esta línea está a ${nf(1).format(Math.abs(df) / 1000)} kHz.`;
        fix = "<b>Qué hacer:</b> cerrar bien la puerta de la sala, sacar o apagar los equipos electrónicos que no sean aptos para RM y revisar que nada atraviese la jaula de Faraday fuera de los paneles de paso. Si sigue con la puerta cerrada, avisar a service: puede haber una falla en la jaula o una fuente de ruido en la sala.";
        pie = `Zipper · ${nf(0).format(A.zX * PX)} mm del centro`;
      }
      if (A.rfVer === "k") {
        fft2(re, im, false); // de vuelta al espacio k, centrado y en escala logarítmica
        const kv = new Float32Array(N * N); let ref = 0;
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const sx = (x + N / 2) % N, sy = (y + N / 2) % N, i = sy * N + sx; kv[y * N + x] = Math.log1p(Math.hypot(re[i], im[i])); }
        for (let x = 0; x < N; x++) ref = Math.max(ref, Math.log1p(Math.hypot(K.re[x], K.im[x])));
        draw(cv, kv, N, N, ref * 1.02);
        if (A.rfTipo === "espiga") { // marca el punto (es un solo píxel)
          const a = A.rfAng * Math.PI / 180, ctx = cv.getContext("2d");
          ctx.strokeStyle = RM.col("--acc"); ctx.lineWidth = 1.5; ctx.beginPath();
          ctx.arc(N / 2 + Math.round(A.rfD * Math.cos(a)) + 0.5, N / 2 + Math.round(A.rfD * Math.sin(a)) + 0.5, 7, 0, 2 * Math.PI); ctx.stroke();
        }
        $("#tagA").textContent = "Espacio k · " + pie;
      } else { draw(cv, mag({ re, im }), N, N, mx * 0.92); $("#tagA").textContent = pie + (real ? " · imagen real" : ""); }

    } else {
      $("#o_aTE").textContent = A.te + " ms"; $("#o_aB").textContent = A.bw + " Hz/px";
      // Desfasaje: g(x,y) cae con la distancia a un punto en la zona frontal (aire de los senos; el corte BrainWeb no lo incluye). La constante 0,11 es didáctica (no medida):
      // solo reproduce que la pérdida crece con TE y con B0. Spin eco reenfoca el desfasaje (sin pérdida),
      // pero los dos sufren la distorsión geométrica en frecuencia: Δf / ancho de banda por píxel.
      // Escala de Δf: Δχ aire-tejido ≈ 9,4 ppm (Schenck, Med Phys 1996) → hasta ≈ Δχ·γ·B0/3 junto a la interfaz.
      const b0 = RM.B0, cx = 128, cy = 128 - 0.915 * 118, w = new Float32Array(N * N), gg = new Float32Array(N * N);
      const dfMax = 9.4e-6 * 42.58e6 * b0 / 3, gre = A.seqS === "GRE";
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const d = Math.max(1, Math.hypot((x - cx) / 20, (y - cy) / 10)), g = Math.min(1, (1 / d) ** 1.8);
        gg[y * N + x] = g; w[y * N + x] = gre ? Math.exp(-A.te * b0 * 0.11 * g) : 1;
      }
      const p = gre ? { seq: "GRE", TR: 400, TE: A.te, FA: 30 } : { seq: "SE", TR: 3500, TE: A.te, TI: 0, FA: 90 };
      const img0 = contrastImage(p, w), img = new Float32Array(N * N);
      // Distorsión: cada píxel se corre en frecuencia (x) según su Δf local; donde se juntan, se apila señal
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const v = img0[y * N + x]; if (!v) continue;
        const sx = x + dfMax * gg[y * N + x] / A.bw, a = Math.floor(sx), f = sx - a;
        if (a >= 0 && a < N) img[y * N + a] += v * (1 - f); if (a + 1 >= 0 && a + 1 < N) img[y * N + a + 1] += v * f;
      }
      const view = new Float32Array(N * N);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) view[y * N + x] = img[Math.floor(y / 2) * N + Math.floor(64 + x / 2)];
      draw(cv, view);
      const near = gre ? Math.exp(-A.te * b0 * 0.11 * 0.35) : 1, shMax = dfMax / A.bw;
      facts = fact(nf(0).format((1 - near) * 100) + " %", "Señal perdida en la zona frontal", near < 0.6) + fact(nf(1).format(shMax) + " px", "Distorsión máxima en frecuencia", shMax > 2) + fact(RM.tesla(), "Campo");
      what = `<b>Lo que ves</b> (zoom ×2 de la región frontal): en la zona frontal, por el aire de los senos, el campo deja de ser homogéneo (este corte pasa por encima del seno frontal; el efecto se simula igual). Eso hace dos cosas. <b>1) Pérdida de señal:</b> los protones de un mismo vóxel se desfasan y aparece un agujero negro; crece con el TE y con el campo, y casi desaparece en spin eco porque el pulso de 180° reenfoca ese desfase. <b>2) Distorsión:</b> los protones que giran a otra frecuencia se ubican en otro lugar en la dirección de <b>frecuencia</b> (hasta ${nf(1).format(shMax)} píxeles acá), y eso pasa también en spin eco; se achica subiendo el ancho de banda. Las dos cosas son proporcionales al campo: a 0,55 T son casi tres veces menores que a 1,5 T. Por eso los equipos de bajo campo andan mejor con implantes metálicos, senos y base de cráneo. Cambiá el campo arriba para comparar.`;
      fix = "<b>Cómo se corrige:</b> preferir spin eco o turbo spin eco (cuesta tiempo frente al eco de gradiente), bajar el TE, subir el ancho de banda (cuesta SNR), achicar el vóxel (cuesta SNR) y, con implantes, usar secuencias con corrección de distorsión. Un equipo de menor campo juega con ventaja. <br><span class=\"mute\">La forma de la pérdida es un modelo didáctico; la escala de la distorsión sale de Δχ aire-tejido ≈ 9,4 ppm (Schenck 1996).</span>";
      $("#tagA").textContent = `${gre ? "Eco de gradiente" : "Turbo spin eco"} · TE ${A.te} ms · ${A.bw} Hz/px · ${RM.tesla()}`;
    }
    // Desplazamiento químico y susceptibilidad necesitan saber dónde hay grasa y aire: siempre con el fantoma
    if (real && (art === "chem" || art === "sus")) {
      what = "<b>Con imagen real:</b> este artefacto necesita saber dónde hay grasa y dónde hay aire, y eso una imagen sola no lo dice. Por eso se muestra con el fantoma.<br>" + what;
      $("#tagA").textContent = "Fantoma · " + $("#tagA").textContent;
    }
    $("#aAx").textContent = A.sw && ["alias", "mov", "chem"].includes(art) ? "Fase ↔ · Frecuencia ↕" : "Fase ↕ · Frecuencia ↔";
    $("#aFacts").innerHTML = facts; $("#aWhat").innerHTML = what; $("#aFix").innerHTML = fix;
  }

  // El filtro de Gibbs es de Avanzado: al pasar a Principiante se apaga
  const modo = (m) => { if (m === "principiante") A.gFil = false; };
  RM.vistas.artefactos = { mostrar: buildA, modo };
  // Para la evaluación: estado de los controles y elegir un artefacto (dibuja en #imgA aunque la pestaña esté oculta)
  RM.artefactos = { A, actual: () => art, elegir: (k) => { art = k; buildA(); }, largo: () => (A.sw ? anchoObj(RM.base()) : RM.largoFase()) }; // largo: lo que mide la anatomía en la dirección de fase
})();
