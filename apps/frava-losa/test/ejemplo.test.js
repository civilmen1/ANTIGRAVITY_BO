const test = require('node:test');
const assert = require('node:assert/strict');
const { inicial, calcular } = require('../src/ui/datos');

test('el ejemplo inicial de panel produce resultado', () => {
  const r = calcular('panel', inicial.panel);
  assert.ok(r.ok);
  assert.ok(r.resultado);
  const { errorPlano, armadoLosa } = require('../src/draw/acerosLosa');
  assert.ok(!errorPlano(r, 1));
  assert.ok(armadoLosa(r, 1));
});
