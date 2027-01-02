const { leerRed } = require('./red');
const { positivo } = require('./tanque');
const { K2 } = require('./poblacion');
const { bisecar, seccionParcial, manning, pendienteMinima, velocidadCritica } = require('./colector');

const ROTULO = 'NB 688 reglamento 2007; verificar contra NB 688:2023';
const DIAMETROS = [100, 150, 200, 250, 300, 350, 400, 450, 500, 600];
const UNIONES = [
  ['hormigonHormigon', 'Hormigón · unión de hormigón'],
  ['hormigonGoma', 'Hormigón · anillo de goma'],
  ['plasticoHormigon', 'Plástico · unión de hormigón'],
  ['plasticoGoma', 'Plástico · anillo de goma'],
];
const INFILTRACION = {
  bajo: [0.0005, 0.0002, 0.00010, 0.00005],
  alto: [0.0008, 0.0002, 0.00015, 0.00005],
};
const METODOS = [['harmon', 'Harmon'], ['babbit', 'Babbit'], ['flores', 'Flores'], ['popel', 'Pöpel'], ['k1k2', 'k1·k2']];
const CITAS = {
  caudales: 'NB 688:2007, 2.3.3–2.3.8 y Tablas 2.5–2.7.',
  reparto: 'Reparto por longitud adoptado por la app. NB 688:2007, 2.3.5.1 y 2.3.8 definen las contribuciones y el caudal total.',
  repartoArea: 'NB 688 Reglamento (2007), p. 27 · Reparto por área tributaria.',
  hidraulica: 'NB 688:2007, 2.4.1–2.4.8 y Tablas 2.9–2.11. Smín proporcional a τ según Smín = τ/(ρ·g·RH).',
  cotas: 'NB 688:2007, Tabla 2.12 y 2.5.2. Empalme por clave al cambiar de diámetro como práctica adoptada por la app.',
  caidas: 'NB 688:2007, 2.5.10 y Reglamento de elementos de inspección, pp. 55–59.',
  distancia: 'NB 688:2007, 2.5.5, p. 61: 50–70 m con limpieza manual y 150 m con limpieza mecánica o hidráulica. Reglamento de elementos de inspección, 2.4, p. 59: 70 m para colectores de 100–400 mm y 100–150 m con limpieza mecánica.',
};
const entre = (v, min, max) => Number.isFinite(v) && v >= min && v <= max;
const fraccion = (v) => v > 1 ? v / 100 : v;

function coeficientePunta(P, metodo, k1, k2, avisos) {
  const miles = P / 1000;
  if (['harmon', 'babbit'].includes(metodo) && !entre(P, 1000, 1000000)) {
    avisos.push('Harmon y Babbit se aplican entre 1.000 y 1.000.000 hab.');
  }
  switch (metodo) {
    case 'harmon': {
      const bruto = 1 + 14 / (4 + Math.sqrt(miles));
      const M = Math.min(3.8, Math.max(2, bruto));
      if (M !== bruto) avisos.push('Harmon se limitó al intervalo de 2 a 3,8.');
      return M;
    }
    case 'babbit': return 5 / miles ** 0.2;
    case 'flores': return 3.5 / P ** 0.1;
    case 'popel': {
      if (!entre(P, 5000, 250000)) avisos.push('Pöpel se aplica entre 5.000 y 250.000 hab.');
      const puntos = [[0, 2.4], [5, 2], [10, 1.85], [50, 1.6], [250, 1.33]];
      const i = puntos.findIndex(([p]) => p >= miles);
      if (i < 0) return 1.33;
      const [a, mA] = puntos[i - 1], [b, mB] = puntos[i];
      return mA + (mB - mA) * (miles - a) / (b - a);
    }
    case 'k1k2': return k1 * k2;
    default: return NaN;
  }
}

