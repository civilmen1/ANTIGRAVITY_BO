const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularCanal } = require('../src/calc/canal');
const { casoCanal, mapasCanal } = require('../src/draw/mapasCanal');
const { graficasCanal } = require('../src/draw/graficasCanal');
const { vistasMapas } = require('../src/draw/disenoCanal');
const { memoriaHtml } = require('../src/draw/memoria');
const { TIPOS_AFORO, INICIAL_AFORO, INICIAL_POR_TIPO, calcularAforoUI } = require('../src/ui/herramientas');

for (const [S, cumple] of [[.001, true], [.08, false]]) {
  test('Canal · mapas y curvas con S = ' + S, () => {
    const r = calcularCanal({ seccion: 'trapezoidal', z: 1.5, Q: 1, S });
    assert.equal(r.cumple, cumple);
    const caso = casoCanal('canal', r);
    const [v, y] = mapasCanal('canal', caso);
    assert.equal(v.valores[v.ys.indexOf(v.punto.y)][v.xs.indexOf(v.punto.x)], r.V);
    assert.equal(y.valores[y.ys.indexOf(y.punto.y)][y.xs.indexOf(y.punto.x)], r.y);
    assert.equal(v.limite.valor, r.revestimiento.vMax);
    assert.equal(mapasCanal('canal', caso, 'tirante').length, 1);
    const [descarga, energia] = graficasCanal('canal', r);
    assert.ok(descarga.xml.includes('Crítico · 1.000 / ' + r.yc.toFixed(3)));
    assert.ok(energia.xml.includes('Diseño · ' + r.y.toFixed(3) + ' / ' + r.E.toFixed(3)));
    const html = memoriaHtml(r);
    assert.match(html, /Verificaciones[^]*Esquema de diseño[^]*Gráficas de diseño[^]*Observaciones/);
    assert.doesNotMatch(html, /NaN|Infinity|undefined/);
  });
}

test('Datos inválidos no producen mapas ni curvas', () => {
  assert.deepEqual(mapasCanal('canal', { ok: false }), []);
  assert.deepEqual(graficasCanal('canal', { ok: false }), []);
});

for (const [tipo] of TIPOS_AFORO) {
  test('Aforo · ' + tipo + ' conserva el caudal de diseño', () => {
    const r = calcularAforoUI(INICIAL_POR_TIPO[tipo] ?? { ...INICIAL_AFORO, tipo });
    const [m] = mapasCanal('caudales', casoCanal('caudales', r));
    const i = m.xs.findIndex(x => Math.abs(x - m.punto.x) < 1e-10);
    assert.ok(Math.abs(m.valores[6][i] - r.Q) < 1e-8);
    assert.match(vistasMapas('caudales', r)[0].generar().xml, /Diseño/);
    assert.ok(graficasCanal('caudales', r)[0].xml.includes(r.Q.toFixed(4)));
  });
}

test('el mapa de remanso con tramos fijos muestra el tirante final, que sí varía', () => {
  const { metodoTramosFijos } = require('../src/calc/remanso');
  const { tipoObra, casoCanal, mapasCanal } = require('../src/draw/mapasCanal');
  const r = { ok: true, errores: [], ...metodoTramosFijos({ seccion: 'trapezoidal', dims: { b: 2, z: 1.5 }, Q: 5, n: 0.015,
    S0: 0.001, y1: 2.5, dx: 20, tramos: 20 }) };
  const [m] = mapasCanal(tipoObra('remanso', r), casoCanal('remanso', r));
  assert.equal(m.id, 'tirante');
  assert.ok(Math.abs(m.valores[6][6] - r.filas.at(-1).y) < 1e-9);
  assert.ok(new Set(m.valores.flat().filter(Number.isFinite)).size > 50);
});
