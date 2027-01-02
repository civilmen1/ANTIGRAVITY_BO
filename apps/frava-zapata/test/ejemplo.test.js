const test = require('node:test');
const assert = require('node:assert/strict');
const { inicial, calcular } = require('../src/ui/datos');

test('el ejemplo inicial de dimensionar produce resultado', () => {
  const r = calcular('dimensionar', inicial.dimensionar);
  assert.ok(r.ok);
  assert.ok(r.resultado);
});
