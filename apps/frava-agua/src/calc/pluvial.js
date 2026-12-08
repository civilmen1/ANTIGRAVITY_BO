const { bisecar, manning, pendienteMinima, seccionParcial } = require('./colector');
const { leerSanitario } = require('./sanitario');
const { positivo } = require('./tanque');

const ROTULO = 'NB 688 reglamento 2007 / Reglamento drenaje pluvial 2010; verificar contra NB 688:2023';
const NOTA_CLIMA = 'La NB 688:2007 y el Reglamento de drenaje 2010 no fijan un factor por cambio climático';
const CLIMA = [
  ['ea20', 1.2, 'Environment Agency (Inglaterra), 2016, horizonte 2080, central'],
  ['ea40', 1.4, 'Environment Agency (Inglaterra), 2016, horizonte 2080, upper end'],
  ['svk2', 1.2, 'Dinamarca, SVK Skrift 30 (2014), T = 2 años'],
  ['svk10', 1.3, 'Dinamarca, SVK Skrift 30 (2014), T = 10 años'],
  ['svk100', 1.4, 'Dinamarca, SVK Skrift 30 (2014), T = 100 años'],
];
const IDF = [
  { id: 'alto-baja', nombre: 'El Alto · f < 2', c: 101.3006, m: 0.2897, n: 0.6670, valida: (f) => f < 2, rango: 'f < 2 años; tc inicial 10 min' },
  { id: 'alto-alta', nombre: 'El Alto · f > 2', c: 113, m: 0.6655, n: 0.8371, valida: (f) => f > 2, rango: 'f > 2 años' },
  { id: 'paz-alta', nombre: 'La Paz · f ≥ 5', c: 48.9213, m: 0.1055, n: 0.2822, valida: (f, t) => f >= 5 && t >= 5 && t <= 45, rango: 'f ≥ 5 años y 5 ≤ t ≤ 45 min' },
  { id: 'paz-baja', nombre: 'La Paz · f ≤ 5', c: 113.362, m: 0.6655, n: 0.8371, valida: (f, t) => f <= 5 && t > 5, rango: 'f ≤ 5 años y t > 5 min' },
  { id: 'sucre', nombre: 'Sucre', c: 180.2457, m: 0.33096, n: 0.70310 },
  { id: 'oruro', nombre: 'Oruro', c: 81.3954, m: 0.31156, n: 0.68496 },
  { id: 'trinidad', nombre: 'Trinidad', c: 209.80, m: 0.504, n: 0.637 },
  { id: 'santa-cruz', nombre: 'Santa Cruz', c: 393.70, m: 0.3556, n: 0.7016 },
];

