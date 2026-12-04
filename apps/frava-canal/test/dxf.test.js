const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularCanal } = require('../src/calc/canal');
const { dxfLamina } = require('../src/draw/dxfLamina');
const { dxfSeccion, escalaNormalizada, laminaHtml } = require('../src/draw/seccion');
const { meta } = require('../src/draw/plantillaLamina');
const casos = require('./casos-dxf.json');

for (const [nombre, entrada] of Object.entries(casos)) {
  test('DXF R2010 CR-01, caso ' + nombre, () => {
    const r = calcularCanal(entrada);
    assert.equal(r.ok, true);
    const ficha = { proyecto: '  Río\nSur  ', usuario: '  Ana\r\u0000Paz ', fecha: '04/12/2026' };
    const { escala, dxf } = dxfLamina(r, ficha);
    assert.equal(dxfSeccion(r, ficha), dxf);
    assert.ok(dxf.startsWith('  0\nSECTION\n'));
    assert.ok(dxf.trimEnd().endsWith('EOF'));
    assert.match(dxf, /\nAC1024\n/);
    assert.doesNotMatch(dxf, /__/);
    for (const valor of Object.values(meta.centinelas)) assert.ok(!dxf.includes(valor));
    const grupos = dxf.slice(0, -1).split('\n');
    const handles = [];
    let seed;
    let escalaCajetin;
    for (let i = 0; i < grupos.length; i += 2) {
      const codigo = Number(grupos[i]);
      const valor = grupos[i + 1];
      if (codigo === 9 && valor === '$HANDSEED') {
        assert.equal(Number(grupos[i + 2]), 5);
        seed = parseInt(grupos[i + 3], 16);
        i += 2;
      } else if (codigo === 5 || codigo === 105) {
        handles.push(parseInt(valor, 16));
      }
      if (codigo === 2 && valor === 'ESCALA' && Number(grupos[i - 2]) === 100) {
        for (let j = i - 2; j >= 0 && Number(grupos[j]) !== 0; j -= 2) {
          if (Number(grupos[j]) === 1 && grupos[j + 1].startsWith('1:')) escalaCajetin = grupos[j + 1];
        }
      }
    }
    assert.equal(new Set(handles).size, handles.length);
    assert.ok(seed > Math.max(...handles));
    assert.equal(escala, escalaNormalizada(r, 232, 105));
    assert.equal(escala, laminaHtml(r).escala);
    assert.equal(escalaCajetin, '1:' + escala);
    assert.match(dxf, /\nRÍO SUR\n/);
    assert.match(dxf, /\nAna +Paz\n/);
  });
}
