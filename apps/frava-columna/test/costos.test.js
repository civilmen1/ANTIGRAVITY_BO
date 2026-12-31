const test = require('node:test');
const assert = require('node:assert/strict');
const { inicial, calcular } = require('../src/ui/datos');
const { ejemplos, formas } = require('../src/ui/datosAxiales');
const { disenoColumna, llevarDiseno, vacio, fhwa, avisos } = require('../src/ui/datosCostos');

test('La comparación abre sin precios, tasa, período ni resultado', () => {
  assert.deepEqual(vacio.precios, {});
  assert.equal(vacio.tasa, undefined);
  assert.equal(vacio.periodo, undefined);
  assert.equal(calcular('costos', vacio).resultado, null);
  assert.equal(calcular('costos', fhwa).ok, true);
});

for (const [origen, tipo, datos, unidades] of [
  ['hormigon-rectangular', 'verificar', inicial.verificar, ['m³', 'kg', 'm²']],
  ['hormigon-circular', 'verificar', { ...inicial.verificar, seccion: 'circular', Mux: 80 }, ['m³', 'kg', 'm²']],
  ...Object.keys(formas).map(k => [k, 'acero-armada', ejemplos[k], ['kg']]),
  ['madera', 'madera', inicial.madera, ['m³']],
]) test('Cantidades por columna · ' + origen, () => {
  const { resultado: a } = disenoColumna({ tipo, datos, altura: '3,2', separacionEstribos: 150 });
  assert.equal(a.origen, origen);
  assert.equal(a.cumple, true);
  assert.equal(a.condiciones.altura, 3.2);
  assert.deepEqual(a.partidas.map(p => p.unidad), unidades);
  assert.ok(a.partidas.every(p => p.precio == null && p.cantidad > 0));
  if (tipo === 'madera') assert.ok(!('Pu' in a.condiciones));
});

test('El veredicto incluye la separación escrita y conserva las solicitaciones absolutas', () => {
  const datos = { ...inicial.verificar, Vux: -80, Muy: -10 };
  const { resultado: a } = disenoColumna({ tipo: 'verificar', datos, altura: 3, separacionEstribos: 400 });
  assert.equal(a.cumple, false);
  assert.equal(a.condiciones.Vux, 80);
  assert.equal(a.condiciones.Muy, 10);
  for (const altura of ['', 0, -1, 'abc', Infinity])
    assert.equal(disenoColumna({ tipo: 'verificar', datos, altura }).ok, false);
});

function llevarAcero(d, datos, altura) {
  const tipo = 'acero-armada';
  const { entrada, resultado } = calcular(tipo, datos);
  return llevarDiseno(d, entrada.forma, { tipo, datos: entrada, altura, resultado }, resultado);
}

test('Dos formas de acero conservan sus precios al actualizar y una pared esbelta pierde el peso anterior', () => {
  const d = llevarAcero(llevarAcero(fhwa, ejemplos.cajon, 5), ejemplos['cuatro-angulares'], 6);
  assert.deepEqual(d.alternativas.map(a => a.origen), ['cajon', 'cuatro-angulares']);
  assert.equal(d.periodo, undefined);
  assert.match(avisos(d).join(' '), /Altura.*Carga axial Pu/);
  d.alternativas[0].partidas[0].precio = '0';
  d.alternativas[1].partidas[0].precio = '12';
  const nuevo = llevarAcero(d, { ...ejemplos.cajon, espesor: 4 }, 5);
  assert.deepEqual(nuevo.alternativas.map(a => a.partidas[0].precio), ['0', '12']);
  assert.equal(nuevo.alternativas[0].cumple, false);
  assert.equal(nuevo.alternativas[0].partidas[0].cantidad, null);
});

test('Un precio cero es válido y la alternativa que falla queda fuera de la elección', () => {
  const d = llevarAcero(llevarAcero(vacio, { ...ejemplos.cajon, Pu: 9000 }, 5), ejemplos['dos-canales'], 5);
  d.alternativas.forEach((a, i) => { a.partidas[0].precio = i; });
  const { resultado } = calcular('costos', { ...fhwa, alternativas: d.alternativas });
  assert.equal(resultado.alternativas[0].inversion, 0);
  assert.equal(resultado.elegida, 1);
});
