const test = require('node:test');
const assert = require('node:assert/strict');
const { optimizarDiseno } = require('../src/calc/optimizar');

const calcular = ({ x }) => ({
  ok: Number(x) >= 2,
  errores: Number(x) < 2 ? ['x debe ser ≥ 2'] : [],
  avisos: Number(x) > 5 ? ['x debe ser ≤ 5'] : [],
});
const buscar = (x, ajustes) => optimizarDiseno({
  datos: { x, caudal: '3.25' }, calcular,
  variables: [{ campo: 'x', min: 0, max: 10, paso: 0.1 }], ...ajustes,
});

test('elige el punto válido más cercano de la malla', () => {
  const r = buscar('1,3');
  assert.deepEqual(r.cambios, [{ campo: 'x', antes: '1,3', despues: '2.0' }]);
  assert.equal(r.datos.caudal, '3.25');
  assert.deepEqual(r.despues, { errores: [], avisos: [] });
});

test('un diseño limpio se evalúa una sola vez', () => {
  let llamadas = 0;
  const r = buscar('3', { calcular: (d) => {
    llamadas++;
    return calcular(d);
  } });
  assert.equal(llamadas, 1);
  assert.equal(r.evaluaciones, 1);
  assert.equal(r.mejoro, false);
  assert.deepEqual(r.cambios, []);
});

test('las propuestas respetan los límites y el presupuesto de evaluación', () => {
  const datos = { x: '1.3' };
  const visitados = [];
  const r = buscar(datos.x, {
    variables: [{ campo: 'x', min: 1.23, max: 1.87, paso: 0.1 }],
    maxEvaluaciones: 4,
    calcular: (d) => {
      visitados.push(Number(d.x));
      return calcular(d);
    },
  });
  assert.ok(visitados.length > 1 && visitados.length <= 4);
  assert.equal(r.evaluaciones, visitados.length);
  assert.ok(visitados.every((x) => x >= 1.23 && x <= 1.87));
  assert.equal(r.mejoro, false);
  assert.deepEqual(r.despues.errores, ['x debe ser ≥ 2']);
});

test('recorre todas las opciones y desempata por cercanía al valor original', () => {
  const r = buscar('8', { variables: [{ campo: 'x', opciones: ['2', '3', '4', '8', '10'] }] });
  assert.equal(r.datos.x, '4');
  assert.equal(r.evaluaciones, 5);
});

test('un aviso común a todos los diseños se informa por separado', () => {
  const r = buscar('5.2', {
    calcular: (d) => {
      const calculo = calcular(d);
      return { ...calculo, avisos: [...calculo.avisos, 'Verificar en obra'] };
    },
  });
  assert.equal(r.datos.x, '5.0');
  assert.deepEqual(r.informativos, ['Verificar en obra']);
  assert.deepEqual(r.despues.avisos, r.informativos);
});

test('la búsqueda es determinista', () => {
  assert.deepEqual(buscar('1.3'), buscar('1.3'));
});

test('una evaluación fallida sin mensajes también se puede corregir', () => {
  const r = buscar('1.3', { calcular: ({ x }) => ({ ok: Number(x) >= 2 }) });
  assert.equal(r.datos.x, '2.0');
  assert.equal(r.mejoro, true);
});

test('conserva el texto de un número equivalente al corregir otra variable', () => {
  const r = optimizarDiseno({
    datos: { x: '2.5', y: '0' },
    calcular: ({ y }) => ({ ok: Number(y) >= 1 }),
    variables: [
      { campo: 'x', min: 0, max: 5, paso: 0.05 },
      { campo: 'y', min: 1, max: 5, paso: 0.05 },
    ],
  });
  assert.equal(r.datos.x, '2.5');
  assert.deepEqual(r.cambios, [{ campo: 'y', antes: '0', despues: '1.00' }]);
});
