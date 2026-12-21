const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularFlexionT } = require('../src/calc/flexionT');
const { calcularFlechaT } = require('../src/calc/flechaT');
const { calcularAlternativas } = require('../src/calc/alternativas');

const t = { forma: 'T', bw: 300, hf: 100, h: 600, L: 8, alaLibre: 2700, diametro: 25, Mu: 400 };
const aislada = { forma: 'aislada', bw: 300, bf: 600, hf: 150, h: 600, diametro: 32, barras: [3, 3] };

test('flexión T y L limita el ancho y llena primero la capa inferior', () => {
  const { resultado: r, notas } = calcularFlexionT(t);
  assert.equal(r.bf, 1900);
  assert.equal(r.nMaxCapa, 4);
  assert.deepEqual(r.barras, [4, 1]);
  assert.equal(r.dt, 537.5);
  assert.equal(r.d, 527.5);
  assert.ok(r.cumple && r.enAla);
  assert.match(notas.join(' '), /momento positivo.*acero de compresión/);
  assert.equal(calcularFlexionT({ ...t, forma: 'L' }).resultado.bf, 900);
  assert.equal(calcularFlexionT({ ...t, barras: [5, 0] }).resultado.cumpleCabida, false);
  assert.equal(calcularFlexionT({ ...t, Mu: 5000 }).resultado.barras, null);
});

test('bloque en el alma de una T aislada con ductilidad insuficiente', () => {
  const r = calcularFlexionT({ ...aislada, Mu: 600 }).resultado;
  assert.equal(r.enAla, false);
  assert.equal(r.d, 505.5);
  assert.ok(Math.abs(r.Mn - 824.5) < 1);
  assert.ok(Math.abs(r.et - 0.00296) < 0.00002);
  assert.equal(r.cumpleDuctilidad, false);
  assert.equal(r.cumple, false);
});

test('se rechazan materiales, separaciones y arreglos inválidos', () => {
  for (const cambio of [{ fc: 15 }, { separacionCapas: 24 }, { barras: [2, 3] }, { barras: [2.5, 0] }]) {
    assert.equal(calcularFlexionT({ ...t, ...cambio }).ok, false);
  }
});

test('flecha con eje neutro en el alma y con sección sin fisurar', () => {
  const r = calcularFlechaT({ ...aislada, L: 7, wD: 30, wL: 20, xi: 1.4 }).resultado;
  assert.ok(r.x > aislada.hf && r.Icr < r.Ig);
  assert.equal(r.lambda, 1.4);
  const fl = calcularFlechaT({ ...t, wD: 3, wL: 1, barras: [4, 0] }).resultado;
  assert.equal(fl.IeDL, fl.Ig);
  assert.ok(fl.yt > t.h / 2);
});

test('voladizo rectangular con carga uniforme y sin carga viva', () => {
  const carga = { L: 3, wD: 2, apoyo: 'voladizo', barras: [3, 0] };
  assert.equal(calcularFlechaT({ ...t, ...carga }).ok, false);
  const r = calcularFlechaT({ ...carga, forma: 'rectangular', b: 300, h: 600 }).resultado;
  assert.equal(r.hMinimo, 375);
  assert.equal(r.MaD, 9);
  assert.equal(r.flechaViva, 0);
  assert.equal(r.flechaD, 2 * 3000 ** 4 / (8 * r.Ec * r.Ig));
});

const tabla = { L: 15, apoyo: 'simple', wD: 18, wL: 12, pesoUnitario: 24, alturaMaxima: 1500,
  diametros: [20, 25, 32], fraccionSostenida: 0.3,
  hormigones: [{ nombre: 'H-10', fc: 10 }, { nombre: 'H-25', fc: 25 }],
  secciones: [{ forma: 'T', bw: 300, hf: 120, alaLibre: 3000 }, { forma: 'rectangular', b: 140 }] };

test('alternativas a 15 m conservan orden, peso del alma y filas sin dimensiones', () => {
  const { resultado: { filas }, notas } = calcularAlternativas(tabla);
  assert.deepEqual(filas.map(f => f.estado), ['no admisible', 'no admisible', 'cumple', 'sin solución']);
  assert.match(notas.join(' '), /17 MPa.*C.1.1.1/);
  for (const f of [filas[0], filas[1], filas[3]]) assert.ok(!('h' in f || 'barras' in f));
  const r = filas[2];
  assert.equal(r.h, 1100);
  assert.equal(r.pesoPropio, 7.92);
  assert.deepEqual(r.barras, [3, 3]);
  assert.ok(r.flechaTotal <= r.limiteTotal && r.phiMn >= r.Mu);
  const datos = { ...tabla.secciones[0], L: 15, h: r.h, diametro: r.diametro, fc: r.fc };
  assert.deepEqual(calcularFlexionT({ ...datos, Mu: r.Mu }).resultado.barras, [3, 2]);
  const fl = calcularFlechaT({ ...datos, wD: tabla.wD + r.pesoPropio, wL: 12,
    fraccionSostenida: 0.3, barras: [3, 2] }).resultado;
  assert.equal(fl.cumpleTotal, false);
});

test('alternativas exige peso unitario, luz admisible y paso positivo', () => {
  for (const cambio of [{ pesoUnitario: undefined }, { L: 15.1 }, { pasoAltura: 0 }]) {
    assert.equal(calcularAlternativas({ ...tabla, ...cambio }).ok, false);
  }
});
