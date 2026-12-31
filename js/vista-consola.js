/* vista-consola.js — pestaña 7: Consola (pedido de Roman, 12/12/2026).
   Reproduce las tarjetas de parámetros de la consola del equipo del servicio con los valores de tres protocolos: t1_tse_sag de cerebro,
   t2_tse_sag y t2_tse_tra de columna lumbar (30/12/2026; el axial sale de la exportación del equipo), que se eligen arriba (fotos en fotos-consola\). Al tocar un parámetro se explica para qué sirve (los dos modos) y qué se gana y qué se pierde (solo Avanzado).
   Desde el 30/12/2026 (paso 45) los parámetros de la tabla EDIT se pueden cambiar y se recalculan tiempo, vóxel y SNR relativa al protocolo
   original (misma cuenta que RM.calcP, pestaña 2, con los valores de la consola). Los demás son solo para mirar. No toca RM.P ni RM.C.
   Los textos y las referencias son los de CONSOLA.md, aprobados por Roman: si se cambia uno acá, cambiarlo también ahí.
   [G x] = Guía de referencia syngo MR XA80, sección x; [M x] = Manual del operador "Examen y revisión de RM", sección x
   (solo se tomaron las definiciones; los textos son propios). "Física de la secuencia" = relación de definición, sin cita. */
