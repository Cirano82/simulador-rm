/* vista-planificador.js — pestaña 8: Planificador de cortes sobre el localizador (idea 3 de IDEAS.md).
   Criterios aprobados por Roman en PLANIFICADOR.md (12/12/2026): si se cambia un criterio o un texto, cambiarlo en los dos lados.
   - Localizador de tres planos armado con el volumen de BrainWeb (RM.VOLUMEN, js/fantoma-volumen.js), 1 mm por píxel.
   - La cabeza viene girada al azar (cabeceo hasta 15°, giro y rolido hasta 8°: valores elegidos para el ejercicio).
   - Referencia: línea subcallosa (axial paralelo; coronal perpendicular, criterio del curso); sagital sobre la línea media.
   - Tolerancia (criterio del curso): bien hasta 3°, aceptable hasta 5°.
   - Cobertura: todo el cerebro y el cerebelo (sust. blanca y gris por encima del borde inferior del cerebelo), dentro del bloque y del FOV.
   Coordenadas del equipo (mm, origen en el isocentro): x hacia la derecha del paciente, y hacia adelante, z hacia la cabeza. */
"use strict";
(() => {
  const V = RM.VOLUMEN, NX = V.nx, NY = V.ny, NZ = V.nz, LADO = 256, ESC = 2;
  const $ = (id) => document.getElementById(id);
  let LAB = null, cargando = false, BLANCO = null, CB = [0, 0, 0], LUT = null;
  const IMG = {};                      // imagen del localizador por vista (canvas de 256)
  const st = { serie: "ax", R: null, c: [0, 0, 0], u: null, w: null, n: null, N: 20, esp: 5, sep: 10, fov: 230, ver: false, res: null, ang: [0, 0, 0] };

  /* ---------- vectores ---------- */
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const add = (a, b, k = 1) => [a[0] + k * b[0], a[1] + k * b[1], a[2] + k * b[2]];
  const nrm = (a) => { const l = Math.hypot(...a); return a.map((x) => x / l); };
  const mul = (M, a) => [dot(M[0], a), dot(M[1], a), dot(M[2], a)];             // M por filas
  const mulT = (M, a) => add(add(M[0].map((x) => x * a[0]), M[1].map((x) => x * a[1])), M[2].map((x) => x * a[2]));
  const rot = (eje, th, a) => {        // Rodrigues: gira a alrededor de eje (unitario) th radianes, regla de la mano derecha
    const c = Math.cos(th), s = Math.sin(th), k = dot(eje, a);
    const x = [eje[1] * a[2] - eje[2] * a[1], eje[2] * a[0] - eje[0] * a[2], eje[0] * a[1] - eje[1] * a[0]];
    return [a[0] * c + x[0] * s + eje[0] * k * (1 - c), a[1] * c + x[1] * s + eje[1] * k * (1 - c), a[2] * c + x[2] * s + eje[2] * k * (1 - c)];
  };
  const matriz = (cab, gir, rol) => {  // R = Rz(giro)·Ry(rolido)·Rx(cabeceo), filas
    const r = (d) => d * Math.PI / 180, [a, b, g] = [r(cab), r(rol), r(gir)];
    const Rx = [[1, 0, 0], [0, Math.cos(a), -Math.sin(a)], [0, Math.sin(a), Math.cos(a)]];
    const Ry = [[Math.cos(b), 0, Math.sin(b)], [0, 1, 0], [-Math.sin(b), 0, Math.cos(b)]];
    const Rz = [[Math.cos(g), -Math.sin(g), 0], [Math.sin(g), Math.cos(g), 0], [0, 0, 1]];
    const m = (A, B) => A.map((f) => [0, 1, 2].map((j) => f[0] * B[0][j] + f[1] * B[1][j] + f[2] * B[2][j]));
    return m(Rz, m(Ry, Rx));
  };
  const deg = (r) => r * 180 / Math.PI;
  const NF1 = RM.nf(1), f1 = (x) => NF1.format(x);

  /* ---------- referencias anatómicas (coordenadas de la cabeza = vóxeles) ---------- */
  const eLR = [1, 0, 0];
  const eAP = nrm([0, V.rodilla[0] - V.esplenio[0], V.rodilla[1] - V.esplenio[1]]);   // a lo largo de la línea subcallosa
  const eSI = nrm([0, -eAP[2], eAP[1]]);                                                // perpendicular, hacia arriba
  const REF = { ax: eSI, sag: eLR, cor: eAP };

  /* ---------- vistas del localizador ---------- */
  const VISTAS = {
    sag: { v: [1, 0, 0], a: [0, 1, 0], b: [0, 0, 1], aP: (p) => [128 - p[1], 128 - p[2]], dP: (c, r) => [0, 128 - c, 128 - r], tit: "Sagital", lados: ["A", "P"] },
    cor: { v: [0, 1, 0], a: [0, 0, 1], b: [1, 0, 0], aP: (p) => [128 - p[0], 128 - p[2]], dP: (c, r) => [128 - c, 0, 128 - r], tit: "Coronal", lados: ["D", "I"] },
    ax:  { v: [0, 0, 1], a: [1, 0, 0], b: [0, 1, 0], aP: (p) => [128 - p[0], 128 - p[1]], dP: (c, r) => [128 - c, 128 - r, 0], tit: "Axial", lados: ["D", "I"] },
  };
  const BASE = { ax: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], sag: [[0, 1, 0], [0, 0, 1], [1, 0, 0]], cor: [[1, 0, 0], [0, 0, 1], [0, 1, 0]] };
  const NOMBRE = { ax: "axial", sag: "sagital", cor: "coronal" };

  /* ---------- carga del volumen (deflate en base64) ---------- */
  async function cargar() {
    if (LAB || cargando) return;
    cargando = true;
    const bin = Uint8Array.from(atob(V.datos), (ch) => ch.charCodeAt(0));
    const ds = new Blob([bin]).stream().pipeThrough(new DecompressionStream("deflate"));
    LAB = new Uint8Array(await new Response(ds).arrayBuffer());
    // tejido que hay que cubrir: SB y SG por encima del borde inferior del cerebelo, cada 2 mm
    const pts = []; let sx = 0, sy = 0, sz = 0;
    for (let z = V.zCerebelo; z < NZ; z += 2) for (let y = 0; y < NY; y += 2) for (let x = 0; x < NX; x += 2) {
      const l = LAB[(z * NY + y) * NX + x];
      if (l === 1 || l === 2) { pts.push(x, y, z); sx += x; sy += y; sz += z; }
    }
    const n = pts.length / 3; CB = [sx / n, sy / n, sz / n];
    BLANCO = new Float32Array(pts.length);
    for (let i = 0; i < pts.length; i += 3) { BLANCO[i] = pts[i] - CB[0]; BLANCO[i + 1] = pts[i + 1] - CB[1]; BLANCO[i + 2] = pts[i + 2] - CB[2]; }
    cargando = false;
    nuevoPaciente();
  }

  const lut = () => {   // grises del localizador: señal de un GRE potenciado en T1 (preset "T1 GRE") con los tejidos del cerebro
    const p = { seq: "GRE", TR: 250, TE: 5, FA: 70 };
    const S = ["SB", "SG", "LCR", "GR", "HU", "MU"].map((k) => { const t = RM.tejCerebro ? RM.tejCerebro(k) : null; return t ? Math.max(0, RM.signal(t, p)) : 0; });
    const mx = Math.max(...S) || 1;
    LUT = [0, ...S.map((s) => Math.round(235 * s / mx))];
  };

  function armarImagenes() {
    lut();
    for (const k of Object.keys(VISTAS)) {
      const vi = VISTAS[k], cv = IMG[k] || (IMG[k] = Object.assign(document.createElement("canvas"), { width: LADO, height: LADO }));
      const cx = cv.getContext("2d"), im = cx.createImageData(LADO, LADO);
      for (let r = 0; r < LADO; r++) for (let c = 0; c < LADO; c++) {
        const h = add(mulT(st.R, vi.dP(c + 0.5, r + 0.5)), CB);
        const x = Math.round(h[0]), y = Math.round(h[1]), z = Math.round(h[2]);
        const g = (x >= 0 && x < NX && y >= 0 && y < NY && z >= 0 && z < NZ) ? LUT[LAB[(z * NY + y) * NX + x]] : 0;
        const i = 4 * (r * LADO + c); im.data[i] = im.data[i + 1] = im.data[i + 2] = g; im.data[i + 3] = 255;
      }
      cx.putImageData(im, 0, 0);
    }
  }

  /* ---------- paciente y bloque ---------- */
  const azar = (m) => (Math.random() * 2 - 1) * m;
  function nuevoPaciente() {
    st.ang = [azar(15), azar(8), azar(8)];          // cabeceo, giro, rolido (valores elegidos para el ejercicio)
    st.R = matriz(...st.ang);
    st.res = null; st.ver = false;
    armarImagenes(); reiniciarBloque();
  }
  function reiniciarBloque() {
    const B = BASE[st.serie]; st.u = B[0].slice(); st.w = B[1].slice(); st.n = B[2].slice(); st.c = [0, 0, 0];
    st.res = null; dibujar();
  }
  const sepMm = () => st.esp * st.sep / 100;
  const medio = () => (st.N * st.esp + (st.N - 1) * sepMm()) / 2;

  /* ---------- dibujo ---------- */
  const aPx = (k, p) => VISTAS[k].aP(p).map((x) => x * ESC);
  const dePx = (k, X, Y) => VISTAS[k].dP(X / ESC, Y / ESC);
  function segmento(k, centro) {        // cruce del plano de un corte (con su FOV) con el plano de la vista
    const v = VISTAS[k].v, F = st.fov / 2, uv = dot(st.u, v), wv = dot(st.w, v), k0 = dot(centro, v);
    const pts = [];
    if (Math.abs(wv) >= Math.abs(uv)) {
      let a0 = -F, a1 = F;
      if (Math.abs(uv) > 1e-9) { const A = (-k0 - F * wv) / uv, B = (-k0 + F * wv) / uv; a0 = Math.max(a0, Math.min(A, B)); a1 = Math.min(a1, Math.max(A, B)); }
      else if (Math.abs(k0 / wv) > F) return null;
      if (a0 > a1) return null;
      for (const a of [a0, a1]) pts.push(add(add(centro, st.u, a), st.w, -(k0 + a * uv) / wv));
    } else {
      let b0 = -F, b1 = F;
      if (Math.abs(wv) > 1e-9) { const A = (-k0 - F * uv) / wv, B = (-k0 + F * uv) / wv; b0 = Math.max(b0, Math.min(A, B)); b1 = Math.min(b1, Math.max(A, B)); }
      else if (Math.abs(k0 / uv) > F) return null;
      if (b0 > b1) return null;
      for (const b of [b0, b1]) pts.push(add(add(centro, st.w, b), st.u, -(k0 + b * wv) / uv));
    }
    return pts.map((p) => aPx(k, p));
  }
  const paralela = (k) => Math.abs(dot(st.n, VISTAS[k].v)) > Math.SQRT1_2;
  function manija(k) {
    if (paralela(k)) return aPx(k, add(st.c, st.w, st.fov / 2));
    const s = segmento(k, st.c); return s ? s[1] : null;
  }
  function lineaPlano(k, m, k0) {       // recta {p·m = k0} ∩ plano de la vista, en píxeles, recortada al cuadro
    const vi = VISTAS[k], ma = dot(m, vi.a), mb = dot(m, vi.b), out = [];
    if (Math.abs(ma) < 1e-6 && Math.abs(mb) < 1e-6) return null;
    for (const t of [-128, 128]) {
      if (Math.abs(mb) >= Math.abs(ma)) out.push(aPx(k, add(vi.a.map((x) => x * t), vi.b, (k0 - ma * t) / mb)));
      else out.push(aPx(k, add(vi.b.map((x) => x * t), vi.a, (k0 - mb * t) / ma)));
    }
    return out;
  }
  function referencia(cx, k) {
    cx.save(); cx.strokeStyle = "#ff5a5a"; cx.fillStyle = "#ff5a5a"; cx.lineWidth = 2; cx.setLineDash([8, 6]);
    const P = (vox) => mul(st.R, add(vox, CB, -1));
    if (k === "sag") {                  // línea subcallosa
      const s = P([V.medio, ...V.esplenio]), g = P([V.medio, ...V.rodilla]);
      const [a, b] = [aPx(k, s), aPx(k, g)], dx = b[0] - a[0], dy = b[1] - a[1];
      cx.beginPath(); cx.moveTo(a[0] - dx, a[1] - dy); cx.lineTo(b[0] + dx, b[1] + dy); cx.stroke();
      cx.setLineDash([]); for (const q of [a, b]) { cx.beginPath(); cx.arc(q[0], q[1], 5, 0, 7); cx.fill(); }
    }
    const m = mul(st.R, eLR), l = lineaPlano(k, m, dot(m, P([V.medio, CB[1], CB[2]])));   // línea media
    if (l && k !== "sag") { cx.beginPath(); cx.moveTo(...l[0]); cx.lineTo(...l[1]); cx.stroke(); }
    cx.restore();
  }
  function dibujarVista(k) {
    const cv = $("pl_" + k); if (!cv) return;
    const cx = cv.getContext("2d"); cx.clearRect(0, 0, cv.width, cv.height);
    if (!LAB) { cx.fillStyle = "#888"; cx.font = "20px sans-serif"; cx.fillText("Cargando el localizador…", 20, 40); return; }
    cx.imageSmoothingEnabled = true; cx.drawImage(IMG[k], 0, 0, cv.width, cv.height);
    if (st.ver || st.res) referencia(cx, k);
    const col = "#4fc3f7";
    cx.save(); cx.strokeStyle = col; cx.fillStyle = "rgba(79,195,247,.18)"; cx.lineWidth = 1.5;
    if (paralela(k)) {
      const F = st.fov / 2, q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => aPx(k, add(add(st.c, st.u, a * F), st.w, b * F)));
      cx.beginPath(); q.forEach((p, i) => (i ? cx.lineTo(...p) : cx.moveTo(...p))); cx.closePath(); cx.fill(); cx.lineWidth = 2; cx.stroke();
    } else {
      const H = medio(), paso = st.esp + sepMm(), s0 = segmento(k, add(st.c, st.n, -H)), s1 = segmento(k, add(st.c, st.n, H));
      if (s0 && s1) { cx.beginPath(); cx.moveTo(...s0[0]); cx.lineTo(...s0[1]); cx.lineTo(...s1[1]); cx.lineTo(...s1[0]); cx.closePath(); cx.fill(); }
      if (st.N <= 60) for (let i = 0; i < st.N; i++) {
        const s = segmento(k, add(st.c, st.n, (i - (st.N - 1) / 2) * paso)); if (!s) continue;
        cx.globalAlpha = 0.55; cx.beginPath(); cx.moveTo(...s[0]); cx.lineTo(...s[1]); cx.stroke();
      }
      cx.globalAlpha = 1; cx.lineWidth = 2.5;
      for (const s of [s0, s1]) if (s) { cx.beginPath(); cx.moveTo(...s[0]); cx.lineTo(...s[1]); cx.stroke(); }
    }
    const mj = manija(k);
    if (mj) { cx.fillStyle = "#ffd54f"; cx.strokeStyle = "#000"; cx.lineWidth = 1.5; cx.beginPath(); cx.arc(mj[0], mj[1], 8, 0, 7); cx.fill(); cx.stroke(); }
    cx.restore();
    cx.fillStyle = "#cfd8dc"; cx.font = "bold 18px sans-serif"; cx.fillText(VISTAS[k].tit, 10, 24);
    const L = VISTAS[k].lados; cx.font = "16px sans-serif"; cx.fillText(L[0], 8, cv.height - 10); cx.fillText(L[1], cv.width - 20, cv.height - 10);
  }
  function orientacion() {             // como en la consola: eje principal y cuánto se inclina hacia los otros
    const n = st.n.map(Math.abs), i = n.indexOf(Math.max(...n)), ej = ["Sagital", "Coronal", "Transversal"];
    const otros = [0, 1, 2].filter((j) => j !== i).map((j) => `${ej[j]} ${f1(deg(Math.atan2(st.n[j] * Math.sign(st.n[i]), Math.abs(st.n[i]))))}°`);
    return `${ej[i]} > ${otros.join(" · ")}`;
  }
  function dibujar() {
    ["sag", "cor", "ax"].forEach(dibujarVista);
    $("plN").value = st.N; $("plEsp").value = st.esp; $("plSep").value = st.sep; $("plFov").value = st.fov;
    $("oPlN").textContent = st.N; $("oPlEsp").textContent = f1(st.esp) + " mm"; $("oPlSep").textContent = st.sep + " %"; $("oPlFov").textContent = st.fov + " mm";
    if (st.n) $("plOri").textContent = `Bloque: ${orientacion()} · cubre ${f1(2 * medio())} mm`;
    $("plRes").innerHTML = st.res || "";
  }

  /* ---------- mouse y dedo ---------- */
  let arr = null;
  function punto(e, cv) { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; }
  function anguloEn(k, p) { const vi = VISTAS[k], cp = add(st.c, vi.v, -dot(st.c, vi.v)), d = add(p, cp, -1); return Math.atan2(dot(d, vi.b), dot(d, vi.a)); }
  function bajar(e) {
    if (!LAB) return;
    const cv = e.currentTarget, k = cv.dataset.v, [X, Y] = punto(e, cv), p = dePx(k, X, Y), mj = manija(k);
    if (mj && Math.hypot(X - mj[0], Y - mj[1]) < 16) arr = { k, modo: "girar", th: anguloEn(k, p) };
    else {
      const d = add(p, st.c, -1), vi = VISTAS[k], q = add(d, vi.v, -dot(d, vi.v));
      const dentro = paralela(k) ? (Math.abs(dot(q, st.u)) <= st.fov / 2 && Math.abs(dot(q, st.w)) <= st.fov / 2) : Math.abs(dot(d, st.n)) <= medio() + 4;
      if (!dentro) return;
      arr = { k, modo: "mover", p };
    }
    cv.setPointerCapture(e.pointerId); e.preventDefault();
  }
  function mover(e) {
    const cv = e.currentTarget, k = cv.dataset.v;
    if (!LAB) return;
    const [X, Y] = punto(e, cv), p = dePx(k, X, Y);
    if (!arr) { const mj = manija(k); cv.style.cursor = mj && Math.hypot(X - mj[0], Y - mj[1]) < 16 ? "grab" : "move"; return; }
    if (arr.modo === "mover") { st.c = add(st.c, add(p, arr.p, -1)); arr.p = p; }
    else {
      const th = anguloEn(k, p), dt = th - arr.th, ej = VISTAS[k].v; arr.th = th;
      st.u = rot(ej, dt, st.u); st.w = rot(ej, dt, st.w); st.n = rot(ej, dt, st.n);
    }
    st.res = null; dibujar();
  }
  const soltar = () => { arr = null; };

  /* ---------- corrección ---------- */
  const nota = (x) => { const a = Math.abs(x); return a <= 3 ? ["✔", "bien"] : a <= 5 ? ["⚠", "aceptable"] : ["✘", "a corregir"]; };
  function comprobar() {
    if (!LAB) return;
    const R = st.R, s = st.serie, ref = mul(R, REF[s]);
    let n = st.n; if (dot(n, ref) < 0) n = n.map((x) => -x);
    const A = (e) => mul(R, e), [lr, ap, si] = [A(eLR), A(eAP), A(eSI)];
    const comp = {
      ax:  [["en el sagital (cabeceo)", deg(Math.atan2(dot(n, ap), dot(n, si)))], ["en el coronal (hacia un costado)", deg(Math.atan2(dot(n, lr), dot(n, si)))]],
      sag: [["en el axial", deg(Math.atan2(dot(n, ap), dot(n, lr)))], ["en el coronal", deg(Math.atan2(dot(n, si), dot(n, lr)))]],
      cor: [["en el sagital", deg(Math.atan2(dot(n, si), dot(n, ap)))], ["en el axial", deg(Math.atan2(dot(n, lr), dot(n, ap)))]],
    }[s];
    // cobertura
    const H = medio(), F = st.fov / 2; let mas = 0, menos = 0, fov = 0;
    for (let i = 0; i < BLANCO.length; i += 3) {
      const p = mul(R, [BLANCO[i], BLANCO[i + 1], BLANCO[i + 2]]), d = add(p, st.c, -1), t = dot(d, n);
      if (t > H) mas = Math.max(mas, t - H); else if (t < -H) menos = Math.max(menos, -H - t);
      fov = Math.max(fov, Math.abs(dot(d, st.u)) - F, Math.abs(dot(d, st.w)) - F);
    }
    const lado = { ax: ["arriba (hacia el vértex)", "abajo (cerebelo)"], sag: ["del lado derecho", "del lado izquierdo"], cor: ["adelante", "atrás"] }[s];
    const items = [], ref1 = s === "sag" ? "la línea media" : "la línea subcallosa";
    let peor = 0;
    comp.forEach(([q, a]) => { const [ic, t] = nota(a); peor = Math.max(peor, Math.abs(a) <= 3 ? 0 : Math.abs(a) <= 5 ? 1 : 2);
      items.push(`<li>${ic} Ángulo ${q}: ${f1(Math.abs(a))}° de diferencia con ${ref1}${s === "cor" ? " (perpendicular)" : ""} — ${t}.</li>`); });
    const cub = (mm, l) => mm > 0.5 ? (peor = 2, `<li>✘ Quedan ${f1(mm)} mm de cerebro afuera ${l}: agregá cortes o corré el bloque.</li>`) : "";
    const c1 = cub(mas, lado[0]) + cub(menos, lado[1]);
    items.push(c1 || `<li>✔ Cobertura: todo el cerebro y el cerebelo quedan dentro del bloque.</li>`);
    if (fov > 0.5) { peor = 2; items.push(`<li>✘ El FOV corta ${f1(fov)} mm de cerebro: agrandalo o centralo.</li>`); }
    else items.push(`<li>✔ FOV: el cerebro entra completo.</li>`);
    if (s === "sag") { const hc = add(mulT(R, st.c), CB); items.push(`<li>ℹ El centro del bloque queda a ${f1(Math.abs(hc[0] - V.medio))} mm de la línea media.</li>`); }
    if (st.sep > 0) items.push(`<li>ℹ Con ${st.sep} % de separación quedan ${f1(sepMm())} mm sin cortar entre corte y corte (no se corrige: depende del protocolo).</li>`);
    const tit = ["Bien planificado", "Aceptable", "A corregir"][peor];
    st.res = `<div class="sub" style="margin-top:0">${tit} · ${NOMBRE[s]}</div><ul class="pl-lista">${items.join("")}</ul>
      <p class="mute">La línea roja punteada es la referencia. Tolerancia: hasta 3° bien, hasta 5° aceptable (criterio del curso, no un valor medido).</p>`;
    dibujar();
  }

  /* ---------- controles ---------- */
  function serie(s) {
    st.serie = s;
    document.querySelectorAll("#plSerie button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.s === s));
    reiniciarBloque();
  }
  function iniciar() {
    ["sag", "cor", "ax"].forEach((k) => {
      const cv = $("pl_" + k); cv.width = cv.height = LADO * ESC; cv.dataset.v = k;
      cv.addEventListener("pointerdown", bajar); cv.addEventListener("pointermove", mover);
      cv.addEventListener("pointerup", soltar); cv.addEventListener("pointercancel", soltar);
    });
    document.querySelectorAll("#plSerie button").forEach((b) => b.addEventListener("click", () => serie(b.dataset.s)));
    const rango = (id, clave, conv = Number) => { const el = $(id); el.value = st[clave]; el.addEventListener("input", () => { st[clave] = conv(el.value); st.res = null; dibujar(); }); };
    rango("plN", "N"); rango("plEsp", "esp"); rango("plSep", "sep"); rango("plFov", "fov");
    $("plComprobar").addEventListener("click", comprobar);
    $("plNuevo").addEventListener("click", nuevoPaciente);
    $("plReiniciar").addEventListener("click", reiniciarBloque);
    $("plMostrar").addEventListener("click", () => { st.ver = !st.ver; $("plMostrar").setAttribute("aria-pressed", st.ver); dibujar(); });
  }
  iniciar();

  RM.vistas.planificador = {
    mostrar() { if (!LAB) { dibujar(); cargar().then(dibujar); } else dibujar(); },
    modo() { if (RM.modo !== "avanzado" && st.serie === "cor") serie("ax"); if (RM.modo === "avanzado") { st.ver = false; $("plMostrar").setAttribute("aria-pressed", false); } dibujar(); },
    campo() { if (LAB) { armarImagenes(); dibujar(); } },
  };
  RM.planificador = { st, comprobar, nuevoPaciente, REF, cargar, get listo() { return !!LAB; }, fijarCabeza(c, g, r) { st.ang = [c, g, r]; st.R = matriz(c, g, r); armarImagenes(); reiniciarBloque(); } };
})();
