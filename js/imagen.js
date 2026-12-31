/* imagen.js — imágenes reales anonimizadas como base de las pestañas 2, 3 y 4 (mejora 5).
   - Lee PNG/JPG (con el navegador) y DICOM sin comprimir o JPEG sin pérdida, de un corte o multicorte (lector propio, sin librerías).
   - La imagen se usa SOLO en memoria: no se copia, no se guarda (nada de localStorage/IndexedDB)
     y no se envía a ningún lado. Al recargar la página se pierde.
   - Nunca se muestran nombres de archivo ni datos del encabezado DICOM (podrían identificar al paciente).
   - La imagen se ajusta a un cuadro de N×N píxeles (240 mm, como el fantoma) manteniendo la proporción. */
"use strict";
(() => {
  const { $, N } = RM, E = RM.estado;
  let archivos = [], idx = 0, pedido = 0;

  /* ---------- lector DICOM ----------
     Sin comprimir (Little/Big Endian, explícito e implícito) y JPEG Lossless (lo que exporta el PACS,
     js/jpeg-sin-perdida.js). Acepta archivos de un solo corte y multicorte (Enhanced MR: la serie entera
     en un archivo); `cuadro` elige el corte. */
  // [explícito, little endian, comprimido]
  const SINTAXIS = { "1.2.840.10008.1.2": [false, true], "1.2.840.10008.1.2.1": [true, true], "1.2.840.10008.1.2.2": [true, false],
    "1.2.840.10008.1.2.4.70": [true, true, "jpegll"], "1.2.840.10008.1.2.4.57": [true, true, "jpegll"] };
  const LARGO32 = new Set(["OB", "OD", "OF", "OL", "OW", "OV", "SQ", "SV", "UC", "UN", "UR", "UT", "UV"]);
  const INDEF = 0xFFFFFFFF;

  function leerDICOM(buf, cuadro = null) {
    const dv = new DataView(buf), u8 = new Uint8Array(buf), fin = buf.byteLength;
    const str = (o, n) => { let s = ""; for (let i = 0; i < n && o + i < fin; i++) s += String.fromCharCode(u8[o + i]); return s; };
    let pos = 0, expl = true, le = true, comp = null;
    if (fin > 132 && str(128, 4) === "DICM") pos = 132;
    else expl = /^[A-Z]{2}$/.test(str(4, 2)); // sin preámbulo: se adivina por el VR

    const elem = (p, ex, lit) => {
      const g = dv.getUint16(p, lit), e = dv.getUint16(p + 2, lit); p += 4;
      if (g === 0xFFFE) return { g, e, vr: null, len: dv.getUint32(p, lit), p: p + 4 };
      if (ex) { const vr = str(p, 2); if (LARGO32.has(vr)) return { g, e, vr, len: dv.getUint32(p + 4, lit), p: p + 8 }; return { g, e, vr, len: dv.getUint16(p + 2, lit), p: p + 4 }; }
      return { g, e, vr: null, len: dv.getUint32(p, lit), p: p + 4 };
    };
    // Salta un valor de largo indefinido (secuencias): ítems hasta el fin de secuencia
    const saltar = (p, ex, lit) => {
      while (p < fin - 8) {
        const it = elem(p, ex, lit);
        if (it.g === 0xFFFE && it.e === 0xE0DD) return it.p;
        if (it.g === 0xFFFE && it.e === 0xE000 && it.len === INDEF) {
          p = it.p;
          while (p < fin - 8) { const x = elem(p, ex, lit); if (x.g === 0xFFFE && x.e === 0xE00D) { p = x.p; break; } p = x.len === INDEF ? saltar(x.p, ex, lit) : x.p + x.len; }
        } else p = it.len === INDEF ? saltar(it.p, ex, lit) : it.p + it.len;
      }
      return p;
    };

    const T = {}; let pix = null, pixLit = true;
    while (pos < fin - 8) {
      const meta = dv.getUint16(pos, true) === 0x0002, ex = meta || expl, lit = meta || le;
      const el = elem(pos, ex, lit), clave = el.g * 0x10000 + el.e;
      if (clave === 0x7FE00010) {
        pix = el; pixLit = lit;
        if (el.len === INDEF) { // encapsulado: tabla de desplazamientos (primer ítem) y fragmentos
          if (!comp) throw new Error("comprimido");
          let q = el.p; const bot = elem(q, ex, lit); q = bot.p + bot.len;
          pix.tabla = []; for (let i = 0; i + 4 <= bot.len; i += 4) pix.tabla.push(dv.getUint32(bot.p + i, true));
          pix.frags = [];
          while (q < fin - 8) { const it = elem(q, ex, lit); if (it.e === 0xE0DD) break; pix.frags.push({ pos: q - (bot.p + bot.len), p: it.p, len: it.len }); q = it.p + it.len; }
        } else if (comp) throw new Error("comprimido");
        break;
      }
      if (el.len === INDEF) { pos = saltar(el.p, ex, lit); continue; }
      if (clave === 0x00020010) {
        const ts = str(el.p, el.len).replace(/[\0 ]/g, "");
        if (!SINTAXIS[ts]) throw new Error("comprimido");
        [expl, le, comp] = SINTAXIS[ts];
      }
      T[clave] = { p: el.p, len: el.len, lit };
      pos = el.p + el.len;
    }
    if (T[0x00020002] && str(T[0x00020002].p, T[0x00020002].len).replace(/[\0 ]/g, "") === "1.2.840.10008.1.3.10") throw new Error("dicomdir");
    if (!pix) throw new Error(fin > 132 && str(128, 4) === "DICM" ? "sin imagen" : "no es DICOM"); // DICOM sin píxeles (p. ej. un estado de presentación)

    const txt = (k) => (T[k] ? str(T[k].p, T[k].len).replace(/\0/g, "").trim() : "");
    const us = (k, def) => (T[k] ? dv.getUint16(T[k].p, T[k].lit) : def);
    const w = us(0x00280011, 0), h = us(0x00280010, 0), bits = us(0x00280100, 16), signo = us(0x00280103, 0), muestras = us(0x00280002, 1);
    if (!w || !h) throw new Error("no es DICOM");
    if (muestras !== 1) throw new Error("color");
    const cuadros = Math.max(1, parseInt(txt(0x00280008), 10) || 1);
    if (cuadro === null) return { cuadros }; // solo se pidió cuántos cortes trae
    const k = Math.min(cuadros - 1, Math.max(0, cuadro));
    const pend = parseFloat(txt(0x00281053)) || 1, ord = parseFloat(txt(0x00281052)) || 0, inv = txt(0x00280004) === "MONOCHROME1";
    const out = new Float32Array(w * h), n = w * h;
    if (comp) {
      // Fragmentos del cuadro k: por la tabla de desplazamientos o, si viene vacía, cada cuadro arranca con FFD8
      const F = pix.frags; let grupo;
      if (pix.tabla.length === cuadros) { const a = pix.tabla[k], b = k + 1 < cuadros ? pix.tabla[k + 1] : Infinity; grupo = F.filter((f) => f.pos >= a && f.pos < b); }
      else if (F.length === cuadros) grupo = [F[k]];
      else { const ini = F.map((f, i) => (u8[f.p] === 0xFF && u8[f.p + 1] === 0xD8 ? i : -1)).filter((i) => i >= 0); grupo = F.slice(ini[k], ini[k + 1]); }
      if (!grupo || !grupo.length) throw new Error("incompleto");
      const tot = grupo.reduce((s, f) => s + f.len, 0), jpg = new Uint8Array(tot); let o = 0;
      for (const f of grupo) { jpg.set(u8.subarray(f.p, f.p + f.len), o); o += f.len; }
      const im = RM.jpegSinPerdida(jpg);
      if (im.ancho !== w || im.alto !== h) throw new Error("incompleto");
      const sh = 32 - bits;
      for (let i = 0; i < n; i++) { const v = signo && bits < 32 ? (im.datos[i] << sh) >> sh : im.datos[i]; out[i] = v * pend + ord; }
    } else {
      const base = pix.p + k * n * bits / 8;
      if (pix.len < (k + 1) * n * bits / 8) throw new Error("incompleto");
      for (let i = 0; i < n; i++) {
        const o = base + i * bits / 8;
        const v = bits === 8 ? u8[o] : bits === 16 ? (signo ? dv.getInt16(o, pixLit) : dv.getUint16(o, pixLit)) : (signo ? dv.getInt32(o, pixLit) : dv.getUint32(o, pixLit));
        out[i] = v * pend + ord;
      }
    }
    if (inv) { let mx = -Infinity; for (let i = 0; i < n; i++) if (out[i] > mx) mx = out[i]; for (let i = 0; i < n; i++) out[i] = mx - out[i]; }
    // Control de anonimización: solo se mira si el nombre o el ID del paciente están vacíos. Nunca se muestran.
    const vacio = (s) => { const t = s.replace(/\^/g, "").trim(); return !t || /^(anon.*|an[oó]nimo.*|x+|\*+|0+|-+|none|n\/?a)$/i.test(t); };
    const sinAnonimizar = !vacio(txt(0x00100010)) || !vacio(txt(0x00100020));
    // Tamaño del píxel (0028,0030): "fila\\columna" en mm. Si falta, se supone que el lado largo mide 240 mm.
    const esp = txt(0x00280030).split("\\").map(parseFloat), mmFila = esp[0] > 0 && esp[0] < 20 ? esp[0] : null;
    return { w, h, mmFila, datos: out, tipo: `DICOM ${bits} bits` + (comp ? " (JPEG sin pérdida)" : "") + (cuadros > 1 ? " multicorte" : ""), sinAnonimizar, cuadros };
  }

  /* ---------- PNG / JPG (los decodifica el navegador) ---------- */
  async function leerFoto(file) {
    const bmp = await createImageBitmap(file);
    const c = document.createElement("canvas"); c.width = bmp.width; c.height = bmp.height;
    const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(bmp, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data, out = new Float32Array(c.width * c.height);
    for (let i = 0; i < out.length; i++) out[i] = 0.299 * d[4 * i] + 0.587 * d[4 * i + 1] + 0.114 * d[4 * i + 2];
    bmp.close && bmp.close();
    return { w: c.width, h: c.height, datos: out, tipo: "PNG/JPG 8 bits", sinAnonimizar: false };
  }

  // El último archivo leído queda en memoria (solo mientras la página está abierta) para no releer
  // un multicorte de varios MB en cada cambio de corte
  let ultimo = { file: null, buf: null };
  const bufferDe = async (file) => { if (ultimo.file !== file) ultimo = { file, buf: await file.arrayBuffer() }; return ultimo.buf; };
  const esFoto = async (file) => { const c = new Uint8Array(await file.slice(0, 4).arrayBuffer()); return (c[0] === 0x89 && c[1] === 0x50) || (c[0] === 0xFF && c[1] === 0xD8); };

  async function leerArchivo(file, cuadro = 0) {
    if (await esFoto(file)) return leerFoto(file);
    return leerDICOM(await bufferDe(file), cuadro);
  }
  // Cuántos cortes trae un archivo (1 para PNG/JPG y DICOM comunes; la serie entera en un multicorte)
  async function cortesDe(file) {
    if (await esFoto(file)) return 1;
    return leerDICOM(await file.arrayBuffer(), null).cuadros;
  }

  /* ---------- ajuste a N×N: el lado más largo ocupa todo el cuadro (240 mm) ---------- */
  function ajustar({ w, h, datos }) {
    const s = Math.max(w, h) / N, ox = (N - w / s) / 2, oy = (N - h / s) / 2, out = new Float32Array(N * N);
    const px = (x, y) => datos[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))];
    for (let Y = 0; Y < N; Y++) for (let X = 0; X < N; X++) {
      const u = (X - ox + 0.5) * s - 0.5, v = (Y - oy + 0.5) * s - 0.5;
      if (u < -0.5 || v < -0.5 || u > w - 0.5 || v > h - 0.5) continue;
      let val;
      if (s > 1) { // achicar: promedio de los píxeles que caen dentro (evita el aliasing al reducir)
        const x0 = Math.ceil(u - s / 2), x1 = Math.floor(u + s / 2), y0 = Math.ceil(v - s / 2), y1 = Math.floor(v + s / 2);
        let sum = 0, c = 0; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { sum += px(x, y); c++; }
        val = c ? sum / c : px(Math.round(u), Math.round(v));
      } else { // agrandar: bilineal
        const x0 = Math.floor(u), y0 = Math.floor(v), fx = u - x0, fy = v - y0;
        val = (px(x0, y0) * (1 - fx) + px(x0 + 1, y0) * fx) * (1 - fy) + (px(x0, y0 + 1) * (1 - fx) + px(x0 + 1, y0 + 1) * fx) * fy;
      }
      out[Y * N + X] = val;
    }
    // Normaliza: el percentil 99,8 vale 1 (un píxel muy brillante suelto no achica todo el resto)
    const orden = Float32Array.from(out).sort(), ref = orden[Math.floor(orden.length * 0.998)] || 1;
    let mn = Infinity; for (let i = 0; i < out.length; i++) if (out[i] < mn) mn = out[i];
    for (let i = 0; i < out.length; i++) out[i] = Math.max(0, out[i] - Math.min(0, mn)) / ref;
    return out;
  }

  /* ---------- interfaz ---------- */
  const estado = (html, mal = false) => { $("#fEstado").innerHTML = html; $("#fEstado").classList.toggle("warn", mal); };

  function pintarBarra() {
    const real = RM.esReal();
    [...$("#fuenteSeg").children].forEach((b) => b.setAttribute("aria-pressed", (b.dataset.f === "real") === real));
    $("#fuenteSeg [data-f=real]").disabled = !E.REAL;
    $("#rCorte").hidden = archivos.length < 2;
    $("#fNota").hidden = !real;
  }

  const refrescar = () => { pintarBarra(); const v = RM.vistas[E.ruta]; if (v && E.ruta !== "contraste" && E.ruta !== "tecnicas") v.mostrar(); };

  async function cargar(i) {
    const yo = ++pedido; idx = i;
    $("#fCorte").value = i; $("#oCorte").textContent = `${i + 1} de ${archivos.length}`;
    try {
      const im = await leerArchivo(archivos[i].file, archivos[i].cuadro);
      if (yo !== pedido) return; // ya se pidió otra
      E.REAL = ajustar(im); E.KREAL = null; E.LARGO_REAL = null; E.usarReal = true;
      // mm por píxel del simulador en la dirección de fase (vertical): el ajuste escala por max(w, h) / N
      E.MMPX_REAL = im.mmFila ? im.mmFila * Math.max(im.w, im.h) / N : null;
      estado(`Imagen ${archivos.length > 1 ? `${i + 1} de ${archivos.length}` : "cargada"} · ${im.w}×${im.h} · ${im.tipo}`
        + (im.mmFila ? ` · píxel ${RM.nf(2).format(im.mmFila)} mm (del DICOM)` : " · sin tamaño de píxel: se supone que el lado largo mide 240 mm")
        + (im.sinAnonimizar ? `<br><b>Atención:</b> el encabezado de este DICOM tiene nombre o ID de paciente: <b>no parece anonimizado</b>. El simulador no lo muestra ni lo guarda, pero anonimizalo antes de usarlo en clase.` : ""), im.sinAnonimizar);
    } catch (err) {
      if (yo !== pedido) return;
      const m = String(err && err.message);
      estado(m === "comprimido" ? "Este DICOM tiene una compresión que el simulador no lee (JPEG con pérdida o JPEG 2000). Sirven sin compresión o JPEG sin pérdida (JPEG Lossless), o como PNG."
        : m === "color" ? "Esta imagen DICOM es en color: usá una en escala de grises."
        : m === "dicomdir" ? "Este archivo es un DICOMDIR (el índice de la exportación), no una imagen. Elegí los archivos de imagen de la serie."
        : "No se pudo leer el archivo. Tiene que ser PNG, JPG o DICOM (sin comprimir o JPEG sin pérdida).", true);
    }
    refrescar();
  }

  $("#fBtn").onclick = () => $("#fArch").click();
  // Arma la lista de imágenes: un archivo multicorte aporta todos sus cortes; el DICOMDIR (índice) se descarta
  async function elegir(fs) {
    fs = [...fs].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    if (!fs.length) return;
    estado("Leyendo…");
    const lista = []; let malo = null;
    for (const file of fs) {
      try { const n = await cortesDe(file); for (let c = 0; c < n; c++) lista.push({ file, cuadro: c }); }
      catch (err) { const m = String(err && err.message); if (m === "dicomdir" || m === "sin imagen") malo = m; else lista.push({ file, cuadro: 0 }); }
    }
    if (!lista.length) { estado(malo === "dicomdir" ? "Elegiste solo el DICOMDIR (el índice de la exportación), que no es una imagen. Elegí los archivos de la serie, que están en las subcarpetas." : malo === "sin imagen" ? "Ese archivo DICOM no trae imagen (por ejemplo, guarda solo el ventaneo o las anotaciones). Elegí otra serie." : "No se pudo leer el archivo.", true); return; }
    archivos = lista; $("#fCorte").max = lista.length - 1;
    return cargar(Math.floor((lista.length - 1) / 2)); // arranca por la del medio de la serie
  }
  $("#fArch").onchange = (e) => { const fs = [...e.target.files]; e.target.value = ""; elegir(fs); }; // value = "": permite volver a elegir los mismos
  $("#fCorte").oninput = (e) => cargar(+e.target.value);
  $("#fuenteSeg").onclick = (e) => { const b = e.target.closest("button"); if (!b || b.disabled) return; E.usarReal = b.dataset.f === "real" && !!E.REAL; refrescar(); };

  // Para pruebas de desarrollo: carga una lista de File (no se usa en la interfaz)
  RM.imagenReal = { leer: leerArchivo, cortesDe, cargarArchivos: elegir };
  pintarBarra();
})();
