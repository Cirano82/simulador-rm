/* app.js — modo (Principiante / Avanzado), navegación entre pestañas (por #hash) y arranque. Va último. */
"use strict";
(() => {
  const { $ } = RM;
  const ROUTES = ["fundamentos", "contraste", "parametros", "espacio-k", "artefactos", "tecnicas", "guia", "consola", "planificador", "evaluacion"];
  const CLAVE = "simuladorRM.modo"; // el navegador recuerda solo el modo elegido, nada más
  const NOMBRE = { principiante: "Principiante", avanzado: "Avanzado" };

  function go() {
    const h = location.hash.slice(1), ruta = ROUTES.includes(h) ? h : "contraste";
    RM.estado.ruta = ruta;
    $("#fuente").hidden = !["parametros", "espacio-k", "artefactos"].includes(ruta); // la imagen real solo se usa en 2, 3 y 4
    document.querySelectorAll(".view").forEach((v) => v.classList.toggle("on", v.id === "v-" + ruta));
    document.querySelectorAll("nav a").forEach((a) => {
      if (a.getAttribute("href") === "#" + ruta) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    if (RM.anatRuta) RM.anatRuta(ruta); // algunas pestañas usan siempre el cerebro (rodilla.js)
    if (RM.unaPantalla) RM.unaPantalla(); // cada pestaña entra entera en la pantalla (una-pantalla.js)
    RM.vistas[ruta].mostrar();
  }

  // Avisa a cada pestaña (modo o campo); si una falla, las demás se ajustan igual (paso 34)
  function avisarVistas(gancho, valor) {
    for (const v of Object.values(RM.vistas)) if (v[gancho]) try { v[gancho](valor); } catch (e) { console.error(e); }
  }

  // Aplica un modo: muestra u oculta lo marcado con .avz / .prin y avisa a cada pestaña
  function aplicarModo(m, guardar = true) {
    RM.modo = m;
    document.body.classList.toggle("modo-principiante", m === "principiante");
    $("#btnModo").textContent = `Modo: ${NOMBRE[m]} · cambiar`;
    avisarVistas("modo", m);
    if (guardar) try { localStorage.setItem(CLAVE, m); } catch (e) { /* sin almacenamiento: se elige cada vez */ }
  }

  // Campo magnético (0,55 o 1,5 T; el de 1 T se sacó a pedido de Roman el 05/12/2026): recalcula los T1, los gradientes y todas las pestañas.
  // Arranca siempre en 1,5 T (no se guarda).
  function aplicarCampo(b0) {
    RM.setCampo(b0);
    [...$("#campoSeg").querySelectorAll("button")].forEach((b) => b.setAttribute("aria-pressed", +b.dataset.b === b0));
    avisarVistas("campo", b0);
    RM.actualizarImagen();
  }
  $("#campoSeg").onclick = (e) => { const b = e.target.closest("button"); if (b && !b.disabled) { aplicarCampo(+b.dataset.b); go(); } };
  RM.aplicarCampo = (b0) => { aplicarCampo(b0); go(); }; // la evaluación fija el campo de cada desafío

  addEventListener("hashchange", go);
  $("#btnModo").onclick = () => { aplicarModo(RM.modo === "principiante" ? "avanzado" : "principiante"); go(); };
  // Pantalla de inicio (aparece cada vez que se abre): primero el campo, después el modo, que arranca
  let campoInicio = 1.5;
  $("#inicioCampo").onclick = (e) => {
    const b = e.target.closest("button"); if (!b) return;
    campoInicio = +b.dataset.b;
    [...$("#inicioCampo").querySelectorAll("button")].forEach((x) => x.setAttribute("aria-pressed", x === b));
  };
  document.querySelectorAll("#inicio .opcion").forEach((b) => b.onclick = () => {
    $("#inicio").hidden = true; aplicarModo(b.dataset.modo); aplicarCampo(campoInicio); go();
  });

  aplicarCampo(1.5);
  RM.vistas.contraste.iniciar(); // calcula la imagen de contraste inicial (T2)
  let guardado = null;
  try { guardado = localStorage.getItem(CLAVE); } catch (e) { /* nada */ }
  if (NOMBRE[guardado]) aplicarModo(guardado, false); else aplicarModo("principiante", false);
  // marca el último modo usado y lo deja con el foco (Enter para seguir igual que la vez anterior)
  const ultimo = document.querySelector(`#inicio .opcion[data-modo="${NOMBRE[guardado] ? guardado : "principiante"}"]`);
  if (NOMBRE[guardado]) ultimo.classList.add("ultimo");
  $("#inicio").hidden = false; ultimo.focus();
  go();
})();