const SUPERFICIES = Object.entries({
  'NB 688 · Tabla 4.4': [
    ['Centro denso pavimentado', 0.70, 0.90], ['Zona adyacente al centro', 0.70],
    ['Residencial cerrado pavimentado', 0.65], ['Residencial medio', 0.55, 0.65],
    ['Residencial de baja densidad', 0.35, 0.55], ['Jardines y vías empedradas', 0.30],
    ['Arbolado, parques, jardines y deportes', 0.10, 0.20], ['Rural', 0.40, 0.60],
  ],
  'NB 688 · Tabla 4.5': [
    ['Tejados', 0.70, 0.95], ['Empedrado', 0.25, 0.40], ['Hormigón (valor impreso)', 0.40, 0.50],
    ['Vías y paseos enripiados', 0.15, 0.30], ['Lotes vacíos y suelo sin pavimentar', 0.10, 0.30],
    ['Parqueos, jardines y césped', 0, 0.25],
  ],
  'Reg. Drenaje · Tabla 3.9 (Tr 5–10 años)': [
    ['Edificación muy densa', 0.70, 0.95], ['Edificación de densidad media', 0.60, 0.70],
    ['Pocas superficies libres', 0.50, 0.60], ['Muchas superficies libres', 0.25, 0.50],
    ['Suburbio con alguna edificación', 0.10, 0.25], ['Bosques, parques y deportes', 0.05, 0.20],
  ],
  'Reg. Drenaje · Tabla 3.10': [
    ['Comercial céntrico', 0.70, 0.95], ['Comercial alrededores', 0.50, 0.70],
    ['Residencial unifamiliar', 0.30, 0.50], ['Predios aislados', 0.40, 0.60],
    ['Predios geminados', 0.60, 0.70], ['Suburbano', 0.25, 0.40],
    ['Industrial poco denso', 0.50, 0.80], ['Industrial muy denso', 0.60, 0.90],
    ['Parques y cementerios', 0.10, 0.25], ['Campos de juego', 0.20, 0.40],
    ['Pavimento asfaltado', 0.70, 0.95], ['Hormigón', 0.80, 0.95], ['Aceras', 0.85],
    ['Tejados', 0.75, 0.95], ['Césped con S < 2 %', 0.05, 0.10],
    ['Césped con S de 2–7 %', 0.10, 0.15], ['Césped con S > 7 %', 0.15, 0.20],
  ],
}).flatMap(([fuente, filas], grupo) => filas.map(([nombre, min, max = min], i) => ({
  id: `${grupo}-${i}`, fuente, nombre, min, max,
})));

const RETORNOS = [
  ['Inicial residencial, < 2 ha', 2, 2, 3], ['Inicial comercial o industrial, < 2 ha', 2, 3, 5],
  ['Área tributaria de 2 a 10 ha', 2, 3, 5], ['Área tributaria > 10 ha', 5, 5, 10],
  ['Canal abierto en zona plana, > 1.000 ha', 10, 25, 25],
  ['Canal abierto en montaña o ladera, > 1.000 ha', 25, 25, 50],
];
const KERBY = [['Impermeable', 0.02], ['Suelo compacto liso', 0.10], ['Moderadamente rugosa', 0.20],
  ['Pastos ralos', 0.30], ['Arborización', 0.70], ['Pastos densos', 0.80]];
const SCS = [['Bosque denso', 0.70], ['Pastos y patios', 2], ['Cultivos en surcos', 2.70],
  ['Suelo desnudo', 3.15], ['Pavimento o quebrada inicial', 6.50]];
const MATERIALES = [['Hormigón liso', 0.011], ['Hormigón con mortero', 0.013], ['PVC', 0.010], ['Metal corrugado', 0.024]];
const DIAMETROS = Array.from({ length: 22 }, (_, i) => 150 + i * 50);
const coeficiente = (C) => Number.isFinite(C) && C >= 0 && C <= 1;

function racional({ C, i, A }) {
  if (!coeficiente(C) || !positivo(i) || !Number.isFinite(A) || A < 0 || A > 500) {
    return { ok: false, errores: [A > 500 ? 'Para más de 500 ha corresponde otro método, como el hidrograma unitario.'
      : 'Revisa el área, la intensidad y el coeficiente de escorrentía.'], avisos: [] };
  }
  const factor = A < 50 ? 1 : A < 100 ? 0.99 : A < 200 ? 0.95 : A < 400 ? 0.93 : 0.90;
  return { ok: true, Q: C * i * A * factor / 360, factor, errores: [], avisos: A < 50 ? [] :
    ['De 50 a 500 ha corresponde el racional modificado. Se muestra el racional con reducción de área (Tabla 4.3).'] };
}

function Cponderado(superficies) {
  if (superficies.some(({ area, C }) => !Number.isFinite(area) || area < 0 || !coeficiente(C))) {
    throw new RangeError('Área o coeficiente de escorrentía inválidos.');
  }
  const area = superficies.reduce((s, a) => s + a.area, 0);
  return area ? superficies.reduce((s, a) => s + a.area * a.C, 0) / area : 0;
}

