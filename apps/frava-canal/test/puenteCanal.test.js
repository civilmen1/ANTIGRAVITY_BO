const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularPuenteCanal } = require('../src/calc/puenteCanal');

const ENTRADA = { Q: 0.8, Z: 1.5, S: 0.0005, L_conducto: 25, b_canal: 1, n: 0.025 };

test('puente canal reproduce la referencia derivada del enunciado de Villón', () => {
  const r = calcularPuenteCanal({ ...ENTRADA, n_conducto: 0.014, b: 0.85, tipoPerdida: 'recto' });
  assert.ok(r.ok, r.errores.join(', '));
  const referencia = { yn: 0.7444, vn: 0.5077, T1: 3.2332, E4: 0.7576, bCritico: 0.7117,
    Lt: 2.8768, y3: 0.7040, y2: 0.7499, y1: 0.8411, y4: 0.7444, remanso: 0.0967, Fr3: 0.509 };
  const magnitudes = { ...r, Fr3: r.secciones[2].Fr };
  for (const [clave, esperado] of Object.entries(referencia)) {
    assert.ok(Math.abs(magnitudes[clave] - esperado) <= 2e-3, `${clave}: ${magnitudes[clave]}`);
  }
  assert.ok(r.avisos.some((aviso) => aviso.includes('10 %')));
});

test('puente canal adopta el ancho por exceso y rechaza el ancho inferior al crítico', () => {
  const r = calcularPuenteCanal(ENTRADA);
  assert.ok(r.ok);
  assert.equal(r.b, 0.85);
  assert.ok(r.avisos.some((aviso) => aviso.includes('F-7.5')));
  assert.equal(calcularPuenteCanal({ ...ENTRADA, b: 0.5 }).ok, false);
});

test('puente canal usa el bordo libre y la cota de fondo informados', () => {
  const r = calcularPuenteCanal({ ...ENTRADA, BL: 0.2, cota1: 72, tipoPerdida: 'cuadrante' });
  assert.ok(r.ok);
  assert.equal(r.muros[0].altura, Math.max(r.y2, r.y3) + 0.2);
  assert.equal(r.muros[1].altura, r.y1 + 0.2);
  assert.equal(r.coeficientes.find(({ nombre }) => nombre === 'Ks').valor, 0.25);
  for (const { fondo, x, Fr } of r.secciones) {
    assert.equal(fondo, 72 - ENTRADA.S * x);
    assert.ok(Fr < 1);
  }
});

test('la memoria del puente canal presenta las cotas y la trazabilidad con dimensiones finitas', () => {
  const { memoriaPuenteCanalHtml } = require('../src/draw/memoriaPuenteCanal');
  const html = memoriaPuenteCanalHtml(calcularPuenteCanal(ENTRADA));
  for (const texto of ['Cotas y régimen por sección', 'Remanso y₁ − y₄', 'SELECCIONADO', 'F-7.4']) {
    assert.ok(html.includes(texto), texto);
  }
  assert.doesNotMatch(html, /NaN|Infinity/);
});
