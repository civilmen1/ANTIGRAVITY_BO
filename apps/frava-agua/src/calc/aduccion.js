const {
  MATERIALES, DIAMETROS_PVC, CLASES_PRESION, C_ANCLAJE_CONTINUO, viscosidad, velocidad,
  perdidaHW, perdidaDW, celeridad, tiempoCritico,
} = require('./tuberias');

const CITAS = {
  caudal: 'NB 689, 6.4.1, p. 45',
  velocidad: 'NB 689, Tabla 6.2, p. 47 y 6.4.6.2, p. 48',
  presion: 'NB 689, 6.4.8, pp. 48–49; Reglamento, 3.5.9, p. 150',
  piezo: 'Reglamento de la NB 689, 3.5.11, p. 151',
  recubrimiento: 'NB 689, 6.5.1, p. 49',
  pendiente: 'Reglamento de la NB 689, 3.5.7, p. 144, y NB 689, 9.5.13, p. 77',
  quiebres: 'Reglamento de válvulas, 2.4.5.3 (1), p. 329',
  desague: 'Para D ≤ 100 mm se conserva D. La igualdad a 100 mm es criterio del proyectista porque la NB 689, 6.5.2, p. 50 y el Reglamento, 5.2.3 (5), p. 169 no la definen.',
  valvulas: 'NB 689, 6.5.2, pp. 49–50; Reglamento, 5.2.2–5.2.3, pp. 167–169',
  camaras: 'NB 689, 6.4.8, pp. 48–49; Reglamento, 6.1.2, pp. 171–172',
  hw: 'Reglamento de la NB 689, 3.5.8.3 y Tabla 13, pp. 148–149',
  dw: 'Reglamento de la NB 689, 3.5.8.2 y Tablas 9 y 12, pp. 145–148',
  ariete: 'Reglamento de la NB 689, 3.6, p. 153',
  celeridad: 'Reglamento de la NB 689, Anexos D y E, pp. 194 y 200',
  combinacion: 'Práctica de diseño, criterio de la app',
};
const DIAMETRO_NOMINAL = 'diámetro interior = nominal; reemplazar por el interior del catálogo del fabricante';
const ESTIAJE = 'Cambio climático: el caudal de la fuente en estiaje debe ser ≥ Qmáx.d.';
const EPS = 1e-8;

function leerPerfil(texto) {
  return texto.split(/\r?\n/).flatMap((linea) => {
    const limpia = linea.trim();
    if (!limpia) return [];
    return [limpia.split(/\s*;\s*|\s+/).map((valor) =>
      /^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(valor) ? Number(valor.replace(',', '.')) : NaN)];
  });
}

function nodosDeTramo(perfil, desde, hasta, D, recubrimiento) {
  const nodos = [];
  for (let i = 1; i < perfil.length; i++) {
    const [x0, z0] = perfil[i - 1];
    const [x1, z1] = perfil[i];
    if (x1 <= desde || x0 >= hasta) continue;
    const inicio = Math.max(desde, x0);
    const fin = Math.min(hasta, x1);
    const agregar = (x) => {
      const terreno = z0 + (z1 - z0) * (x - x0) / (x1 - x0);
      nodos.push({ x, terreno, tubo: terreno - recubrimiento - D, D });
    };
    if (!nodos.length) agregar(inicio);
    agregar(fin);
  }
  return nodos;
}

