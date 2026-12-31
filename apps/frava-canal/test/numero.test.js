const test = require('node:test');
const assert = require('node:assert/strict');
const { num, control } = require('../src/draw/controlDocumento');

test('Resultados decimales sin exponentes y con un solo redondeo', () => {
  for (const [x, esperado] of [[0.333, '0.33'], [0.0143, '0.014'], [0.00183, '0.0018'],
    [0.09996, '0.10'], [1.005, '1.01'], [-0.0041, '-0.0041'], [0, '0.00'],
    [1234.567, '1234.57'], [1e-8, '0.000000010']]) assert.equal(num(x), esperado);
});

test('El incumplimiento queda visible y el uso conserva la precisión', () => {
  const minimo = control('Mínimo', 1.496, 1.5, 'm', false, true);
  assert.equal(minimo[1], '1.49 m');
  assert.equal(minimo[4], 1.5 / 1.496);
  assert.equal(control('Máximo', 1.504, 1.5, 'm', false)[1], '1.51 m');
});

test('El eje reduce divisiones cuando sus rótulos se repiten', () => {
  const { divisiones } = require('../src/draw/numero');
  assert.deepEqual(divisiones(1, 1.02, 2).map(x => num(x)), ['1.00', '1.01', '1.02']);
  assert.deepEqual(divisiones(1, 1.001, 2), [1]);
});

test('El límite puede coincidir con el cambio de orden de magnitud', () => {
  assert.equal(control('Mínimo', 0.09996, 0.1, 'm', false, true)[1], '0.099 m');
  assert.equal(control('Máximo', -0.09996, -0.1, 'm', false)[1], '-0.099 m');
  assert.equal(num(0.125, 'dato'), '0.125');
});
