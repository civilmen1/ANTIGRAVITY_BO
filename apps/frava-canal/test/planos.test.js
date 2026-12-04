const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularResalto } = require('../src/calc/resalto');
const { metodoDirecto, metodoTramosFijos } = require('../src/calc/remanso');
const { calcularAforo, resolverCarga, resolverAbertura } = require('../src/calc/aforos');
const planos = require('../src/draw/planos');

const resalto = calcularResalto({ seccion: 'rectangular', dims: { b: 2 }, Q: 5, y1: 0.4 });
const remanso = metodoDirecto({ seccion: 'trapezoidal', dims: { b: 2, z: 1.5 }, Q: 5,
  n: 0.015, S0: 0.001, y1: 2.5, y2: 1.3, tramos: 20 });
const aforos = [
  [calcularAforo({ tipo: 'francis', L: 1, h: 0.2 }), 'VERTEDERO RECTANGULAR FRANCIS', 'L = 1.000 m'],
  [resolverCarga({ tipo: 'thomson', Q: 0.2 }), 'VERTEDERO TRIANGULAR THOMSON', '90°'],
  [resolverAbertura({ b: 2, y1: 1.5, Q: 1 }), 'COMPUERTA DE FONDO', 'Cc·a'],
  [calcularAforo({ tipo: 'orificio', diametro: 0.2, h: 0.4 }), 'ORIFICIO DE PARED DELGADA', 'h = 0.400 m'],
  [calcularAforo({ tipo: 'orificio', forma: 'rectangular', ancho: 0.3, alto: 0.15, h: 0.4 }),
    'ORIFICIO DE PARED DELGADA', '0.300 m'],
  [calcularAforo({ tipo: 'parshall', W: 0.3048, Ha: 0.2 }), 'AFORADOR PARSHALL', 'PLANTA ESQUEMÁTICA S/E'],
];
const casos = [
  ['Resalto', resalto, 'RESALTO HIDRÁULICO', 'RH-01', resalto.y2.toFixed(3), '5.000 m³/s'],
  ['Remanso', remanso, 'PERFIL DE FLUJO GRADUALMENTE VARIADO', 'RM-01', remanso.L.toFixed(3), '2.500 m'],
  ...aforos.map(([r, titulo, rotulo]) => ['Aforo', r, titulo, 'AF-01', r.Q.toFixed(3), rotulo]),
];

for (const [modulo, r, titulo, codigo, valor, rotulo] of casos) {
  test(`lámina ${codigo} · ${r.tipo ?? modulo}`, () => {
    const { html, escala } = planos[`lamina${modulo}Html`](r);
    const dxf = planos[`dxf${modulo}`](r);
    for (const salida of [html, dxf]) {
      for (const texto of [titulo, codigo, valor, rotulo]) assert.ok(salida.includes(texto), texto);
      assert.doesNotMatch(salida, /\b(?:undefined|NaN|null)\b|__[^\r\n]+?__/);
    }
    assert.match(dxf, /^  0\nSECTION\n  2\nHEADER\n  9\n\$ACADVER\n  1\nAC1024\n/);
    for (const capa of ['C-CANL-AGUA', 'C-CANL-REVS', 'C-ANNO-DIMS', 'C-ANNO-TTLB', 'C-TOPO-EXST']) {
      assert.ok(dxf.includes(capa));
    }
    if (modulo === 'Remanso') {
      assert.ok(escala.escalaH > escala.escalaV);
      for (const salida of [html, dxf]) assert.ok(salida.includes(`H 1:${escala.escalaH} · V 1:${escala.escalaV}`));
    }
    if (r.tipo === 'parshall') assert.equal(escala, 'S/E');
  });
}

test('resalto sin longitud y perfil horizontal en tramos fijos', () => {
  const r = calcularResalto({ seccion: 'parabolica', dims: { p: 1 }, Q: 2, y1: 0.3 });
  assert.equal(r.ok, true);
  assert.match(planos.laminaResaltoHtml(r).html, /L no calculada/);
  assert.match(planos.dxfResalto(r), /10·\(y₂ − y₁\)/);

  const perfil = metodoTramosFijos({ ...remanso.entrada, S0: 0, dx: -5, tramos: 10 });
  for (const salida of [planos.laminaRemansoHtml(perfil).html, planos.dxfRemanso(perfil)]) {
    assert.match(salida, /Tramos fijos/);
    assert.match(salida, /x -50\.00/);
    assert.doesNotMatch(salida, /\b(?:undefined|NaN|null)\b/);
  }
});
