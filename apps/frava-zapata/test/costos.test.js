const test = require('node:test');
const assert = require('node:assert/strict');
const { inicial, calcular } = require('../src/ui/datos');
const { vacio, fhwa, llevarDiseno, disenoZapata } = require('../src/ui/datosCostos');
const { acerosZapataCsv } = require('../src/draw/acerosZapata');
const { vistasCostos } = require('../../frava-canal/src/costos/graficasCostos');
const { memoriaCostosHtml } = require('../src/draw/memoriaCostos');

function llevar(d, tipo, cambios = {}) {
  const caso = calcular(tipo, { ...inicial[tipo], ...cambios });
  assert.ok(caso.ok, caso.errores.join(' '));
  return llevarDiseno(d, tipo, caso.entrada, caso.resultado);
}

test('La comparación abre vacía y el ejemplo FHWA ofrece las cuatro gráficas', () => {
  assert.deepEqual(vacio.precios, {});
  assert.equal(vacio.periodo, undefined);
  assert.equal(vacio.tasa, undefined);
  assert.equal(calcular('costos', vacio).resultado, null);
  const caso = calcular('costos', fhwa);
  assert.deepEqual(vistasCostos(caso).map(v => v.generar().id), ['flujo', 'componentes', 'tasa', 'total']);
  assert.equal(disenoZapata({ origen: 'pilote' }).ok, false);
});

test('Cada origen aporta cantidades por cimentación con el peso de su planilla y sin precios', () => {
  const tipos = ['verificar', 'dimensionar', 'combinada', 'cabezal'];
  const d = tipos.reduce((prev, tipo) => llevar(prev, tipo), fhwa);
  assert.equal(d.tasa, undefined);
  assert.deepEqual(d.alternativas.map(a => a.origen), tipos);
  for (const { origen, partidas, cumple } of d.alternativas) {
    const caso = calcular(origen, inicial[origen]);
    assert.equal(cumple, true);
    assert.ok(partidas.every(p => p.precio == null));
    const kg = acerosZapataCsv(caso).trim().split(',').at(-1);
    assert.equal(partidas[1].cantidad.toFixed(1), kg);
    assert.notEqual(partidas[1].cantidad, Number(kg));
  }
  const [aislada, , combinada, cabezal] = d.alternativas;
  assert.deepEqual(aislada.partidas.map(p => p.cantidad), [2, aislada.partidas[1].cantidad, 4, 6]);
  assert.deepEqual(combinada.condiciones, { columnas: 2, PD: 1300, PL: 800 });
  assert.equal(cabezal.partidas[3].cantidad, null);
  assert.equal(cabezal.partidas[4].cantidad, 4);
  assert.match(cabezal.partidas[4].concepto, /0\.4 m/);
});

test('Actualizar el cabezal conserva el precio cero y la excavación manual sin arrastrar acero obsoleto', () => {
  const d = llevar(vacio, 'cabezal');
  const [a] = d.alternativas;
  a.partidas[3].cantidad = '7.25';
  a.partidas[3].precio = '0';
  a.partidas[4].precio = '1200';
  const actualizado = llevar(d, 'cabezal', { h: .22 });
  const [b] = actualizado.alternativas;
  assert.equal(b.cumple, false);
  assert.equal(b.partidas[1].cantidad, null);
  assert.equal(b.partidas[3].cantidad, '7.25');
  assert.equal(b.partidas[3].precio, '0');
  assert.equal(b.partidas[4].precio, '1200');
  b.partidas[1].cantidad = '98';
  assert.equal(llevar(actualizado, 'cabezal', { h: .22 }).alternativas[0].partidas[1].cantidad, '98');
});

test('Se informan todas las diferencias conocidas y se excluye la opción barata que falla', () => {
  const d = llevar(llevar(vacio, 'combinada'), 'verificar', { MxD: 10, MyL: 5 });
  const avisos = calcular('costos', d).avisos.join(' ');
  for (const nombre of ['Columnas', 'Carga muerta', 'Carga viva', 'transversal fuera de las franjas'])
    assert.ok(avisos.includes(nombre));
  assert.doesNotMatch(avisos, /Momento/);
  const datos = llevar(d, 'cabezal', { Radm: 400 });
  for (const a of datos.alternativas) for (const p of a.partidas) {
    p.precio = a.cumple ? 1 : 0;
    p.cantidad ??= 6;
  }
  const caso = calcular('costos', { ...fhwa, alternativas: datos.alternativas });
  assert.ok(caso.ok);
  assert.ok(!caso.resultado.orden.includes(2));
  const html = memoriaCostosHtml(caso.entrada, caso.resultado);
  assert.match(html, /Momento Mx.*Momento My/);
  assert.match(html, /por cimentación/);
  assert.match(html, /El precio incluye el pilote completo con su longitud/);
  assert.doesNotMatch(html, /metro de muro|pavimento|compactación/i);
});