function perfilHidraulico(entrada, tramos, limite) {
  const { perfil, inicial, llegada, residual, destino, recubrimiento } = entrada;
  const puntos = [];
  const camaras = [];
  const desniveles = [];
  let estatica = inicial;
  let piezo = inicial;
  const guardar = (nodo, extremo = false) => {
    puntos.push({ ...nodo, piezo, estatica, pDin: piezo - nodo.tubo, pEst: estatica - nodo.tubo, extremo });
  };
  for (const tramo of tramos) {
    const nodos = nodosDeTramo(perfil, tramo.desde, tramo.hasta, tramo.D, recubrimiento);
    let anterior = nodos[0];
    guardar(anterior, anterior.x === perfil[0][0]);
    for (const nodo of nodos.slice(1)) {
      while (estatica - nodo.tubo >= limite - EPS && nodo.tubo < anterior.tubo) {
        const cota = estatica - limite;
        const fraccion = (cota - anterior.tubo) / (nodo.tubo - anterior.tubo);
        const x = Math.abs(nodo.tubo - cota) < EPS ? nodo.x : anterior.x + fraccion * (nodo.x - anterior.x);
        if (fraccion < 0 || x <= anterior.x || camaras.length >= 10000) {
          return { puntos, camaras, error: 'La presión ya supera el límite al inicio de un tramo o la resolución del perfil impide ubicar las cámaras.' };
        }
        if (x >= perfil.at(-1)[0] - EPS) break;
        const camara = { x, cota };
        anterior = { ...nodo, x, tubo: cota, terreno: cota + recubrimiento + tramo.D };
        const previo = puntos.at(-1);
        piezo -= tramo.J * (x - previo.x);
        desniveles.push(piezo - cota);
        guardar(anterior, true);
        camaras.push(camara);
        estatica = cota;
        piezo = cota;
        guardar(anterior, true);
      }
      piezo -= tramo.J * (nodo.x - anterior.x);
      if (camaras.at(-1)?.x === nodo.x) continue;
      guardar(nodo, destino === 'tanque' && nodo.x === perfil.at(-1)[0]);
      anterior = nodo;
    }
  }
  const ultimo = puntos.at(-1);
  desniveles.push(ultimo.piezo - llegada - residual);
  return { puntos, camaras, margen: Math.min(...desniveles) };
}

function diametroDesague(D) {
  if (D <= 0.1) return { conserva: true, referencia: D, inferior: D };
  return { conserva: false, referencia: Math.max(D / 3, 0.075), inferior: Math.max(D / 4, 0.075) };
}

function valvulasDePerfil(puntos, entrada) {
  const valvulasAire = [];
  const purgas = [];
  const extremosLocales = new Set();
  const nodos = puntos.filter((p, i) => i === 0 || p.x > puntos[i - 1].x);
  for (let i = 1; i < nodos.length - 1; i++) {
    const p = nodos[i];
    if (nodos[i - 1].tubo === p.tubo) continue;
    let siguiente = i + 1;
    while (siguiente < nodos.length && nodos[siguiente].tubo === p.tubo) siguiente++;
    if (siguiente === nodos.length) break;
    const antes = nodos[i - 1].tubo;
    const despues = nodos[siguiente].tubo;
    const DN = p.D * 1000;
    if ((antes - p.tubo) * (despues - p.tubo) > 0) {
      extremosLocales.add(p.x);
      extremosLocales.add(nodos[siguiente - 1].x);
    }
    if (antes < p.tubo && despues < p.tubo) {
      const bajoNivelDinamico = nodos.slice(i, siguiente).every((n) => n.pDin - n.D >= 10);
      if (entrada.destino !== 'tanque' || entrada.llegada >= p.tubo || !bajoNivelDinamico) {
        valvulasAire.push({ x: p.x, cota: p.tubo, D: Math.max(p.D / 4, DN <= 100 ? 0.05 : 0.075) });
      }
    } else if (antes > p.tubo && despues > p.tubo) {
      purgas.push({ x: p.x, cota: p.tubo, D: diametroDesague(p.D).referencia });
    }
  }
  // Dentro de cada tramo la solera es paralela al terreno. Un cambio de
  // diámetro o una cámara interpolada no introduce una pendiente nueva.
  const { perfil } = entrada;
  const cotas = new Map(nodos.map(p => [p.x, p.tubo]));
  const quiebres = [];
  for (let i = 1; i < perfil.length - 1; i++) {
    const [x, z] = perfil[i];
    if (extremosLocales.has(x) || !cotas.has(x)) continue;
    const [x0, z0] = perfil[i - 1], [x1, z1] = perfil[i + 1];
    const antes = 100 * (z - z0) / (x - x0);
    const despues = 100 * (z1 - z) / (x1 - x);
    if (antes - despues > EPS && antes * despues >= 0)
      quiebres.push({ x, cota: cotas.get(x), antes, despues });
  }
  quiebres.sort((a, b) => (b.antes - b.despues) - (a.antes - a.despues));
  return { valvulasAire, purgas, quiebres: quiebres.slice(0, 3) };
}

