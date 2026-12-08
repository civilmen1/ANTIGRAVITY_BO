const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularVertiente, calcularTomaRio, ROTULO } = require('../src/calc/captacion');
const { memoriaCaptacionHtml } = require('../src/draw/memoriaCaptacion');
const { casoVertiente } = require('../tools/casos_agua');

const cerca = (valor, esperado) => assert.ok(Math.abs(valor / esperado - 1) <= 0.005, `${valor} ≈ ${esperado}`);
const toma = { tipo: 'lateral', Q: 0.020, H: 0.5, Z: 0.4, M: 1.8, QminRio: 100 };

test('A: vertiente de ladera, salida, cámara, pantalla y rebose', () => {
  const r = calcularVertiente(casoVertiente);
  assert.ok(r.ok, r.errores.join(' '));
  cerca(r.v, 0.7401);
  assert.match(r.avisos.join(' '), /0,60.*63.5/);
  for (const [clave, esperado] of Object.entries({ H: 0.30, Ht: 0.7808, alturaTotal: 0.80, Dcan: 101.6,
    Lcan: 0.30, orificios: 207, lado: 1.50, Drebose: 76.2, Dlimpieza: 76.2 })) cerca(r[clave], esperado);
  cerca(r.pantalla.A, 0.00625);
  assert.equal(r.pantalla.n, 5);
  cerca(r.pantalla.b, 1.4732);
  assert.ok(r.rebose.yD <= 0.75);
  const html = memoriaCaptacionHtml(r);
  assert.ok(html.includes(ROTULO));
  assert.match(html, /Agüero Pittman[^<]*<\/td><td[^>]*>REFERENCIA/);
  assert.doesNotMatch(html, /preliminar|FRAVA Canal/i);
});

test('B: vertiente de fondo con tapa de 0,60 m', () => {
  const r = calcularVertiente({ ...casoVertiente, tipo: 'fondo' });
  assert.ok(r.ok, r.errores.join(' '));
  assert.equal(r.pantalla, undefined);
  assert.equal(r.lado, 0.60);
});

test('C: datos inadmisibles de vertiente', () => {
  for (const [datos, mensaje] of [
    [{ Qdis: 2.5 }, /estiaje/], [{ dCriba: 6 }, /2 y 5/], [{ tSol: 31 }, /30 días/],
  ]) {
    const r = calcularVertiente({ ...casoVertiente, ...datos });
    assert.equal(r.ok, false);
    assert.match(r.errores.join(' '), mensaje);
  }
});

test('D: área efectiva y geometría de reja gruesa', () => {
  const r = calcularTomaRio(toma);
  assert.ok(r.ok, r.errores.join(' '));
  for (const [clave, esperado] of Object.entries({ Af: 0.060976, m: 8, n: 7, W: 0.2489, As: 0.03556, At: 0.09956 })) {
    cerca(r.reja[clave], esperado);
  }
  assert.match(memoriaCaptacionHtml(r), /reconstruida a partir de las variables/);
});

test('E: la captación sobre el 20 % requiere justificación', () => {
  const r = calcularTomaRio({ ...toma, Q: 0.030, Qmaxd: 30 });
  assert.ok(r.ok, r.errores.join(' '));
  assert.match(r.avisos.join(' '), /supera el 20 %/);
  const sinAforo = calcularTomaRio({ ...toma, QminRio: undefined });
  assert.equal(sinAforo.ok, false);
  assert.match(sinAforo.errores.join(' '), /caudal mínimo diario/);
});
