const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularVertiente, ROTULO } = require('../src/calc/captacion');
const { datosLaminaCaptacion, laminaCaptacionHtml } = require('../src/draw/planosCaptacion');
const { formatoBO: fmt } = require('../src/draw/perfilAduccion');
const { casoVertiente } = require('../tools/casos_agua');

function caja({ p: [x, y], h, valor, giro }) {
  const ancho = valor.length * h * 0.65;
  // El texto DXF usa la altura de mayúscula sobre la línea base.
  return giro ? [x - h * 0.8, y - ancho / 2, x + h * 0.25, y + ancho / 2]
    : [x - ancho / 2, y - h * 0.25, x + ancho / 2, y + h];
}

// Recorta el segmento contra los dos intervalos de la caja del rótulo.
function cruzaCaja([ax, ay], [bx, by], [x0, y0, x1, y1]) {
  let desde = 0, hasta = 1;
  for (const [origen, delta, minimo, maximo] of [[ax, bx - ax, x0, x1], [ay, by - ay, y0, y1]]) {
    if (!delta) {
      if (origen <= minimo || origen >= maximo) return false;
      continue;
    }
    const t1 = (minimo - origen) / delta, t2 = (maximo - origen) / delta;
    desde = Math.max(desde, Math.min(t1, t2));
    hasta = Math.min(hasta, Math.max(t1, t2));
  }
  return desde < hasta;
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
  for (const { rotulos, trazos } of datos.grupos) {
    for (const [i, a] of rotulos.entries()) {
      const limites = caja(a);
      const [x0, y0, x1, y1] = limites;
      const margenGuia = 0.5;
      const cajaConMargen = [x0 - margenGuia, y0 - margenGuia, x1 + margenGuia, y1 + margenGuia];
      for (const { puntos } of trazos.filter(({ capa }) => capa === 'C-ANNO-DIMS')) {
        for (const [j, p] of puntos.slice(1).entries()) {
          assert.ok(!cruzaCaja(puntos[j], p, cajaConMargen), `${a.valor} / línea ${puntos[j]} → ${p}`);
        }
      }
      for (const b of rotulos.slice(i + 1)) {
        const [bx0, by0, bx1, by1] = caja(b);
        const margen = 1;
        assert.ok(x1 + margen <= bx0 || bx1 + margen <= x0 || y1 + margen <= by0 || by1 + margen <= y0, `${a.valor} / ${b.valor}`);
      }
    }
  }
});
