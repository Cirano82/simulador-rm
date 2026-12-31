/* una-pantalla.js — cada pestaña entera en una sola pantalla, sin scroll (pasos 54 a 56, elegido por Roman el 31/12/2026).
   Pone la clase «una-pantalla» en el body cuando la ventana alcanza (el diseño está al final de estilos.css).
   En ventanas chicas y en el celular no hace nada: queda la página de siempre, con scroll.
   Los textos largos se abren en una ventana (<dialog>): se mudan los mismos elementos, no copias, y al cerrar vuelven a su lugar. */
"use strict";
(() => {
  const { $ } = RM;
  const alcanza = matchMedia("(min-width:1240px) and (min-height:620px)");
  const dlg = $("#ventana"), cuerpo = $("#ventanaCuerpo");
  const izq = $("#colImagen"), fila = $("#filaTren");

  // Ventana de textos largos
  const CONTENIDO = {
    empezar: { tit: "Para empezar", q: () => [vista() + " > .note.prin"] },
    avisos: { tit: "Avisos de esta combinación", q: ["#avisoC", "#segPasa", "#usoC"] },
    protocolo: { tit: "Datos del protocolo del servicio", q: ["#protNota"] },
    notas: { tit: "Notas de esta pestaña", q: () => (RM.estado.ruta === "contraste" ? ["#nullInfo", "#seqNote", "#trenNote"] : []).concat([vista() + " > .note.warn", "#campoNota", vista() + " > .g-refs"].filter((x) => (x !== "#campoNota" || RM.estado.ruta === "contraste") && (!x.endsWith(".warn") || RM.estado.ruta !== "planificador"))) },
    paciente: { tit: "Datos del paciente y SAR", q: ["#paciente"] },
    base: { tit: "Imagen de base", q: ["#fEstado", "#fuente > .note.warn:not(#fEstado)", "#fNota"] },
    real: { tit: "Comparar con un caso real", q: ["#tReal"], ancha: true },
    fuentes: { tit: "Fuentes y créditos", q: ["#fuentes", "#pieEquipo", "footer .credito"] },
  };
  const vista = () => "#v-" + RM.estado.ruta;
  let mudados = [];
  function volver() {
    mudados.reverse().forEach(([el, marca, abierto]) => { marca.replaceWith(el); if (el.tagName === "DETAILS") el.open = abierto; });
    mudados = [];
  }
  function abrir(k) {
    volver();
    $("#ventanaTit").textContent = CONTENIDO[k].tit;
    dlg.classList.toggle("ancha", !!CONTENIDO[k].ancha);
    const lista = CONTENIDO[k].q; (typeof lista === "function" ? lista() : lista).forEach((q) => {
      const el = $(q); if (!el) return;
      const marca = document.createComment("ventana"); el.before(marca); cuerpo.append(el); mudados.push([el, marca, el.open]);
      if (el.tagName === "DETAILS") el.open = true;
    });
    dlg.showModal(); cuerpo.scrollTop = 0;
  }
  dlg.addEventListener("close", volver);
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); }); // tocar afuera la cierra
  $("#ventanaCerrar").onclick = () => dlg.close();
  // Al lado del título de los protocolos: abre la nota del protocolo elegido (solo se ve con uno elegido)
  $("#protServBox .sub").insertAdjacentHTML("beforeend", ` <button class="btn" id="btnProtNota" data-ventana="protocolo">Ver sus datos</button>`);
  document.querySelectorAll("[data-ventana]").forEach((b) => b.onclick = () => abrir(b.dataset.ventana));

  // Bloques que cambian de columna en el diseño de una pantalla (y vuelven a su lugar en el de siempre): [bloque, destino]
  const col3 = (ruta) => { const d = document.createElement("div"); d.className = "col-txt ajusta"; $(`#v-${ruta} > .stage`).append(d); return d; };
  const c0 = col3("fundamentos"), c2 = col3("parametros"), c5 = col3("tecnicas");
  c0.dataset.max = 1.2; // en Fundamentos el gráfico manda: el texto crece menos
  const colImg = (ruta) => $(`#v-${ruta} .col-img`);
  const MUDANZAS = [
    ...["#avisoC", "#btnAvisoC", "#segPasa", "#nullInfo"].map((q) => [$(q), izq]),
    [$("#fFacts"), colImg("fundamentos")], [$("#fGraf").parentElement, c0], [$("#fTexto"), c0],
    [$("#pNote"), c2], [$("#v-parametros > .note:not(.prin)"), c2], [$("#v-parametros .facts"), colImg("parametros")],
    [$("#aFacts"), colImg("artefactos")],
    [$("#tFacts"), colImg("tecnicas")], [$("#tWhat"), c5], [$("#tFix"), c5], [$("#fTec").parentElement, c5],
  ];
  const casas = MUDANZAS.map(([el]) => { const m = document.createComment("casa"); el.before(m); return m; });

  // Reparto del alto. Señal de cada tejido: debajo de los controles. Con la rodilla (ocho protocolos) en una ventana baja no entra ahí
  // y va al lado del tren de ecos. Depende solo de la ventana y de la anatomía, no de la secuencia, para que no salte de lugar
  // mientras se explica. La explicación usa la letra más grande que entre.
  const barras = $("#barsBox"), ctl = barras.parentElement;
  function repartir() {
    const si = document.body.classList.contains("una-pantalla"), rod = RM.anat === "rodilla";
    const baja = innerHeight / Math.min(innerWidth / 1366, innerHeight / 700, 1.45) < 740;
    const donde = si && rod && baja ? fila : ctl;
    if (barras.parentElement !== donde) donde.append(barras);
    if (!si) return;
    for (let k = -1; k <= 3; k++) { izq.dataset.texto = k; if (izq.scrollHeight <= izq.clientHeight) break; }
  }
  new MutationObserver(() => repartir()).observe(izq, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden", "class"] });
  new ResizeObserver(repartir).observe(izq);

  // Las demás pestañas: en cada bloque .ajusta el texto usa la letra más grande que entra (--t); si ni la más chica alcanza, se achica
  // todo el bloque (zoom). En los .ajusta-zoom (Consola, evaluación, columnas de controles) se busca directamente el zoom.
  const entra = (e) => e.scrollHeight <= e.clientHeight + 1 && e.scrollWidth <= e.clientWidth + 1;
  function buscar(e, prop, max, min, paso) {
    for (let v = max; ; v -= paso) { e.style.setProperty(prop, v.toFixed(2)); if (entra(e)) return true; if (v - paso < min) return false; }
  }
  function ajustar() {
    if (!document.body.classList.contains("una-pantalla") || dlg.open) return;
    // la imagen ocupa el alto que dejan libre los datos (y el aviso, si lo hay) de su columna
    const col = $(vista() + " .col-img");
    if (col) { const otros = [...col.children].filter((x) => !x.querySelector(".img") && !x.matches(".img") && x.offsetHeight), env = [...col.querySelectorAll(".uso-anat")].filter((x) => x.offsetHeight);
      col.style.setProperty("--resto", [...otros, ...env].reduce((a, x) => a + x.offsetHeight + 14, 0) + "px");
      const im = col.querySelector(".img"); if (im.offsetHeight) col.style.setProperty("--asp", (im.offsetWidth / im.offsetHeight).toFixed(3)); }
    document.querySelectorAll(vista() + " .ajusta," + vista() + ".ajusta").forEach((e) => { if (e.clientHeight) buscar(e, "--t", +(e.dataset.max || 1.3), .86, .04); });
    document.querySelectorAll(vista() + " .ajusta-zoom").forEach((e) => { if (e.clientHeight) buscar(e, "--z", +(e.dataset.max || 1), .7, .04); });
  }
  let pedido = 0;
  const pedir = () => { if (!pedido) pedido = requestAnimationFrame(() => { pedido = 0; ajustar(); }); };
  const mira = new MutationObserver(pedir), tam = new ResizeObserver(pedir);
  document.querySelectorAll(".view:not(#v-contraste)").forEach((v) => {
    mira.observe(v, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["hidden", "class", "open"] }); tam.observe(v);
  });
  document.querySelectorAll(".col-img .img").forEach((x) => tam.observe(x)); // la imagen puede cambiar de proporción (FOV de fase, imagen real)
  document.fonts.ready.then(pedir);
  $("#aWhat").parentElement.classList.add("ajusta"); $("#aWhat").parentElement.dataset.max = 1.86; // Artefactos: controles arriba y las dos explicaciones abajo
  // Fundamentos dibuja a la medida del lienzo y del gráfico: se le avisa cuando cambian
  const redibujar = new ResizeObserver(() => { if (RM.estado.ruta === "fundamentos") dispatchEvent(new Event("resize")); });
  redibujar.observe($("#fGraf")); redibujar.observe($("#cvF"));

  function acomodar() {
    const si = alcanza.matches, ruta = RM.estado.ruta;
    if (dlg.open) { dlg.close(); volver(); }
    document.querySelectorAll("[data-rutas]").forEach((b) => { b.hidden = !b.dataset.rutas.split(" ").includes(ruta); });
    if (si !== document.body.classList.contains("una-pantalla")) {
      document.body.classList.toggle("una-pantalla", si);
      MUDANZAS.forEach(([el, destino], i) => { if (si) destino.append(el); else casas[i].after(el); });
      if (si) izq.querySelector(".cmp-botones").append($("#btnAvisoC"));
      if (si) scrollTo(0, 0);
    }
    repartir(); pedir();
  }
  // Alto real de la barra del ejercicio o del desafío (crece cuando muestra el resultado), para que no tape los controles
  const bandas = ["#ejBanda", "#evBanda"].map($);
  const medir = new ResizeObserver(() => document.body.style.setProperty("--banda", Math.max(...bandas.map((b) => b.offsetHeight)) + "px"));
  bandas.forEach((b) => medir.observe(b));
  RM.unaPantalla = acomodar; // app.js lo llama al cambiar de pestaña
  alcanza.addEventListener("change", acomodar);
})();
