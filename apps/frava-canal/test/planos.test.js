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
  [calcularAforo({ tipo: 'creager', L: 10, h: 1, P: 4, Hd: 1 }), 'VERTEDERO DE CIMACIO CREAGER (PERFIL WES)', 'L′'],
  [calcularAforo({ tipo: 'crestaAncha', b: 2, Lc: 1, h: 0.30, P: 0.5 }), 'VERTEDERO DE CRESTA ANCHA', 'yc'],
  [calcularAforo({ tipo: 'lateral', B: 2, P: 0.5, Q1: 2, y1: 1, L: 1, Cm: 0.6 }), 'VERTEDERO LATERAL', 'Superficie esquemática'],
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
    assert.match(salida, /0\+050/);
    assert.doesNotMatch(salida, /\b(?:undefined|NaN|null)\b/);
  }
});

test('RM-01 rotula las estaciones desde aguas abajo', () => {
  for (const salida of [planos.laminaRemansoHtml(remanso).html, planos.dxfRemanso(remanso)]) {
    assert.match(salida, /0\+000/);
    assert.match(salida, /Progresivas desde la sección de control \(aguas abajo\)/);
    assert.doesNotMatch(salida, /x -/);
  }
});

test('RM-01 separa las columnas de progresiva y tirante en papel', () => {
  const { html } = planos.laminaRemansoHtml(remanso);
  const rotulos = [...html.matchAll(/<text x="([^"]+)" y="[^"]+" text-anchor="start" font-size="([^"]+)" transform="rotate\(90 [^"]+\)">([^<]+)<\/text>/g)];
  assert.ok(rotulos.length >= 4);
  assert.equal(rotulos.length % 2, 0);
  for (let i = 0; i < rotulos.length; i += 2) {
    const [, xProgresiva, hProgresiva, progresiva] = rotulos[i];
    const [, xTirante, hTirante, tirante] = rotulos[i + 1];
    assert.match(progresiva, /^\d+\+\d{3}$/);
    assert.match(tirante, /^y = \d+\.\d{2} m$/);
    assert.ok(Math.abs(xTirante - xProgresiva) >= 1.3 * Math.max(hProgresiva, hTirante), progresiva);
  }
});

test('RH-01 acota y₂ y rellena el agua en el corte', () => {
  const { html } = planos.laminaResaltoHtml(resalto);
  assert.match(html, /CORTE EN y₂<\/text>(?:<text[^>]*>[^<]*<\/text>)*<text[^>]*>y₂ = [\d.]+ m<\/text>/);
  assert.match(html, /<polygon points="[^"]+" id="corte-agua" fill="#D8EAF6"\/>/);
});

test('AF-01 conserva la superficie horizontal hasta la compuerta', () => {
  const [compuerta] = aforos[2];
  const { html } = planos.laminaAforoHtml(compuerta);
  const [, puntos] = html.match(/<polyline points="([^"]+)" id="superficie-arriba"/);
  const [inicio, cara] = puntos.split(' ').map((punto) => punto.split(',').map(Number));
  assert.equal(inicio[1], cara[1]);
  assert.ok(inicio[0] < cara[0]);
});

for (const [r, campos, coeficiente] of [
  [aforos[6][0], ['L', 'h', 'He', 'Hd', 'P', 'Kp', 'Ka', 'C', 'Le', 'Q'], 'C'],
  [aforos[7][0], ['b', 'Lc', 'h', 'H', 'relacionHL', 'Cd', 'Cv', 'Q'], 'Cd'],
  [aforos[8][0], ['B', 'P', 'Q1', 'y1', 'L', 'E', 'F1', 'Cm', 'y2', 'Q2', 'Q'], 'Cm'],
]) {
  test(`AF-01 muestra los valores calculados de ${r.tipo}`, () => {
    const { html } = planos.laminaAforoHtml(r);
    for (const campo of campos) assert.ok(html.includes((r[campo] ?? r.entrada[campo]).toFixed(3)), campo);
    const { valor, estado } = r.coeficientes.find(({ nombre }) => nombre === coeficiente);
    assert.ok(html.includes(`${valor.toFixed(3)} · ${estado}`));
  });
}

test('AF-01 lateral interpola once estaciones con los extremos del motor', () => {
  const [r] = aforos[8];
  const { html } = planos.laminaAforoHtml(r);
  const [, puntos] = html.match(/<polyline points="([^"]+)" id="superficie-lateral"/);
  const estaciones = puntos.split(' ').map((p) => p.split(',').map(Number));
  assert.equal(estaciones.length, 11);
  assert.ok(estaciones.at(-1)[1] < estaciones[0][1]);
});