function calcularAduccion(d = {}) {
  const {
    perfil, material = 'pvc', metodo = 'hw', temperatura = 15, destino = 'tanque',
    recubrimiento = 0.60, D, D2, L1, e, poblacion, estiaje, c = C_ANCLAJE_CONTINUO,
  } = d;
  const inicial = d.inicial ?? (Array.isArray(perfil) ? perfil[0]?.[1] : undefined);
  const llegada = d.llegada ?? (Array.isArray(perfil) ? perfil.at(-1)?.[1] : undefined);
  const residual = destino === 'tanque' ? 0 : d.residual ?? 2;
  const Q = d.Q ?? (destino === 'red' ? poblacion?.Qmaxh : poblacion?.Qmaxd);
  const Qmaxd = d.Qmaxd ?? poblacion?.Qmaxd ?? (destino === 'tanque' ? Q : undefined);
  const presionTrabajo = d.presionTrabajo ?? CLASES_PRESION.find(([id]) => id === String(d.clase ?? '9'))?.[1];
  const propiedades = Object.hasOwn(MATERIALES, material) ? MATERIALES[material] : undefined;
  const vMax = propiedades?.vMax ?? d.vMax;
  const E = d.E ?? propiedades?.E;
  const H = inicial - llegada - residual;
  const entrada = { ...d, perfil, material, metodo, temperatura, destino, recubrimiento, inicial, llegada, residual, Q, Qmaxd, presionTrabajo, E, c, H };
  const errores = [];
  const avisos = [];
  const notas = [ESTIAJE, ...(D == null || d.nominal ? [DIAMETRO_NOMINAL] : [])];
  const rechazo = { notas, ok: false, errores, avisos, entrada, D: null, tramos: [], puntos: [], camaras: [],
    valvulasAire: [], purgas: [], quiebres: [], celeridad: null, tiempoCritico: null, citas: CITAS };
  const positivo = (n) => Number.isFinite(n) && n > 0;
  if (!Array.isArray(perfil) || perfil.length < 2 || perfil.length > 200 || perfil.some((p, i) =>
    !Array.isArray(p) || p.length !== 2 || !p.every(Number.isFinite) || (i > 0 && p[0] <= perfil[i - 1][0]))) {
    errores.push('Ingresa entre 2 y 200 puntos válidos, con progresivas estrictamente crecientes.');
  }
  if (!positivo(Q)) errores.push('El caudal Q debe ser mayor que 0.');
  if (!positivo(H) || !Number.isFinite(residual) || residual < 0) errores.push('La carga disponible debe ser positiva y la presión residual debe ser no negativa.');
  if (!propiedades || !['hw', 'dw'].includes(metodo)) errores.push('Selecciona un material y un método de cálculo válidos.');
  if (!['tanque', 'red'].includes(destino)) errores.push('Selecciona tanque o red como destino.');
  if (!positivo(presionTrabajo)) errores.push('Ingresa una presión de trabajo positiva.');
  if (!positivo(vMax)) errores.push(`Ingresa la velocidad máxima del fabricante cuando la tabla no la indique. ${CITAS.velocidad}.`);
  if (![0.60, 1].includes(recubrimiento)) errores.push(`Selecciona un recubrimiento de 0,60 o 1,00 m. ${CITAS.recubrimiento}.`);
  const nu = viscosidad(temperatura);
  if (metodo === 'dw' && !positivo(nu)) errores.push(`Ingresa una temperatura entre 0 y 20 °C. ${CITAS.dw}.`);
  if (D != null && !positivo(D)) errores.push('El diámetro interior debe ser positivo.');
  if ([e, d.E, d.Qmaxd].some((n) => n != null && !positivo(n)) || !positivo(c)) errores.push('Espesor, módulo, factor de anclaje y Qmáx.d deben ser positivos cuando se indiquen.');
  if (estiaje != null && (!Number.isFinite(estiaje) || estiaje < 0)) errores.push('El caudal en estiaje debe ser no negativo.');
  if (errores.length) return rechazo;
  const desde = perfil[0][0];
  const hasta = perfil.at(-1)[0];
  const L = hasta - desde;
  if (!positivo(L) || (D2 != null && (!positivo(D2) || D == null || !positivo(L1) || L1 >= L || desde + L1 <= desde || desde + L1 >= hasta))) {
    errores.push('Para dos diámetros, ingresa ambos diámetros y una longitud del primero estrictamente entre 0 y la longitud total.');
    return rechazo;
  }
  const limite = 0.8 * presionTrabajo;
  const qSI = Q / 1000;

  const tramo = (diametro, a = desde, b = hasta) => {
    const v = velocidad(qSI, diametro);
    const J = metodo === 'hw' ? perdidaHW({ Q: qSI, D: diametro, C: propiedades.C, L: 1 })
      : perdidaDW({ Q: qSI, D: diametro, k: propiedades.k_mm / 1000, L: 1, nu }).hf;
    return { desde: a, hasta: b, D: diametro, material, hf: J * (b - a), v, J };
  };

  function evaluar(tramos) {
    const calculo = perfilHidraulico(entrada, tramos, limite);
    const { puntos, margen, error } = calculo;
    const interiores = puntos.filter((p) => !p.extremo);
    const verificaciones = [
      { criterio: 'Carga disponible hasta cada cámara y la llegada', ok: !error && margen >= -EPS && tramos.every((t) => Number.isFinite(t.hf)), cita: CITAS[metodo] },
      { criterio: 'Presión dinámica ≥ 2 m.c.a.', ok: interiores.every((p) => p.pDin >= 2 - EPS), cita: CITAS.presion },
      { criterio: 'Piezométrica ≥ 2 m sobre la clave y ≥ 1 m sobre terreno', ok: interiores.every((p) => p.pDin - p.D >= 2 - EPS && p.piezo - p.terreno >= 1 - EPS), cita: CITAS.piezo },
      { criterio: 'Velocidad entre 0,30 m/s y la máxima del material', ok: tramos.every((t) => t.v >= 0.30 - EPS && t.v <= vMax + EPS), cita: CITAS.velocidad },
      { criterio: 'Estática ≤ 80 % de la presión de trabajo', ok: !error && puntos.every((p) => p.pEst <= limite + EPS), cita: CITAS.presion },
    ];
    const fallos = verificaciones.filter((v) => !v.ok);
    // Desempata por el mayor incumplimiento relativo entre los criterios.
    const deficit = Math.max(0, -(margen ?? Infinity) / H,
      ...tramos.map((t) => Math.max(1 - t.v / 0.30, t.v / vMax - 1)),
      ...interiores.map((p) => Math.max(1 - (p.pDin - p.D) / 2, 1 - (p.piezo - p.terreno))),
      ...puntos.map((p) => p.pEst / limite - 1));
    return { ...calculo, tramos, verificaciones, fallos, deficit, valido: !error && !fallos.length };
  }

  const catalogo = D == null ? DIAMETROS_PVC.map(([, mm]) => evaluar([tramo(mm / 1000)])) : [];
  const cambio = desde + L1;
  const elegido = D == null ? catalogo.find((opcion) => opcion.valido) : evaluar(D2 == null
    ? [tramo(D)] : [tramo(D, desde, cambio), tramo(D2, cambio, hasta)]);

  let combinacion = null;
  for (let i = 1; i < catalogo.length && !combinacion; i++) {
    const [menor] = catalogo[i - 1].tramos;
    const [mayor] = catalogo[i].tramos;
    const longitudMenor = (H - mayor.J * L) / (menor.J - mayor.J);
    if (!(longitudMenor > 0 && longitudMenor < L)) continue;
    for (const [a, b, longitud] of [[menor, mayor, longitudMenor], [mayor, menor, L - longitudMenor]]) {
      const x = desde + longitud;
      if (x <= desde || x >= hasta) continue;
      const alternativa = evaluar([tramo(a.D, desde, x), tramo(b.D, x, hasta)]);
      if (alternativa.valido) {
        combinacion = { tramos: alternativa.tramos, cita: CITAS.combinacion };
        break;
      }
    }
  }

  if (!elegido) {
    const cercano = catalogo.reduce((a, b) => {
      const diferencia = b.fallos.length - a.fallos.length;
      return (diferencia || b.deficit - a.deficit) < 0 ? b : a;
    });
    errores.push(`Ningún diámetro del catálogo cumple. Más cercano: ${cercano.tramos[0].D * 1000} mm. Verificar: ${cercano.fallos.map((v) => `${v.criterio} (${v.cita})`).join('; ')}.`);
    return { ...rechazo, combinacion };
  }
  const { puntos, camaras, tramos, verificaciones, fallos, error } = elegido;
  if (error) errores.push(error);
  if (!verificaciones[0].ok || puntos.some((p) => !p.extremo && p.piezo < p.terreno - EPS)) {
    errores.push(`La piezométrica corta el terreno en un punto interior o falta carga en una cámara o en la llegada. ${CITAS.piezo}.`);
  }
  avisos.push(...fallos.map((v) => `${v.criterio}. ${v.cita}.`));
  const pendiente = perfil.slice(1).every(([x, terreno], i) =>
    Math.abs(terreno - perfil[i][1]) / (x - perfil[i][0]) >= 0.0004);
  verificaciones.push({ criterio: 'Pendiente mínima de 0,04 %', ok: pendiente, cita: CITAS.pendiente });
  if (!pendiente) avisos.push(`Pendiente menor de 0,04 %. ${CITAS.pendiente}.`);
  if (tramos.some((t) => t.v > 1.50)) avisos.push(`Velocidad mayor de 1,50 m/s. ${CITAS.velocidad}.`);
  const motivos = [
    L < 20 * (inicial - llegada) && 'L < 20 × carga',
    tramos.some((t) => t.v > 1) && 'v > 1,00 m/s',
    puntos.some((p) => Math.max(p.pEst, p.pDin) > 2 * presionTrabajo / 3) && 'presión > 2/3 de la admisible',
  ].filter(Boolean);
  if (motivos.length) avisos.push(`Se requiere estudio detallado de golpe de ariete (${motivos.join(', ')}). ${CITAS.ariete}.`);
  if (estiaje != null && Qmaxd == null) avisos.push('Ingresa Qmáx.d para verificar la oferta en estiaje.');
  if (estiaje != null && Qmaxd != null) {
    const ok = estiaje >= Qmaxd;
    verificaciones.push({ criterio: 'Oferta en estiaje ≥ Qmáx.d', ok, cita: CITAS.caudal });
    if (!ok) avisos.push(`El caudal de estiaje es menor que Qmáx.d. ${CITAS.caudal}.`);
  }

  const ariete = e != null && positivo(E) ? tramos.map((t) => {
    const a = celeridad({ D: t.D, e, E, c });
    return { desde: t.desde, hasta: t.hasta, D: t.D, celeridad: a, tiempoCritico: tiempoCritico(t.hasta - t.desde, a) };
  }) : [];
  if (e != null && !positivo(E)) avisos.push(`Ingresa el módulo de elasticidad del fabricante. ${CITAS.celeridad}.`);
  const Tr = ariete.length ? ariete.reduce((suma, t) => suma + t.tiempoCritico, 0) : null;
  const accesorios = valvulasDePerfil(puntos, entrada);
  if (accesorios.quiebres.length) {
    const progresivas = accesorios.quiebres.map(p => p.x.toFixed(2) + ' m').join(', ');
    avisos.push(`Revisar los cambios de pendiente en las progresivas ${progresivas}. El proyectista debe determinar cuáles son importantes y requieren ventosa. ${CITAS.quiebres}.`);
  }
  return {
    ...rechazo, ok: !errores.length, D: tramos[0].D, tramos, puntos, camaras, combinacion,
    ...accesorios, verificaciones, ariete, celeridad: Tr ? 2 * L / Tr : null, tiempoCritico: Tr,
  };
}

module.exports = { calcularAduccion, diametroDesague, leerPerfil, CITAS, DIAMETRO_NOMINAL, ESTIAJE };
