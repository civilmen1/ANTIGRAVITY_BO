const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularInfiltracion, comparar, TABLA_K } = require('../src/calc/infiltracion');
const { memoriaInfiltracionHtml } = require('../src/draw/memoriaInfiltracion');

// Bagatzi, p. 40, con b y n supuestos en la tarea 053.
const BAGATZI = { Q0: 2, b: 1, Z: 1.5, n: 0.025, S: 0.0008, L: 9 };
function cerca(actual, esperado) {
  assert.ok(Math.abs(actual - esperado) <= 1e-4 * Math.abs(esperado), `${actual} ≈ ${esperado}`);
}

test('geometría y velocidad por el tirante normal de Bagatzi', () => {
  const r = calcularInfiltracion(BAGATZI);
  assert.equal(r.ok, true);
  for (const [dato, valor] of Object.entries({ y: 1.02867, A: 2.61592, p: 4.70892, v: 0.764551 })) {
    cerca(r[dato], valor);
  }
});

// Las tasas impresas tienen menos cifras que P y el perímetro de referencia.
const REFERENCIA = [
  ['ingham', undefined, 0.0103604, 1.90676, 1.90581, '0.1901'],
  ['etcheverry', 0.50, 0.0112505, 1.89875, 1.89757, '0.2064'],
  ['pavlovski', 1e-5, 0.000614335, 1.99447, 1.99447, '0.01127'],
  ['davisWilson', 15, 0.00804044, 1.92764, 1.92699, '0.1475'],
  ['punjab', 0.02, 0.0295468, 1.73408, 1.72521, '0.5421'],
  ['kostiakov', 1e-5, 0.000545071, 1.99509, 1.99509, '0.01000'],
  ['moritz', 0.15, 0.00909776, 1.91812, 1.91702, '0.1669'],
];

for (const [metodo, coeficiente, P, QfConstante, QfPromedio, tasa] of REFERENCIA) {
  test(`Bagatzi por ${metodo}`, () => {
    const entrada = { ...BAGATZI, metodo };
    const promedio = calcularInfiltracion(entrada);
    const constante = calcularInfiltracion({ ...entrada, criterioR: 'constante' });
    assert.ok(promedio.ok && constante.ok);
    assert.equal(promedio.coeficiente, coeficiente);
    cerca(promedio.P, P);
    cerca(promedio.Qf, QfPromedio);
    cerca(constante.Qf, QfConstante);
    cerca(promedio.tasa, P * 86400 / (4.70892 * 1000));
    assert.equal(promedio.tasa.toFixed(tasa.split('.')[1].length), tasa);
    assert.equal(promedio.entrada.criterioR, 'promedio');
    assert.equal(promedio.eficiencia, promedio.Qf / BAGATZI.Q0);
    assert.equal(promedio.perdidaTotal, BAGATZI.Q0 - promedio.Qf);
  });
}

test('K usa el extremo más permeable de la clase y convierte a m/s', () => {
  const clase = TABLA_K.find(({ clase }) => clase === 'Tierra franco arcillosa');
  const r = calcularInfiltracion({ ...BAGATZI, metodo: 'pavlovski', clase: clase.clase });
  cerca(r.Kms, 1e-7);
  assert.equal(r.coeficientes.find(({ dato }) => dato === 'K (cm/s)').estado, 'SELECCIONADO');
  const propio = calcularInfiltracion({ ...BAGATZI, metodo: 'pavlovski', K: 5e-6 });
  cerca(propio.Kms, 5e-8);
  cerca(propio.P, r.P / 2);
  assert.equal(propio.coeficientes.find(({ dato }) => dato === 'K (cm/s)').estado, 'Dato del usuario');
});

test('criterio final resuelve r con el caudal final en la misma sección', () => {
  const r = calcularInfiltracion({ ...BAGATZI, criterioR: 'final' });
  assert.ok(r.ok);
  const { P } = calcularInfiltracion({ ...BAGATZI, Q0: r.Qf, L: 0 });
  assert.ok(Math.abs(r.Qf - BAGATZI.Q0 * (1 - P / r.Qf * BAGATZI.L)) < 1e-9);
  assert.ok(r.Qf < calcularInfiltracion(BAGATZI).Qf);
});

