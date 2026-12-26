const test = require('node:test');
const assert = require('node:assert/strict');
const { inicial, calcular } = require('../src/ui/datos');
const { OBRAS } = require('../src/ui/menu');
const { armadoTramo, acerosLosaCsv } = require('../src/draw/acerosLosa');
const { datosPlanoLosa, planoLosaHtml, planoLosaDxf } = require('../src/draw/planosLosa');

const maciza = cambios => calcular('unaDireccion', { ...inicial.unaDireccion, ...cambios });

test('El tramo interior cuenta ambos apoyos y reparte la temperatura por la luz', () => {
  const modelo = armadoTramo(maciza({ tramo: 'interior' }), 4.8, 1);
  assert.deepEqual(modelo.barras[1].trazos, [[2.6, 3.6], [0, 1]]);
  assert.match(acerosLosaCsv(modelo), /Superior interior,10,42,1.00,25.9\nTemperatura,10,16,4.80,47.4/);
});

test('El voladizo suma el anclaje y coloca la temperatura debajo del acero superior', () => {
  const modelo = armadoTramo(maciza({ tramo: 'voladizo', ln: 1.4 }), 4.8, 1);
  assert.match(acerosLosaCsv(modelo), /Superior interior,10,21,2.40,31.1/);
  const corte = datosPlanoLosa(modelo).grupos[1];
  const centros = corte.trazos.filter(t => t.radio);
  assert.equal(centros.length, 6);
  for (const [i, t] of centros.entries()) {
    const [x, y] = t.puntos[0];
    assert.ok(Math.abs((y - corte.centro[1]) * corte.factor - .055) < 1e-9);
    if (i) assert.ok(Math.abs((x - centros[i - 1].puntos[0][0]) * corte.factor - .24) < 1e-9);
  }
  assert.match(planoLosaHtml(modelo), /se ancla en el tramo vecino/);
});

test('La nervada muestra tres módulos y cuantifica el ancho completo', () => {
  const modelo = armadoTramo(calcular('nervada', inicial.nervada), 4.8, 0);
  assert.equal(acerosLosaCsv(modelo).split('\n').slice(1).join('\n'), 'Nervio inferior,12,16,4.00,56.8\nTotal,,,,56.8\n');
  const html = planoLosaHtml(modelo), dxf = planoLosaDxf(modelo);
  assert.equal(html.match(/<circle /g).length, 6);
  assert.equal(dxf.match(/\nCIRCLE\n/g).length, 6);
  for (const texto of [html, dxf]) {
    assert.match(texto, /Loseta: As ≥ 90 mm²\/m, s ≤ 250 mm/);
    assert.doesNotMatch(texto, /NaN|undefined/);
  }
});

test('Los datos de la lámina se validan sin alterar la memoria', () => {
  for (const ancho of [0, -1, NaN, Infinity]) assert.throws(() => armadoTramo(maciza(), ancho, 0), /ancho/);
  assert.throws(() => armadoTramo(maciza({ tramo: 'extremo' }), 5, 0), /extensión/);
  for (const tipo of ['unaDireccion', 'nervada']) {
    assert.deepEqual(OBRAS.find(o => o.id === tipo).entregables, ['Memoria', 'Plano', 'DXF', 'Aceros']);
  }
});

test('La sección de tres módulos comparte las barras con la perspectiva sin cuantificar la malla', () => {
  const modelo = armadoTramo(calcular('nervada', inicial.nervada), 4.8, 0);
  const { grupos: [, corte, iso], complemento } = datosPlanoLosa(modelo);
  const barras = corte.trazos.filter(t => t.radio);
  assert.equal(barras.length, 3 * modelo.r.nervio.positivo.barras);
  assert.ok(iso.trazos.filter(t => t.capa === 'S-CONC-RBAR').length > barras.length);
  assert.ok(corte.rotulos.some(t => t.valor === 'Malla esquemática'));
  assert.deepEqual(complemento.textos.filter(t => /^P\d/.test(t.valor)).map(t => t.valor), ['P1 · Nervio inferior']);
  assert.equal(complemento.textos.at(-1).valor, acerosLosaCsv(modelo).trim().split(',').at(-1));
});

test('La salida para PDF y SVG conserva el contenido anterior al cambio de color DXF', () => {
  const meta = { fecha: '04/12/2026' };
  const html = planoLosaHtml(armadoTramo(maciza({ tramo: 'interior' }), 4.8, 1), meta);
  assert.equal(require('node:crypto').createHash('sha256').update(html).digest('hex'),
    '6d6fe3578f0cf03313cb7a586ab741c18cde5fa48c52b6cccafab61bef1dc431');
});
