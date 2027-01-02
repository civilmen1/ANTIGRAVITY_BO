const assert = require('node:assert/strict');
const test = require('node:test');
const { MATERIALES, perdidaHW, perdidaDW, viscosidad, celeridad, tiempoCritico } = require('../src/calc/tuberias');

const cerca = (valor, esperado) => assert.ok(Math.abs(valor / esperado - 1) < 1e-4, `${valor} ≠ ${esperado}`);

test('despeja Hazen-Williams en SI', () => {
  // 1000 × (0,010 / (0,2785 × 140 × 0,100^2,63))^(1/0,54) = 16,613340714 m.
  cerca(perdidaHW({ Q: 0.010, D: 0.100, C: 140, L: 1000 }), 16.613340714);
});

test('Darcy-Weisbach reproduce Reynolds y converge a Colebrook', () => {
  const Q = 0.010;
  const D = 0.100;
  const nu = 1.141e-6;
  const k = 0.01 / 1000;
  const r = perdidaDW({ Q, D, k, L: 1000, nu });
  cerca(r.Re, 4 * Q / (Math.PI * D * nu));
  const fColebrook = (-2 * Math.log10(k / (3.7 * D) + 2.51 / (r.Re * Math.sqrt(r.f)))) ** -2;
  assert.ok(Math.abs(r.f - fColebrook) < 1e-6);
  cerca(r.hf, 14.9903603);
  const laminar = perdidaDW({ Q: 1e-5, D, k, L: 1000, nu });
  cerca(laminar.f, 64 / laminar.Re);
});

test('interpola la Tabla 12 y conserva los datos ausentes', () => {
  cerca(viscosidad(5), 1.55e-6);
  cerca(viscosidad(15), 1.141e-6);
  assert.ok(Number.isNaN(viscosidad(30)));
  assert.equal(MATERIALES.pead.E, null);
  assert.equal(MATERIALES.pead.vMax, null);
});

test('celeridad del Anexo E con conversión de kgf a N', () => {
  // Para acero con anclaje continuo, c = 1 − 0,30² = 0,91 y K·D/(E·e) = 0,20.
  // a = √(2,10e8 × 9,80665 / [1000 × (1 + 0,20 × 0,91)]) = 1319,96145 m/s.
  const a = celeridad({ D: 0.100, e: 0.005, E: MATERIALES.aceroGalv.E });
  cerca(a, 1319.96145);
  cerca(tiempoCritico(1000, a), 1.51519577);
});