test('un tramo que agota el caudal devuelve error', () => {
  for (const criterioR of ['constante', 'promedio', 'final']) {
    const r = calcularInfiltracion({ ...BAGATZI, L: 200, criterioR });
    assert.equal(r.ok, false);
    assert.deepEqual(r.errores, ['el tramo pierde todo el caudal']);
  }
});

test('Davis recomienda revestir para Punjab', () => {
  assert.equal(calcularInfiltracion({ ...BAGATZI, metodo: 'punjab' }).revestir, true);
  assert.equal(calcularInfiltracion(BAGATZI).revestir, false);
  assert.ok(calcularInfiltracion({ ...BAGATZI, metodo: 'davisWilson' }).avisos.includes(
    'Unidades de Cd dudosas en la fuente (Villón p. 35); usar como comparación',
  ));
});

test('pérdidas y eficiencia del canal revestido', () => {
  const r = calcularInfiltracion({ ...BAGATZI, espesor: 0.10, kRevestimiento: 2e-6 });
  assert.ok(r.ok);
  const rev = r.revestimiento;
  cerca(rev.Kms, 2e-8);
  cerca(rev.uginchus.P, 0.000587260);
  cerca(rev.uginchus.tasa, 0.0107751);
  cerca(rev.hinds.P, 0.000664918);
  assert.equal(rev.hinds.tasa, 0.0122);
  cerca(rev.factor.P, 0.00134686);
  cerca(rev.factor.tasa, 0.13 * r.tasa);
  cerca(rev.Qf, 1.994713);
  cerca(rev.eficiencia, rev.Qf / BAGATZI.Q0);
  assert.ok(r.avisos.includes('La fórmula impresa usa una sola pared inclinada; posible errata, no verificada'));
});

test('comparación ordenada por P y con coeficientes ajustables por método', () => {
  assert.deepEqual(comparar(BAGATZI).map(({ metodo }) => metodo),
    ['punjab', 'etcheverry', 'ingham', 'moritz', 'davisWilson', 'pavlovski', 'kostiakov']);
  const filas = comparar({
    ...BAGATZI, metodo: 'pavlovski', K: 2e-5, coeficientesPorMetodo: { punjab: { Cp: 0.01 } },
  });
  cerca(filas.find(({ metodo }) => metodo === 'punjab').P, 0.0295468 / 2);
  cerca(filas.find(({ metodo }) => metodo === 'pavlovski').P, 0.000614335 * 2);
  cerca(filas.find(({ metodo }) => metodo === 'kostiakov').P, 0.000545071);
});

test('la memoria incluye comparación, ecuaciones, avisos y trazabilidad de K', () => {
  const r = calcularInfiltracion({ ...BAGATZI, metodo: 'pavlovski', espesor: 0.1, kRevestimiento: 2e-6 });
  const html = memoriaInfiltracionHtml(r);
  for (const texto of ['Punjab', 'ec. 2.10', 'K (cm/s)', 'K (m/s)', 'SELECCIONADO', 'DERIVADO',
    'VERIFICADO', 'Unidades de Cd dudosas', 'posible errata']) {
    assert.ok(html.includes(texto), texto);
  }
});

test('el caudal final converge en toda la malla del mapa de pérdidas', () => {
  // Dos de estos puntos oscilaban por la tolerancia del tirante y daban «no convergió».
  for (let i = 0; i <= 16; i++) for (let j = 0; j <= 16; j++) {
    const r = calcularInfiltracion({ Q0: 1.4 + 1.2 * i / 16, b: 1, Z: 1.5, n: 0.025, S: 0.0008, L: 6.3 + 5.4 * j / 16 });
    assert.ok(r.ok, r.errores.join());
    assert.ok(Math.abs(r.Qf - (r.entrada.Q0 - r.perdidaTotal)) < 1e-9);
  }
});
