const test = require('node:test');
const assert = require('node:assert/strict');
const { propiedades, bMaxEficiencia, bMinInfiltracion } = require('../src/calc/secciones');

test('rectangular de 2 m de ancho y 1 m de tirante', () => {
  const rectangular = propiedades('rectangular', { b: 2 }, 1);
  assert.deepEqual(rectangular, { A: 2, P: 4, T: 2, R: 0.5, D: 1 });
  assert.deepEqual(propiedades('trapezoidal', { b: 2, z: 0 }, 1), rectangular);
});

test('triangular con talud 1 y 1 m de tirante', () => {
  const { A, P, T } = propiedades('triangular', { z: 1 }, 1);
  assert.equal(A, 1);
  assert.equal(P, 2 * Math.sqrt(2));
  assert.equal(T, 2);
});

test('circular a medio llenar', () => {
  const diametro = 2;
  const { A, P, T } = propiedades('circular', { D: diametro }, diametro / 2);
  assert.equal(A, Math.PI * diametro ** 2 / 8);
  assert.equal(P, Math.PI * diametro / 2);
  assert.equal(T, diametro);
});

test('ancho de mínima infiltración equivale al doble del ancho eficiente', () => {
  assert.equal(bMinInfiltracion(0.85, 1.5), 2 * bMaxEficiencia(0.85, 1.5));
});