"use strict";
(() => {
  const { $, nf } = RM;

  const REF = {
    G: "Guía de referencia de RM, syngo MR XA80 (n.º de impresión MR-03007X.622.28.02.04), Anexo, cap. 4 «Parámetros de medición». Solo se tomaron las definiciones; los textos son propios.",
    M: "Examen y revisión de RM, Manual del operador, syngo MR XA80 (n.º de impresión MR-05061X.630.28.02.04). Solo se tomaron las definiciones; los textos son propios.",
    1: "Griswold MA y col. Generalized autocalibrating partially parallel acquisitions (GRAPPA). Magn Reson Med 2002;47:1202-1210.",
    2: "Feinberg DA y col. Halving MR imaging time by conjugation: demonstration at 3.5 kG. Radiology 1986;161:527-531.",
    3: "Wolff SD, Balaban RS. Magnetization transfer contrast (MTC) and tissue water proton relaxation in vivo. Magn Reson Med 1989;10:135-144.",
    4: "Haacke EM, Lenz GW. Improving MR image quality in the presence of motion by using rephasing gradients. AJR 1987;148:1251-1258.",
    5: "Doran SJ y col. A complete distortion correction for MR images: I. Gradient warp correction. Phys Med Biol 2005;50:1343-1361.",
    6: "Shetty AS y col. Low-field-strength body MRI: challenges and opportunities at 0.55 T. Radiographics 2023;43:e230073.",
    7: "Schlicht F y col. Advanced deep learning-based image reconstruction in lumbar spine MRI at 0.55 T. Eur J Radiol Open 2024;12:100567.",
    8: "Song HK y col. Multislice double inversion pulse sequence for efficient black-blood MRI. Magn Reson Med 2002;47:616-620.",
  };

  // Cada parámetro: n = nombre, para = para qué sirve (los dos modos), gana = gano y pierdo (Avanzado)
  const P = {
    tiempo: { n: "Tiempo de la serie (reloj)", para: "El tiempo total que va a durar la serie con los parámetros actuales; cambia con cada parámetro que tocás. [M 2.15.1.4]" },
    bobsel: { n: "Selección de bobinas (Auto.)", para: "El modo de selección de bobinas: en automático el equipo elige los elementos según la zona. [M 2.15.1.4]" },
    acel: { n: "Factor de aceleración (velocímetro)", para: "El factor de aceleración de la imagen en paralelo: GRAPPA 2 en este protocolo. [M 2.15.1.4]", gana: "Ver «Modo de aceleración» en la pestaña Resolución › Aceleración." },
    voxel: { n: "Vóxel", para: "El tamaño del píxel de la imagen × el grosor de corte. Con la interpolación activada es el píxel interpolado: el vóxel que se mide es más grande y está abajo, en «Vóxel medido». (Calculado con los valores del protocolo; el manual lo describe como el adquirido.) [M 2.15.1.4]", gana: "Un vóxel medido más chico = más detalle pero menos señal. Interpolar achica el píxel que se ve, pero no agrega detalle real. (Física de la secuencia.)" },
    snr: { n: "SNR relativa", para: "La relación señal-ruido relativa. Sirve para comparar: si al cambiar un parámetro el número baja, la imagen va a tener más ruido; si sube, menos. [M 2.15.1.4]" },

    grupo: { n: "Grupo de cortes", para: "Un protocolo puede tener varios paquetes de cortes (por ejemplo, dos bloques con distinta angulación). Elegís cuál estás mirando, y con + y − agregás o sacás grupos. [G 4.14.1]", gana: "Cada grupo nuevo suma cortes y, en general, tiempo." },
    cortes: { n: "Cortes", para: "Cuántos cortes tiene el grupo; junto con el grosor y la distancia define cuánto cubrís. [G 4.14.2]", gana: "Más cortes = más cobertura. En un spin eco multicorte los cortes entran dentro del TR: si pedís más de los que entran, el equipo sube el TR solo (y eso cambia el contraste y el tiempo). [G 4.14.2]" },
    dist: { n: "Factor de distancia", para: "El espacio vacío entre un corte y el siguiente, en % del grosor. 100 % = el hueco es igual al grosor. [G 4.14.3]", gana: "Con hueco, el pulso de un corte molesta menos a los vecinos (interferencia entre cortes o cross-talk), porque el perfil del corte no es un rectángulo perfecto; pero lo que cae en el hueco no se ve. Sin hueco no perdés anatomía, pero los cortes vecinos se saturan un poco entre sí y baja la señal. [G 4.14.188] (Física de la secuencia.)" },
    pos: { n: "Posición", para: "Dónde está el centro del grupo de cortes, en milímetros desde el centro del imán. [G 4.14.5]", gana: "No cambia la imagen en sí. Lejos del centro del imán (isocentro) el campo y los gradientes son menos parejos y aparecen más distorsiones en los bordes (ver «Corrección de distorsión»). [5]" },
    orient: { n: "Orientación", para: "El plano del corte (sagital, coronal o transversal) y cuánto se inclinó hacia los otros planos. «S > C −9,6 > T −0,6» = sagital inclinado 9,6° hacia coronal y 0,6° hacia transversal. [G 4.14.6]", gana: "Inclinar sirve para seguir la anatomía (por ejemplo, la línea bicomisural). No cambia la SNR ni el tiempo." },
    fase: { n: "Dir. codificación fase", para: "En qué dirección va la fase (A >> P, D >> I, etc.); la otra dirección es la de lectura (frecuencia). [G 4.14.7]", gana: "El aliasing (envolvimiento) y los fantasmas por movimiento o pulsación aparecen siempre en la dirección de fase. Girándola, los mandás a un lugar donde no tapen lo que buscás. Conviene poner la fase en la dirección más corta del cuerpo: así hace falta menos sobremuestreo. [G 4.14.7] (Física de la secuencia.)" },
    sobrem: { n: "Sobrem. en fase (sobremuestreo en fase)", para: "Agranda la zona que se codifica en fase a los dos lados del FOV, sin mostrar esa parte. Evita que lo que queda afuera del FOV aparezca doblado del otro lado (aliasing). [G 4.14.8]", gana: "Saca el aliasing y mejora un poco la SNR (son más líneas medidas), pero alarga el tiempo en la misma proporción. En lectura el sobremuestreo es automático y no cuesta tiempo. [G 4.14.8]" },
    fov: { n: "FOV lectura / FOV fase", para: "El tamaño de la zona que se ve, en milímetros (lectura) y en % de eso (fase). FOV fase menor a 100 % = FOV rectangular. [G 4.14.13]", gana: "Con la misma matriz, más FOV = píxel más grande = más señal y menos detalle. FOV fase rectangular ahorra líneas de fase (menos tiempo) en zonas alargadas, pero si el cuerpo es más ancho que el FOV aparece aliasing. [G 4.14.13] (Física de la secuencia.)" },
    grosor: { n: "Grosor de corte", para: "El espesor de cada corte. [G 4.14.4]", gana: "Más grosor = más señal (el vóxel es más grande) pero menos detalle entre cortes y más volumen parcial (se mezclan estructuras finas con lo que las rodea). [G 4.14.4]" },
    tr: { n: "TR", para: "El tiempo entre dos excitaciones. Es uno de los dos parámetros que deciden la ponderación. [G 4.14.14]", gana: "TR corto = más T1 y menos tiempo, pero menos señal y menos cortes que entran en cada TR. TR largo = menos T1, más señal y más cortes posibles, pero más tiempo. (Física de la secuencia.)" },
    te: { n: "TE", para: "El tiempo entre la excitación y el eco que se mide (en TSE, el eco que cae en el centro del espacio k). Es el otro parámetro que decide la ponderación. [G 4.14.15]", gana: "TE corto = menos T2 y más señal. TE largo = más T2 (el líquido se destaca) pero menos señal en todo. (Física de la secuencia.)" },
    prom: { n: "Promedios", para: "Cuántas veces se repite la medición para promediarla (NEX). [G 4.14.16]", gana: "Más promedios = más SNR (con 4 promedios, el doble que con 1) y menos artefactos de movimiento, pero el tiempo se multiplica por la misma cantidad. [G 4.14.16] (Física de la secuencia.) A 0,55 T es una de las formas habituales de compensar la menor señal. [6]" },
    concat: { n: "Concatenaciones", para: "Reparte los cortes en varias tandas, cada una con su propio TR. Por ejemplo, con 3 concatenaciones, 21 cortes se miden en 3 tandas de 7. [G 4.14.17]", gana: "Permite muchos cortes con TR corto (imágenes T1) y menos interferencia entre cortes vecinos, porque los que se excitan seguidos quedan más separados. El tiempo se multiplica por el número de concatenaciones. [G 4.14.17]" },
    autoalign: { n: "AutoAlign", para: "El equipo ubica e inclina los cortes solo a partir de puntos anatómicos que detecta en el localizador (por ejemplo, «Cabeza > Base»). [G 4.14.18]", gana: "Planificación más rápida y repetible entre pacientes y controles. Igual hay que revisar que haya quedado bien antes de largar la serie." },
    bobinas: { n: "Bobinas", para: "Muestra qué elementos de bobina están recibiendo (por ejemplo, HE1-4 de la bobina de cabeza y NE1,2 de cuello). [G 4.14.80]", gana: "Cuanto más cerca de la zona estudiada estén los elementos activos, más señal. La aceleración en paralelo (GRAPPA) necesita al menos dos elementos. [G 4.14.53]" },

    mtc: { n: "MTC (contraste por transferencia de magnetización)", para: "Agrega un pulso de RF fuera de la frecuencia del agua que satura los protones ligados a macromoléculas; por intercambio, baja la señal del tejido que tiene muchas macromoléculas (sustancia blanca y gris) y casi no cambia la de la sangre. [3] [G 4.14.31]", gana: "Mejora el contraste entre vasos y cerebro (por ejemplo, en estudios vasculares). [G 4.14.31] A cambio, baja la señal del parénquima [3] y suma SAR por el pulso extra (física de la secuencia)." },
    prep: { n: "Preparación magn. (preparación de la magnetización)", para: "Agrega un pulso antes de cada medición para cambiar el contraste: inversión (IR, el FLAIR y el STIR son eso), doble inversión o saturación. «Ninguno» = sin pulso previo, como en estos dos protocolos. [G 4.14.23]", gana: "Con inversión podés anular un tejido eligiendo el TI (LCR en FLAIR, grasa en STIR), pero la secuencia se alarga y baja la señal en general. (Física de la secuencia.)" },
    flip: { n: "Flip angle (ángulo de refoco en un TSE)", para: "En un TSE es el ángulo de los pulsos de refoco del tren de ecos; 180° es el valor clásico. En un eco de gradiente es el ángulo de excitación. [G 4.14.22]", gana: "Bajar el refoco reduce mucho el SAR (el SAR sube con el cuadrado del ángulo) y deja usar más cortes o trenes más largos, pero cambia el contraste: aparecen ecos estimulados y la señal ya no es una caída T2 pura. (Física de la secuencia.) Se puede ver en la pestaña 1 del simulador (Avanzado)." },
    grasa: { n: "Contraste grasa-agua", para: "Elige si se suprime la grasa (o el agua) con un pulso que actúa solo en su frecuencia. «Estándar» = sin supresión. [G 4.14.28]", gana: "La saturación grasa deja ver el edema y lo que capta contraste sin la grasa brillante al lado; puede alargar el TR y el tiempo. [G 4.14.28] Si el campo no es parejo, la supresión queda despareja (física de la secuencia). A 0,55 T la grasa y el agua están más cerca en frecuencia y la saturación espectral es más difícil (ver pestaña 5, Saturación grasa)." },
    sangre: { n: "Sangr. osc. (sangre oscura)", para: "Un pulso de preparación que anula la señal de la sangre; está pensado para estudios cardíacos, para ver bien el músculo del corazón. [G 4.14.102] La forma habitual es la doble inversión. [8]", gana: "La sangre queda negra y no tapa la pared del vaso o del corazón. A cambio, la espera hasta que se anula la sangre alarga el estudio. [8]" },
    contrastes: { n: "Contrastes", para: "Cuántas imágenes con distinto TE se sacan en la misma medición (por ejemplo, DP y T2 juntas). Cada contraste necesita su TE. [G 4.14.162]", gana: "Dos ponderaciones por el tiempo de una; a cambio, entran menos cortes por TR." },
    magaj: { n: "Magn. ajustada", para: "Qué se hace con la magnetización que sobra al final de cada tren de ecos: nada; «Restaurar», que la devuelve al eje z y le da más señal al líquido en un T2 con TR corto; o «Suprimir», que la destruye para evitar artefactos de líquido. [G 4.14.27]", gana: "«Restaurar» permite T2 con TR más corto (menos tiempo) sin perder tanto el brillo del líquido. En un T1 se deja en «Ninguno» para no sumar señal de T2. [G 4.14.27]" },
    recon: { n: "Reconstrucción", para: "Qué tipo de imagen se arma: magnitud (la de siempre), fase, real o combinaciones. [G 4.14.37]", gana: "La fase sirve para flujo y para técnicas como SWI; la imagen real conserva el signo después de una inversión (distingue lo negativo de lo positivo). Para diagnóstico de rutina se usa magnitud. [G 4.14.37]" },
    dinmodo: { n: "Modo dinámico", para: "Elige el tipo de estudio dinámico (repetir la misma serie varias veces). «Estándar» = repetición común. [G 4.14.21]", gana: "Sin efecto si Mediciones = 1." },
    medic: { n: "Mediciones", para: "Cuántas veces se repite la serie completa, por ejemplo, para seguir la llegada del contraste en un dinámico. [G 4.14.35]", gana: "Cada medición agrega el tiempo de una serie entera. No promedia: da imágenes separadas en el tiempo (a diferencia de Promedios)." },
    series: { n: "Series múltiples", para: "Si hay varias mediciones, decide cómo se guardan: una serie por medición, por corte, por las dos cosas, o todo junto. [G 4.14.39]", gana: "Solo cambia el orden en el visor y el PACS, no la imagen." },

    resbase: { n: "Resolución base", para: "Cuántos píxeles tiene la imagen en la dirección de lectura (la matriz de frecuencia). [G 4.14.40]", gana: "Más matriz = píxel más chico y más detalle, pero menos señal por píxel. Subirla en lectura no alarga el tiempo; subirla en fase, sí. (Física de la secuencia.)" },
    resfase: { n: "Resolución en fase", para: "Cuántas líneas de fase se miden, en % de la resolución base. 80 % = se mide el 80 % de las líneas y el píxel queda rectangular. [G 4.14.41]", gana: "Menos % = menos líneas = menos tiempo y algo más de SNR, pero menos detalle en la dirección de fase. [G 4.14.41] (Física de la secuencia.)" },
    interp: { n: "Interpolación", para: "Duplica la matriz que se muestra (por ejemplo, de 256 a 512) sin medir más. [G 4.14.51]", gana: "La imagen se ve más suave y con píxeles más chicos en pantalla, pero no tiene más detalle real (no se midió nada nuevo). No cuesta tiempo de adquisición; ocupa el cuádruple de memoria. [G 4.14.51]" },
    acmodo: { n: "Modo de aceleración (GRAPPA)", para: "Imagen en paralelo: se saltean líneas de fase y las que faltan se recalculan con la información de los distintos elementos de la bobina. [1] [G 4.14.53]", gana: "Menos tiempo (o más resolución en el mismo tiempo), a costa de SNR [1]. Necesita al menos dos elementos de bobina [G 4.14.53]. Si el factor es demasiado alto para la bobina, aparecen artefactos de reconstrucción (física de la secuencia)." },
    acfact: { n: "Factor de aceleración PE", para: "Cada cuántas líneas de fase se mide una. Factor 2 = se mide una de cada dos. [G 4.14.54]", gana: "Factor 2 ≈ la mitad de las líneas (casi la mitad de tiempo, sin contar las de referencia), con menos SNR; cuanto más alto el factor, más SNR se pierde. No puede superar la cantidad de canales de recepción. [1] [G 4.14.54]" },
    acref: { n: "Líneas de referencia PE", para: "Cuántas líneas del centro del espacio k se miden completas para calibrar la reconstrucción GRAPPA. [1] [G 4.14.56]", gana: "Más líneas = reconstrucción más confiable (menos artefactos), pero cuestan tiempo. [1]" },
    acexp: { n: "Exploración de referencia", para: "Cómo se miden esas líneas de referencia: dentro de la misma secuencia («Integrado») o aparte, justo antes («TSE/Separado», «GRE/Separado»…). [G 4.14.59]", gana: "Integrado = más robusto si el paciente se mueve; separado = más rápido. El separado basado en TSE también ayuda con el movimiento y el aliasing en zonas grandes. [G 4.14.59]" },
    deep: { n: "Deep Resolve / ID Gain", para: "Reconstrucción con aprendizaje profundo (inteligencia artificial) que reduce el ruido y puede mejorar la nitidez percibida. [G 4.13.23]", gana: "A 0,55 T se usa, junto con más promedios, para compensar la menor SNR [6]. En columna lumbar a 0,55 T, una versión más nueva de esta reconstrucción permitió bajar el tiempo de 14:22 a 7:59 min frente a la versión anterior, y los radiólogos calificaron mejor la imagen [7]. Ojo: es un procesamiento, no una medición: no crea información que la adquisición no tenía. (Física de la secuencia.)" },
    fourier: { n: "Fourier parcial-Fase", para: "Se mide solo una parte de las líneas de fase (entre la mitad y 7/8) y el resto se completa aprovechando la simetría del espacio k. «Desc.» = apagado. [2] [G 4.14.42]", gana: "Menos tiempo con el mismo contraste y la misma resolución, pero menos SNR. [2] [G 4.14.42]" },
    rawf: { n: "Filtro datos no proc. (filtro de datos sin procesar)", para: "Atenúa las líneas de la periferia del espacio k antes de armar la imagen. Sirve para suavizar las oscilaciones de los bordes (artefacto de Gibbs). [G 4.4.3] [G 4.13.14]", gana: "Menos Gibbs, imagen más pareja; a cambio, se pierde nitidez y puede bajar el contraste. Conviene usarlo débil. [G 4.13.14] Se puede ver en la pestaña 4 del simulador (Gibbs, filtro de suavizado, Avanzado)." },
    elip: { n: "Filtro elíptico", para: "Usa solo la parte central (elíptica) del espacio k y descarta las esquinas. [G 4.4.3]", gana: "Las esquinas aportan poco y casi todo ruido: la imagen queda más limpia, con una pérdida mínima de detalle fino. (Física de la secuencia.)" },
    norm: { n: "Normalizar", para: "Corrige que la imagen sea más brillante cerca de la bobina y más oscura lejos. «Preexpl.» (normalizar preexploración) usa una medición de ajuste hecha antes. [G 4.14.61]", gana: "Brillo parejo en toda la imagen; a cambio, puede bajar el contraste y aumentar el ruido en las zonas lejanas a la bobina (se «levanta» la señal y el ruido juntos). [G 4.14.61]" },
    filimg: { n: "Filtro de imagen", para: "Filtros sobre la imagen ya armada para realzar bordes o suavizar. [G 4.4.3]", gana: "Realzar bordes da sensación de nitidez pero aumenta el ruido visible; suavizar lo baja pero borronea. No cambia lo medido. (Física de la secuencia.)" },
    distor: { n: "Corrección de distorsión", para: "Corrige la deformación en forma de almohadilla de los bordes de la imagen, que aparece con FOV grande o cortes lejos del centro del imán. Se debe a que los gradientes no son perfectamente lineales lejos del centro. [G 4.14.62] [5]", gana: "La anatomía queda en su lugar real (importa para medir y para comparar estudios). La versión 3D es más exacta pero tarda más en reconstruir; la 2D corrige cada corte por separado. [G 4.14.62] [5]" },

    multic: { n: "Modo multicorte", para: "Cómo se recorren los cortes. «Intercalado»: dentro de cada TR se excita una línea de cada corte, uno tras otro. «Secuencial»: un corte entero y después el siguiente. [G 4.14.63]", gana: "Intercalado aprovecha el tiempo muerto del TR para medir otros cortes: muchos cortes en el tiempo de uno, que es lo habitual en spin eco. Secuencial hace falta para algunas bandas de saturación. [G 4.14.63]" },
    serie: { n: "Serie", para: "El orden en que se excitan los cortes: ascendente, descendente o intercalado (1, 3, 5… y después 2, 4, 6…). [G 4.14.64]", gana: "Intercalado separa en el tiempo cortes vecinos y reduce la interferencia entre ellos. Las imágenes igual se muestran en orden. [G 4.14.64]" },
    inicial: { n: "Posición, orientación y rotación inicial", para: "La posición y orientación de partida del grupo de cortes antes del ajuste automático de AutoAlign. [G 4.5.2]", gana: "Normalmente no se tocan; AutoAlign parte de acá y ajusta según la anatomía." },

    nomseq: { n: "Nombre de la secuencia", para: "Qué secuencia base usa el protocolo (tse_rr y tseR_rr = turbo spin eco). No se cambia desde acá." },
    dim: { n: "Dimensión", para: "Medición 2D (por cortes) o 3D (por bloque). [G 4.14.164]", gana: "3D da cortes finos sin hueco y más SNR por la codificación del bloque entero, pero tarda más y es más sensible al movimiento; no todas las secuencias lo permiten. (Física de la secuencia.)" },
    bw: { n: "Ancho de banda", para: "La velocidad con que se lee la señal, en Hz por píxel. [G 4.14.170]", gana: "Ancho de banda alto = menos desplazamiento químico agua-grasa, menos distorsión por susceptibilidad y ecos más juntos, pero menos SNR. Bajo = más SNR, pero más desplazamiento químico y lectura más larga. [G 4.14.170] (Física de la secuencia.) Se puede ver en las pestañas 2 y 4 del simulador." },
    esp: { n: "Esp. entre ecos", para: "El tiempo entre dos ecos seguidos del tren (ESP). [G 4.14.174]", gana: "ESP corto = tren más compacto, menos borroneado en la dirección de fase. Para achicarlo hace falta subir el ancho de banda (lectura más corta). [G 4.14.174] Se puede ver en la pestaña 1 del simulador (Avanzado)." },
    pulso: { n: "Tipo pulsos RF", para: "La duración y la forma de los pulsos de RF: «Rápido» (corto), «Normal» (mejor perfil de corte) o «SAR bajo» (más largo). [G 4.14.188]", gana: "Rápido = secuencia más corta, pero perfil de corte peor e interferencia entre cortes (conviene con hueco entre cortes). SAR bajo = menos SAR, pero secuencia más lenta. [G 4.14.188]" },
    grad: { n: "Modo Gradiente", para: "Cuánto se exige a los gradientes (velocidad de subida e intensidad): «Rápido», «Normal» o «Susurro». [G 4.14.189]", gana: "Rápido = tiempos más cortos (TE y ESP mínimos menores), pero más ruido acústico; susurro = el menor ruido posible, a costa de rendimiento. [G 4.14.189] Los gradientes más rápidos también acercan al límite de estimulación nerviosa periférica (PNS). (Física de la secuencia.)" },
    flujo: { n: "Compensación del flujo", para: "Agrega gradientes que dejan en fase a los espines que se mueven a velocidad constante (sangre, LCR). «Lectura» = solo en esa dirección. [4] [G 4.14.171]", gana: "Menos pérdida de señal y menos fantasmas por flujo. A cambio, el TE mínimo y el ESP pueden alargarse un poco por los gradientes extra. [4] (Física de la secuencia.)" },
    turbo: { n: "Definir / Factor turbo", para: "El factor turbo es la cantidad de ecos de cada tren, es decir, cuántas líneas de fase se llenan por excitación (ETL). «Definir» elige si se fija el factor turbo o la cantidad de trenes. [G 4.14.182]", gana: "Más factor turbo = menos tiempo (se divide por el factor), pero más borroneado, más SAR por el tren y, en T1, se pierde contraste porque se meten ecos tardíos. Por eso los T1 usan trenes cortos (como el 4 del t1_tse_sag de cerebro). (Física de la secuencia.) Se puede ver en la pestaña 1 del simulador (ETL, Avanzado)." },
    trenes: { n: "Trenes de ecos por corte", para: "Cuántas excitaciones (trenes) hacen falta para completar un corte; sale de las líneas de fase a medir dividido el factor turbo. (Física de la secuencia.)", gana: "Es una consecuencia de otros parámetros: menos trenes = menos tiempo." },
    sar: { n: "Asistente del SAR", para: "Qué hace el equipo solo si la serie va a pasar el límite de SAR: bajar el ángulo, subir el TR, cambiar el tipo de pulso, o una combinación en el orden que elijas. «Desc.» = no toca nada y avisa. [G 4.14.200]", gana: "La serie se puede largar sin que tengas que corregir a mano, pero el equipo te cambia el contraste (ángulo, TR) o el tiempo sin que lo decidas vos: hay que revisar qué tocó. [G 4.14.200]" },
    retardo: { n: "Retardo permitido", para: "La espera máxima que el equipo puede agregar al final de la serie para que baje el SAR promedio. [G 4.14.172]", gana: "Evita tocar los parámetros, a cambio de un estudio más largo." },
  };

  // Campos: [clave, rótulo, valor, unidad, tipo] — tipo: n número, l lista, c casilla (valor true/false), t texto fijo
  const F = (p, r, v, u = "", t = "n") => ({ p, r, v, u, t });
  const RUT_IZQ = [F("grupo", "Grupo de cortes", "1", "", "l"), F("cortes", "Cortes", "21"), F("dist", "Factor de distancia", "30", "%"),
    F("pos", "Posición", "L3,1 A49,6 F49,3", "", "l"), F("orient", "Orientación", "S > C −9,6 > T −0,6", "", "l"),
    F("fase", "Dir. codificación fase", "A >> P", "", "l"), F("sobrem", "Sobrem. en fase", "200", "%")];
  const FOV3 = [F("fov", "FOV lectura", "240", "mm"), F("fov", "FOV fase", "100,0", "%"), F("grosor", "Grosor de corte", "5,0", "mm")];
  const TR = F("tr", "TR", "415,0", "ms"), TE = F("te", "TE", "11,00", "ms"), CONCAT = F("concat", "Concatenaciones", "3");
  const AA = F("autoalign", "AutoAlign", "Cabeza > Base", "", "l");

  const CEREBRO = [
    { k: "rutina", n: "Rutina", subs: [{ n: null, izq: RUT_IZQ,
      der: [...FOV3, TR, TE, F("prom", "Promedios", "1"), CONCAT, AA, F("bobinas", "Bobinas", "HE1-4;NE1,2", "", "t")] }] },
    { k: "contraste", n: "Contraste", subs: [
      { n: "Común", izq: [TR, TE, F("mtc", "MTC", false, "", "c"), F("prep", "Preparación magn.", "Ninguno", "", "l"), F("flip", "Flip angle 1", "180", "grad.")],
        der: [F("grasa", "Contraste grasa-agua", "Estándar", "", "l"), F("sangre", "Sangr. osc.", false, "", "c"), F("contrastes", "Contrastes", "1"),
          F("magaj", "Magn. ajustada", "Ninguno", "", "l"), F("recon", "Reconstrucción", "Magnitud", "", "l")] },
      { n: "Dinámico", izq: [F("dinmodo", "Modo dinámico", "Estándar", "", "l")], der: [F("medic", "Mediciones", "1"), F("series", "Series múltiples", "Cada medición", "", "l")] }] },
    { k: "resolucion", n: "Resolución", subs: [
      { n: "Común", izq: [...FOV3, F("resbase", "Resolución base", "240"), F("resfase", "Resolución en fase", "80", "%")], der: [F("interp", "Interpolación", true, "", "c")] },
      { n: "Aceleración", izq: [F("acmodo", "Modo de aceleración", "GRAPPA", "", "l"), F("acexp", "Exploración de referencia", "TSE/Separado", "", "l"),
        F("acfact", "Factor de aceleración PE", "2"), F("acref", "Líneas de referencia PE", "32")],
        der: [F("deep", "Deep Resolve / ID Gain", "Con.", "", "l"), F("fourier", "Fourier parcial-Fase", "Desc.", "", "l")] },
      { n: "Filtro", izq: [F("rawf", "Filtro datos no proc.", false, "", "c"), F("elip", "Filtro elíptico", false, "", "c"), F("distor", "Corrección de distorsión", "2D", "", "l")],
        der: [F("norm", "Normalizar", "Preexpl.", "", "l"), F("filimg", "Filtro de imagen", false, "", "c")] }] },
    { k: "geometria", n: "Geometría", subs: [
      { n: "Común", izq: RUT_IZQ, der: [...FOV3, TR, F("multic", "Modo multicorte", "Intercalado", "", "l"), F("serie", "Serie", "Intercalado", "", "l"), CONCAT] },
      { n: "AutoAlign", izq: [F("grupo", "Grupo de cortes", "1", "", "l"), RUT_IZQ[3], RUT_IZQ[4], RUT_IZQ[5], AA],
        der: [F("inicial", "Posición inicial", "R1,2 P14,3 H5,6", "", "l"), F("inicial", "R", "1,2", "mm"), F("inicial", "P", "14,3", "mm"), F("inicial", "H", "5,6", "mm"),
          F("inicial", "Orientación inicial", "Sagital", "", "l"), F("inicial", "Rotación inicial", "0,00", "grad.")] },
      { n: "Navegador", off: true }, { n: "Saturación", off: true }, { n: "Tim Planning Suite", off: true }] },
    { k: "sistema", n: "Sistema", off: true }, { k: "fisio", n: "Fisio", off: true }, { k: "enlinea", n: "En línea", off: true },
    { k: "secuencia", n: "Secuencia", subs: [
      { n: "Parte 1", izq: [F("nomseq", "Nombre de la secuencia", "tse_rr", "", "t"), F("dim", "Dimensión", "2D", "", "l"), F("pulso", "Tipo pulsos RF", "Rápido", "", "l"),
        F("grad", "Modo Gradiente", "Rápido", "", "l"), F("flujo", "Compensación del flujo", "Lectura", "", "l")],
        der: [F("bw", "Ancho de banda", "150", "Hz/Px"), F("esp", "Esp. entre ecos", "10,9", "ms"), F("turbo", "Definir", "Factor turbo", "", "l"),
          F("turbo", "Factor turbo", "4"), F("trenes", "Trenes de ecos por corte", "72")] },
      { n: "Parte 2", off: true },
      { n: "Asistente", izq: [F("sar", "Asistente del SAR", "Desc.", "", "l"), F("retardo", "Retardo permitido", "—", "s")], der: [] }] },
  ];

  // t2_tse_sag de columna lumbar: solo las tarjetas fotografiadas el 30/12/2026; el resto queda en gris
  const L_FOV = [F("fov", "FOV lectura", "300", "mm"), F("fov", "FOV fase", "100,0", "%"), F("grosor", "Grosor de corte", "4,0", "mm")];
  const L_TR = F("tr", "TR", "3930,0", "ms"), L_TE = F("te", "TE", "111,00", "ms");
  const LUMBAR = [
    { k: "rutina", n: "Rutina", subs: [{ n: null,
      izq: [F("grupo", "Grupo de cortes", "1", "", "l"), F("cortes", "Cortes", "15"), F("dist", "Factor de distancia", "20", "%"), F("pos", "Posición", "Isocentro", "", "l"),
        F("orient", "Orientación", "Sagital", "", "l"), F("fase", "Dir. codificación fase", "H >> F", "", "l"), F("sobrem", "Sobrem. en fase", "150", "%")],
      der: [...L_FOV, L_TR, L_TE, F("prom", "Promedios", "2"), F("concat", "Concatenaciones", "1"), F("autoalign", "AutoAlign", "Columna > Lumbar", "", "l")] }] },
    { k: "contraste", n: "Contraste", subs: [
      { n: "Común", izq: [L_TR, L_TE, F("mtc", "MTC", false, "", "c"), F("prep", "Preparación magn.", "Ninguno", "", "l"), F("flip", "Flip angle 1", "180", "grad.")],
        der: [F("grasa", "Contraste grasa-agua", "Estándar", "", "l"), F("sangre", "Sangr. osc.", false, "", "c"), F("contrastes", "Contrastes", "1"),
          F("magaj", "Magn. ajustada", "Restaurar", "", "l"), F("recon", "Reconstrucción", "Magnitud", "", "l")] },
      { n: "Dinámico", off: true }] },
    { k: "resolucion", n: "Resolución", subs: [
      { n: "Común", izq: [...L_FOV, F("resbase", "Resolución base", "320"), F("resfase", "Resolución en fase", "70", "%")], der: [F("interp", "Interpolación", true, "", "c")] },
      { n: "Aceleración", izq: [F("acmodo", "Modo de aceleración", "GRAPPA", "", "l"), F("acexp", "Exploración de referencia", "TSE/Separado", "", "l"),
        F("acfact", "Factor de aceleración PE", "2"), F("acref", "Líneas de referencia PE", "32")],
        der: [F("deep", "Deep Resolve / ID Gain", "Con.", "", "l"), F("fourier", "Fourier parcial-Fase", "Desc.", "", "l")] },
      { n: "Filtro", off: true }] },
    { k: "geometria", n: "Geometría", off: true }, { k: "sistema", n: "Sistema", off: true }, { k: "fisio", n: "Fisio", off: true }, { k: "enlinea", n: "En línea", off: true },
    { k: "secuencia", n: "Secuencia", subs: [
      { n: "Parte 1", izq: [F("nomseq", "Nombre de la secuencia", "tseR_rr", "", "t"), F("dim", "Dimensión", "2D", "", "l"), F("pulso", "Tipo pulsos RF", "Normal", "", "l"),
        F("grad", "Modo Gradiente", "Normal", "", "l"), F("flujo", "Compensación del flujo", "Lectura", "", "l")],
        der: [F("bw", "Ancho de banda", "120", "Hz/Px"), F("esp", "Esp. entre ecos", "13,8", "ms"), F("turbo", "Definir", "Factor turbo", "", "l"),
          F("turbo", "Factor turbo", "17"), F("trenes", "Trenes de ecos por corte", "17")] },
      { n: "Parte 2", off: true }, { n: "Asistente", off: true }] },
  ];
  // t2_tse_tra de columna lumbar: sale de la exportación del equipo (PROTOCOLOS.exar1), no de fotos. Solo se cargan los campos que se leen
  // en el archivo; la lista de los deducidos está en CONSOLA.md. Son 5 grupos (uno por disco) de 5 cortes.
  const A_FOV = [F("fov", "FOV lectura", "220", "mm"), F("fov", "FOV fase", "90,6", "%"), F("grosor", "Grosor de corte", "4,0", "mm")];
  const A_TR = F("tr", "TR", "3400,0", "ms"), A_TE = F("te", "TE", "104,00", "ms");
  const AXIAL = [
    { k: "rutina", n: "Rutina", subs: [{ n: null,
      izq: [F("grupo", "Grupo de cortes", "1 (de 5)", "", "l"), F("cortes", "Cortes", "5"), F("dist", "Factor de distancia", "10", "%"),
        F("orient", "Orientación", "T > C > S", "", "l"), F("fase", "Dir. codificación fase", "P >> A", "", "l"), F("sobrem", "Sobrem. en fase", "100", "%")],
      der: [...A_FOV, A_TR, A_TE, F("prom", "Promedios", "2"), F("concat", "Concatenaciones", "2"), F("autoalign", "AutoAlign", "Columna > Lumbar", "", "l")] }] },
    { ...LUMBAR[1], subs: [{ ...LUMBAR[1].subs[0], izq: [A_TR, A_TE, ...LUMBAR[1].subs[0].izq.slice(2)] }, LUMBAR[1].subs[1]] },   // Contraste: mismos códigos que el sagital
    { k: "resolucion", n: "Resolución", subs: [
      { n: "Común", izq: [...A_FOV, F("resbase", "Resolución base", "256"), F("resfase", "Resolución en fase", "70", "%")], der: [F("interp", "Interpolación", true, "", "c")] },
      { n: "Aceleración", izq: [F("acmodo", "Modo de aceleración", "GRAPPA", "", "l"), F("acexp", "Exploración de referencia", "Integrado", "", "l"),
        F("acfact", "Factor de aceleración PE", "2"), F("acref", "Líneas de referencia PE", "38")],
        der: [F("deep", "Deep Resolve / ID Gain", "Con.", "", "l"), F("fourier", "Fourier parcial-Fase", "Desc.", "", "l")] },
      { n: "Filtro", off: true }] },
    ...LUMBAR.slice(3, 7),
    { k: "secuencia", n: "Secuencia", subs: [
      { n: "Parte 1", izq: [F("nomseq", "Nombre de la secuencia", "tseR_rr", "", "t"), F("dim", "Dimensión", "2D", "", "l"), F("pulso", "Tipo pulsos RF", "Rápido", "", "l"),
        F("grad", "Modo Gradiente", "Rápido", "", "l")],
        der: [F("bw", "Ancho de banda", "120", "Hz/Px"), F("esp", "Esp. entre ecos", "13,0", "ms"), F("turbo", "Definir", "Factor turbo", "", "l"),
          F("turbo", "Factor turbo", "13"), F("trenes", "Trenes de ecos por corte", "14")] },
      { n: "Parte 2", off: true }, { n: "Asistente", off: true }] },
  ];
  const barra = (t, v) => [["tiempo", `⏱ ${t} min`], ["bobsel", "Auto."], ["acel", "◔ 2"], ["voxel", `${v} mm³`], ["snr", "SNR 1,00"]];
  const PROTOS = {
    cerebro: { n: "t1_tse_sag", zona: "cerebro", tarjetas: CEREBRO, barra: barra("1:36", "0,5 × 0,5 × 5,0") },
    lumbar: { n: "t2_tse_sag", zona: "columna lumbar", tarjetas: LUMBAR, barra: barra("2:22", "0,5 × 0,5 × 4,0") },
    axial: { n: "t2_tse_tra", zona: "columna lumbar", tarjetas: AXIAL, barra: barra("3:19", "0,4 × 0,4 × 4,0"), grupos: 5, integrado: true,
      nota: "Este protocolo sale de la exportación del equipo, no de fotos: faltan los campos que el archivo no permite leer con seguridad. El espacio entre ecos (13,0 ms) está deducido del TE." },
  };

  /* ---------- valores que se pueden cambiar ----------
     Rótulo del campo → clave, mínimo, máximo, paso y decimales. Los rangos son del simulador, no los del equipo. */
  const EDIT = {
    "Cortes": ["cortes", 1, 60, 1, 0], "Sobrem. en fase": ["os", 0, 300, 10, 0], "FOV lectura": ["fov", 100, 500, 10, 0], "FOV fase": ["ff", 50, 100, 5, 1],
    "Grosor de corte": ["th", 1, 10, 0.5, 1], "TR": ["tr", 100, 12000, 10, 1], "Promedios": ["nex", 1, 8, 1, 0], "Concatenaciones": ["conc", 1, 10, 1, 0],
    "Resolución base": ["base", 64, 512, 16, 0], "Resolución en fase": ["rf", 50, 100, 5, 0], "Interpolación": ["interp"],
    "Factor de aceleración PE": ["R", 1, 4, 1, 0], "Líneas de referencia PE": ["ref", 16, 64, 8, 0], "Ancho de banda": ["bw", 60, 600, 10, 0], "Factor turbo": ["etl", 1, 40, 1, 0],
  };
  const FIJOS = { "TE": "te", "Esp. entre ecos": "esp" };             // entran en los avisos, pero no se cambian
  const aNum = (s) => parseFloat(String(s).replace(",", "."));
  for (const p of Object.values(PROTOS)) {                             // valores originales, leídos de las tarjetas
    p.orig = { grupos: p.grupos || 1, integrado: !!p.integrado };      // grupos de cortes y referencia de GRAPPA dentro de la secuencia: no se cambian
    for (const t of p.tarjetas) for (const s of t.subs || []) for (const f of [...(s.izq || []), ...(s.der || [])]) {
      const k = EDIT[f.r] && f.t !== "l" ? EDIT[f.r][0] : FIJOS[f.r];
      if (k) p.orig[k] = f.t === "c" ? f.v : aNum(f.v);
    }
    p.val = { ...p.orig };
    p.consola = aNum(p.barra[0][1].match(/(\d+):/)[1]) * 60 + aNum(p.barra[0][1].match(/:(\d+)/)[1]);   // tiempo que muestra el equipo, en segundos
  }
  const T_PULSOS = 15;                                                 // ms por corte además del tren: ESTIMADO, el mismo de la pestaña 2 y del SAR

  function cuenta(v) {
    const lineas = v.base * v.ff / 100 * v.rf / 100 * (1 + v.os / 100);
    const medidas = v.R > 1 ? Math.max(0, lineas - v.ref) / v.R + v.ref : lineas;
    const trenes = Math.ceil(medidas / v.etl - 1e-9), tCorte = v.etl * v.esp + T_PULSOS;
    const dx = v.fov / v.base, dy = dx / (v.rf / 100), porConc = Math.ceil(v.cortes * v.grupos / v.conc), porTR = Math.floor(v.tr / tCorte + 1e-9);
    return { lineas, medidas, trenes, secs: v.tr * v.nex * v.conc * trenes / 1000, dx, dy, tCorte, porConc, porTR,
      trenesC: v.integrado ? trenes : Math.ceil(lineas / v.R / v.etl - 1e-9),   // como los muestra la consola: sin las líneas de referencia, si se miden aparte
      snr: dx * dy * v.th * Math.sqrt(lineas * v.nex / (v.bw * v.R)), grasa: RM.hzGrasa(0.55) / v.bw };
  }
  // Tiempo y SNR respecto del original: se parte del tiempo real de la consola y se escala con la cuenta
  function estado() {
    const p = PROTOS[proto], o = cuenta(p.orig), a = cuenta(p.val);
    return { p, o, a, v: p.val, secs: p.consola * a.secs / o.secs, snr: a.snr / o.snr, cambio: Object.keys(p.orig).some((k) => p.val[k] !== p.orig[k]) };
  }
  const reloj = (s) => { const n = Math.round(s); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`; };
  const n1 = (x) => nf(1).format(x), n2 = (x) => nf(2).format(x);
  const escribir = (k, x) => { const e = Object.values(EDIT).find((q) => q[0] === k); return x.toFixed(e[4]).replace(".", ","); };
  function poner(k, x) {                                               // guarda el valor dentro del rango
    const [, a, b, , d] = Object.values(EDIT).find((q) => q[0] === k), v = PROTOS[proto].val;
    if (!Number.isNaN(x)) v[k] = +Math.min(b, Math.max(a, x)).toFixed(d);
  }
  const mover = (k, s) => { const e = Object.values(EDIT).find((q) => q[0] === k); poner(k, PROTOS[proto].val[k] + s * e[3]); };

  let proto = "cerebro", tarj = "rutina", sub = 0, param = "tr";
  const fmt = (s) => s.replace(/\(([Ff]ísica de la secuencia[^)]*)\)/g, '<span class="g-fis">($1)</span>')
    .replace(/\[([GM]) ([\d.]+)\]/g, '<sup class="g-ref">[$1 $2]</sup>').replace(/\[(\d+)\]/g, '<sup class="g-ref">[$1]</sup>');
  const refsDe = (s) => {
    const r = [...new Set((s.match(/\[([GM]) [\d.]+\]/g) || []).map((x) => x[1]))];
    const n = [...new Set((s.match(/\[(\d+)\]/g) || []).map((x) => +x.slice(1, -1)))].sort((a, b) => a - b);
    return [...r.sort(), ...n];
  };
  const AYUDA = "Tocalo para ver para qué sirve este parámetro.";

  function campo(f) {
    let caja;
    const ed = f.t !== "l" && EDIT[f.r], { val, orig } = PROTOS[proto];
    if (ed) {
      const k = ed[0], cam = val[k] !== orig[k] ? " cs-cambiado" : "";
      const ctl = f.t === "c" ? `<button class="cs-check${val[k] ? " si" : ""}" data-chk="${k}" role="checkbox" aria-checked="${val[k]}" aria-label="${f.r}"></button>`
        : `<span class="cs-caja cs-n cs-ed"><input data-in="${k}" value="${escribir(k, val[k])}" inputmode="decimal" autocomplete="off" aria-label="${f.r}"><span class="cs-pasos"><button data-mas="${k}" tabindex="-1" data-ayuda="Sube este valor." aria-label="Subir ${f.r}"></button><button data-menos="${k}" tabindex="-1" data-ayuda="Baja este valor." aria-label="Bajar ${f.r}"></button></span></span>${f.u ? `<span class="cs-u">${f.u}</span>` : ""}`;
      return `<div class="cs-campo${cam}" data-p="${f.p}" aria-pressed="${f.p === param}"><span class="cs-rot">${f.r}</span><span class="cs-val">${ctl}</span></div>`;
    }
    if (f.p === "trenes") f = { ...f, v: cuenta(val).trenesC, t: "t" };  // es una consecuencia de los otros
    if (f.t === "c") caja = `<span class="cs-check${f.v ? " si" : ""}" aria-label="${f.v ? "activado" : "desactivado"}"></span>`;
    else caja = `<span class="cs-caja cs-${f.t}">${f.v}${f.t === "l" ? '<i class="cs-baja"></i>' : ""}</span>${f.u ? `<span class="cs-u">${f.u}</span>` : ""}`;
    return `<button class="cs-campo" data-p="${f.p}" data-ayuda="${AYUDA}" aria-pressed="${f.p === param}"><span class="cs-rot">${f.r}</span><span class="cs-val">${caja}</span></button>`;
  }

  function resultado(E) {
    const { a, o, v, secs, snr, cambio, p } = E, pct = (x) => (Math.abs(x - 1) < 0.005 ? "igual" : `${x > 1 ? "+" : "−"}${nf(0).format(Math.abs(x - 1) * 100)} %`);
    const clase = (x, sube) => (Math.abs(x - 1) < 0.005 ? "" : (x > 1) === sube ? " bien" : " mal");
    const caja = (t, val, dif, c) => `<div class="cs-res${c}"><span>${t}</span><b>${val}</b><i>${dif}</i></div>`;
    const vox = (q, th) => `${n2(q.dx)} × ${n2(q.dy)} × ${n1(th)} mm`, rv = a.dx * a.dy * v.th / (o.dx * o.dy * p.orig.th);
    const avisos = [];
    if (a.porConc > a.porTR) avisos.push(`<b>No entran los cortes.</b> Cada corte ocupa ≈ ${nf(0).format(a.tCorte)} ms (tren de ${v.etl} × ${n1(v.esp)} ms + ${T_PULSOS} ms estimados) y pedís ${a.porConc} por TR. El equipo no mide así: hace falta un TR de ${nf(0).format(Math.ceil(a.porConc * a.tCorte / 10) * 10)} ms o más, menos cortes${a.porTR ? ` o ${Math.ceil(v.cortes * v.grupos / a.porTR)} concatenaciones` : ""}.`);
    if (v.etl * v.esp < v.te - v.esp / 2) avisos.push(`<b>El TE queda fuera del tren.</b> Con factor turbo ${v.etl} el último eco llega a los ${nf(0).format(v.etl * v.esp)} ms y el TE pedido es de ${nf(0).format(v.te)} ms.`);
    if (1000 / v.bw > v.esp) avisos.push(`<b>La lectura no entra entre los pulsos.</b> A ${v.bw} Hz/píxel dura ${n1(1000 / v.bw)} ms y el espacio entre ecos es de ${n1(v.esp)} ms: el equipo lo tendría que alargar.`);
    if (v.R > 1 && a.lineas < v.ref * 2) avisos.push("<b>Pocas líneas de fase</b> para tantas líneas de referencia: acelerar casi no ahorra tiempo.");
    const notas = [];
    if (v.grupos > 1) notas.push(`Son ${v.grupos} grupos de ${v.cortes} cortes: ${v.grupos * v.cortes} en total, ${a.porConc} por TR.`);
    if (p.nota) notas.push(p.nota);
    if (v.tr !== p.orig.tr || v.etl !== p.orig.etl) notas.push("El TR y el factor turbo también cambian la señal y el contraste de cada tejido: esta SNR no lo tiene en cuenta. Miralo en la pestaña 1.");
    if (v.os < p.orig.os || v.fov < p.orig.fov || v.ff < p.orig.ff) notas.push(`En fase ahora se codifican ${nf(0).format(v.fov * v.ff / 100 * (1 + v.os / 100))} mm (antes ${nf(0).format(p.orig.fov * p.orig.ff / 100 * (1 + p.orig.os / 100))}): si el cuerpo se extiende más que eso, puede aparecer aliasing.`);
    if (v.R > p.orig.R) notas.push("Acelerar más baja la SNR más de lo que muestra la cuenta: el factor g de la bobina no se simula.");
    $("#csResultado").innerHTML = `<div class="cs-ress">${caja("Tiempo", reloj(secs), cambio ? `${pct(secs / p.consola)} · era ${reloj(p.consola)}` : "original", clase(secs / p.consola, false))}
      ${caja("SNR relativa", n2(snr), cambio ? `${pct(snr)} · era 1,00` : "original", clase(snr, true))}
      ${caja("Vóxel medido", vox(a, v.th), cambio && Math.abs(rv - 1) >= 0.005 ? `volumen ${pct(rv)}` : v.interp ? "sin la interpolación" : "original", "")}
      <div class="avz">${caja("Corrimiento de la grasa", `${n2(a.grasa)} píxeles`, `a 0,55 T con ${v.bw} Hz/píxel`, "")}</div></div>
      ${avisos.map((x) => `<p class="cs-aviso">${x}</p>`).join("")}${notas.map((x) => `<p class="cs-nota">${x}</p>`).join("")}
      <p class="cs-nota avz">Tiempo = TR × promedios × concatenaciones × trenes. Líneas de fase: ${nf(0).format(a.lineas)}${v.R > 1 ? `; con GRAPPA × ${v.R} se miden ${nf(0).format(a.medidas)}, contando las ${v.ref} de referencia` : ""} → ${a.trenes} trenes en total. Se parte del tiempo real de la consola.</p>`;
    $("#csVolver").disabled = !cambio;
  }

  function pintar() {
    const { tarjetas: TARJETAS } = PROTOS[proto], E = estado();
    const it = E.v.interp ? 2 : 1, px = n1(E.v.fov / E.v.base / it);    // la barra del equipo muestra el píxel ya interpolado
    const BARRA = [["tiempo", `⏱ ${reloj(E.secs)} min`], ["bobsel", "Auto."], ["acel", `◔ ${E.v.R}`], ["voxel", `${px} × ${px} × ${n1(E.v.th)} mm³`], ["snr", `SNR ${n2(E.snr)}`]];
    const foco = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset : {};
    const volver = foco.in ? `[data-in="${foco.in}"]` : foco.chk ? `[data-chk="${foco.chk}"]` : null;
    const T = TARJETAS.find((t) => t.k === tarj), S = T.subs[sub];
    $("#csProto").innerHTML = Object.entries(PROTOS).map(([k, p]) => `<button data-pr="${k}" data-ayuda="Muestra los valores de este protocolo del servicio." aria-pressed="${k === proto}">${p.n} <span class="mute">· ${p.zona}</span></button>`).join("");
    $("#csTabs").innerHTML = TARJETAS.map((t) => `<button data-t="${t.k}"${t.off ? ' disabled title="No se cargó de este protocolo"' : ""} aria-pressed="${t.k === tarj}">${t.n}</button>`).join("");
    $("#csSubs").innerHTML = T.subs.length > 1 ? T.subs.map((s, i) => `<button data-s="${i}"${s.off ? ' disabled title="No se cargó de este protocolo"' : ""} aria-pressed="${i === sub}">${s.n}</button>`).join("") : "";
    $("#csSubs").hidden = T.subs.length < 2;
    $("#csBarra").innerHTML = BARRA.map(([p, t]) => `<button class="cs-info" data-p="${p}" data-ayuda="${AYUDA}" aria-pressed="${p === param}">${t}</button>`).join("");
    $("#csCampos").innerHTML = `<div class="cs-col">${S.izq.map(campo).join("")}</div><div class="cs-col">${S.der.map(campo).join("")}</div>`;
    resultado(E);
    if (volver) { const q = $("#csCampos").querySelector(volver); if (q) q.focus(); }
    ficha();
  }

  function ficha() {
    document.querySelectorAll("#v-consola [data-p]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.p === param));
    const x = P[param], avz = RM.modo !== "principiante";
    const refs = refsDe(x.para + (avz && x.gana ? x.gana : ""));
    $("#csFicha").innerHTML = `<h2>${x.n}</h2>
      <div class="g-fila"><b>Para qué sirve:</b> ${fmt(x.para)}</div>
      ${x.gana ? `<div class="g-fila avz"><b>Gano y pierdo:</b> ${fmt(x.gana)}</div>` : ""}
      ${refs.length ? `<details class="g-refs"><summary>Referencias de esta ficha</summary><ul>${refs.map((n) => `<li><b>[${n}]</b> ${REF[n]}</li>`).join("")}</ul></details>` : ""}`;
  }

  const tocado = (e) => {
    const t = e.target.closest("button, .cs-campo"); if (!t || t.disabled) return;
    const c = t.closest(".cs-campo"); if (c) param = c.dataset.p;
    if (t.dataset.mas || t.dataset.menos) { mover(t.dataset.mas || t.dataset.menos, t.dataset.mas ? 1 : -1); pintar(); }
    else if (t.dataset.chk) { const v = PROTOS[proto].val; v[t.dataset.chk] = !v[t.dataset.chk]; pintar(); }
    else if (t.dataset.pr) {               // cambia de protocolo y se queda en la misma tarjeta, si ese protocolo la tiene
      proto = t.dataset.pr;
      const T = PROTOS[proto].tarjetas.find((x) => x.k === tarj);
      if (T.off) { tarj = "rutina"; sub = 0; } else if (T.subs[sub].off) sub = 0;
      pintar();
    }
    else if (t.dataset.t) { tarj = t.dataset.t; sub = 0; pintar(); }
    else if (t.dataset.s) { sub = +t.dataset.s; pintar(); }
    else if (t.dataset.p) { param = t.dataset.p; ficha(); }
  };
  const cons = $("#csConsola");
  cons.onclick = tocado;
  cons.addEventListener("focusin", (e) => { if (e.target.dataset.in) { param = e.target.closest(".cs-campo").dataset.p; ficha(); } });
  cons.addEventListener("change", (e) => { if (e.target.dataset.in) { poner(e.target.dataset.in, aNum(e.target.value)); if (apretado) pendiente = true; else setTimeout(pintar); } });
  // Si el cambio llega porque se apretó otro botón, se redibuja recién al soltar: si no, ese clic se perdería
  let apretado = false, pendiente = false;
  document.addEventListener("pointerdown", () => { apretado = true; }, true);
  for (const ev of ["pointerup", "pointercancel"]) document.addEventListener(ev, () => { apretado = false; if (pendiente) { pendiente = false; setTimeout(pintar, 50); } }, true);
  cons.addEventListener("keydown", (e) => {
    const k = e.target.dataset.in; if (!k) return;
    if (e.key === "Enter") e.target.dispatchEvent(new Event("change", { bubbles: true }));
    else if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); poner(k, aNum(e.target.value)); mover(k, e.key === "ArrowUp" ? 1 : -1); e.target.value = escribir(k, PROTOS[proto].val[k]); pintar(); }   // se escribe antes de redibujar: si no, el navegador avisa el valor viejo
  });
  $("#csVolver").onclick = () => { const p = PROTOS[proto]; p.val = { ...p.orig }; pintar(); };

  RM.vistas.consola = { mostrar: pintar, modo: pintar };
  RM.consola = { P, PROTOS, cuenta, estado };
})();
