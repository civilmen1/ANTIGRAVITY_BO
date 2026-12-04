const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularCanal } = require('../src/calc/canal');
const { SECCIONES, REVESTIMIENTOS, compatible } = require('../src/calc/revestimientos');
const {
  INICIAL, opcionesRevestimiento, normalizar, entradaMotor, camposVisibles, cambiarUnidadPendiente,
} = require('../src/ui/formulario');

test('ofrece los revestimientos compatibles y etiqueta la tierra sin n', () => {
  const circular = opcionesRevestimiento('circular').map(([clave]) => clave);
  assert.ok(!circular.includes('tierra'));
  assert.ok(!circular.includes('geomembrana'));
  const trapezoidal = opcionesRevestimiento('trapezoidal');
  assert.equal(trapezoidal.length, 6);
  assert.deepEqual(trapezoidal[0], ['concreto', 'Concreto · n 0.014']);
  assert.deepEqual(trapezoidal.find(([clave]) => clave === 'tierra'), ['tierra', 'Tierra (sin revestir)']);
});

test('normaliza la tierra y la mínima infiltración al pasar a rectangular', () => {
  const datos = normalizar({ ...INICIAL, seccion: 'rectangular', revestimiento: 'tierra', modo: 'infiltracion' });
  assert.equal(datos.revestimiento, 'concreto');
  assert.equal(datos.modo, 'automatico');
});

test('convierte los datos a SI y envía solo las dimensiones aplicables', () => {
  const circular = entradaMotor({ ...INICIAL, seccion: 'circular', modo: 'fijo', D: '1,25', S: '0,5', unidadPendiente: '%' });
  assert.equal(circular.seccion, 'circular');
  assert.equal(circular.S, 0.005);
  assert.equal(circular.diametro, 1.25);
  assert.equal(circular.espesor, 0.075);
  assert.ok(!Object.hasOwn(circular, 'z'));
  assert.ok(!Object.hasOwn(circular, 'b'));
  assert.equal(entradaMotor({ ...INICIAL, revestimiento: 'tierra' }).suelo, INICIAL.suelo);
  assert.equal(entradaMotor({ ...INICIAL, revestimiento: 'geomembrana' }).espesor, 0.0015);
});

test('m/m, % y ‰ conservan la pendiente al cambiar de unidad', () => {
  const original = { ...INICIAL, S: '0,001', unidadPendiente: 'm/m' };
  let datos = original;
  for (const unidad of ['%', '‰', 'm/m']) {
    datos = cambiarUnidadPendiente(datos, unidad);
    assert.equal(datos.unidadPendiente, unidad);
    assert.ok(Math.abs(entradaMotor(datos).S - entradaMotor(original).S) <= 1e-12);
  }
  assert.equal(cambiarUnidadPendiente(original, '%').S, '0.1');
  assert.equal(cambiarUnidadPendiente(original, '‰').S, '1');
});

test('muestra los campos de la sección, el criterio y el material elegidos', () => {
  assert.ok(!camposVisibles({ ...INICIAL, seccion: 'triangular', modo: 'fijo' }).includes('b'));
  const circular = camposVisibles({ ...INICIAL, seccion: 'circular', modo: 'fijo' });
  assert.ok(circular.includes('D'));
  assert.ok(!circular.includes('z'));
  assert.ok(!camposVisibles({ ...INICIAL, revestimiento: 'geomembrana' }).includes('espesor'));
  assert.ok(camposVisibles({ ...INICIAL, revestimiento: 'tierra' }).includes('suelo'));
});

for (const seccion of SECCIONES) {
  for (const revestimiento of Object.keys(REVESTIMIENTOS)) {
    if (!compatible(seccion, revestimiento)) continue;
    test(`calcula Q = 0.5 m³/s y S = 1 ‰ para ${seccion} con ${revestimiento}`, () => {
      const datos = normalizar({ ...INICIAL, seccion, revestimiento, Q: '0.5', S: '1', unidadPendiente: '‰' });
      const resultado = calcularCanal(entradaMotor(datos));
      assert.equal(resultado.ok, true, resultado.errores?.join('\n'));
    });
  }
}