function caudalesSanitarios(d = {}) {
  const P = d.P ?? d.poblacion?.Pf;
  const Dot = d.Dot ?? d.poblacion?.Df;
  const { L, metodo = 'harmon', freatico = 'bajo', union = 'plasticoGoma', QDC = 0 } = d;
  const C = fraccion(d.C ?? 80);
  const CE = fraccion(d.CE ?? 10);
  const qinf = INFILTRACION[freatico]?.[UNIONES.findIndex(([id]) => id === union)];
  const errores = [], avisos = [];
  const resultado = { ok: false, errores, avisos, P, Dot, L, C, CE, metodo, freatico, union, QDC, qinf };
  if (![P, Dot, L].every(positivo)) errores.push('Ingresa población, dotación y longitud total positivas.');
  if (!entre(C, 0.6, 0.8) || !entre(CE, 0.05, 0.10)) errores.push('Retorno de 60 a 80 % y conexiones erradas de 5 a 10 %.');
  if (!Number.isFinite(QDC) || QDC < 0 || qinf === undefined) errores.push('Revisa las descargas concentradas y los datos de infiltración.');
  const banda = K2.find(({ hasta }) => P <= hasta)?.rango;
  const k1 = d.k1 ?? d.poblacion?.entrada?.k1;
  const k2 = d.k2 ?? d.poblacion?.k2;
  if (metodo === 'k1k2' && (!banda || !entre(k1, 1.2, 1.5) || !entre(k2, banda[1], banda[0]))) {
    errores.push('Ingresa k1 entre 1,2 y 1,5 y k2 dentro del intervalo de la Tabla 2.7 para la población indicada.');
  }
  if (errores.length) return resultado;
  const M = coeficientePunta(P, metodo, k1, k2, avisos);
  const QMD = C * P * Dot / 86400;
  const QMH = M * QMD;
  const Qinf = qinf * L;
  const QCE = CE * QMH;
  const QDT = QMH + Qinf + QCE + QDC;
  if (![M, QMD, QDT, QDT / L].every(positivo)) {
    errores.push('Revisa el método de punta y la magnitud de los datos.');
    return resultado;
  }
  return { ...resultado, ok: true, M, k1, k2, QMD, QMH, Qinf, QCE, QDT, q: QDT / L };
}

function leerSanitario(camaras, tramos) {
  // El lector de la red de agua admite espacios, tabuladores y campos opcionales separados por punto y coma.
  const viasSinLongitud = /^([ \t]*[^\s;]+[ \t]+[^\s;]+[ \t]+[^\s;]+)[ \t]+([PV])[ \t]*\r?$/gim;
  const normalizados = tramos.replace(viasSinLongitud, (_, prefijo, via) =>
    `${prefijo.trim().split(/\s+/).join(';')};;${via}`);
  const leidos = leerRed(camaras, normalizados);
  return {
    errores: leidos.errores.map((e) => e.startsWith('Nudos')
      ? e.replace(/Nudos(.*):.*/, 'Cámaras$1: usa id x y cotaTerreno [descarga en l/s].')
      : e.replace(/Tramos(.*):.*/, 'Tramos$1: usa id cámaraA cámaraB [longitud] [P|V].')),
    camaras: leidos.nudos.map(({ id, x, y, cota, demanda, reservorio }) =>
      ({ id, x, y, terreno: cota, descarga: reservorio ? NaN : demanda })),
    tramos: leidos.tramos.map(({ id, a, b, L, material, C }) =>
      ({ id, a, b, L, via: C !== undefined ? '?' : material?.toUpperCase() })),
  };
}

const cobertura = (via) => via === 'P' ? 0.75 : 1;
const tipoCaida = (h) => h <= 0 ? '' : h <= 0.40 + 1e-9 ? 'Canaleta rápida'
  : h <= 0.75 + 1e-9 ? 'Caída libre interior' : 'Tubería de caída con codo de 90°';

function dimensionar(D, Q, terreno, inicial) {
  const Qsi = Q / 1000;
  const tauMin = inicial ? 0.6 : 1;
  const base = pendienteMinima(D, { tau: tauMin });
  const baseInicial = pendienteMinima(D, { tau: tauMin, relacion: 0.10 });
  const tablaInicial = inicial && Qsi < 0.10 * manning({ D, S: baseInicial, Q: 0 }).Qll;
  // La velocidad máxima fija un área mínima Q/5. Si esa área excede
  // la sección al 75 %, este diámetro no puede cumplir los dos límites.
  if (Qsi / 5 > seccionParcial(D, 0.75 * D).A) return null;
  const yVel = bisecar((y) => seccionParcial(D, y).A, Qsi / 5, 0, 0.75 * D);
  const Smax = (5 * 0.013 / seccionParcial(D, yVel).RH ** (2 / 3)) ** 2;
  const Smin = tablaInicial ? baseInicial : base;
  if (Smin > Smax) return null;
  let S = Math.min(Smax, Math.max(Smin, terreno));
  const evaluar = (pendiente) => manning({ D, Q: Qsi, S: pendiente });
  try {
    let h = evaluar(S);
    if (!tablaInicial && h.tau < tauMin) {
      if (evaluar(Smax).tau < tauMin) return null;
      S = bisecar((s) => evaluar(s).tau, tauMin, S, Smax);
      h = evaluar(S);
    }
    const Vc = velocidadCritica(h.RH);
    if (h.yD > 0.75 || (h.v > Vc && h.yD > 0.50)) return null;
    return { ...h, Qll: h.Qll * 1000, D, S, Smin, Smax, Vc, tauMin, tablaInicial };
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    return null;
  }
}

