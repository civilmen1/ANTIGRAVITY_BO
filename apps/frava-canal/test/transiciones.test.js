const test = require('node:test');
const assert = require('node:assert/strict');
const { G, bordoLibreUSBR } = require('../src/calc/canal');
const { calcularTransicion } = require('../src/calc/transiciones');

const ejemplo = { Q: 5, bf: 3, nf: 0.015, bc: 5, Zc: 1.5, S: 0.0005, n: 0.025, dh: 0.10 };
const cerca = (valor, esperado, tolerancia = 5e-3) =>
  assert.ok(Math.abs(valor - esperado) < tolerancia, `${valor} ≈ ${esperado}`);

test('expansión de la p. 28 · referencia derivada, no del libro', () => {
  const r = calcularTransicion({ ...ejemplo, K: 0.20 });
  assert.ok(r.ok, r.errores.join(', '));
  cerca(r.yc, 1.0207, 2e-3);
  cerca(r.Tc, 8.0620);
  cerca(r.recta.L, 6.110);
  cerca(r.recta.LHinds, 11.417);
  cerca(r.yf, 0.7326, 2e-3);
  cerca(r.Vf, 2.2750);
  cerca(r.alabeada.LsinRedondear, 7.226);
  assert.equal(r.alabeada.L, 8);
  assert.equal(r.alabeada.N, 8);
  cerca(r.alabeada.nb, 0.48157);
  for (const [i, b, Z, y] of [[1, 3.016, 0.097, 0.781], [4, 3.284, 0.439, 0.901],
    [7, 4.107, 0.970, 0.991], [8, 5, 1.5, 1.021]]) {
    cerca(r.secciones[i].b, b);
    cerca(r.secciones[i].Z, Z);
    cerca(r.secciones[i].y, y, 2e-3);
  }
  cerca(r.secciones.at(-1).y, r.yc, 2e-3);
  assert.ok(r.secciones.every((s) => s.Fr < 1));
  assert.equal(r.muros[0].altura, Math.max(...r.secciones.map((s) => s.altura)));
});

test('contracción: progresivas decrecientes y balance con pérdida de carga', () => {
  const r = calcularTransicion({ ...ejemplo, dh: -0.10, tipo: 'contraccion', tipoPerdida: 'cuadrante' });
  assert.ok(r.ok, r.errores.join(', '));
  assert.equal(r.K, 0.15);
  assert.equal(r.secciones[0].x, r.alabeada.L);
  assert.equal(r.secciones.at(-1).x, 0);
  cerca(r.secciones.at(-1).y, r.yf, 2e-3);
  for (let i = 1; i < r.secciones.length; i++) {
    const [a, b] = r.secciones.slice(i - 1, i + 1);
    assert.ok(a.x > b.x);
    assert.ok(b.Fr < 1);
    const perdida = r.K * (b.V ** 2 - a.V ** 2) / (2 * G);
    assert.ok(perdida > 0);
    cerca((a.E - a.dh_i) - (b.E - b.dh_i), perdida, 1e-4);
  }
});

test('rechaza caudal no positivo y régimen supercrítico', () => {
  for (const Q of [0, -1]) assert.match(calcularTransicion({ ...ejemplo, Q }).errores[0], /Q/);
  const { ok, errores } = calcularTransicion({ ...ejemplo, yc: 0.10 });
  assert.equal(ok, false);
  assert.match(errores[0], /subcrítico/);
});

test('bordo libre en tierra y respaldo USBR por encima de 1.50 m', () => {
  const normal = calcularTransicion({ ...ejemplo, canalTierra: true });
  assert.ok(normal.ok);
  cerca(normal.secciones.at(-1).BL, 0.30, 1e-9);
  const profundo = calcularTransicion({ ...ejemplo, yc: 2, canalTierra: true });
  assert.ok(profundo.ok);
  assert.match(profundo.avisos[0], /USBR/);
  cerca(profundo.secciones.at(-1).BL, bordoLibreUSBR(ejemplo.Q, 2).BL, 1e-9);
});

test('la alabeada admite más de 20 tramos y ubica el corte en L/2', () => {
  const r = calcularTransicion({ ...ejemplo, bc: 12, yc: 2 });
  assert.ok(r.ok, r.errores.join(', '));
  assert.ok(r.alabeada.N > 20);
  assert.equal(r.secciones.length, r.alabeada.N + 1);
  assert.equal(r.corteMedio.x, r.alabeada.L / 2);
});
