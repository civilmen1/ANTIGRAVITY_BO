const { positivo, enRango } = require('../../../frava-agua/src/calc/tanque');
const { exigir } = require('../../../frava-muro/src/calc/empujes');
const { desarrolloBase } = require('../../../frava-viga/src/calc/detalle');
const { areaBarra } = require('../../../frava-viga/src/calc/seccion');
const { COMBINACIONES, raizFc } = require('./armado');

// C.7.1.2 y tabla C.7.2. Radio al eje y distancia hasta la cara exterior, en mm.
function doblez(db) {
  const exterior = (db > 25 ? 5 : 4) * db;
  const radio = exterior - db / 2, extension = 12 * db;
  return { exterior, radio, extension, alto: exterior + extension, arco: Math.PI * radio / 2 };
}

function aplastamiento(Pu, { cx, cy, h, fc, fcColumna = fc, B, L, x }) {
  exigir(positivo(fcColumna), 'La resistencia de la columna debe ser positiva.');
  const A1 = cx * cy * 1e6;
  const planta = x == null ? [B / cx, L / cy] : [2 * Math.min(x, L - x) / cx, B / cy];
  const factor = Math.max(1, Math.min(2, 1 + 4 * h / cx, 1 + 4 * h / cy, ...planta));
  const phiPnbColumna = 0.65 * 0.85 * fcColumna * A1 / 1000;
  const phiPnbZapata = 0.65 * 0.85 * fc * A1 * factor / 1000;
  const resistencia = Math.min(phiPnbColumna, phiPnbZapata);
  return { A1, factor, phiPnbColumna, phiPnbZapata, resistencia, AsPasadores: 0.005 * A1,
    cumple: Pu <= resistencia };
}

function validarDiametroPasador(diametro = 16) {
  exigir(enRango(diametro, 10, 32), 'El diámetro del pasador debe estar entre 10 y 32 mm.');
  return diametro;
}

function pasadores({ diametroPasador, fc, fcColumna = fc, fy, db, base }, minimo) {
  const diametro = validarDiametroPasador(diametroPasador);
  const barras = Math.max(4, Math.ceil(minimo / areaBarra(diametro) - 1e-9));
  const ldc = Math.max(200, 0.24 * fy / raizFc(fc) * diametro, 0.043 * fy * diametro);
  const { exterior, arco, extension } = doblez(diametro);
  const disponible = base - 2 * db - exterior;
  const traslapo = Math.max(300, (fy > 420 ? 0.13 * fy - 24 : 0.071 * fy) * diametro * (fcColumna < 21 ? 4/3 : 1));
  return { diametro, barras, As: barras * areaBarra(diametro), ldc, disponible, traslapo,
    longitud: disponible + traslapo + arco + extension, cumple: disponible >= ldc };
}

// C.22.4.7 y C.22.5.1. Vaciado contra el suelo, dimensiones en m.
function momentoSimple(h, fc, ancho = 1) {
  return h >= 0.2 ? 0.60 * 0.42 * raizFc(fc) * ancho * (h - 0.05) ** 2 / 6 * 1000 : 0;
}

function longitudGancho(fy, db, raiz, k, AsReq, colocado) {
  return Math.max(150, 8 * db, 0.24 * fy / raiz * db * k * Math.min(1, AsReq / colocado));
}

function anclaje({ fc, fy, db, h, rec }, { AsReq, barras }, vuelo, superior = false, sinAcero = false) {
  const disponible = vuelo * 1000 - rec;
  const datos = { vuelo, disponible, AsReq, barras };
  if (AsReq == null || barras == null) {
    return { ...datos, ld: null, ldh: null, tipo: sinAcero ? 'sin acero' : null, cumple: sinAcero };
  }
  const { K, raiz, l0 } = desarrolloBase({ fc, fy, diametro: db });
  const psi = superior && h * 1000 - rec - db > 300 ? 1.3 : 1;
  const ld = Math.max(300, psi * l0);
  const k = rec >= 65 ? 0.7 : 1, colocado = barras * areaBarra(db);
  const ldh = longitudGancho(fy, db, raiz, k, AsReq, colocado);
  const libre = h * 1000 - rec - 50, { alto } = doblez(db);
  const tipo = sinAcero ? 'sin acero' : disponible >= ld ? 'recta' :
    disponible >= ldh && alto <= libre ? 'gancho' : null;
  return { ...datos, K, psi, k, colocado, libre, alto, ld, ldh, tipo, cumple: tipo != null };
}

function traccionUnion({ PD, PL = 0, MxD = 0, MxL = 0, MyD = 0, MyL = 0, cx, cy }) {
  const casos = COMBINACIONES.map(([nombre, fd, fl]) => {
    const P = fd * PD + fl * PL;
    const Mx = fd * MxD + fl * MxL, My = fd * MyD + fl * MyL;
    return { nombre, P, Mx, My, indice: (Math.abs(Mx) / cx + Math.abs(My) / cy) / P };
  });
  const maximo = Math.max(...casos.map(c => c.indice));
  return { casos, maximo, traccion: maximo > (1 + 1e-9) / 6 };
}

const avisoTraccion = 'Hay tracción en la unión (C.15.8.1.3). Se requiere empalme clase B.';
const notaColumna = 'La columna debe llevar al menos las barras de la unión. Diseñe la columna en FRAVA Columna.';

function pruebasUnion(r) {
  const pruebas = [];
  if (r.conMomentos) pruebas.push([r.punzonamientoMomento.cumple,
    'Falla el punzonamiento con momento (C.11.11.7.2). Aumente la altura h.']);
  const u = r.unionMomento;
  if (u) pruebas.push([!!u.barras, 'Ningún arreglo cumple a tracción. Aumente la sección de la columna o el diámetro del pasador.'],
    [u.disponibleGancho >= u.ldh, 'No cabe el gancho de la unión. Aumente h o reduzca el diámetro del pasador.']);
  for (const n of r.pasadores1 ? [1, 2] : ['']) {
    const col = n ? ' de columna ' + n : '';
    pruebas.push([r['aplastamiento' + n].cumple, 'Falla el aplastamiento' + col + ' (C.15.8.1.1). Aumente la sección de la columna.'],
      [r['pasadores' + n].cumple, 'No se desarrollan los pasadores' + col + ' (C.12.3). Aumente la altura o reduzca su diámetro.']);
  }
  for (const [nombre, a] of anclajes(r)) pruebas.push([a.cumple,
    nombre + ' insuficiente (C.15.6 y C.12.5). Aumente la altura o el vuelo, o use una barra más delgada.']);
  return pruebas;
}

function anclajes(r) {
  return Object.keys(r).filter(k => k.startsWith('anclaje')).map(k =>
    ['Anclaje ' + k.slice(7).replace(/(\d)/, ' $1'), r[k]]);
}

module.exports = { momentoSimple, longitudGancho, validarDiametroPasador, aplastamiento, pasadores, anclaje, traccionUnion, pruebasUnion, avisoTraccion, notaColumna, anclajes, doblez };
