const test = require('node:test');
const assert = require('node:assert/strict');
const { casosAduccionTabla, casosColectorTabla, casosObras, casoVertiente } = require('../tools/casos_agua');
const { calcularAduccion } = require('../src/calc/aduccion');
const { calcularSanitario } = require('../src/calc/sanitario');
const { calcularVertiente } = require('../src/calc/captacion');
const { calcularSumidero } = require('../src/calc/sumideros');
const { componerAgua, datosPlanoAgua, laminaAguaHtml, dxfAgua } = require('../src/draw/planosAgua');
const { datosLaminaCaptacion, laminaCaptacionHtml, dxfCaptacion } = require('../src/draw/planosCaptacion');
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

test('La planta de red conserva los resultados por tramo en PDF y DXF', () => {
  const { calcularRed } = require('../src/calc/red');
  const { casoRedTabla } = require('../tools/casos_agua');
  const { laminaRedHtml, dxfRed } = require('../src/draw/plantaRed');
  const r = calcularRed(casoRedTabla);
  const html = laminaRedHtml(r);
  for (const [, altura] of html.matchAll(/font-size="([^"]+)"/g)) assert.ok(['2.5', '3.5', '5', '7'].includes(altura));
  const dxf = dxfRed(r);
  assert.doesNotMatch(html, />[^<]*\d,\d[^<]*<\/text>/);
  assert.doesNotMatch(dxf, /\d,\d/);
  for (const plano of [html, dxf]) {
    for (const t of r.tramos) {
      for (const dato of [t.id, (1000 * t.D).toFixed(2), t.L.toFixed(2), t.Q.toFixed(3), t.v.toFixed(2)]) {
        assert.ok(plano.includes(dato), dato);
      }
    }
  }
});

test('Las dos flechas A-A conservan el lado de entrada al mirar hacia arriba de la planta', () => {
  for (const datos of [
    datosLaminaCaptacion(calcularVertiente(casoVertiente)),
    ...casosObras.map(([, calcular, entrada]) => datosPlanoAgua(calcular(entrada))),
  ]) {
    const [planta, , corte] = componerAgua(datos).grupos;
    const entrada = corte.rotulos.find(t => /^(Entrada |Afloramiento)/.test(t.valor));
    // En el tanque y la CRP la planta solo indica el eje, con ingreso por la izquierda.
    const fuente = planta.rotulos.find(t => t.valor === 'Afloramiento');
    const ladoPlanta = fuente ? Math.sign(fuente.p[0] - planta.centro[0]) : -1;
    const ladoCorte = Math.sign(entrada.p[0] - corte.centro[0]);
    const letras = planta.rotulos.filter(t => t.valor === 'A');
    assert.equal(letras.length, 2);
    for (const { p: [x, y] } of letras) {
      const flecha = planta.trazos.find(({ puntos: p }) => p.length === 5 &&
        p[0][0] === x && p[1][0] === x && Math.abs(p[0][1] - y) < 10 &&
        p[2][0] < x && p[4][0] > x);
      assert.ok(flecha, datos.titulo);
      const [cola, punta, ala] = flecha.puntos;
      const sentido = Math.sign(punta[1] - ala[1]);
      assert.equal(Math.sign(punta[1] - cola[1]), sentido);
      assert.equal(ladoPlanta * sentido, ladoCorte, datos.titulo);
    }
  }
});

test('La salida para PDF y SVG conserva el contenido anterior al cambio de color DXF', () => {
  const meta = { fecha: '04/12/2026' };
  const html = laminaSumideroHtml(calcularSumidero({}), meta);
  assert.equal(require('node:crypto').createHash('sha256').update(html).digest('hex'),
    'd1ee6d76596f9b3f14a390f49fc9f186849f8b1c9d1e599027e8c2af8d8fd097');
});
