const { exigir } = require('../../../frava-muro/src/calc/empujes');
const { positivo } = require('../../../frava-agua/src/calc/tanque');
const { areaBarra } = require('../../../frava-viga/src/calc/seccion');
const { num } = require('../../../frava-canal/src/draw/numero');

const camposEstribo = ['diametroEstribo', 'fyEstribo', 'ramasEstribo', 'separacionRamas', 'sEstribo'];

function validarEstribos(p) {
  if (!camposEstribo.some(k => Object.hasOwn(p, k))) return null;
  const { diametroEstribo: db, fyEstribo: fy, ramasEstribo: n, separacionRamas: t, sEstribo: s } = p;
  exigir(!p.hAbaco, 'Quite el ábaco o seleccione Sin estribos.');
  exigir(positivo(db) && db <= 16, 'Indique un diámetro de estribo positivo de hasta 16 mm.');
  exigir(positivo(fy) && fy <= 420, 'Indique fy del estribo positivo de hasta 420 MPa.');
  exigir(Number.isInteger(n) && n >= 2 && n % 2 === 0, 'Indique un número par de ramas por fila, mínimo 2.');
  const recubrimientoBarras = p.recubrimiento + db;
  const d = p.h - recubrimientoBarras - p.diametro;
  const minimo = Math.max(150, 16 * db);
  exigir(d >= minimo, 'Aumente h a ' + num(minimo + recubrimientoBarras + p.diametro) + ' mm o más para d ≥ máx(150 mm, 16Ø).');
  exigir(positivo(s) && s <= d / 2, 'Indique separación entre filas positiva de hasta d/2 = ' + num(d / 2) + ' mm.');
  const ancho = Math.min(p.c1, p.c2);
  exigir(positivo(t) && t <= 2 * d, 'Indique separación entre ramas positiva de hasta 2d = ' + num(2 * d) + ' mm.');
  exigir((n - 1) * t <= ancho, 'Reduzca la separación entre ramas a ' + num(Math.floor(100 * ancho / (n - 1)) / 100) + ' mm o menos para caber en la columna.');
  return { recubrimientoBarras };
}

// CR11.11.3 y C.11.11.7.2. En borde se cierra solo el área, no la línea resistente.
function lineaExterior(p, c, d, alcance) {
  const g = (p.ramasEstribo - 1) * p.separacionRamas / 2;
  const [x, y] = [p.c1, p.c2].map(l => l / 2 + alcance + d / 2);
  let vertices;
  if (!c.libres.length) {
    vertices = [[x, g], [g, y], [-g, y], [-x, g], [-x, -g], [-g, -y], [g, -y], [x, -g], [x, g]];
  } else {
    const girar = c.direccion === 2;
    const [a, b, o] = girar ? [y, x, -p.c2 / 2] : [x, y, -p.c1 / 2];
    vertices = [[o, b], [g, b], [a, g], [a, -g], [g, -b], [o, -b]].map(v => girar ? v.reverse() : v);
  }
  return vertices;
}

function propiedadesExterior(p, c, d, alcance) {
  const vertices = lineaExterior(p, c, d, alcance);
  let dobleArea = 0, bo = 0;
  const tramos = [];
  for (const [k, a] of vertices.entries()) {
    const b = vertices[(k + 1) % vertices.length];
    const D = a[0] * b[1] - b[0] * a[1];
    dobleArea += D;
    const L = k === vertices.length - 1 ? 0 : Math.hypot(b[0] - a[0], b[1] - a[1]);
    bo += L;
    tramos.push({ a, b, L, D });
  }
  const area = Math.abs(dobleArea) / 2e6;
  const ejes = [0, 1].map(i => {
    const valores = vertices.map(v => v[i]);
    const min = Math.min(...valores), max = Math.max(...valores);
    const momento = tramos.reduce((s, { a, b, L }) => s + L * (a[i] + b[i]) / 2, 0);
    const centro = momento / bo;
    const inercia = tramos.reduce((s, { a, b, L }) => {
      const u = a[i] - centro, v = b[i] - centro;
      return s + L * (u * u + u * v + v * v) / 3;
    }, 0);
    const e = Math.max(max - centro, centro - min);
    return { min, max, ancho: max - min, centro, momento, inercia, J: d * inercia, e };
  });
  return { bo, area, dobleArea, tramos, ejes };
}

function seccionExterior(p, c, d, qu, alcance) {
  const { bo, area, ejes } = propiedadesExterior(p, c, d, alcance);
  const Vu = qu * (c.trib[0] * c.trib[1] - area) + c.extra;
  const transferencias = c.transferencias.map(({ direccion, M, modo }) => {
    const i = direccion - 1, { ancho, J, e } = ejes[i];
    const gammaV = modo === 'flexion' ? 0 : 1 - 1 / (1 + 2 / 3 * Math.sqrt(ancho / ejes[1 - i].ancho));
    const vu = Vu * 1000 / (bo * d) + gammaV * M * 1e6 * e / J;
    return { direccion, M, gammaV, J, vu };
  });
  const vuMax = Math.max(...transferencias.map(t => t.vu));
  const phiVn = .75 * .17 * Math.min(8.3, Math.sqrt(p.fc));
  return { bo, area, Vu, phiVn, vuMax, cumple: vuMax <= phiVn, transferencias };
}

function limitesFilas(d, s, direcciones) {
  const menor = Math.min(...direcciones.map(e => e.ln));
  return { menor, minimo: Math.ceil(d / s - 1e-9), maximo: Math.floor(300 * menor / s + 1e-9) };
}

function reforzarColumna(p, c, { dp, qu, direcciones, fcCorte }) {
  if (c.cumple || c.tipo === 'esquina') return null;
  const brazos = 4 - c.libres.length;
  const Av = brazos * p.ramasEstribo * areaBarra(p.diametroEstribo);
  const phiVc = Math.min(c.phiVn, .75 * .17 * Math.sqrt(fcCorte));
  const phiVs = .75 * Av * p.fyEstribo / (c.bo * p.sEstribo);
  const phiVn = Math.min(phiVc + phiVs, .75 * .5 * Math.sqrt(fcCorte));
  const { minimo, maximo } = limitesFilas(dp, p.sEstribo, direcciones);
  let filas = minimo;
  let exterior = seccionExterior(p, c, dp, qu, filas * p.sEstribo);
  while (!exterior.cumple && filas < maximo) {
    filas++;
    exterior = seccionExterior(p, c, dp, qu, filas * p.sEstribo);
  }
  const cumple = c.vuMax <= phiVn && exterior.cumple && filas <= maximo;
  return { brazos, phiVc, phiVs, phiVn, filas, alcance: filas * p.sEstribo, exterior, cumple };
}

module.exports = { camposEstribo, validarEstribos, reforzarColumna, seccionExterior, lineaExterior, propiedadesExterior, limitesFilas };
