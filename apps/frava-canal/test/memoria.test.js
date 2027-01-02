const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularCanal } = require('../src/calc/canal');
const { memoriaHtml } = require('../src/draw/memoria');
const { todos: casos } = require('./casosDxf');

const textos = {
  A: [/Máxima eficiencia/],
  E: [/verificar con ficha técnica/, /m²\/m/],
  F: [/y\/D/],
  I: [/x² = 2p·y/, /SELECCIONADO/, /Excavación aproximada/],
  G: [/Mínima infiltración/, /Fortier/],
};

for (const [caso, entrada] of Object.entries(casos)) {
  test(`memoria de cálculo · caso ${caso}`, () => {
    const r = calcularCanal(entrada);
    assert.equal(r.ok, true);
    const html = memoriaHtml(r);
    assert.doesNotMatch(html, /undefined|NaN|null/);
    for (const texto of textos[caso] ?? []) assert.match(html, texto);
  });
}
