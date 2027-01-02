const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { catalogo, series } = require('../src/calc/catalogoSobopret');
const { calcularVigueta } = require('../src/calc/vigueta');

const base = { paso: 500, h: 200, ln: 4.5, apoyo: 100, cargaMuerta: 1.5, cargaViva: 2 };

test('Las 24 filas SOBOPRET coinciden celda por celda con la fuente salvo la exclusión documentada', () => {
  const ruta = path.resolve(__dirname, '../../../codex/fuentes/viguetas-sobopret.csv');
  const [cabecera, ...filas] = fs.readFileSync(ruta, 'utf8').trim().split(/\r?\n/);
  assert.deepEqual(series, cabecera.split(';').slice(7));
  assert.equal(filas.length, 24);
  assert.equal(catalogo.length, filas.length);
  filas.forEach((linea, i) => {
    const [tipo, ...campos] = linea.split(';');
    const valores = campos.map(Number);
    if (valores[0] === 710 && valores[1] === 170) {
      assert.equal(valores[10], 2206.60);
      assert.ok(valores[10] < valores[9]);
      valores[10] = null;
    }
    const f = catalogo[i];
    assert.deepEqual([f.tipo, f.paso, f.h, f.altoComplemento, f.anchoComplemento, f.hormigon,
      f.peso, ...series.map(s => f.momentos[s])], [tipo, ...valores], linea);
  });
});

test('La selección manual conserva la serie mínima y advierte del macizado por extremo', () => {
  const { resultado: r, avisos } = calcularVigueta({ ...base, serie: 'VT30' });
  assert.equal(r.serieMinima, 'VT40');
  assert.equal(r.serie, 'VT30');
  assert.equal(r.cumpleFlexion, false);
  assert.equal(r.cumple, false);
  assert.equal(r.macizado, 0.45);
  assert.ok(avisos.some(a => /0,45 m.*cada apoyo.*peso adicional/.test(a)));
  assert.deepEqual(r.loseta, { As: 90, sMax: 250 });
  assert.equal(r.alternativas.length, 24);
});

test('VT50 de 710/170 queda fuera tanto en selección manual como automática', () => {
  const datos = { ...base, paso: 710, h: 170, ln: 6, cargaViva: 2.5 };
  const { resultado: r, avisos } = calcularVigueta(datos);
  assert.deepEqual(r.series.VT50, { momento: null, cumple: false });
  assert.ok(avisos.some(a => /VT50.*menor.*VT40/.test(a)));
  assert.equal(calcularVigueta({ ...datos, serie: 'VT50' }).ok, false);
});

test('El largo incluye las dos entregas y se informa cuando ninguna serie alcanza', () => {
  assert.equal(calcularVigueta({ ...base, apoyo: undefined }).ok, false);
  assert.equal(calcularVigueta({ ...base, ln: 8.3 }).resultado.cumpleLargo, true);
  const { resultado: r, avisos } = calcularVigueta({ ...base, ln: 8.301 });
  assert.equal(r.cumpleLargo, false);
  assert.equal(r.serie, null);
  assert.equal(r.momentoSerie, null);
  assert.ok(avisos.some(a => /Ninguna serie/.test(a)));
});
