const { DIAMETROS_PVC, MATERIALES, perdidaHW, velocidad } = require('./tuberias');
const { positivo } = require('./tanque');

const citas = {
  demanda: 'NB 689, 9.5.1 y 9.5.8',
  presion: 'NB 689, 9.5.5 y Reglamento 2.9',
  velocidad: 'NB 689, 9.5.6',
  diametro: 'NB 689, 9.5.7',
  mallas: 'NB 689, 9.5.8 y Reglamento 2.12',
  secundaria: 'Reglamento NB 689, 2.13',
};
const diametros = DIAMETROS_PVC.map(([, mm]) => mm / 1000);
const numero = (valor) => valor == null || valor === '' ? undefined : Number(valor.replace(',', '.'));
const filas = (texto) => texto.split(/\r?\n/).flatMap((linea, i) => {
  const limpia = linea.trim();
  return limpia ? [{ i: i + 1, campos: limpia.includes(';') ? limpia.split(';').map((c) => c.trim())
    : limpia.includes('\t') ? limpia.split('\t').map((c) => c.trim()) : limpia.split(/\s+/) }] : [];
});

function leerRed(textoNudos, textoTramos) {
  const errores = [];
  const nudos = filas(textoNudos).map(({ i, campos }) => {
    const [id, x, y, cota, demanda] = campos;
    if (!id || campos.length < 4 || campos.length > 5) errores.push(`Nudos, fila ${i}: usa id x y cota [demanda o R].`);
    return { id, x: numero(x), y: numero(y), cota: numero(cota),
      reservorio: demanda?.toUpperCase() === 'R', demanda: demanda?.toUpperCase() === 'R' ? undefined : numero(demanda) };
  });
  const tramos = filas(textoTramos).map(({ i, campos }) => {
    const [id, a, b, L, materialOC, C] = campos;
    if (!id || campos.length < 3 || campos.length > 6) errores.push(`Tramos, fila ${i}: usa id nudoA nudoB [longitud] [material] [C].`);
    const soloC = materialOC && Number.isFinite(numero(materialOC)) && C == null;
    return { id, a, b, L: numero(L), material: soloC ? undefined : materialOC || undefined,
      C: numero(soloC ? materialOC : C) };
  });
  return { nudos, tramos, errores };
}

function topologia(nudos, tramos, raiz) {
  const vecinos = nudos.map(() => []);
  tramos.forEach(({ a, b }, i) => {
    vecinos[a].push({ i, siguiente: b, signo: 1 });
    vecinos[b].push({ i, siguiente: a, signo: -1 });
  });
  const padres = new Map([[raiz, null]]);
  const orden = [raiz];
  const arbol = new Set();
  for (const actual of orden) {
    for (const { i, siguiente, signo } of vecinos[actual]) {
      if (padres.has(siguiente)) continue;
      padres.set(siguiente, { i, padre: actual, signo });
      orden.push(siguiente);
      arbol.add(i);
    }
  }
  const caminoRaiz = (nudo) => {
    const pasos = [];
    for (let paso = padres.get(nudo); paso; paso = padres.get(paso.padre)) pasos.push(paso);
    return pasos;
  };
  const mallas = tramos.flatMap(({ a, b }, i) => {
    if (arbol.has(i)) return [];
    const ida = caminoRaiz(a), vuelta = caminoRaiz(b);
    while (ida.length && vuelta.length && ida.at(-1).i === vuelta.at(-1).i) {
      ida.pop();
      vuelta.pop();
    }
    return [[{ i, signo: 1 }, ...ida, ...vuelta.map((paso) => ({ ...paso, signo: -paso.signo }))]];
  });
  return { vecinos, padres, orden, mallas };
}

function resolver(nudos, tramos, raiz, { padres, orden, mallas }) {
  const demanda = nudos.map((n) => n.demanda);
  const Q = tramos.map(() => 0);
  for (const n of orden.slice(1).reverse()) {
    const { i, padre, signo } = padres.get(n);
    Q[i] = signo * demanda[n];
    demanda[padre] += demanda[n];
  }
  const coeficientes = tramos.map((t) => perdidaHW({ ...t, Q: 0.001 }));
  const perdida = (i) => Math.sign(Q[i]) * coeficientes[i] * Math.abs(Q[i]) ** (1 / 0.54);
  const cierre = (malla) => {
    let h = 0, pendiente = 0;
    for (const { i, signo } of malla) {
      h += signo * perdida(i);
      pendiente += coeficientes[i] * Math.abs(Q[i]) ** (1 / 0.54 - 1);
    }
    return { h, q: pendiente ? -h / (1.85 * pendiente) : 0 };
  };
  let iteraciones = 0;
  let cierres = mallas.map(cierre);
  // Un cierre más fino reduce la discrepancia de cargas en trayectorias alternativas.
  const cumple = ({ h, q }, tolerancia) => Math.abs(h) <= tolerancia && Math.abs(q) <= tolerancia;
  while (!cierres.every((c) => cumple(c, 1e-7)) && iteraciones < 200) {
    for (const malla of mallas) {
      const { q } = cierre(malla);
      for (const { i, signo } of malla) Q[i] += signo * q;
    }
    iteraciones++;
    cierres = mallas.map(cierre);
  }
  const piezo = [];
  piezo[raiz] = nudos[raiz].cota;
  for (const n of orden.slice(1)) {
    const { padre, i, signo } = padres.get(n);
    piezo[n] = piezo[padre] - signo * perdida(i);
  }
  return {
    iteraciones, cierres, converge: cierres.every((c) => cumple(c, 0.10)),
    nudos: nudos.map((n, i) => ({ ...n, piezo: piezo[i], presion: piezo[i] - n.cota, estatica: piezo[raiz] - n.cota })),
    tramos: tramos.map((t, i) => ({ ...t, Q: Q[i], v: velocidad(Math.abs(Q[i]) / 1000, t.D),
      hf: perdida(i), J: 1000 * Math.abs(perdida(i)) / t.L })),
  };
}

