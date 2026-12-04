const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularCanal } = require('../src/calc/canal');
const { calcularResalto } = require('../src/calc/resalto');
const { metodoDirecto, metodoTramosFijos } = require('../src/calc/remanso');
const { calcularAforo } = require('../src/calc/aforos');
const { memoriaHtml } = require('../src/draw/memoria');
const { memoriaResaltoHtml } = require('../src/draw/memoriaResalto');
const { memoriaRemansoHtml } = require('../src/draw/perfilRemanso');
const { memoriaAforoHtml } = require('../src/draw/memoriaAforo');
const {
  isometrica, cara, escena, extruir, vista3dCanal, vista3dResalto, vista3dRemanso, vista3dAforo,
} = require('../src/draw/vista3d');
const { todos } = require('./casosDxf');

test('proyección a 30° y desplazamiento vertical', () => {
  const escala = 4;
  const [u, v] = isometrica([1, 0, 0], { escala });
  // cos(30°) = √3/2 y sen(30°) = 1/2. El eje longitudinal sube en pantalla.
  assert.ok(Math.abs(u - 2 * Math.sqrt(3)) < 1e-12);
  assert.ok(Math.abs(v + 2) < 1e-12);
  assert.deepEqual(isometrica([0, 0, 2], { escala }), [0, -8]);
});

test('la escena dibuja al final la cara más cercana', () => {
  const cerca = cara([[0, 0, 0], [0, 1, 0], [0, 0, 1]], { trazo: '#111111' });
  const lejos = cara([[3, 0, 0], [3, 1, 0], [3, 0, 1]], { trazo: '#222222' });
  const svg = escena([cerca, lejos]);
  assert.deepEqual([...svg.matchAll(/stroke="(#[12]{6})"/g)].map((m) => m[1]), ['#222222', '#111111']);
});

test('la extrusión de un cuadrilátero produce cuatro lados y dos tapas', () => {
  const caras = extruir([[0, 0], [1, 0], [1, 1], [0, 1]], 2, 5, { relleno: '#123456' });
  assert.equal(caras.length, 6);
  assert.ok(caras[4].puntos3d.every(([x]) => x === 2));
  assert.ok(caras[5].puntos3d.every(([x]) => x === 5));
  assert.ok(caras.every((c) => c.relleno === '#123456'));
});

function comprobarSvg(svg) {
  assert.match(svg, /^<svg.*viewBox="0 0 360 220"/);
  assert.ok((svg.match(/<polygon /g) ?? []).length >= 6);
  assert.doesNotMatch(svg, /NaN|undefined|null|Infinity/);
  assert.match(svg, /<(?:polygon|path) [^>]*id="flujo"/);
  assert.match(svg, />Flujo<\/text>/);
  assert.doesNotMatch(svg, /Flujo ↗/);
}

function comprobarMemoria(html) {
  assert.match(html, /<h2>3\. Resultados[^]*Figura: vista isométrica esquemática \(no a escala para construcción\)/);
  assert.doesNotMatch(html, /NaN|undefined|null/);
}

for (const id of ['A', 'D', 'E', 'F', 'I']) {
  const r = calcularCanal(todos[id]);
  test(`vista y memoria de canal ${r.seccion}`, () => {
    assert.equal(r.ok, true);
    const svg = vista3dCanal(r);
    comprobarSvg(svg);
    if (id === 'F') {
      const poligonos = svg.match(/<polygon [^>]+>/g);
      assert.ok(poligonos.filter((p) => p.includes('stroke="#0E1B26"')).length < 10);
      assert.ok(poligonos.filter((p) => p.includes('stroke="none"')).length > 30);
    }
    if (id === 'E') assert.match(svg, /geomembrana/);
    comprobarMemoria(memoriaHtml(r));
  });
}

for (const [seccion, dims] of [['rectangular', { b: 2 }], ['parabolica', { p: 1 }]]) {
  test(`vista y memoria de resalto ${seccion}`, () => {
    const r = calcularResalto({ seccion, dims, Q: 5, y1: 0.4 });
    assert.equal(r.ok, true);
    const svg = vista3dResalto(r);
    comprobarSvg(svg);
    assert.match(svg, /Resalto esquemático/);
    comprobarMemoria(memoriaResaltoHtml(r));
  });
}

