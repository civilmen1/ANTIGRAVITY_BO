const test = require('node:test');
const assert = require('node:assert/strict');
const { calcular, inicial } = require('../src/ui/datos');
const { armadoViga, acerosVigaCsv } = require('../src/draw/acerosViga');
const { datosPlanoViga, planoVigaHtml, planoVigaDxf } = require('../src/draw/planosViga');

function ejemplo(luz = 6, f = {}, c = {}) {
  return armadoViga(luz, calcular('flexion', { ...inicial.flexion, ...f }),
    calcular('cortante', { ...inicial.cortante, ...c }));
}

test('La planilla suma los pesos antes de redondear y omite los estribos innecesarios', () => {
  assert.equal(acerosVigaCsv(ejemplo()), [
    'Posicion,Diametro_mm,Cantidad,Longitud_m,Peso_kg',
    'Inferior,16,5,6.00,47.4', 'Estribo,10,28,1.28,22.1', 'Total,,,,69.4', '',
  ].join('\n'));
  const sin = ejemplo(3, { Mu: 40, diametro: 12 }, { Vu: 25, diametro: 12 });
  assert.doesNotMatch(acerosVigaCsv(sin), /Estribo/);
  assert.match(planoVigaHtml(sin), /Sin estribos por cálculo/);
});

test('Los estribos quedan centrados a la separación del motor incluso en luces múltiplos de s', () => {
  for (const luz of [6, 6.6]) {
    const armado = ejemplo(luz);
    const [, v] = datosPlanoViga(armado).grupos;
    const xs = v.trazos.filter(t => t.capa === 'S-CONC-RBAR' && t.puntos[0][0] === t.puntos[1][0])
      .map(t => t.puntos[0][0] * v.factor);
    assert.equal(xs.length, luz === 6 ? 28 : 31);
    assert.equal(xs[0], -xs.at(-1));
    assert.ok(Math.abs(xs[1] - xs[0] - .22) < 1e-9);
  }
});

test('El PDF y el DXF contienen el armado adoptado y los datos de diseño', () => {
  const a = ejemplo(5, { barras: 4 });
  const html = planoVigaHtml(a), dxf = planoVigaDxf(a);
  assert.equal(html.match(/<circle /g).length, 4);
  assert.equal(dxf.match(/\nCIRCLE\n/g).length, 4);
  for (const texto of [html, dxf]) {
    for (const dato of ['4 Ø16', 'φMn', 'φVn', 'Indicadas', 'ACI 318-08, según NSR-10 Título C',
      'El acero superior y los portaestribos no se calculan.', 'FRAVA Viga v']) assert.ok(texto.includes(dato), dato);
    assert.doesNotMatch(texto, /undefined|NaN|preliminar/i);
  }
});

test('Rechaza luz inválida, errores de ambos motores, secciones distintas y flexión sin armado', () => {
  assert.throws(() => ejemplo(0), /luz/);
  assert.throws(() => ejemplo(6, { Mu: -1 }), /Mu/);
  assert.throws(() => ejemplo(6, {}, { Vu: -1 }), /Vu/);
  assert.throws(() => ejemplo(6, {}, { h: 600 }), /misma sección/);
  assert.throws(() => ejemplo(6, { Mu: 900 }), /sin armado|no tiene armado/);
});