function intensidadIDF({ estacion = 'paz-baja', ecuacion, f, t, factorClimatico = 1 }) {
  const curva = estacion === 'propia' ? ecuacion : IDF.find(({ id }) => id === estacion);
  if (!curva || ![f, t, factorClimatico, curva.c, curva.n].every(positivo) || !Number.isFinite(curva.m)) {
    throw new RangeError('Revisa los parámetros de la ecuación IDF, el retorno y el factor climático.');
  }
  const base = curva.c * f ** curva.m / t ** curva.n;
  const i = base * factorClimatico;
  if (!positivo(i) || !positivo(base)) throw new RangeError('La intensidad IDF quedó fuera del rango numérico.');
  return { base, i, curva, avisos: curva.valida && !curva.valida(f, t) ? [`IDF fuera de su rango: ${curva.rango}.`] : [] };
}

function kirpich({ L, S, urbano = false }) {
  return 3.989 * L ** 0.77 * S ** -0.385 * (urbano ? 0.6 : 1);
}

function tiempoEntrada({ metodo = 'FAA', L, S, C, m, a, urbano }) {
  if (![L, S].every(positivo)) throw new RangeError('Ingresa longitud y pendiente de escurrimiento positivas.');
  const bruto = {
    FAA: () => 0.707 * (1.1 - C) * Math.sqrt(L) / S ** (1 / 3),
    Kerby: () => 1.44 * (L * m / Math.sqrt(S)) ** 0.467,
    SCS: () => L / (60 * a * Math.sqrt(S)),
    Kirpich: () => kirpich({ L: L / 1000, S, urbano }),
  }[metodo]?.();
  if (!positivo(bruto)) throw new RangeError('Revisa el método y sus coeficientes de escurrimiento.');
  return { te: Math.max(bruto, 5), avisos: bruto < 5 ? ['Se adoptaron 5 min como tiempo mínimo de entrada.'] : [] };
}

const pendienteMinimaPluvial = (D) => pendienteMinima(D, { tau: 1.5, relacion: 0.10 });

const CRITERIO_YD = 'criterio adoptado por la app; NB 688:2007, 4.5.7 exige flujo libre sin fijar y/D';

function dimensionarPluvial(D, Q, n, terreno, yDmax, ajustar) {
  const pico = D * yDmax;
  const area = (y) => seccionParcial(D, y).A;
  if (Q / 5 > area(pico)) return null;
  const yp = bisecar(area, Q / 5, 0, pico);
  const radio = (y) => seccionParcial(D, y).RH;
  const max = (5 * n / radio(yp) ** (2 / 3)) ** 2;
  const minCapacidad = (Q * n / (area(pico) * radio(pico) ** (2 / 3))) ** 2;
  const min = Math.max(pendienteMinimaPluvial(D), minCapacidad * (1 + 1e-10));
  if (min > max) return null;
  const evaluar = (S) => manning({ D, S, n, Q });
  if (evaluar(max).tau < 1.5) return null;
  const natural = Math.max(pendienteMinimaPluvial(D), terreno);
  if (!ajustar) {
    if (natural < minCapacidad || natural > max) return null;
    const h = evaluar(natural);
    return h.tau >= 1.5 ? { ...h, D, S: natural, n } : null;
  }
  const base = Math.min(max, Math.max(min, terreno));
  const S = evaluar(base).tau >= 1.5 ? base : bisecar((s) => evaluar(s).tau, 1.5 + 1e-10, base, max);
  return { ...evaluar(S), D, S, n };
}