test('vistas y memorias de remanso con los dos métodos', () => {
  const e = { seccion: 'rectangular', dims: { b: 2 }, Q: 2, n: 0.014, S0: 0.001, y1: 1.6, tramos: 8 };
  for (const r of [metodoDirecto({ ...e, y2: 1.4 }), metodoTramosFijos({ ...e, dx: -20 })]) {
    const svg = vista3dRemanso(r);
    comprobarSvg(svg);
    assert.match(svg, /Esc\. V = [\d.,]+ × H/);
    assert.match(svg, /stroke-dasharray="6 4"/);
    assert.match(svg, /stroke-dasharray="1 3"/);
    comprobarMemoria(memoriaRemansoHtml(r));
  }
});

test('el remanso inicial de 1280 m muestra la lámina y el desnivel', () => {
  const r = metodoDirecto({
    seccion: 'trapezoidal', dims: { b: 2, z: 1.5 }, Q: 5, n: 0.015,
    S0: 0.001, y1: 2.5, y2: 1.3, tramos: 20,
  });
  const svg = vista3dRemanso(r);
  comprobarSvg(svg);
  assert.match(svg, /L = 1280\.39 m/);
  assert.match(svg, /H comprimida/);
  const puntos = (elemento) => elemento.match(/points="([^"]+)"/)[1]
    .split(' ').map((par) => par.split(',').map(Number));
  const caja = (pares, eje) => {
    const valores = pares.map((p) => p[eje]);
    return Math.max(...valores) - Math.min(...valores);
  };
  const superficies = svg.match(/<polygon [^>]+fill-opacity="0\.75"\/>/g).map(puntos);
  const lamina = superficies.flat();
  assert.ok(caja(lamina, 0) / caja(lamina, 1) <= 4);
  // v + u / √3 elimina la contribución de x. El promedio de ambas orillas
  // elimina la contribución transversal y deja la variación de cota.
  const cotas = superficies.flatMap(([a, b, c, d]) => [[a, b], [c, d]])
    .map(([a, b]) => (a[1] + b[1] + (a[0] + b[0]) / Math.sqrt(3)) / 2);
  const dibujo = svg.match(/<(?:polygon|polyline) [^>]+>/g).flatMap(puntos);
  assert.ok(Math.max(...cotas) - Math.min(...cotas) >= 0.15 * caja(dibujo, 1));
});

for (const entrada of [
  { tipo: 'francis', L: 1, h: 0.2 },
  { tipo: 'thomson', h: 0.3 },
  { tipo: 'compuerta', b: 1, a: 0.2, y1: 0.9 },
  { tipo: 'orificio', diametro: 0.3, h: 0.5 },
  { tipo: 'orificio', forma: 'rectangular', ancho: 0.5, alto: 0.3, h: 0.5 },
  { tipo: 'parshall', W: 0.3048, Ha: 0.2 },
]) {
  test(`vista y memoria de aforo ${entrada.tipo} ${entrada.forma ?? ''}`.trim(), () => {
    const r = calcularAforo(entrada);
    assert.equal(r.ok, true);
    const svg = vista3dAforo(r);
    comprobarSvg(svg);
    if (entrada.tipo === 'parshall') assert.match(svg, /Parshall esquemático, sin escala/);
    comprobarMemoria(memoriaAforoHtml(r));
  });
}

for (const entrada of [
  { tipo: 'creager', L: 10, h: 1, P: 4, Hd: 1 },
  { tipo: 'crestaAncha', b: 2, Lc: 1, h: 0.30, P: 0.5 },
  { tipo: 'lateral', B: 2, P: 0.5, Q1: 2, y1: 1, L: 1, Cm: 0.6 },
]) {
  test(`vista isométrica de ${entrada.tipo}`, () => {
    const r = calcularAforo(entrada);
    assert.equal(r.ok, true);
    comprobarSvg(vista3dAforo(r));
  });
}
