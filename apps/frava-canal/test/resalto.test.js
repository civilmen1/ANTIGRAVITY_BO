const assert = require('node:assert/strict');
const test = require('node:test');
const { G } = require('../src/calc/canal');
const { calcularResalto, fuerzaEspecifica } = require('../src/calc/resalto');
const { svgResalto, memoriaResaltoHtml } = require('../src/draw/memoriaResalto');

const rectangular = { seccion: 'rectangular', dims: { b: 2 }, Q: 5 };
const trapezoidal = { seccion: 'trapezoidal', dims: { b: 2, z: 0.625 }, Q: 5, y1: 0.4 };
const triangular = { seccion: 'triangular', dims: { z: 1 }, Q: 2, y1: 0.5 };
const secciones = [
  { ...rectangular, y1: 0.4 },
  trapezoidal,
  triangular,
  { seccion: 'parabolica', dims: { p: 1 }, Q: 2, y1: 0.4 },
  { seccion: 'circular', dims: { D: 2 }, Q: 1, y1: 0.3 },
];

function cerca(actual, esperado, tolerancia) {
  assert.ok(Math.abs(actual - esperado) < tolerancia, `${actual} ≉ ${esperado}`);
}

test('Rectangular: tirantes de Bélanger y pérdida de energía', () => {
  for (const y1 of [0.25, 0.4, 0.6]) {
    const r = calcularResalto({ ...rectangular, y1 });
    assert.equal(r.ok, true, r.errores.join(' '));
    const Fr1 = rectangular.Q / (rectangular.dims.b * y1 * Math.sqrt(G * y1));
    cerca(r.y2 / y1, (Math.sqrt(1 + 8 * Fr1 ** 2) - 1) / 2, 1e-6);
    cerca(r.dE, (r.y2 - y1) ** 3 / (4 * y1 * r.y2), 1e-6);
    cerca(r.eficiencia, r.E2 / r.E1, 1e-12);
  }
});

test('Trapezoidal con z = 0: mismos tirantes y energía que la rectangular', () => {
  const entrada = { ...rectangular, y1: 0.4 };
  const r = calcularResalto(entrada);
  const t = calcularResalto({ ...entrada, seccion: 'trapezoidal', dims: { b: 2, z: 0 } });
  assert.ok(r.ok && t.ok);
  for (const campo of ['y2', 'yc', 'dE', 'Fr1', 'Fr2']) cerca(t[campo], r[campo], 1e-9);
  cerca(t.L / t.altura, 5, 1e-12);
});

for (const { seccion, dims, Q, y1 } of secciones) {
  test(`${seccion}: conserva fuerza específica y resuelve el inverso`, () => {
    const r = calcularResalto({ seccion, dims, Q, y1 });
    assert.equal(r.ok, true, r.errores.join(' '));
    const M1 = fuerzaEspecifica(seccion, dims, Q, y1);
    const M2 = fuerzaEspecifica(seccion, dims, Q, r.y2);
    assert.ok(Math.abs(M1 - M2) / M1 < 1e-9);
    assert.ok(y1 < r.yc && r.yc < r.y2);
    assert.ok(r.Fr1 > 1 && r.Fr2 < 1 && r.dE > 0);
    const inverso = calcularResalto({ seccion, dims, Q, y2: r.y2 });
    assert.equal(inverso.ok, true, inverso.errores.join(' '));
    cerca(inverso.y1, y1, 1e-8);
  });
}

test('Rechaza la entrada crítica o subcrítica y el conjugado circular que no cabe', () => {
  for (const y1 of [1, 2]) {
    const r = calcularResalto({ ...rectangular, Q: 2 * Math.sqrt(G), y1 });
    assert.equal(r.ok, false);
    assert.deepEqual(r.errores, ['No hay resalto: el flujo de entrada no es supercrítico']);
  }
  const r = calcularResalto({ seccion: 'circular', dims: { D: 2 }, Q: 5, y1: 0.25 });
  assert.equal(r.ok, false);
  assert.match(r.errores[0], /entra en carga/);
});

test('Clasifica el resalto por Froude y avisa del régimen oscilante', () => {
  const tipos = [[1.5, 'ondular'], [2, 'débil'], [3, 'oscilante'], [6, 'estable'], [10, 'fuerte']];
  for (const [Fr, tipo] of tipos) {
    const y1 = 0.4;
    const r = calcularResalto({ ...rectangular, Q: Fr * 2 * y1 * Math.sqrt(G * y1), y1 });
    assert.equal(r.ok, true, r.errores.join(' '));
    assert.equal(r.tipo, tipo);
    assert.equal(r.avisos.includes('Resalto oscilante: produce ondas aguas abajo; evitar en el diseño'),
      tipo === 'oscilante');
  }
});

test('Aplica las longitudes seleccionadas y avisa cuando faltan', () => {
  const r = calcularResalto({ ...rectangular, y1: 0.4 });
  const t = calcularResalto(trapezoidal);
  cerca(r.L / r.altura, 6.9, 1e-12);
  cerca(t.L / t.altura, 8.55, 1e-12);
  assert.equal(r.estadoL, 'SELECCIONADO');
  assert.equal(t.estadoL, 'SELECCIONADO');

  const fuera = calcularResalto({ ...trapezoidal, dims: { b: 2, z: 2 } });
  assert.equal(fuera.ok, true);
  assert.equal(fuera.L, null);
  assert.ok(fuera.avisos.some((aviso) => aviso.includes('fuera de la tabla')));
  for (const entrada of secciones.slice(2)) {
    const sinLongitud = calcularResalto(entrada);
    assert.equal(sinLongitud.ok, true);
    assert.equal(sinLongitud.L, null);
    assert.ok(sinLongitud.avisos.includes(
      'Sin fórmula de longitud verificada para esta sección; estimar con ensayo o bibliografía específica'
    ));
  }
});

test('Memoria A4 y esquema muestran cotas, avisos y longitud sin valores inválidos', () => {
  for (const entrada of secciones) {
    const r = calcularResalto(entrada);
    const svg = svgResalto(r);
    const html = memoriaResaltoHtml(r, { proyecto: '<Canal & obra>' });
    assert.doesNotMatch(svg + html, /undefined|NaN|null/);
    assert.match(svg, /y₁/);
    assert.match(svg, /y₂/);
    assert.match(svg, /ΔE/);
    assert.match(html, /size:A4/);
    assert.match(html, /&lt;Canal &amp; obra&gt;/);
    if (r.L === null) {
      assert.match(svg, /L no calculada/);
      assert.match(html, /Longitud L<\/th><td>—/);
    } else {
      assert.match(html, /SELECCIONADO.*verificar/);
    }
  }
});

test('el resalto entrega los dos muros USBR en orden hidráulico', () => {
  const r = calcularResalto({ ...rectangular, y1: 0.4 });
  assert.deepEqual(r.muros.map(({ nombre, tirante }) => [nombre, tirante]), [
    ['Muro aguas arriba (y1)', r.y1], ['Muro de la poza (y2)', r.y2],
  ]);
  for (const { altura, tirante } of r.muros) {
    assert.ok(Number.isFinite(altura) && altura > tirante);
    assert.ok(Math.abs(altura * 20 - Math.round(altura * 20)) < 1e-9);
  }
  assert.ok(r.avisos.includes('Bordo libre de poza según criterio de canal; verificar con USBR EM-25'));
});
