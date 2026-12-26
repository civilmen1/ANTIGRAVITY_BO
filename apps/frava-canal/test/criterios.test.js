const test = require('node:test');
const assert = require('node:assert/strict');
const { anchoSoleraSugerido, VILLON } = require('../src/calc/criterios');

test('ancho de solera sugerido conserva los límites de la tabla de Villón', () => {
  for (const [Q, b] of [[0.05, 0.30], [0.1, 0.50], [0.2, 0.75], [0.4, 0.75], [0.41, 1.00]]) {
    assert.deepEqual(anchoSoleraSugerido(Q), { b, fuente: VILLON });
  }
});

test('ancho sugerido requiere un caudal numérico, positivo y finito', () => {
  for (const Q of [0, -1, 'sin caudal', '0.2', NaN, Infinity]) {
    assert.equal(anchoSoleraSugerido(Q), null);
  }
});
