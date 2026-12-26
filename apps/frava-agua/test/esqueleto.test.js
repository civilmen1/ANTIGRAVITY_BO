const test = require('node:test');
const assert = require('node:assert/strict');

test('FRAVA Agua alcanza los módulos compartidos de FRAVA Canal', () => {
  const { optimizarDiseno } = require('../../frava-canal/src/calc/optimizar');
  const { encuadrar } = require('../../frava-canal/src/draw/encuadre');
  assert.equal(typeof optimizarDiseno, 'function');
  assert.equal(typeof encuadrar, 'function');
});
