const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularCanal } = require('../src/calc/canal');
const { dxfLamina } = require('../src/draw/dxfLamina');
const { dxfSeccion, escalaNormalizada } = require('../src/draw/seccion');
const { meta: { centinelas } } = require('../src/draw/plantillaLamina');
const casos = require('./casosDxf');

for (const [caso, entrada] of Object.entries(casos)) {
  test(`lámina DXF R2010 CR-01 · caso ${caso}`, () => {
    const r = calcularCanal(entrada);
    assert.equal(r.ok, true);
    const meta = { proyecto: ' Canal\r\nde prueba ', usuario: ' Equipo\tCAD ', fecha: '04/12/2026' };
    const { dxf, escala } = dxfLamina(r, meta);
    assert.equal(dxfSeccion(r, meta), dxf);
    assert.ok(dxf.startsWith('  0\nSECTION'));
    assert.ok(dxf.trimEnd().endsWith('EOF'));
    assert.ok(dxf.includes('AC1024'));
    for (const marca of ['__', ...Object.values(centinelas)]) assert.ok(!dxf.includes(marca));
    assert.match(dxf, /\nCANAL  DE PRUEBA\n/);
    assert.match(dxf, /\nEquipo CAD\n/);

    const lineas = dxf.split('\n');
    const handles = new Set();
    let semilla;
    let escalaCajetin;
    let tipo;
    let texto;
    for (let i = 0; i + 1 < lineas.length; i += 2) {
      const codigo = Number(lineas[i]);
      const valor = lineas[i + 1];
      if (codigo === 0) tipo = valor;
      if (codigo === 1) texto = valor;
      if (codigo === 2 && tipo === 'ATTRIB' && valor === 'ESCALA') escalaCajetin = texto;
      if (codigo === 5) {
        const handle = parseInt(valor, 16);
        if (lineas[i - 1] === '$HANDSEED') semilla = handle;
        else {
          assert.ok(!handles.has(handle), `handle duplicado: ${valor}`);
          handles.add(handle);
        }
      }
    }
    assert.ok(semilla > Math.max(...handles));
    assert.equal(escala, escalaNormalizada(r, 262 - 30, 150 - 45));
    assert.equal(escalaCajetin, `1:${escala}`);
  });
}
