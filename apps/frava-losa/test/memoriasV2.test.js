const test = require('node:test');
const assert = require('node:assert/strict');
const { calcular, inicial } = require('../src/ui/datos');
const { resumenUnaDireccion, memoriaUnaDireccionHtml } = require('../src/draw/memoriaUnaDireccion');
const { resumenNervada, memoriaNervadaHtml } = require('../src/draw/memoriaNervada');

for (const [tipo, resumen, memoria] of [
  ['unaDireccion', resumenUnaDireccion, memoriaUnaDireccionHtml],
  ['nervada', resumenNervada, memoriaNervadaHtml],
]) {
  test(tipo + ' · solo se validan y documentan los campos activos del tramo', () => {
    const datos = { ...inicial[tipo], vanos: '' };
    assert.equal(calcular(tipo, { ...datos, tramo: 'extremo' }).ok, false);
    assert.equal(calcular(tipo, { ...datos, tramo: 'interior' }).ok, false);
    assert.equal(calcular(tipo, { ...datos, diametro: '' }).ok, false);
    const { entrada, resultado } = calcular(tipo, { ...datos, tramo: 'voladizo', ln: '1,5' });
    assert.equal(entrada.ln, 1.5);
    const html = memoria(entrada, resultado);
    assert.doesNotMatch(html, /Número de vanos|Apoyo exterior|NaN|undefined/);
    assert.match(html, /Momento positivo( por nervio)?<\/td><td>—/);
    const { filas } = resumen(entrada, resultado);
    assert.ok(!filas.some(([nombre]) => nombre.includes('positivo') || nombre.includes('exterior')));
    assert.ok(filas.some(([nombre]) => nombre.includes('negativo interior')));
  });

  test(tipo + ' · controles y veredicto en tramos continuos y con sobrecarga', () => {
    for (const cambio of [{ tramo: 'interior' }, { tramo: 'extremo', apoyoExterior: 'libre' },
      { tramo: 'extremo', apoyoExterior: 'columna' }, { cargaViva: 5000 }]) {
      const { entrada, resultado } = calcular(tipo, { ...inicial[tipo], ...cambio });
      const { controles } = resumen(entrada, resultado);
      assert.equal(controles.every(([, , ok]) => ok), resultado.cumple);
      const html = memoria(entrada, resultado);
      assert.doesNotMatch(html, /undefined|NaN/);
      assert.ok(html.includes('Veredicto global · ' + (resultado.cumple ? 'Cumple' : 'No cumple')));
    }
  });
}

test('Nervada · la geometría aparece primero e identifica el límite incumplido', () => {
  const { entrada, resultado } = calcular('nervada', { ...inicial.nervada, s: 700, aligeramiento: 'removible' });
  const { filas } = resumenNervada(entrada, resultado);
  assert.ok(filas.slice(0, 4).every(([nombre]) => nombre.includes('C.8.13')));
  assert.match(filas[2][1], /No cumple/);
  assert.match(filas[3][1], /Cumple/);
});
