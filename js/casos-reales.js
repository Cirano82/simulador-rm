/* casos-reales.js — pestaña 5: "Comparar con un caso real".
   Se elige UNA VEZ la carpeta de imágenes anonimizadas (RM-anonimizadas, dentro de la carpeta del simulador, con subcarpetas
   "Caso N\Estudio\[n] MR serie\00001.png"). El simulador arma una lista de series en memoria y, según la
   técnica elegida, ofrece las del caso real para comparar (DWI/ADC, Dixon, sat. grasa, TOF).
   - Nada se copia ni se guarda: al recargar la página hay que volver a elegir la carpeta.
   - Solo se muestra "Caso N" (si la carpeta se llama así) y el nombre de la serie; nunca otras partes de la ruta. */
"use strict";
(() => {
  const { $ } = RM;
  let series = [], tec = "dwi", caso = null, vistas = [], iv = 0, frac = 0.5, pedido = 0, cine = null;

  /* ---------- Dixon: qué es cada serie (lo verificó Claude mirando las imágenes, 04/12/2026) ----------
     Si se agregan casos con Dixon, sumarlos acá; si no están, se muestran como "Dixon, serie [n]". */
  const DIXON = {
    "Caso 6": { 12: "Fase opuesta", 13: "En fase", 14: "Solo grasa", 15: "Solo agua" },
    "Caso 10": { 14: "Fase opuesta", 15: "En fase", 16: "Solo grasa", 17: "Solo agua" },
    "Caso 8": { 13: "En fase", 14: "Fase opuesta", 15: "Solo agua" },
  };

  const NOTAS = {
    "b0": "<b>b = 0:</b> es un T2 hecho con EPI, sin gradientes de difusión: el LCR brilla. Comparalo con \"Imagen b = 0\" de la simulación. Fijate la distorsión y la caída de señal cerca de los senos y la base del cráneo: el EPI es muy sensible a la susceptibilidad.",
    "balto": "<b>b alto:</b> el LCR se apaga porque el agua libre difunde mucho. Lo que queda brillante difunde poco o tiene T2 largo (T2 shine-through). Comparalo con \"Imagen DWI\" de la simulación.",
    "bmedio": "<b>b intermedio:</b> la señal de lo que difunde mucho ya bajó, pero menos que con el b más alto. Con varios b el equipo ajusta la curva y calcula el ADC.",
    "adc": "<b>Mapa ADC:</b> lo calcula el equipo a partir de los distintos b. El LCR queda blanco (ADC ≈ 3 ×10⁻³ mm²/s) y el parénquima gris. Un infarto agudo sería brillante en b alto y <b>oscuro</b> acá; si está brillante en los dos, es T2 shine-through.",
    "Fase opuesta": "<b>Fase opuesta:</b> en los vóxeles que tienen agua y grasa las señales se restan. Por eso aparece el borde negro (tinta china) en todas las interfases agua-grasa. Comparalo con el cuadro de arriba a la derecha de la simulación.",
    "En fase": "<b>En fase:</b> agua y grasa se suman. Es la imagen \"normal\" del eco de gradiente, sin bordes negros.",
    "Solo grasa": "<b>Solo grasa:</b> la calcula el equipo combinando en fase y fase opuesta. Brilla la grasa (subcutánea, de la médula ósea, de la órbita); el resto queda oscuro.",
    "Solo agua": "<b>Solo agua:</b> es la \"saturación grasa\" del Dixon. A diferencia de la saturación espectral, es pareja aunque el campo no sea homogéneo. Si hay un intercambio agua-grasa, se ve acá: zonas de grasa que aparecen brillantes.",
    "fs": "<b>Con saturación grasa espectral:</b> buscá dónde no es pareja, sobre todo lejos del centro del imán, cerca del aire o en los bordes del FOV: ahí la grasa se corre de frecuencia y queda sin suprimir. Comparalo con la simulación.",
    "nofs": "<b>Sin saturación grasa:</b> la misma región, para comparar cuánto brillaba la grasa.",
    "tof": "<b>Cortes de origen de la TOF:</b> en cada corte brilla la sangre que entra fresca y el fondo queda gris. Pasá los cortes: la sangre que viaja dentro del volumen va perdiendo señal.",
    "mip": "<b>MIP de la TOF:</b> de cada rayo se queda el punto más brillante. Comparalo con el \"MIP 3D\" de la simulación: las ramas distales se ven más finas y más apagadas por la saturación.",
    "otra": "",
  };

  /* ---------- índice de la carpeta ---------- */
  const esImagen = (n) => /\.(png|jpe?g|dcm|dicom)$/i.test(n) || !/\.[a-z0-9]{2,5}$/i.test(n);
  function indexar(files) {
    const grupos = new Map(), casos = new Map();
    for (const f of files) {
      if (!esImagen(f.name)) continue;
      const partes = (f.webkitRelativePath || f.name).split("/"); if (partes.length < 2) continue;
      const dirSerie = partes[partes.length - 2], clave = partes.slice(0, -1).join("/");
      if (!grupos.has(clave)) {
        const m = dirSerie.match(/^\[(\d+)\]\s*(?:MR\s+)?(.*?)(?:-[0-9a-f]{6,8})?$/i);
        const dirCaso = partes.find((p) => /^Caso \d+$/i.test(p));
        const claveCaso = dirCaso || partes.slice(0, Math.max(1, partes.length - 3)).join("/");
        if (!casos.has(claveCaso)) casos.set(claveCaso, dirCaso || `Estudio ${casos.size + 1}`); // nunca se muestra otra parte de la ruta
        grupos.set(clave, { caso: casos.get(claveCaso), num: m ? +m[1] : 0, desc: (m ? m[2] : "serie").replace(/\s+--.*$/, "").replace(/[\s_\-]+$/, ""), files: [] });
      }
      grupos.get(clave).files.push(f);
    }
    for (const s of grupos.values()) s.files.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    return [...grupos.values()].sort((a, b) => a.caso.localeCompare(b.caso, undefined, { numeric: true }) || a.num - b.num);
  }

  /* ---------- qué vistas ofrece cada técnica en un caso ---------- */
  const vista = (nombre, files, nota, eje = "Corte") => ({ nombre, files, nota, eje });
  const plano = (d) => (d.match(/(tra|cor|sag)/i) || [""])[0].toLowerCase();

  function armar(tecnica, ss) {
    const v = [];
    if (tecnica === "dwi") {
      const dif = ss.filter((s) => /diff/i.test(s.desc));
      for (const adc of dif) for (const tr of dif) {
        const k = tr.files.length / adc.files.length;
        if (tr === adc || k < 2 || k !== Math.round(k)) continue;
        const n = adc.files.length;
        const nombres = k === 2 ? [["b = 0", "b0"], ["b = 1000", "balto"]] : /b50/i.test(tr.desc) && k === 3 ? [["b = 50", "b0"], ["b intermedio", "bmedio"], ["b alto", "balto"]]
          : Array.from({ length: k }, (_, j) => [`b nivel ${j + 1}`, j === k - 1 ? "balto" : j ? "bmedio" : "b0"]);
        // El equipo del servicio exporta los b intercalados: corte 1 b0, corte 1 b1000, corte 2 b0… (verificado en los casos 8 y 9)
        nombres.forEach(([nom, nota], j) => v.push(vista(nom, tr.files.filter((_, idx) => idx % k === j), nota)));
        v.push(vista("Mapa ADC", adc.files, "adc"));
      }
    } else if (tecnica === "dixon") {
      const cat = DIXON[ss[0] && ss[0].caso] || {};
      const dx = ss.filter((s) => /dixon/i.test(s.desc));
      if (dx.length >= 2) for (const s of dx) { const nom = cat[s.num]; v.push(vista(nom || `Dixon, serie [${s.num}]`, s.files, nom || "otra")); }
      const orden = ["En fase", "Fase opuesta", "Solo agua", "Solo grasa"];
      v.sort((a, b) => (orden.indexOf(a.nombre) + 1 || 9) - (orden.indexOf(b.nombre) + 1 || 9));
    } else if (tecnica === "fs") {
      for (const s of ss.filter((s) => /_fs/i.test(s.desc) && !/diff|dixon/i.test(s.desc))) {
        const pl = plano(s.desc), tipo = s.desc.split("_")[1] || "";
        const pares = ss.filter((o) => !/_fs|diff|dixon|tof|mip/i.test(o.desc) && plano(o.desc) === pl);
        const par = pares.find((o) => (o.desc.split("_")[1] || "") === tipo && o.desc.split("_")[0] === s.desc.split("_")[0]) || pares.find((o) => (o.desc.split("_")[1] || "") === tipo) || pares[0];
        v.push(vista(`Con sat. grasa: ${s.desc}`, s.files, "fs"));
        if (par && !v.some((x) => x.files === par.files)) v.push(vista(`Sin sat.: ${par.desc}`, par.files, "nofs"));
      }
    } else if (tecnica === "tof") {
      for (const s of ss) {
        if (/mip range/i.test(s.desc) || (/tof/i.test(s.desc) && /mip/i.test(s.desc))) v.push(vista(s.files.length > 1 ? `MIP que gira [${s.num}]` : `MIP [${s.num}]`, s.files, "mip", "Proyección"));
        else if (/tof/i.test(s.desc)) v.push(vista("Cortes de origen", s.files, "tof"));
      }
    }
    return v;
  }

  /* ---------- difusión: qué grupo es cada b ----------
     Los b vienen intercalados, pero no siempre en el mismo orden, y cada PNG trae su propia ventana
     (el brillo promedio no sirve). Como S = S0·e^(−b·ADC), cuanto más bajo el b más se parece la imagen
     al mapa ADC (el LCR brilla en los dos); con b alto es al revés. Se mide la correlación del corte del
     medio de cada grupo con el ADC y se ordenan de mayor (b bajo) a menor (b alto). */
  const ordenB = new Map();
  const correlacion = (a, b) => {
    let sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0, n = 0;
    for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
      const vb = b.datos[y * b.w + x]; if (vb <= 0) continue; // solo dentro del cuerpo (fuera el ADC es 0)
      const va = a.datos[Math.floor(y * a.h / b.h) * a.w + Math.floor(x * a.w / b.w)];
      sa += va; sb += vb; saa += va * va; sbb += vb * vb; sab += va * vb; n++;
    }
    return n ? (sab - sa * sb / n) / Math.sqrt(Math.max(1e-9, (saa - sa * sa / n) * (sbb - sb * sb / n))) : 0;
  };
  async function ordenarB(clave, vs) {
    const grupos = vs.filter((v) => v.nota !== "adc"), adc = vs.find((v) => v.nota === "adc");
    if (grupos.length < 2 || !adc) return false;
    if (!ordenB.has(clave)) {
      const medio = (fs) => RM.imagenReal.leer(fs[Math.floor(fs.length / 2)]);
      const A = await medio(adc.files), r = [];
      for (const g of grupos) r.push(correlacion(await medio(g.files), A));
      ordenB.set(clave, grupos.map((g, k) => [r[k], g.files]).sort((a, b) => b[0] - a[0]).map((x) => x[1]));
    }
    ordenB.get(clave).forEach((files, k) => { grupos[k].files = files; });
    return true;
  }

  /* ---------- dibujo ---------- */
  // Ventana: el percentil 99,8 al blanco (con histograma, rápido aunque la imagen sea grande)
  function pintarArchivo(cv, im) {
    let mx = 0; for (const x of im.datos) if (x > mx) mx = x;
    const H = new Uint32Array(1024); for (const x of im.datos) H[Math.min(1023, Math.floor(Math.max(0, x) / (mx || 1) * 1023))]++;
    let acum = 0, tope = im.datos.length * 0.998, b = 1023; for (let k = 0; k < 1024; k++) { acum += H[k]; if (acum >= tope) { b = k; break; } }
    RM.draw(cv, im.datos, im.w, im.h, Math.max(1e-6, (b + 1) / 1024 * mx));
  }
  async function dibujar() {
    const vv = vistas[iv]; if (!vv) return;
    const n = vv.files.length, i = Math.round(frac * (n - 1)), yo = ++pedido;
    $("#tRealCorte").max = n - 1; $("#tRealCorte").value = i; $("#oTRC").textContent = `${i + 1} de ${n}`;
    $("#tRealLbl").textContent = vv.eje; $("#tRealFila").hidden = n < 2; $("#tRealPlay").hidden = n < 2;
    $("#tRealNota").innerHTML = NOTAS[vv.nota] || "";
    try {
      const im = await RM.imagenReal.leer(vv.files[i]);
      if (yo !== pedido) return;
      pintarArchivo($("#imgTR"), im);
      $("#tagTR").textContent = `${caso} · ${vv.nombre} · ${vv.eje.toLowerCase()} ${i + 1} de ${n}`;
    } catch (e) {
      if (yo === pedido) $("#tagTR").textContent = "No se pudo leer esta imagen.";
    }
  }

  function pararCine() { clearInterval(cine); cine = null; $("#tRealPlay").textContent = "▶ Reproducir"; }

  function pintar() {
    pararCine();
    const hay = series.length > 0;
    const casos = [...new Set(series.map((s) => s.caso))].filter((c) => armar(tec, series.filter((s) => s.caso === c)).length);
    $("#tRealCuerpo").hidden = !hay || !casos.length;
    if (!hay) { $("#tRealEstado").textContent = "Elegí la carpeta donde están las imágenes anonimizadas (la carpeta RM-anonimizadas, dentro de la del simulador)."; return; }
    if (!casos.length) { $("#tRealEstado").textContent = "En la carpeta elegida no hay series para esta técnica."; return; }
    $("#tRealEstado").textContent = `Carpeta cargada: ${series.length} series de ${new Set(series.map((s) => s.caso)).size} casos. Para esta técnica: ${casos.join(", ")}.`;
    if (!casos.includes(caso)) { caso = casos[0]; iv = 0; frac = 0.5; }
    $("#tRealCasos").innerHTML = casos.map((c) => `<button data-c="${c}" aria-pressed="${c === caso}">${c}</button>`).join("");
    vistas = armar(tec, series.filter((s) => s.caso === caso));
    if (iv >= vistas.length) iv = 0;
    $("#tRealVistas").innerHTML = vistas.map((v, k) => `<button data-i="${k}" aria-pressed="${k === iv}">${v.nombre}</button>`).join("");
    if (tec === "dwi") { const vs = vistas; ordenarB(caso, vs).then(() => { if (vs === vistas) dibujar(); }).catch(() => dibujar()); }
    else dibujar();
  }

  $("#tRealBtn").onclick = () => $("#tRealArch").click();
  // Avisa a la evaluación (pestaña 6) que hay una carpeta cargada
  const avisar = () => document.dispatchEvent(new Event("casosCargados"));
  $("#tRealArch").onchange = (e) => { const fs = [...e.target.files]; e.target.value = ""; if (!fs.length) return; series = indexar(fs); caso = null; pintar(); avisar(); };
  $("#tRealCasos").onclick = (e) => { const b = e.target.closest("button"); if (b) { caso = b.dataset.c; iv = 0; frac = 0.5; pintar(); } };
  $("#tRealVistas").onclick = (e) => { const b = e.target.closest("button"); if (b) { iv = +b.dataset.i; pararCine(); [...$("#tRealVistas").children].forEach((x) => x.setAttribute("aria-pressed", x === b)); dibujar(); } };
  $("#tRealCorte").oninput = (e) => { const n = vistas[iv].files.length; frac = n > 1 ? +e.target.value / (n - 1) : 0.5; pararCine(); dibujar(); };
  $("#tRealPlay").onclick = () => {
    if (cine) return pararCine();
    $("#tRealPlay").textContent = "❚❚ Pausar";
    cine = setInterval(() => {
      if (RM.estado.ruta !== "tecnicas") return pararCine();
      const n = vistas[iv].files.length, i = (Math.round(frac * (n - 1)) + 1) % n; frac = i / (n - 1); dibujar();
    }, 120);
  };

  RM.casosReales = {
    // La pestaña 5 lo llama cada vez que cambia algo; solo se rearma si cambió la técnica
    mostrar: (t) => { if (t === tec) return; tec = t; caso = null; iv = 0; frac = 0.5; pintar(); },
    cargar: (fs) => { series = indexar(fs); caso = null; pintar(); avisar(); }, // para pruebas de desarrollo
    // Para la evaluación: si hay carpeta, las vistas de cada caso para una técnica (con los b ya ordenados),
    // dibujar un archivo con la misma ventana y las notas que explican cada vista
    hay: () => series.length > 0,
    vistasDe: async (t) => {
      const out = [];
      for (const c of new Set(series.map((s) => s.caso))) {
        const vs = armar(t, series.filter((s) => s.caso === c)); if (!vs.length) continue;
        if (t === "dwi") { try { if (!(await ordenarB(c, vs))) continue; } catch (e) { continue; } }
        out.push({ caso: c, vistas: vs });
      }
      return out;
    },
    dibujarEn: async (cv, file) => pintarArchivo(cv, await RM.imagenReal.leer(file)),
    NOTAS,
  };
  pintar();
})();