function leerPluvial(camaras, tramos) {
  // Los campos tributarios se agregan después de la longitud y la vía del formato sanitario.
  const aportes = tramos.split(/\r?\n/).filter((linea) => linea.trim()).map((linea) => {
    const campos = linea.includes(';') ? linea.split(';').map((v) => v.trim()) : linea.trim().split(/\s+/);
    const base = campos.slice(0, 3);
    let extras = campos.slice(3);
    const explicito = linea.includes(';');
    const tieneVia = extras.findIndex((v) => /^[PV]$/i.test(v));
    const L = explicito || tieneVia === 1 || (tieneVia < 0 && extras.length === 1) ? extras.shift() : '';
    const via = explicito || tieneVia >= 0 ? extras.shift() : '';
    const num = (v) => v ? Number(v.replace(',', '.')) : undefined;
    const [area, C, sanitario] = extras;
    return { base: [...base, L, via].join(';'), area_ha: num(area), C: num(C), Qsanitario: num(sanitario),
      invalido: extras.length > 3 };
  });
  const red = leerSanitario(camaras, aportes.map(({ base }) => base).join('\n'));
  return { ...red, tramos: red.tramos.map((t, i) => {
    const { area_ha, C, Qsanitario, invalido } = aportes[i];
    if (invalido) red.errores.push(`Demasiados campos en el tramo ${t.id}.`);
    return { ...t, area_ha, C, Qsanitario };
  }) };
}

function ordenarRed(camaras, tramos) {
  const nodos = new Map();
  for (const c of camaras) {
    if (!c.id || nodos.has(c.id) || ![c.x, c.y, c.terreno].every(Number.isFinite)) {
      throw new RangeError(`Cámara inválida o repetida: ${c.id ?? 'sin identificador'}.`);
    }
    nodos.set(c.id, { ...c, entradas: [], calculados: [] });
  }
  const ids = new Set();
  for (const t of tramos) {
    const a = nodos.get(t.a), b = nodos.get(t.b);
    const L = t.L ?? (a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0);
    if (!t.id || ids.has(t.id) || !a || !b || a.salida || !positivo(L) || (t.via && !['P', 'V'].includes(t.via))) {
      throw new RangeError(`Tramo inválido, repetido o con salida múltiple: ${t.id ?? 'sin identificador'}.`);
    }
    ids.add(t.id);
    a.salida = { ...t, L };
    b.entradas.push(a);
  }
  const orden = [...nodos.values()].filter((c) => !c.salida);
  if (orden.length !== 1 || nodos.size < 2) throw new RangeError('Ingresa una red con al menos dos cámaras y una única descarga.');
  for (const c of orden) orden.push(...c.entradas);
  if (orden.length !== nodos.size) throw new RangeError('La red contiene un ciclo.');
  return { nodos, orden: orden.reverse() };
}

function lluviaDeDiseno(d, tc, A, AC, Qsanitario) {
  const lluvia = intensidadIDF({ ...d, t: tc });
  const caudal = racional({ C: AC / A, A, i: lluvia.i });
  if (!caudal.ok) throw new RangeError(caudal.errores[0]);
  const sanitario = Qsanitario / 1000;
  const Q = sanitario > 0.05 * caudal.Q ? caudal.Q + sanitario : caudal.Q;
  return { lluvia, caudal, Q };
}

function iterarViaje({ d, D, n, terreno, L, tcEntrada, A, AC, Qsanitario, ajustar }) {
  let tt = L / (60 * 5);
  let ultimo;
  for (let iteracion = 1; iteracion <= 40; iteracion++) {
    const tc = tcEntrada + tt;
    const { lluvia, caudal, Q } = lluviaDeDiseno(d, tc, A, AC, Qsanitario);
    const h = dimensionarPluvial(D, Q, n, terreno, d.yDmax, ajustar);
    if (!h) return null;
    const viaje = L / (60 * h.v);
    const diferencia = Math.abs(viaje - tt) / viaje;
    const resultado = { h, lluvia, caudal, Q, tc, tt: viaje, iteracion, diferencia };
    if (diferencia <= 1e-8) return resultado;
    // Amortigua los cambios de régimen de caudal combinado alrededor del 5 %.
    ultimo = diferencia <= 0.10 ? resultado : undefined;
    tt = (tt + viaje) / 2;
  }
  return ultimo ?? null;
}

