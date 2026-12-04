const test = require('node:test');
const assert = require('node:assert/strict');
const { propiedades, centroide, bMaxEficiencia, bMinInfiltracion } = require('../src/calc/secciones');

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

test('parábola con p = y: geometría y radio con perímetro exacto', () => {
  const y = 1.25;
  const { T, A, P, R, D } = propiedades('parabolica', { p: y }, y);
  assert.ok(Math.abs(T - 2 * Math.SQRT2 * y) < 1e-9);
  assert.ok(Math.abs(A - (4 / 3) * Math.SQRT2 * y ** 2) < 1e-9);
  assert.ok(Math.abs(D - 2 * y / 3) < 1e-9);
  // R = y/2 corresponde al perímetro aproximado de Chow.
  const pasos = 10_000;
  const dx = T / pasos;
  let perimetro = 0;
  for (let i = 0; i < pasos; i++) {
    const x = -T / 2 + (i + 0.5) * dx;
    perimetro += Math.hypot(1, x / y) * dx;
  }
  assert.ok(Math.abs(P - perimetro) < 1e-6);
  assert.ok(Math.abs(R - A / perimetro) < 1e-9);
});

test('profundidad del centroide de las cinco secciones por integración de franjas', () => {
  const secciones = [
    ['rectangular', { b: 2 }],
    ['triangular', { z: 1.6 }],
    ['trapezoidal', { b: 1.3, z: 0.8 }],
    ['circular', { D: 1.6 }],
    ['parabolica', { p: 0.45 }],
  ];
  const y = 1.1;
  const pasos = 10_000;
  for (const [tipo, dims] of secciones) {
    let area = 0;
    let momento = 0;
    for (let i = 0; i < pasos; i++) {
      // Sustituir altura = y·t² suaviza el ancho cerca del fondo curvo.
      const t = (i + 0.5) / pasos;
      const altura = y * t ** 2;
      const dA = propiedades(tipo, dims, altura).T * 2 * y * t / pasos;
      area += dA;
      momento += (y - altura) * dA;
    }
    assert.ok(Math.abs(centroide(tipo, dims, y) - momento / area) < 1e-6, tipo);
  }
});
