const assert = require('node:assert/strict');
const test = require('node:test');
const { generarMemorias } = require('../tools/memorias_agua');

const sanitario = ['De', 'A', 'Tramo', 'A propia (ha)', 'A acum. (ha)', 'qu',
  'Q dom. propio (L/s)', 'Q dom. acum. (L/s)', 'Q CE propio (L/s)', 'Q CE acum. (L/s)',
  'Q inf. propio (L/s)', 'Q inf. acum. (L/s)', 'Qmáx (L/s)', 'Terreno inicial (m)', 'Terreno final (m)',
  'Solera inicial (m)', 'Solera final (m)', 'L (m)', 'S (‰)', 'D (mm)', 'Qll (L/s)', 'Vll (m/s)',
  'Qp/Qll', 'Vp (m/s)', 'h/D', 'τ (Pa)'];
const pluvial = ['De', 'A', 'Tramo', 'A propia (ha)', 'A acum. (ha)', 'Te (min)', 'Tt (min)', 'I (mm/h)', 'C',
  'Qmáx (L/s)', 'Terreno inicial (m)', 'Terreno final (m)', 'Solera inicial (m)', 'Solera final (m)',
  'Altura cámara inicial (m)', 'Altura cámara final (m)', 'Caída (m)', 'L (m)', 'S (‰)', 'D (mm)',
  'Qll (L/s)', 'Vll (m/s)', 'Qp/Qll', 'Vp (m/s)', 'h/D', 'τ (Pa)'];

const salidas = generarMemorias();
const columnas = (html) => Array.from(html.matchAll(/<th(?: [^>]*)?>([^<]+)<\/th>/g), ([, texto]) => texto);
const cuadro = (nombre) => salidas[nombre].html.split('Cuadro 1 · Cálculo hidráulico</h2>')[1].split('</table>')[0];

for (const [nombre, { html, entrada }] of Object.entries(salidas)) {
  test(`${nombre}: la primera sección documenta la tabla ingresada y su origen`, () => {
    assert.equal(html.match(/<h2>([^<]*)<\/h2>/)?.[1], '1. Datos de entrada');
    const seccion = html.split('<h2>1. Datos de entrada</h2>')[1].split('<h2>2.')[0];
    assert.deepEqual(columnas(seccion), [...entrada.tabla.encabezados, 'Dato', 'Valor', 'Unidad', 'Origen']);
    assert.match(seccion, /<td>—<\/td>/);
    assert.match(seccion, /<td>Por defecto · /);
    for (const [id] of entrada.tabla.filas) assert.ok(seccion.includes(`<td>${id}</td>`));
  });
}

test('Cuadros 1 de NB 688 y del Reglamento de Drenaje con sus encabezados exactos', () => {
  for (const [modo, unidad] of [['longitud', 'm'], ['area', 'ha']]) {
    assert.deepEqual(columnas(cuadro(`sanitario-${modo}`)), sanitario.map((c) => c === 'qu' ? `qu (L/s·${unidad})` : c));
  }
  assert.deepEqual(columnas(cuadro('pluvial')), pluvial);
});

for (const [modo, decimalesQu] of [['longitud', 6], ['area', 4]]) {
  test(`sanitario-${modo}: decimales de áreas y qu en el Cuadro 1`, () => {
    const filas = [...cuadro(`sanitario-${modo}`).matchAll(/<tr>(.*?)<\/tr>/g)].slice(1);
    assert.ok(filas.length > 0);
    const formatoArea = /^[\d.]+(?:,\d{1,3})?$/;
    const formatoQu = new RegExp(`^-?[\\d.]+(?:,\\d{1,${decimalesQu}})?$`);
    for (const [, fila] of filas) {
      const celdas = Array.from(fila.matchAll(/<td>([^<]*)<\/td>/g), ([, valor]) => valor);
      const [, , tramo, areaPropia, areaAcumulada, qu] = celdas;
      for (const area of [areaPropia, areaAcumulada]) {
        if (modo === 'longitud' && area === '—') continue;
        assert.match(area, formatoArea, tramo);
      }
      assert.match(qu, formatoQu, tramo);
    }
    const quTrazabilidad = salidas[`sanitario-${modo}`].html
      .match(/<th scope="row">Caudal unitario doméstico<\/th><td class="n">([^<]*)<\/td>/)?.[1];
    assert.match(quTrazabilidad, formatoQu);
  });
}