function resolverTramo(t, a, b, d) {
  const area = t.area_ha ?? d.area_ha;
  const C = t.C ?? d.C;
  const Qsanitario = t.Qsanitario ?? 0;
  if (!Number.isFinite(area) || area < 0 || !coeficiente(C) || !Number.isFinite(Qsanitario) || Qsanitario < 0) {
    throw new RangeError('Revisa el área directa, el coeficiente C y el caudal sanitario.');
  }
  const previos = a.calculados;
  const A = area + previos.reduce((s, p) => s + p.A, 0);
  const AC = area * C + previos.reduce((s, p) => s + p.AC, 0);
  if (!(AC > 0)) throw new RangeError('El área tributaria efectiva debe ser positiva.');
  const referencia = RETORNOS[A > 10 ? 3 : A >= 2 ? 2 : d.zona === 'comercial' ? 1 : 0];
  const entrada = tiempoEntrada({ ...d.escurrimiento, ...t.escurrimiento, C });
  const inicio = Math.max(10, Math.min(20, entrada.te));
  const tcEntrada = previos.length ? Math.max(entrada.te, ...previos.map((p) => p.tcLlegada)) : inicio;
  const terreno = (a.terreno - b.terreno) / t.L;
  const Dmin = Math.max(!previos.length && d.justificacion150?.trim() ? 150 : 200, ...previos.map((p) => p.D * 1000));
  const impuesto = d.diametrosPorTramo?.[t.id];
  const n = t.n ?? d.n;
  if (!positivo(n)) throw new RangeError('El n de Manning debe ser positivo.');
  const candidatos = DIAMETROS.filter((mm) => mm >= Dmin - 1e-8 && (impuesto === undefined || mm === impuesto));
  let diseno;
  let ajustado = false;
  for (const ajustar of [false, true]) {
    for (const mm of candidatos) {
      diseno = iterarViaje({ d, D: mm / 1000, n, terreno, L: t.L, tcEntrada, A, AC, Qsanitario, ajustar });
      if (diseno) break;
    }
    if (diseno) {
      ajustado = ajustar;
      break;
    }
  }
  if (!diseno) throw new RangeError('Sin diámetro admisible o sin convergencia del tiempo de viaje dentro de ±10 %.');
  const { h, lluvia, caudal, Q, tc, tt, iteracion, diferencia } = diseno;
  const rec = 1;
  const claveEntrada = Math.min(...previos.map((p) => p.fondoCamara + p.D));
  const fondoA = Math.min(claveEntrada, a.terreno - rec, b.terreno - rec + h.S * t.L) - h.D;
  const fondoB = fondoA - h.S * t.L;
  const fondoCamara = Math.min(fondoB, fondoA - terreno * t.L);
  const avisos = [...entrada.avisos, ...lluvia.avisos, ...caudal.avisos];
  if (ajustado) avisos.push('Se ajustó la pendiente porque ningún diámetro admisible cumplió con la pendiente base.');
  if (!previos.length && inicio !== entrada.te) avisos.push('Se limitó el tc de arranque al intervalo de 10 a 20 min.');
  if (d.f < referencia[1]) avisos.push(`Tr menor que el mínimo de ${referencia[1]} años para ${referencia[0]}.`);
  if (d.escurrimiento?.metodo === 'Kirpich' && (A > 50 || d.escurrimiento.S < 0.03 || d.escurrimiento.S > 0.10)) {
    avisos.push('Kirpich fuera de su rango de referencia: área ≤ 50 ha y pendiente de 3 a 10 %.');
  }
  return { ...t, ...h, Qll: h.Qll * 1000, A, AC, C, area_ha: area, Dmin, tc, tcEntrada, te: entrada.te, tt, tcLlegada: tcEntrada + tt,
    iteraciones: iteracion, errorViaje: diferencia,
    i: lluvia.i, iBase: lluvia.base, reduccion: caudal.factor, Qpluvial: caudal.Q,
    Qsanitario, Q: Q * 1000, fondoA, fondoB, fondoCamara, rec, avisos };
}

