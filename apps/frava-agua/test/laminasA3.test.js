const test = require('node:test');
const assert = require('node:assert/strict');
const { casosAduccionTabla, casosColectorTabla, casosObras, casoVertiente } = require('../tools/casos_agua');
const { calcularAduccion } = require('../src/calc/aduccion');
const { calcularSanitario } = require('../src/calc/sanitario');
const { calcularVertiente } = require('../src/calc/captacion');
const { calcularSumidero } = require('../src/calc/sumideros');
const { laminaAguaHtml, dxfAgua } = require('../src/draw/planosAgua');
const { laminaCaptacionHtml, dxfCaptacion } = require('../src/draw/planosCaptacion');
const { laminaSumideroHtml, dxfSumidero } = require('../src/draw/esquemasPluvial');
const { laminaCamaraHtml, dxfCamara } = require('../src/draw/laminaCamara');
const { laminaColectorHtml, dxfColector } = require('../src/draw/laminaColector');
const { laminaAduccionHtml, dxfAduccion } = require('../src/draw/laminaAduccion');

function comprobarHoja(html, dxf) {
  assert.ok((html.match(/data-vista=/g) || []).length >= 3);
  assert.match(html, /data-vista="VISTA ISOMÉTRICA"/);
  assert.match(dxf, /\nVISTA ISOMÉTRICA\n/);
  for (const [, atributos, valor] of html.matchAll(/<text ([^>]*)>([^<]*)<\/text>/g)) {
    assert.match(atributos, /font-size="(2\.5|3\.5|5|7|10)"/);
    assert.doesNotMatch(valor, /\d,\d/);
  }
  assert.doesNotMatch(dxf, /\d,\d/);
}

test('Las obras de Agua conservan la isométrica y el punto decimal en las dos salidas', () => {
  for (const [resultado, html, dxf] of [
    ...casosObras.map(([, calcular, entrada]) => [calcular(entrada), laminaAguaHtml, dxfAgua]),
    [calcularSumidero({}), laminaSumideroHtml, dxfSumidero],
    [calcularVertiente(casoVertiente), laminaCaptacionHtml, dxfCaptacion],
    [calcularSanitario(casosColectorTabla.colector_caidas), laminaCamaraHtml, dxfCamara],
  ]) comprobarHoja(html(resultado), dxf(resultado));
});

test('Cada hoja de perfil identifica el diámetro del tramo inicial', () => {
  for (const [r, generar, exportar] of [
    [calcularAduccion(casosAduccionTabla.diametros), laminaAduccionHtml, dxfAduccion],
    [calcularSanitario(casosColectorTabla.colector_largo), laminaColectorHtml, dxfColector],
  ]) {
    const { hojas, html } = generar(r);
    const paginas = html.split('<section>').slice(1);
    assert.equal(paginas.length, hojas.length);
    for (const [i, hoja] of hojas.entries()) {
      const dxf = exportar(r, {}, hoja.numero);
      comprobarHoja(paginas[i], dxf);
      const tramo = r.tramos.find(t => t.desde <= hoja.desde && t.hasta > hoja.desde) ?? hoja.segmentos[0].tramo;
      const diametro = 'Ø ' + (tramo.D * 1000).toFixed(2) + ' mm';
      assert.ok(paginas[i].includes(diametro));
      assert.ok(dxf.includes(diametro));
    }
  }
});
