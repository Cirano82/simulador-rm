/* dibujo.js — pintar imágenes en canvas y gráficos de curvas en SVG. */
"use strict";
(() => {
  const { N, col, esc } = RM;

  // Dibuja un arreglo en escala de grises. scale = valor que va a blanco (null = automático)
  // Transición suave: antes de pintar, una copia de la imagen anterior se pone encima y se desvanece.
  // El canvas queda siempre con la imagen nueva exacta (las capturas de la evaluación no se afectan).
  const sinMovimiento = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fundido = (cv, w, h) => {
    if (sinMovimiento || !cv._pintado || cv.width !== w || cv.height !== h || !cv.offsetParent || !cv.offsetWidth) return;
    let ov = cv._fundido;
    if (!ov) { ov = cv._fundido = document.createElement("canvas"); ov.className = "fundido"; ov.setAttribute("aria-hidden", "true"); }
    if (ov.previousSibling !== cv) cv.after(ov);
    ov.width = w; ov.height = h; ov.getContext("2d").drawImage(cv, 0, 0);
    Object.assign(ov.style, { left: cv.offsetLeft + "px", top: cv.offsetTop + "px", width: cv.offsetWidth + "px", height: cv.offsetHeight + "px", transition: "none", opacity: "1" });
    void ov.offsetWidth; // fuerza el reinicio de la transición
    ov.style.transition = ""; ov.style.opacity = "0";
  };

  RM.draw = (cv, arr, w = N, h = N, scale = null) => {
    fundido(cv, w, h); cv._pintado = true;
    cv.width = w; cv.height = h; cv.style.aspectRatio = `${w} / ${h}`;
    let mx = scale; if (!mx) { mx = 0; for (let i = 0; i < arr.length; i++) if (arr[i] > mx) mx = arr[i]; mx = mx * 0.92 || 1; }
    const ctx = cv.getContext("2d"), id = ctx.createImageData(w, h), d = id.data;
    for (let i = 0; i < w * h; i++) { const g = Math.max(0, Math.min(255, arr[i] / mx * 255)); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = g; d[i * 4 + 3] = 255; }
    ctx.putImageData(id, 0, 0); return mx;
  };

  // Gráfico de líneas con marcas verticales (TR, TE, TI) y tooltip al pasar el mouse
  RM.lineChart = (id, xmax, ymin, ymax, series, marks, xfmt, yfmt) => {
    const el = document.getElementById(id), s = el.querySelector("svg"), W = s.clientWidth, H = s.clientHeight;
    if (!W || !H) return;
    const pl = 44, pr = Math.max(W < 480 ? 64 : 92, Math.min(W * 0.45, 18 + 6.4 * Math.max(0, ...series.map((x) => x.name.length)))), // lugar para el nombre más largo
       pt = 12, pb = 28, X = (v) => pl + (W - pl - pr) * v / xmax, Y = (v) => pt + (H - pt - pb) * (1 - (v - ymin) / (ymax - ymin));
    let g = "";
    const yt = ymin < 0 ? [-1, 0, 1] : [0, .5, 1];
    yt.forEach((v) => { g += `<line x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}" stroke="${col("--line")}"/><text x="${pl - 8}" y="${Y(v) + 4}" text-anchor="end" font-size="12" fill="${col("--mute")}">${yfmt(v)}</text>`; });
    (W - pl - pr < 135 ? [0, 1] : [0, .5, 1]).forEach((f) => { g += `<text x="${X(xmax * f)}" y="${H - 8}" text-anchor="${f === 0 ? "start" : f === 1 ? "end" : "middle"}" font-size="12" fill="${col("--mute")}">${xfmt(xmax * f)}</text>`; });
    const ends = [];
    series.forEach((sr) => {
      const pts = []; for (let i = 0; i <= 120; i++) { const x = xmax * i / 120; pts.push(`${X(x).toFixed(1)},${Y(sr.f(x)).toFixed(1)}`); }
      g += `<polyline points="${pts.join(" ")}" fill="none" stroke="${sr.color}" stroke-width="2"/>`;
      ends.push({ y: Y(sr.f(xmax)), name: sr.name, color: sr.color });
    });
    ends.sort((a, b) => a.y - b.y); const paso = Math.min(15, (H - 14) / ends.length);
    for (let i = 1; i < ends.length; i++) ends[i].y = Math.max(ends[i].y, ends[i - 1].y + paso);
    for (let i = ends.length - 1, tope = H - 8; i >= 0; i--, tope -= paso) ends[i].y = Math.min(ends[i].y, tope); // que ningún nombre se salga por abajo
    ends.forEach((e) => { g += `<circle cx="${W - pr + 6}" cy="${e.y}" r="4" fill="${e.color}"/><text x="${W - pr + 14}" y="${e.y + 4}" font-size="12" fill="${col("--ink")}">${esc(e.name)}</text>`; });
    marks.forEach((m) => { if (m.x <= xmax) g += `<line x1="${X(m.x)}" x2="${X(m.x)}" y1="${pt}" y2="${H - pb}" stroke="${col("--ink")}" stroke-dasharray="4 3"/><text x="${X(m.x) + 5}" y="${pt + 12}" font-size="12" font-weight="700" fill="${col("--ink")}">${esc(m.label)}</text>`; });
    g += `<line class="xh" y1="${pt}" y2="${H - pb}" stroke="${col("--mute")}" visibility="hidden"/>`;
    s.innerHTML = g;
    el._d = { X, xmax, pl, pr, W, series, xfmt, yfmt };
    if (!el._h) {
      el._h = 1; const tip = el.querySelector(".tip");
      el.addEventListener("pointermove", (e) => {
        const d = el._d, r = el.getBoundingClientRect(), px = e.clientX - r.left;
        const x = Math.max(0, Math.min(d.xmax, (px - d.pl) / (d.W - d.pl - d.pr) * d.xmax));
        const xh = el.querySelector(".xh"); xh.setAttribute("x1", d.X(x)); xh.setAttribute("x2", d.X(x)); xh.setAttribute("visibility", "visible");
        tip.innerHTML = `<b>${esc(d.xfmt(x))}</b>` + d.series.map((sr) => `<div>${esc(sr.name)}: ${esc(d.yfmt(sr.f(x)))}</div>`).join("");
        tip.style.display = "block"; tip.style.left = Math.min(d.X(x) + 10, d.W - tip.offsetWidth) + "px"; tip.style.top = "14px";
      });
      el.addEventListener("pointerleave", () => { el.querySelector(".tip").style.display = "none"; el.querySelector(".xh").setAttribute("visibility", "hidden"); });
    }
  };
})();
