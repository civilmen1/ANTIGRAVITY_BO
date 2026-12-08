const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularVertiente, ROTULO } = require('../src/calc/captacion');
const { datosLaminaCaptacion, laminaCaptacionHtml } = require('../src/draw/planosCaptacion');
const { formatoBO: fmt } = require('../src/draw/perfilAduccion');
const { casoVertiente } = require('../tools/casos_agua');

function caja({ p: [x, y], h, valor, giro }) {
  const ancho = valor.length * h * 0.65;
  return giro ? [x - h / 2, y - ancho / 2, x + h / 2, y + ancho / 2]
    : [x - ancho / 2, y - h / 2, x + ancho / 2, y + h / 2];
}

test('CV-01 contiene las cuatro vistas, cotas y rótulos separados', () => {
  const r = calcularVertiente(casoVertiente);
  const datos = datosLaminaCaptacion(r);
  const html = laminaCaptacionHtml(r);
  for (const titulo of ['PLANTA', 'CORTE A-A', 'CORTE B-B', '3D', ROTULO]) assert.ok(html.includes(titulo));
  assert.equal(datos.cajetin.lamina, 'CV-01');
  assert.ok(datos.grupos[0].rotulos.some(({ valor }) => valor === `${fmt(r.lado)} m`));
  for (const corte of datos.grupos.slice(2)) {
    assert.ok(corte.rotulos.some(({ valor }) => valor === `Muros ${fmt(r.alturaTotal)} m`));
  }
  for (const { rotulos } of datos.grupos) {
    for (const [i, a] of rotulos.entries()) {
      const [x0, y0, x1, y1] = caja(a);
      for (const b of rotulos.slice(i + 1)) {
        const [bx0, by0, bx1, by1] = caja(b);
        assert.ok(x1 <= bx0 || bx1 <= x0 || y1 <= by0 || by1 <= y0, `${a.valor} / ${b.valor}`);
      }
    }
  }
});
