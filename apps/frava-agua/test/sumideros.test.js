const test = require('node:test');
const assert = require('node:assert/strict');
const { izzard, tipoSumidero, calcularSumidero } = require('../src/calc/sumideros');
const { laminaSumideroHtml } = require('../src/draw/esquemasPluvial');
const { memoriaSumideroHtml } = require('../src/draw/memoriaPluvial');

test('Izzard, velocidad y elección por pendiente', () => {
  const { Qo, Qadm, v } = izzard({ I: 0.01, z: 16, n: 0.016, y: 0.13, F: 0.8 });
  const esperado = 0.375 * 0.1 * 1000 * 0.13 ** (8 / 3);
  assert.ok(Math.abs(Qo - esperado) < 1e-10);
  assert.ok(Math.abs(Qadm - 0.8 * esperado) < 1e-10);
  assert.ok(Math.abs(v - esperado / (16 * 0.13 ** 2 / 2)) < 1e-10);
  assert.equal(tipoSumidero(0.05), 'ventana');
  assert.equal(tipoSumidero(0.075), 'combinado');
  assert.equal(tipoSumidero(0.10), 'reja');
});

test('espaciamiento toma el mínimo y la conexión exige pendiente mayor a 2 %', () => {
  const r = calcularSumidero({ calle: 21, i: 400 });
  assert.ok(r.ok, r.errores.join('\n'));
  assert.equal(r.distanciaCalle, 50);
  assert.equal(r.espaciamiento, Math.min(50, r.distanciaTabla, r.distanciaCuneta, r.distanciaCaptacion));
  assert.equal(calcularSumidero({ Sconexion: 0.02 }).ok, false);
  assert.equal(calcularSumidero({ y: 0.131 }).ok, false);
});

test('reja en punto bajo aplica vertedero y seguridad 2,0', () => {
  const r = calcularSumidero({ puntoBajo: true, tipoBajo: 'reja', y: 0.10 });
  assert.ok(r.ok, r.errores.join('\n'));
  assert.equal(r.regimenReja, 'Vertedero');
  assert.ok(Math.abs(r.captacion - 1.655 * 2 * (1.5 + 0.6) * 0.10 ** 1.5 / 2) < 1e-9);
  const html = laminaSumideroHtml(r);
  for (const texto of ['PLANTA', 'CORTE A-A', 'CORTE B-B', '3D', 'Altura de muros']) assert.ok(html.includes(texto));
  assert.doesNotMatch(memoriaSumideroHtml(r), /preliminar/i);
});
