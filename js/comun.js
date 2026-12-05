/* comun.js — utilidades compartidas por todos los archivos.
   Todo el simulador cuelga de un único objeto global, RM, para que los archivos
   se vean entre sí sin módulos ES (así se abre con doble clic, sin servidor). */
"use strict";
window.RM = {};
(() => {
  RM.$ = (q) => document.querySelector(q);
  RM.N = 256;          // tamaño de la matriz del fantoma
  RM.PX = 0.9375;      // mm por píxel del fantoma (FOV 240 mm)
  RM.B0 = 1.5;         // campo elegido, en tesla (0,55 o 1,5; lo cambia RM.setCampo en tejidos.js)

  // Formato de números en español argentino (coma decimal)
  RM.nf = (d) => new Intl.NumberFormat("es-AR", { maximumFractionDigits: d, minimumFractionDigits: d });
  // Campo en texto: "0,55 T", "1,5 T"
  // Renglón "En el equipo del servicio se llama…" (pestañas 1 y 5). Nombres verificados en la Guía de referencia
  // de RM del software del equipo (syngo MR XA80, Anexo, MR-03007X.622.28.02.04): nomenclatura de secuencias
  // (3.1.2.2 y 3.1.3), EPI2D_Diff (3.2.9), TSE_Dixon (3.2.30), Contraste/Angio (4.3.3), Contraste grasa-agua (4.14.28).
  RM.enElEquipo = (html) => `En el equipo del servicio (Siemens) se llama: ${html}`;
  RM.tesla = (b = RM.B0) => new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 }).format(b) + " T";
  // Campo con el que conviene comparar: el otro extremo del rango (0,55 ↔ 1,5)
  RM.otroCampo = (b = RM.B0) => (b >= 1.5 ? 0.55 : 1.5);
  // Milisegundos en texto: "450 ms" o "4,0 s"
  RM.ms = (v) => (v >= 1000 ? RM.nf(1).format(v / 1000) + " s" : RM.nf(0).format(v) + " ms");
  // Lee un color definido en el CSS (por ejemplo "--s1")
  RM.col = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  // Escapa texto para insertarlo en HTML
  RM.esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  // Generador de números pseudoaleatorios con semilla (mismo ruido en cada carga)
  RM.rng = (seed) => {
    let s = seed >>> 0;
    return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  };

  RM.vistas = {}; // cada pestaña se registra acá (ver js/vista-*.js)
})();
