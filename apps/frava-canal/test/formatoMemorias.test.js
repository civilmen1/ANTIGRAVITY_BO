const test = require('node:test');
const assert = require('node:assert/strict');
const { control, cuadroControles, documentoHtml } = require('../src/draw/controlDocumento');

test('Uso compara demanda y capacidad antes de redondear y se omite sin razón física', () => {
  const filas = [
    control('Resistencia', 0.104, 0.101, 'kN', true, true),
    control('Presión', 15, 10, 'kPa', false),
  ];
  const [titulos, resistencia, presion] = cuadroControles(filas);
  assert.deepEqual(titulos, ['Comprobación', 'Calculado', 'Límite', 'Estado', 'Uso']);
  assert.deepEqual(resistencia, ['Resistencia', '0.10 kN', '≥ 0.10 kN', 'Cumple', '0.97']);
  assert.deepEqual(presion, ['Presión', '15.00 kPa', '≤ 10.00 kPa', 'No cumple', '1.50']);
  assert.equal(cuadroControles([control('Contacto', -1, 0, 'kPa', false, true)])[0].length, 4);
});

const opciones = {
  app: 'Viga', prefijo: 'FV', tipo: 'flexion', entrada: { h: 500 }, meta: { revision: 3 },
  titulo: 'Flexión', resumen: [['Altura', 500, 'mm'], ['Ancho', 300, 'mm']],
  secciones: '<h2>Datos de entrada</h2><h2>Método y ecuaciones</h2><h2>Resultados</h2>',
};

test('La numeración, el pie y el veredicto pertenecen al documento completo', () => {
  const html = documentoHtml({ ...opciones, controles: [control('Flexión', 11, 10, 'kN·m', false)] });
  assert.match(html, /FV-FLEXION-[A-F0-9]{6} · Rev\. 3/);
  assert.match(html, /counter\(page\).*counter\(pages\)/);
  assert.match(html, /No cumple · rige Flexión, 1\.10/);
  assert.ok(html.indexOf('class="resumen"') < html.indexOf('1. Datos de entrada'));
  assert.match(html, /<section class="control"><h2>6\. Control del documento/);
});

test('El punto decimal se aplica al texto sin alterar las coordenadas SVG', () => {
  const html = documentoHtml({ ...opciones, avisos: ['Macizar 0,45 m'],
    figuras: '<svg><path d="M1,2 L3,4"/><text>0,25 m</text></svg>' });
  assert.match(html, /Sin límites que verificar · 1 observación/);
  assert.match(html, /Macizar 0\.45 m/);
  assert.match(html, /M1,2 L3,4/);
  assert.match(html, /<text>0\.25 m/);
});
