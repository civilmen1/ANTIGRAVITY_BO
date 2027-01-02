const test = require('node:test');
const assert = require('node:assert/strict');
const { inicial, calcular } = require('../src/ui/datos');

test('el ejemplo inicial de talud produce resultado', () => {
  const r = calcular('talud', inicial.talud);
  assert.ok(r.ok);
  assert.ok(r.resultado);
});