function calcularPluvial(datos = {}) {
  const d = { f: 5, estacion: 'paz-baja', factorClimatico: 1, n: 0.013, yDmax: 0.85,
    escurrimiento: { metodo: 'FAA', L: 30, S: 0.02, m: 0.10, a: 2 }, ...datos };
  d.yDmax ??= 0.85;
  const red = typeof d.camaras === 'string' ? leerPluvial(d.camaras, d.tramos ?? '') : d;
  const r = { ok: false, camaras: [], tramos: [], avisos: [], errores: [...(red.errores ?? [])], entrada: d };
  if (r.errores.length) return r;
  try {
    if (!(d.yDmax >= 0.50 && d.yDmax <= 0.90)) throw new RangeError('y/D máximo debe estar entre 0,50 y 0,90.');
    r.avisos.push(`y/D máximo ${d.yDmax} · SELECCIONADO · ${CRITERIO_YD}.`);
    r.coeficientes = [{ nombre: 'y/D máximo', valor: d.yDmax, fuente: CRITERIO_YD, estado: 'SELECCIONADO' }];
    if (d.superficie && d.C !== undefined && (!coeficiente(d.C) || d.C < d.superficie.min || d.C > d.superficie.max)) {
      throw new RangeError('El coeficiente C por defecto está fuera del rango de la superficie elegida.');
    }
    const { nodos, orden } = ordenarRed(red.camaras ?? [], red.tramos ?? []);
    for (const a of orden) {
      if (!a.salida) continue;
      const b = nodos.get(a.salida.b);
      try {
        const t = resolverTramo(a.salida, a, b, d);
        a.tramo = t;
        b.calculados.push(t);
        r.tramos.push(t);
        r.avisos.push(...t.avisos.map((aviso) => `${t.id}: ${aviso}`));
      } catch (error) {
        if (!(error instanceof RangeError)) throw error;
        throw new RangeError(`${a.salida.id}: ${error.message}`);
      }
    }
    r.camaras = orden.map(({ id, x, y, terreno, calculados, tramo }) => {
      const fondo = Math.min(tramo?.fondoA ?? Infinity, ...calculados.map((t) => t.fondoCamara));
      const clave = tramo ? tramo.fondoA + tramo.D : fondo + Math.max(...calculados.map((t) => t.D));
      const caidas = calculados.map((t) => {
        const caida = Math.max(0, t.fondoB - Math.max(fondo, clave - t.D), t.fondoB - t.fondoCamara);
        return { tramo: t.id, caida, tipoCaida: caida > 0.75 ? 'Bajante' : caida > 1e-9 ? 'Caída interior' : '' };
      });
      const caida = Math.max(0, ...caidas.map((c) => c.caida));
      const profundidad = terreno - fondo;
      if (caida > 2.5) r.errores.push(`${id}: la caída supera 2,50 m.`);
      if (profundidad > 6) r.errores.push(`${id}: la profundidad supera 6,00 m.`);
      return { id, x, y, terreno, fondo, caida, caidas, profundidad,
        tc: tramo?.tcEntrada ?? Math.max(...calculados.map((t) => t.tcLlegada)),
        tipoCaida: caidas.find((c) => c.caida === caida)?.tipoCaida ?? '' };
    });
    r.ok = r.errores.length === 0;
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    r.errores.push(error.message);
  }
  return r;
}

module.exports = { ROTULO, NOTA_CLIMA, CLIMA, IDF, SUPERFICIES, RETORNOS, KERBY, SCS, MATERIALES,
  DIAMETROS, racional, Cponderado, intensidadIDF, kirpich, tiempoEntrada, pendienteMinimaPluvial, leerPluvial, calcularPluvial };
