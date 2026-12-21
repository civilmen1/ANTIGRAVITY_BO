const test = require('node:test');
const assert = require('node:assert/strict');
const { calcular, inicial } = require('../src/ui/datos');
const { casos, memorias } = require('../tools/memorias_pavimento');
const { OBRAS, abrir, volver } = require('../src/ui/menu');

test('Las tres obras abren con memoria válida y conservan el historial', () => {
  for (const { id } of OBRAS) {
    assert.equal(volver(abrir('inicio', id)), 'inicio');
    const { entrada, resultado, ok } = calcular(id, inicial[id]);
    assert.ok(ok);
    const html = memorias[id](entrada, resultado, { revision: 1, revisiones: [
      { rev: 0, motivo: 'Emisión' }, { rev: 1, motivo: 'Ajuste de prueba' },
    ] });
    assert.match(html, /6\. Control del documento/);
    assert.match(html, /Emisión.*Ajuste de prueba/s);
    assert.match(html, /Cálculo: FRAVA Pavimento v1\.0\.0/);
    assert.doesNotMatch(html, /FRAVA Canal|undefined|NaN/);
  }
});

test('El formulario acepta coma decimal y distingue opcionales de valores borrados', () => {
  const d = casos['flexible-cbr'];
  const calculo = calcular('flexible', { ...d, So: '0,49', base: { ...d.base, a: '' } });
  assert.ok(calculo.ok);
  assert.equal(calculo.entrada.So, 0.49);
  assert.ok(!('a' in calculo.entrada.base));
  assert.ok(!('Mr' in calculo.entrada));
  assert.equal(calcular('flexible', { ...d, CBR: '10' }).ok, false);
  assert.equal(calcular('flexible', { ...d, pi: '' }).ok, false);
  assert.equal(calcular('transito', { ...inicial.transito, crecimiento: '' }).ok, false);
});

test('La losa fuera del intervalo conserva el aviso y la verificación negativa', () => {
  const { entrada, resultado } = calcular('rigido', { ...inicial.rigido, W18: 1e9 });
  assert.equal(resultado.cumple, false);
  const html = memorias.rigido(entrada, resultado);
  assert.match(html, /No cumple/);
  assert.ok(resultado.avisos.every(aviso => html.includes(aviso)));
});

test('Flota TESA, LEF rígidos y escape de texto del usuario', () => {
  const { SN, ...d } = inicial.transito;
  assert.deepEqual(d.vehiculos.map(v => v.ejes.map(e => e.cargaT)), [[6, 11], [6, 11], [6, 18], [7, 15, 18], [7, 15, 23]]);
  const vehiculos = [{ ...d.vehiculos[4], nombre: '<bus>' }];
  const { entrada, resultado } = calcular('transito', { ...d, vehiculos, pavimento: 'rigido', D: 25 });
  assert.ok(calcular('rigido', { ...inicial.rigido, W18: resultado.W18 }).ok);
  const html = memorias.transito(entrada, resultado);
  assert.match(html, /DAP-04 p. 12/);
  assert.match(html, /Factor camión: &lt;bus&gt;/);
  assert.doesNotMatch(html, /<bus>/);
});