function calcularRed(datos = {}) {
  const { poblacion, Pf = poblacion?.Pf, conexiones, material = 'pvc', C, diametrosPorTramo } = datos;
  const Qdis = datos.Qdis ?? (poblacion?.ok ? Math.max(poblacion.Qmaxh, poblacion.Qmaxd + poblacion.Qi) : undefined);
  const leidos = typeof datos.nudos === 'string' ? leerRed(datos.nudos, datos.tramos ?? '') : datos;
  const errores = [...(leidos.errores ?? [])], avisos = [], notas = [];
  const base = { ok: false, errores, avisos, notas, citas, nudos: [], tramos: [], iteraciones: 0, Pf, conexiones, Qdis };
  const nudos = (leidos.nudos ?? []).map((n) => ({ ...n }));
  const indices = new Map(nudos.map((n, i) => [n.id, i]));
  const raiz = nudos.findIndex((n) => n.reservorio);
  if (raiz < 0) errores.push('Marca el reservorio con R.');
  nudos.forEach((n, i) => {
    if (!n.reservorio || i === raiz) return;
    n.reservorio = false;
    avisos.push(`Nudo ${n.id}: se usa la primera marca R como reservorio. Indica una demanda para este nudo.`);
  });
  if (nudos.length < 2 || indices.size !== nudos.length) errores.push('Ingresa al menos dos nudos con identificadores únicos.');
  if (!positivo(Pf)) errores.push('Ingresa la población de diseño o calcúlala en Población.');
  if (conexiones != null && (!Number.isSafeInteger(conexiones) || conexiones < 1)) errores.push('Ingresa un número entero positivo de conexiones.');
  for (const n of nudos) {
    if (!n.id || ![n.x, n.y, n.cota].every(Number.isFinite) ||
      (n.demanda != null && (!Number.isFinite(n.demanda) || n.demanda < 0))) errores.push(`Datos inválidos en nudo ${n.id || 'sin id'}.`);
  }
  const ids = new Set();
  const tramos = (leidos.tramos ?? []).map((t) => {
    const a = indices.get(t.a), b = indices.get(t.b);
    const A = nudos[a], B = nudos[b];
    const L = t.L ?? (A && B ? Math.hypot(A.x - B.x, A.y - B.y) : NaN);
    const materialTramo = t.material ?? material;
    const ficha = Object.hasOwn(MATERIALES, materialTramo) ? MATERIALES[materialTramo] : null;
    const rugosidad = t.C ?? (t.material ? ficha?.C : C ?? ficha?.C);
    if (!t.id || ids.has(t.id) || !A || !B || a === b || !positivo(L) || !ficha || !positivo(rugosidad)) {
      errores.push(`Verifica identificador, extremos, longitud, material y C del tramo ${t.id || 'sin id'}.`);
    }
    ids.add(t.id);
    return { ...t, a, b, L, C: rugosidad, material: materialTramo };
  });
  if (errores.length) return base;
  const topo = topologia(nudos, tramos, raiz);
  if (topo.orden.length !== nudos.length) {
    errores.push('Hay nudos desconectados del reservorio.');
    return base;
  }
  const tipo = topo.mallas.length ? 'cerrada' : 'abierta';
  const presionMin = Pf <= 2000 ? 5 : Pf <= 10000 ? 10 : 13;
  Object.assign(base, { tipo, presionMin });
  const consumo = nudos.filter((_, i) => i !== raiz);
  const simultaneidad = tipo === 'abierta' && conexiones != null && conexiones < 30;
  if (simultaneidad) avisos.push(`Con menos de 30 conexiones aplica simultaneidad. Ingresa demandas por nudo. ${citas.demanda}.`);
  const reparto = consumo.every((n) => n.demanda == null);
  if (reparto && !simultaneidad && positivo(Qdis)) {
    const pesos = nudos.map(() => 0);
    for (const { a, b, L } of tramos) {
      pesos[a] += L / 2;
      pesos[b] += L / 2;
    }
    pesos[raiz] = 0;
    const total = pesos.reduce((suma, peso) => suma + peso, 0);
    nudos.forEach((n, i) => { n.demanda = Qdis * (pesos[i] / total); });
  } else if (consumo.some((n) => n.demanda == null)) {
    errores.push(`Indica todas las demandas por nudo o un Qdis positivo para el reparto por longitud cuando corresponda. ${citas.demanda}.`);
  }
  nudos[raiz].demanda = 0;
  if (errores.length) return base;
  for (const n of consumo) {
    if (n.demanda > 0 && n.demanda < 0.10 - 1e-10) errores.push(`Nudo ${n.id}: demanda menor a 0,10 l/s. ${citas.demanda}.`);
  }
  // Un tramo terminal solo se puede alimentar por su extremo conectado a la red.
  const terminal = ({ a, b }) => [a, b].some((i) => i !== raiz && topo.vecinos[i].length === 1);
  for (const t of tramos) {
    t.Dmin = tipo === 'cerrada' ? (Pf <= 2000 ? 0.0254 : Pf <= 20000 ? 0.0381 : 0.0508)
      : (terminal(t) && Pf < 2000 ? 0.01905 : 0.0254);
    const D = diametrosPorTramo?.[t.id] ?? t.D ?? t.Dmin;
    if (!diametros.includes(D)) errores.push(`Tramo ${t.id}: diámetro fuera del catálogo. ${citas.diametro}.`);
    else if (D < t.Dmin) errores.push(`Tramo ${t.id}: diámetro inferior al mínimo. ${citas.diametro}.`);
    t.D = diametros.includes(D) ? D : t.Dmin;
    if (terminal(t) && t.L > 300) avisos.push(`Tramo ${t.id}: secundaria alimentada por un extremo de más de 300 m. ${citas.secundaria}.`);
  }
  if (!Number.isFinite(consumo.reduce((s, n) => s + n.demanda, 0)) ||
      consumo.some((n) => !Number.isFinite(n.demanda))) {
    errores.push('El reparto o la demanda total está fuera del rango numérico.');
    return base;
  }
  let solucion = resolver(nudos, tramos, raiz, topo);
  if (datos.automatico !== false) {
    while (solucion.converge) {
      const bajos = solucion.nudos.map((n, i) => i !== raiz && n.presion < presionMin ? i : -1).filter((i) => i >= 0);
      // Desde cada nudo deficitario, recorre las trayectorias aguas arriba con pérdida.
      const aguasArriba = new Set(bajos);
      const pendientes = [...bajos];
      const candidatos = new Set();
      for (const i of pendientes) {
        for (const { i: tramo, siguiente, signo } of topo.vecinos[i]) {
          if (signo * solucion.tramos[tramo].Q >= 0) continue;
          candidatos.add(tramo);
          if (!aguasArriba.has(siguiente)) {
            aguasArriba.add(siguiente);
            pendientes.push(siguiente);
          }
        }
      }
      const mejorar = solucion.tramos.filter((t, i) => (t.v > 2 || candidatos.has(i)) && t.D < diametros.at(-1))
        .sort((a, b) => b.J - a.J)[0];
      if (!mejorar) break;
      tramos.find((t) => t.id === mejorar.id).D = diametros[diametros.indexOf(mejorar.D) + 1];
      solucion = resolver(nudos, tramos, raiz, topo);
    }
  }
  if (solucion.nudos.some((n) => !Number.isFinite(n.piezo) || !Number.isFinite(n.estatica)) ||
      solucion.tramos.some((t) => !Number.isFinite(t.hf) || !Number.isFinite(t.J))) {
    errores.push('Los resultados hidráulicos están fuera del rango numérico.');
    return base;
  }
  if (!solucion.converge) errores.push(`Hardy Cross no converge en 200 iteraciones. ${citas.mallas}.`);
  for (const n of solucion.nudos) {
    if (n.reservorio) continue;
    if (n.presion < presionMin) errores.push(`Nudo ${n.id}: presión dinámica menor a ${presionMin} m.c.a. ${citas.presion}.`);
    if (n.estatica > 70) errores.push(`Nudo ${n.id}: presión estática superior a 70 m.c.a. ${citas.presion}.`);
    else if (n.estatica > 50) avisos.push(`Nudo ${n.id}: presión estática superior a 50 m.c.a. Tolerancia: hasta 10 % del área ≤ 60 y hasta 5 % ≤ 70 m.c.a. ${citas.presion}.`);
  }
  for (const t of solucion.tramos) {
    if (t.v > 2) errores.push(`Tramo ${t.id}: velocidad mayor a 2,00 m/s. ${citas.velocidad}.`);
    if (t.v < 0.30) avisos.push(`Tramo ${t.id}: velocidad menor a 0,30 m/s. ${citas.velocidad}.`);
  }
  notas.push(`Pérdidas unitarias de referencia del orden de 10 m/km. ${citas.mallas}.`);
  return { ...base, ...solucion, ok: !errores.length, reparto, Qdemanda: consumo.reduce((s, n) => s + n.demanda, 0),
    tramos: solucion.tramos.map((t) => ({ ...t, a: nudos[t.a].id, b: nudos[t.b].id })) };
}

module.exports = { leerRed, calcularRed, diametros };
