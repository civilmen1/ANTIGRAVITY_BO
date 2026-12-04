const { pendienteAmm } = require('../calc/canal');
const { calcularResalto } = require('../calc/resalto');
const { metodoDirecto, metodoTramosFijos } = require('../calc/remanso');
const { calcularAforo, resolverCarga, resolverAbertura, resolverLongitud } = require('../calc/aforos');
const { camposVisibles } = require('./formulario');

const HERRAMIENTAS = [['canal', 'Canal'], ['resalto', 'Resalto'], ['remanso', 'Remanso'], ['caudales', 'Caudales']];
const INICIAL_RESALTO = {
  seccion: 'rectangular', b: '2', z: '1.5', D: '3', p: '1', Q: '5',
  conocido: 'y1', y1: '0.40', y2: '1.60',
};
const INICIAL_REMANSO = {
  seccion: 'trapezoidal', b: '2', z: '1.5', D: '3', Q: '5', n: '0.015',
  S0: '0.001', unidadPendiente: 'm/m', metodo: 'directo', y1: '2.5', y2: '1.3',
  dx: '-25', tramos: '20',
};
const INICIAL_AFORO = {
  tipo: 'francis', modo: 'Q', L: '1', N: '0', h: '0.20', Q: '0.16457',
  forma: 'circular', diametro: '0.20', ancho: '0.20', alto: '0.20', Cd: '0.61',
  b: '1', y1: '1', a: '0.20', Cc: '0.61', W: "1'", Ha: '0.20', Hb: '',
  Lc: '1', B: '2', Q1: '2', P: '', Hd: '', h2: '', C: '', Kp: '', Ka: '', Cm: '',
};
const INICIAL_POR_TIPO = {
  creager: { ...INICIAL_AFORO, tipo: 'creager', L: '10', h: '1' },
  crestaAncha: { ...INICIAL_AFORO, tipo: 'crestaAncha', b: '2', h: '0.30', Cd: '' },
  lateral: { ...INICIAL_AFORO, tipo: 'lateral', P: '0.5' },
};

const GARGANTAS = ['3"', '6"', '9"', "1'", "1.5'", "2'", "3'", "4'", "5'", "6'", "7'", "8'"];
const TIPOS_AFORO = [
  ['orificio', 'Orificio'], ['compuerta', 'Compuerta'], ['francis', 'Vertedero Francis'],
  ['thomson', 'Vertedero triangular Thomson'], ['parshall', 'Parshall'],
  ['creager', 'Vertedero Creager'], ['crestaAncha', 'Vertedero de cresta ancha'],
  ['lateral', 'Vertedero lateral'],
];
const CAMPOS_AFORO = {
  orificio: ['Cd'], compuerta: ['b', 'y1', 'Cc'], francis: ['L', 'N'], thomson: [], parshall: ['W', 'Hb'],
  creager: ['L', 'P', 'Hd', 'N', 'Kp', 'Ka', 'C'],
  crestaAncha: ['b', 'Lc', 'P', 'h2', 'Cd'],
  lateral: ['B', 'P', 'Q1', 'y1', 'Cm'],
};
const OPCIONALES_AFORO = ['Hb', 'P', 'Hd', 'h2', 'Cd', 'Cm', 'C', 'Kp', 'Ka'];
const VARIABLES_AFORO = { compuerta: 'a', parshall: 'Ha', lateral: 'L' };
const num = (texto) => String(texto ?? '').trim() === '' ? NaN : Number(String(texto).replace(',', '.'));
const numeros = (datos, claves) => Object.fromEntries(claves.map((clave) => [clave, num(datos[clave])]));
const dimensiones = (seccion) => camposVisibles({ seccion, modo: 'fijo', revestimiento: 'geomembrana' });

function camposResalto(d) {
  return ['Q', ...dimensiones(d.seccion), d.conocido];
}

function camposRemanso(d) {
  return ['Q', 'n', 'S0', ...dimensiones(d.seccion).filter((campo) => campo !== 'p'),
    'y1', d.metodo === 'directo' ? 'y2' : 'dx', 'tramos'];
}

function camposAforo(d) {
  if (!Object.hasOwn(CAMPOS_AFORO, d.tipo)) return [];
  const forma = d.tipo === 'orificio'
    ? ['forma', ...(d.forma === 'circular' ? ['diametro'] : ['ancho', 'alto'])]
    : [];
  const variable = VARIABLES_AFORO[d.tipo] ?? 'h';
  return [...forma, ...CAMPOS_AFORO[d.tipo], d.modo === 'Q' ? variable : 'Q'];
}

function entradaResalto(d) {
  return {
    seccion: d.seccion, dims: numeros(d, dimensiones(d.seccion)),
    ...numeros(d, ['Q', d.conocido]),
  };
}

function entradaRemanso(d) {
  return {
    seccion: d.seccion, dims: numeros(d, dimensiones(d.seccion).filter((campo) => campo !== 'p')),
    ...numeros(d, ['Q', 'n', 'y1', 'tramos', d.metodo === 'directo' ? 'y2' : 'dx']),
    S0: pendienteAmm(num(d.S0), d.unidadPendiente),
  };
}

function entradaAforo(d) {
  const entrada = { tipo: d.tipo };
  for (const campo of camposAforo(d)) {
    const opcional = OPCIONALES_AFORO.includes(campo) && !(d.tipo === 'lateral' && campo === 'P');
    if (opcional && !String(d[campo] ?? '').trim()) continue;
    if (campo === 'forma') entrada.forma = d.forma;
    else if (campo === 'W') {
      const rotulo = String(d.W);
      entrada.W = GARGANTAS.includes(rotulo)
        ? num(rotulo.slice(0, -1)) * 0.3048 / (rotulo.endsWith('"') ? 12 : 1)
        : NaN;
    } else {
      entrada[campo] = num(d[campo]);
    }
  }
  return entrada;
}

function calcularResaltoUI(d) {
  return calcularResalto(entradaResalto(d));
}

function calcularRemansoUI(d) {
  if (d.seccion === 'parabolica') {
    return { ok: false, errores: ['El método de remanso no admite la sección parabólica.'] };
  }
  try {
    const metodo = d.metodo === 'directo' ? metodoDirecto : metodoTramosFijos;
    return { ok: true, errores: [], ...metodo(entradaRemanso(d)) };
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    return { ok: false, errores: [error.message] };
  }
}

function calcularAforoUI(d) {
  const entrada = entradaAforo(d);
  if (d.modo === 'Q') return calcularAforo(entrada);
  if (d.tipo === 'lateral' && d.modo === 'L') return resolverLongitud(entrada);
  if (d.tipo === 'compuerta') return resolverAbertura(entrada);
  return resolverCarga(entrada);
}

module.exports = {
  HERRAMIENTAS, INICIAL_RESALTO, INICIAL_REMANSO, INICIAL_AFORO, INICIAL_POR_TIPO, GARGANTAS, TIPOS_AFORO,
  entradaResalto, entradaRemanso, entradaAforo, camposResalto, camposRemanso, camposAforo,
  calcularResaltoUI, calcularRemansoUI, calcularAforoUI,
};