function calcularSanitario(d = {}) {
  const leidos = typeof d.camaras === 'string' ? leerSanitario(d.camaras, d.tramos ?? '') : d;
  const errores = [...(leidos.errores ?? [])], avisos = [];
  const r = { ok: false, errores, avisos, caudales: null, camaras: [], tramos: [], citas: CITAS };
  const camaras = new Map();
  const minimo = d.Dmin ?? 100;
  const limpieza = d.limpieza ?? 'manual';
  if (!entre(minimo, 100, 600)) errores.push('Diámetro mínimo entre 100 y 600 mm.');
  if (!['manual', 'mecanica'].includes(limpieza)) errores.push('Selecciona el tipo de limpieza.');
  for (const c of leidos.camaras ?? []) {
    if (!c.id || camaras.has(c.id) || ![c.x, c.y, c.terreno].every(Number.isFinite) ||
        !Number.isFinite(c.descarga ?? 0) || (c.descarga ?? 0) < 0) {
      errores.push(`Cámara inválida o repetida: ${c.id ?? 'sin identificador'}.`);
      continue;
    }
    camaras.set(c.id, { ...c, afluentes: [], pendientes: 0 });
  }
  if (camaras.size < 2) errores.push('Ingresa al menos dos cámaras.');
  const ids = new Set();
  let L = 0, sumaA = 0;
  const sinArea = [];
  for (const t of leidos.tramos ?? []) {
    const a = camaras.get(t.a), b = camaras.get(t.b);
    const via = t.via ?? 'V';
    const longitud = t.L ?? (a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0);
    if (!t.id || ids.has(t.id) || !a || !b || a.salida || !positivo(longitud) || !['P', 'V'].includes(via)) {
      errores.push(`Tramo inválido, repetido o con salida múltiple: ${t.id ?? 'sin identificador'}.`);
      continue;
    }
    if (t.area_ha != null && (!Number.isFinite(t.area_ha) || t.area_ha < 0)) {
      errores.push(`Tramo ${t.id}: ÁREA (ha) inválida.`);
    } else if (t.area_ha > 0) {
      sumaA += t.area_ha;
    } else {
      sinArea.push(t.id);
    }
    ids.add(t.id);
    a.salida = { ...t, L: longitud, via };
    b.pendientes += 1;
    L += longitud;
  }
  const porArea = sumaA > 0;
  if (porArea && sinArea.length) errores.push(`Ingresa ÁREA (ha) en todos los tramos o en ninguno. Faltan: ${sinArea.join(', ')}.`);
  if (!Number.isFinite(sumaA)) errores.push('La suma de ÁREA (ha) debe ser finita.');
  const salidas = [...camaras.values()].filter((c) => !c.salida);
  const orden = [...camaras.values()].filter((c) => c.pendientes === 0);
  for (const { salida } of orden) {
    if (!salida) continue;
    const b = camaras.get(salida.b);
    b.pendientes -= 1;
    if (b.pendientes === 0) orden.push(b);
  }
  if (orden.length < camaras.size) errores.push('La red contiene un ciclo.');
  if (salidas.length !== 1) errores.push('La red debe tener una única cámara de descarga.');
  if (errores.length) return r;

  const sumaLocal = orden.reduce((suma, c) => suma + (c.descarga ?? 0), 0);
  const QDC = (d.QDC ?? 0) + sumaLocal;
  const caudales = caudalesSanitarios({ ...d, L, QDC });
  r.caudales = caudales;
  errores.push(...caudales.errores);
  avisos.push(...caudales.avisos);
  if (!Number.isFinite(d.QDC ?? 0) || (d.QDC ?? 0) < 0) errores.push('Revisa las descargas sin cámara asignada.');
  if (errores.length) return r;
  const qDistribuido = (caudales.QMH + caudales.Qinf + caudales.QCE + (d.QDC ?? 0)) / L;
  const qu = caudales.QMH / (porArea ? sumaA : L);
  Object.assign(r, { modo: porArea ? 'area' : 'longitud', sumaA: porArea ? sumaA : null,
    citas: porArea ? { ...CITAS, reparto: CITAS.repartoArea } : CITAS });
  Object.assign(caudales, { qDistribuido: porArea ? null : qDistribuido, sumaLocal, qu });

  for (const a of orden) {
    const t = a.salida;
    if (!t) continue;
    const b = camaras.get(t.b);
    const terreno = (a.terreno - b.terreno) / t.L;
    const acumular = (campo, propio) => propio + a.afluentes.reduce((s, af) => s + af[campo], 0);
    const Apropia = porArea ? t.area_ha : null;
    const Aacum = porArea ? acumular('Aacum', Apropia) : null;
    const Qdom = qu * (Apropia ?? t.L);
    const QCE = caudales.CE * Qdom;
    const Qinf = caudales.qinf * t.L;
    const QdomAcum = acumular('QdomAcum', Qdom);
    const QCEAcum = acumular('QCEAcum', QCE);
    const QinfAcum = acumular('QinfAcum', Qinf);
    const QDCPropio = (d.QDC ?? 0) * ((Apropia ?? t.L) / (porArea ? sumaA : L)) + (a.descarga ?? 0);
    const QDCAcum = acumular('QDCAcum', QDCPropio);
    const Q = porArea ? QdomAcum + QCEAcum + QinfAcum + QDCAcum
      : qDistribuido * t.L + (a.descarga ?? 0) + a.afluentes.reduce((s, af) => s + af.Q, 0);
    const Dmin = Math.max(minimo, ...a.afluentes.map((af) => af.D * 1000));
    const impuestos = d.diametrosPorTramo;
    const impuesto = impuestos && Object.hasOwn(impuestos, t.id) ? impuestos[t.id] : undefined;
    const opciones = DIAMETROS.filter((mm) => mm >= Dmin - 1e-9 && (impuesto === undefined || mm === impuesto));
    let h;
    for (const mm of opciones) {
      h = dimensionar(mm / 1000, Q, terreno, !a.afluentes.length);
      if (h) break;
    }
    if (!h) {
      errores.push(`Tramo ${t.id}: sin diámetro admisible para caudal, tirante, velocidad y tensión tractiva.`);
      return r;
    }
    const rec = cobertura(t.via);
    const claveEntrada = Math.min(...a.afluentes.map((af) => af.fondoCamara + af.D));
    const fondoA = Math.min(claveEntrada, a.terreno - rec, b.terreno - rec + h.S * t.L) - h.D;
    const fondoB = fondoA - h.S * t.L;
    // En terreno pronunciado la caída recupera el desnivel que no absorbe el tramo.
    const fondoCamara = Math.min(fondoB, fondoA - terreno * t.L);
    const tramo = { ...t, ...h, Q, Qmax: Q, Apropia, Aacum, qu, Qdom, QdomAcum, QCE, QCEAcum,
      Qinf, QinfAcum, QDCPropio, QDCAcum, QpQll: Q / h.Qll, terrenoA: a.terreno, terrenoB: b.terreno,
      Dmin, fondoA, fondoB, fondoCamara, rec, cumple: true };
    b.afluentes.push(tramo);
    r.tramos.push(tramo);
    if ((limpieza === 'manual' && h.D <= 0.4 && t.L > 70) || (limpieza === 'mecanica' && t.L > 150)) {
      avisos.push(`Tramo ${t.id}: distancia entre cámaras superior a la indicada para limpieza ${limpieza}. ${CITAS.distancia}`);
    }
    if (h.tablaInicial) avisos.push(`Tramo ${t.id}: pendiente tabulada para tramo inicial (Qp/Qll < 0,10 y τ de referencia de 0,60 Pa).`);
  }

  const porOrigen = new Map(r.tramos.map((t) => [t.a, t]));
  r.camaras = orden.map(({ id, x, y, terreno, afluentes, descarga }) => {
    const saliente = porOrigen.get(id);
    const fondo = Math.min(saliente?.fondoA ?? Infinity, ...afluentes.map((t) => t.fondoCamara));
    const clave = saliente ? saliente.fondoA + saliente.D : fondo + Math.max(...afluentes.map((t) => t.D));
    const caidas = afluentes.map((t) => {
      const caida = Math.max(0, t.fondoB - Math.max(fondo, clave - t.D));
      // El fondo de la cámara también puede quedar por debajo de la clave de empalme.
      const desnivel = Math.max(caida, t.fondoB - t.fondoCamara);
      const altura = desnivel > 1e-9 ? desnivel : 0;
      return { tramo: t.id, caida: altura, tipoCaida: tipoCaida(altura) };
    });
    const caida = Math.max(0, ...caidas.map((c) => c.caida));
    const profundidad = terreno - fondo;
    if (profundidad > 5) avisos.push(`Cámara ${id}: profundidad mayor que 5 m. NB 688:2007, 2.5.2.`);
    return { id, x, y, terreno, fondo, profundidad, caida, tipoCaida: tipoCaida(caida), caidas, descarga };
  });
  const [salida] = salidas;
  r.Qsalida = (salida.descarga ?? 0) + salida.afluentes.reduce((suma, t) => suma + t.Q, 0);
  r.ok = true;
  return r;
}

module.exports = { caudalesSanitarios, calcularSanitario, leerSanitario, DIAMETROS, UNIONES, METODOS, ROTULO, CITAS };
