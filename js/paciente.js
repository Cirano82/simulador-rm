/* paciente.js — pestaña 1: peso, altura y edad del paciente (como en el registro del equipo),
   los límites de SAR con su fuente y qué es el SAR (con su importancia en pediatría).
   Decisión (05/12/2026): el % de SAR del simulador NO cambia con estos datos, porque el equipo
   usa un modelo del cuerpo que el fabricante no publica; se explica en pantalla.
   Los datos quedan solo en la memoria de la pestaña: no se guardan. */
"use strict";
(() => {
  const { $ } = RM;
  const F = {
    manual: "Siemens, syngo MR XA80, Examen y revisión de RM, Manual del operador (N.º MR-05061X.630.28.02.04), 2.4 y 2.11.1",
    esr: "Santini F y col. ESR Essentials: advanced MR safety in vulnerable patients. Eur Radiol 2025;35:1785-1793",
    rp: "Radiopaedia, «Specific absorption rate»",
    qian: "Qian D y col. An RF dosimeter for independent SAR measurement in MRI scanners. Med Phys 2013;40:122303 (26 voluntarios, 3 T)",
  };
  const N = { manual: 1, esr: 2, rp: 3, qian: 4 };
  const cita = (k) => `<sup class="cita" title="${F[k]}">[${N[k]}]</sup>`;
  const num = (id) => { const v = parseFloat($(id).value.replace(",", ".")); return isFinite(v) && v > 0 ? v : null; };

  $("#pacTexto").innerHTML = `
    <h3>¿Qué es el SAR?</h3>
    <figure class="sar-fig">
      <canvas id="sarFig" width="720" height="840" role="img" aria-label="Silueta de una persona que toma color naranja mientras le llegan las ondas de radiofrecuencia"></canvas>
      <figcaption>
        <p><b>El pulso de RF deja un poco de calor.</b> Las ondas llegan al cuerpo, el tejido absorbe parte de la energía y se calienta.</p>
        <p class="mute"><b>Dibujo ilustrativo.</b> El color no mide el SAR ni la temperatura, no muestra qué zona se calienta más y no cambia con los datos que cargues.</p>
      </figcaption>
    </figure>
    <p>Es la potencia de radiofrecuencia que absorbe el cuerpo por cada kilo de peso, y se mide en W/kg. El tejido la convierte en calor; si supera la capacidad del paciente para regular su temperatura, la temperatura corporal sube. ${cita("manual")}</p>
    <p>Aumenta con el cuadrado del campo y del ángulo de los pulsos, con la cantidad de pulsos y de cortes. ${cita("rp")} Puede ser mayor en pacientes más grandes, ${cita("rp")} aunque las mediciones no siempre lo muestran. ${cita("qian")} Para bajarlo: menos ángulo, menos cortes, pausas entre secuencias de SAR alto, paciente con poca ropa y ventilación del equipo. ${cita("rp")}</p>
    <h3>Por qué el equipo pide el peso y la altura</h3>
    <p>Con el peso, la altura y la posición del paciente respecto de la bobina, el equipo calcula cuánto SAR va a recibir. Por eso es fundamental registrarlos bien: sin altura, peso, sexo, edad y posición, el examen no se puede iniciar. ${cita("manual")} Algunos equipos usan solo el peso y otros también la altura. ${cita("esr")}</p>
    <p class="mute">En este simulador el % de SAR no cambia con el peso: el equipo usa un modelo del cuerpo que el fabricante no publica, y no queremos inventar ese cálculo.</p>
    <h3>Límites (norma IEC 60601-2-33)</h3>
    <div class="tablaF"><table>
      <tr><th>Modo</th><th>Cuerpo entero</th><th>Cuerpo parcial</th><th>Cabeza</th></tr>
      <tr><td>Normal</td><td>2 W/kg</td><td>2 a 10 W/kg</td><td>3,2 W/kg</td></tr>
      <tr><td>Controlado de primer nivel</td><td>4 W/kg</td><td>4 a 10 W/kg</td><td>3,2 W/kg</td></tr>
    </table></div>
    <p>Son promedios de 6 minutos; en cualquier lapso de 10 segundos no se puede pasar el doble. El límite de cuerpo parcial depende de qué parte de la masa del paciente queda dentro de la bobina: un bebé en el isocentro queda entero adentro y su límite es el mínimo, 2 W/kg; un paciente alto con los pies en el isocentro tiene un límite cercano a 10 W/kg. Con la sala a más de 25 °C los límites bajan; se recomienda 21 °C. ${cita("manual")} El aumento de temperatura permitido es de 0,5 °C en modo normal y 1 °C en el de primer nivel. ${cita("esr")}</p>
    <h3>En pediatría</h3>
    <ul>
      <li>Los prematuros y los bebés enfermos regulan mal la temperatura: pueden tanto enfriarse como sobrecalentarse. ${cita("esr")}</li>
      <li>Los bebés suelen necesitar sedación y, por eso, control de la temperatura. A veces se puede evitar la sedación alimentándolos y envolviéndolos antes del estudio. Si el paciente está sedado, se prefieren sondas de temperatura de fibra óptica. ${cita("esr")}</li>
      <li>En los recién nacidos, el cálculo de SAR del equipo suele ser conservador, lo que da un margen de seguridad. ${cita("esr")}</li>
      <li>Los chicos más grandes, que entienden las indicaciones y pueden avisar si sienten calor, no necesitan precauciones muy distintas de las del adulto. ${cita("esr")}</li>
      <li>Como el cálculo del equipo depende del peso, hay que controlarlo antes de empezar. Si el peso que vino del RIS está mal, se corrige volviendo a registrar al paciente. ${cita("manual")}</li>
    </ul>
    <ol class="refs-pac">${Object.keys(N).map((k) => `<li>${F[k]}</li>`).join("")}</ol>`;

  /* Silueta ilustrativa (la misma de la escena 8 de animacion.html). No usa ningún valor del simulador.
     Se mueve solo mientras se ve; con «reducir movimiento» queda fija. */
  {
    const cv = $("#sarFig"), g = cv.getContext("2d"), CICLO = 8, FIJO = 4.2; // segundos
    const suave = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
    const dibujar = (seg) => {
      const t = seg % CICLO, k = suave(t / 3) * (1 - suave((t - 6.5) / 1.5)), calor = 0.9 * k;
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
      g.setTransform(2.4, 0, 0, 2.4, 360, 472);
      g.lineWidth = 3;
      for (let i = 0; i < 3; i++) { // ondas de RF que van hacia el cuerpo
        const r = (seg * 45 + i * 25) % 75;
        g.strokeStyle = `rgba(56,201,176,${(r / 75) * k})`;
        for (const a of [0, Math.PI]) { g.beginPath(); g.arc(0, -50, 148 - r, a - 0.6, a + 0.6); g.stroke(); }
      }
      g.shadowColor = `rgba(255,120,40,${calor})`; g.shadowBlur = 60 * k;
      g.fillStyle = `rgb(${227 + 28 * calor},${178 - 60 * calor},${148 - 80 * calor})`;
      g.beginPath(); g.arc(0, -150, 26, 0, 7); g.closePath();
      g.roundRect(-34, -118, 68, 120, 18);
      g.rect(-58, -110, 20, 100); g.rect(38, -110, 20, 100); g.rect(-30, 0, 24, 120); g.rect(6, 0, 24, 120);
      g.fill(); g.shadowBlur = 0;
    };
    const quieto = matchMedia("(prefers-reduced-motion: reduce)");
    let id = null, seg = FIJO, ult = 0, visible = false;
    const cuadro = (ahora) => { seg += Math.min(0.1, (ahora - ult) / 1000); ult = ahora; dibujar(seg); id = requestAnimationFrame(cuadro); };
    const revisar = () => {
      cancelAnimationFrame(id); id = null;
      if (visible && !quieto.matches) { ult = performance.now(); id = requestAnimationFrame(cuadro); } else dibujar(FIJO);
    };
    new IntersectionObserver((e) => { visible = e[e.length - 1].isIntersecting; revisar(); }).observe(cv);
    quieto.addEventListener("change", revisar);
    dibujar(FIJO);
  }

  const actualizar = () => {
    const p = num("#pacPeso"), a = num("#pacAlt"), ev = parseFloat($("#pacEdad").value.replace(",", ".")), e = isFinite(ev) && ev >= 0 ? ev : null;
    const falta = [!p && "peso", !a && "altura", e === null && "edad"].filter(Boolean);
    const est = $("#pacEstado");
    if (falta.length) {
      est.className = "note warn";
      est.innerHTML = `<b>Falta: ${falta.join(", ")}.</b> En el equipo real el examen no se puede iniciar sin esos datos (y sin el sexo y la posición). Acá el simulador sigue funcionando igual.`;
      $("#pacResumen").textContent = "(sin completar)";
    } else {
      const ped = e < 18;
      est.className = "note" + (ped ? " ped" : "");
      est.innerHTML = `Datos completos: ${RM.nf(1).format(p)} kg, ${RM.nf(0).format(a)} cm, ${RM.nf(0).format(e)} años.` +
        (ped ? " <b>Paciente pediátrico:</b> mirá abajo los cuidados de temperatura y sedación." : "");
      $("#pacResumen").textContent = `${RM.nf(1).format(p)} kg · ${RM.nf(0).format(a)} cm · ${RM.nf(0).format(e)} años`;
    }
  };
  ["#pacPeso", "#pacAlt", "#pacEdad"].forEach((id) => $(id).addEventListener("input", actualizar));
  actualizar();
})();
