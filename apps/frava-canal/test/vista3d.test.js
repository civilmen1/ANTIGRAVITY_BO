const test = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { calcularCanal } = require('../src/calc/canal');
const { calcularResalto } = require('../src/calc/resalto');
const { metodoDirecto, metodoTramosFijos } = require('../src/calc/remanso');
const { calcularAforo } = require('../src/calc/aforos');
const { calcularToma } = require('../src/calc/tomas');
const { calcularRapida, calcularEscalonada, calcularCaidaVertical } = require('../src/calc/rapidas');
const { memoriaHtml } = require('../src/draw/memoria');
const { memoriaResaltoHtml } = require('../src/draw/memoriaResalto');
const { memoriaRemansoHtml } = require('../src/draw/perfilRemanso');
const { memoriaAforoHtml } = require('../src/draw/memoriaAforo');
const { memoriaTomaHtml } = require('../src/draw/memoriaToma');
const { memoriaRapidaHtml } = require('../src/draw/memoriaRapida');
const {
  isometrica, cara, escena, escenaDatos, extruir, vista3dCanal, vista3dResalto, vista3dRemanso, vista3dAforo,
  vista3dToma, vista3dRapida,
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
    const memoria = memoriaAforoHtml(r);
    if (entrada.tipo === 'parshall') {
      for (const letra of ['A', 'B', 'T', 'G', 'W', 'E', 'N', 'K']) assert.ok(svg.includes(`${letra} = `), letra);
      assert.match(memoria, /Dimensiones del aforador Parshall \(mm\)/);
      assert.match(memoria, /fracciones leídas de figura; verificar/);
    }
    comprobarMemoria(memoria);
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


const lateral = { tipo: 'lateral', Q: 2.8, H: 1, Z: 0.10, M: 2.037, K: 0.85, Vr: 0.218, Vc: 1 };
const azud = { L: 40, P: 3, Qcrecida: 400, dn: 2.5 };
const carabuco = { Q: 4.46, b: 2.5, n: 0.015, S0: 0.27, y0: 0.69, dx: 0.7164, longitud: 22 * 0.7164 };

for (const entrada of [
  { ...lateral, azud },
  { tipo: 'tirolesa', a: 0.02, t: 0.0254, alfa: 20, b: 5, L: 0.30, Qmax: 0.15, Brio: 5, Qdis: 0.20 },
  { tipo: 'galeria', K: 1e-3, H: 4, h: 1, R: 50, Lgaleria: 20 },
]) {
  test(`vista y memoria de toma ${entrada.tipo}`, () => {
    const r = calcularToma(entrada);
    assert.ok(r.ok, r.errores.join(' '));
    comprobarSvg(vista3dToma(r));
    comprobarMemoria(memoriaTomaHtml(r));
  });
}

for (const r of [
  calcularRapida(carabuco),
  calcularEscalonada({ Q: 0.20583255, b: 0.6, h: 0.5, l: 0.6667, alturaTotal: 1 }),
  calcularCaidaVertical({ Q: 1, b: 1, dz: 2 }),
]) {
  test(`vista y memoria de ${r.tipo}`, () => {
    assert.ok(r.ok, r.errores.join(' '));
    comprobarSvg(vista3dRapida(r));
    comprobarMemoria(memoriaRapidaHtml(r));
  });
}

test('vista de toma lateral sin azud y con más de 20 barrotes', () => {
  const r = calcularToma({ ...lateral, separacion: 0.05 });
  assert.ok(r.ok);
  const svg = vista3dToma(r);
  comprobarSvg(svg);
  assert.match(svg, new RegExp(`${r.barrotes} barrotes \\(esquema\\)`));
});

test('rápida larga sin poza muestra la escala vertical relativa', () => {
  const r = calcularRapida({ Q: carabuco.Q, b: carabuco.b, n: carabuco.n, S0: 0.01, longitud: 100 });
  assert.ok(r.ok, r.errores.join(' '));
  assert.equal(r.poza, null);
  const svg = vista3dRapida(r);
  comprobarSvg(svg);
  assert.match(svg, /Esc\. V = [\d.,]+ × H/);
});

// En la vista desde aguas abajo, u = (x - y)·cos(30°) y v = (x + y)/2 - z.
// Promediar las dos orillas cancela y. Al restar u/√3 de v queda -z,
// salvo la traslación y la escala uniforme que se aplican a todo el SVG.
function cotasProyectadas(svg, parte) {
  const tramos = [...svg.matchAll(new RegExp(`data-parte="${parte}" points="([^"]+)"`, 'g'))];
  assert.ok(tramos.length > 0);
  const seccion = ([u1, v1], [u2, v2]) => {
    const avance = (u1 + u2) / 2;
    return { avance, cota: avance / Math.sqrt(3) - (v1 + v2) / 2 };
  };
  return tramos.flatMap(([, puntos]) => {
    const [a, b, c, d] = puntos.split(' ').map((par) => par.split(',').map(Number));
    return [seccion(a, b), seccion(c, d)];
  }).sort((a, b) => a.avance - b.avance);
}

test('la solera de la rápida pierde cota hacia el pie', () => {
  const cotas = cotasProyectadas(vista3dRapida(calcularRapida(carabuco)), 'solera-rapida');
  assert.ok(cotas[0].cota > cotas.at(-1).cota);
  assert.ok(cotas.every(({ cota }, i) => i === 0 || cota <= cotas[i - 1].cota + 0.02));
});

test('la lámina de la caída pierde cota hacia el impacto', () => {
  const svg = vista3dRapida(calcularCaidaVertical({ Q: 1, b: 1, dz: 2 }));
  const cotas = cotasProyectadas(svg, 'lamina-vertiente');
  assert.ok(cotas[0].cota > cotas.at(-1).cota);
  assert.ok(cotas.every(({ cota }, i) => i === 0 || cota <= cotas[i - 1].cota + 0.02));
});

test('la lámina escalonada va de la primera a la última nariz a un tirante y₉₀', () => {
  const r = calcularEscalonada({ Q: 0.20583255, b: 0.6, h: 0.5, l: 0.6667, alturaTotal: 1.5 });
  const svg = vista3dRapida(r);
  const puntos = (pares) => pares.split(' ').map((par) => par.split(',').map(Number));
  const tramos = [...svg.matchAll(/data-parte="lamina-escalonada" points="([^"]+)"/g)]
    .map(([, pares]) => puntos(pares));
  assert.equal(tramos.length, 2);
  const [a, b] = tramos[0];
  const coseno = Math.cos(Math.PI / 6);
  const escala = Math.abs(b[0] - a[0]) / (coseno * r.entrada.b);
  const vertices = [...svg.matchAll(/<polygon points="([^"]+)"[^>]*stroke="#0E1B26"/g)]
    .flatMap(([, pares]) => puntos(pares));
  const secciones = tramos.flatMap(([a, b, c, d]) => [[a, b], [d, c]])
    .sort(([a], [b]) => a[0] - b[0]);
  for (const seccion of secciones) {
    for (const [u, v] of seccion) {
      assert.ok(vertices.some(([x, y]) => x === u && Math.abs(y - v - escala * r.y90) < 0.02));
    }
  }
  const [primera] = secciones[0];
  const [ultima] = secciones.at(-1);
  assert.ok(Math.abs(ultima[0] - primera[0] - 2 * r.entrada.l * escala * coseno) < 0.03);
});

const casosDatos = [
  ['canal', vista3dCanal, calcularCanal(todos.F)],
  ['resalto', vista3dResalto, calcularResalto({ seccion: 'rectangular', dims: { b: 2 }, Q: 5, y1: 0.4 })],
  ['remanso', vista3dRemanso, metodoDirecto({
    seccion: 'rectangular', dims: { b: 2 }, Q: 2, n: 0.014, S0: 0.001, y1: 1.6, y2: 1.4, tramos: 8,
  })],
  ['aforo', vista3dAforo, calcularAforo({ tipo: 'parshall', W: 0.3048, Ha: 0.2 })],
  ['toma lateral', vista3dToma, calcularToma({ ...lateral, azud })],
  ['toma tirolesa', vista3dToma, calcularToma({
    tipo: 'tirolesa', a: 0.02, t: 0.0254, alfa: 20, b: 5, L: 0.30, Qmax: 0.15, Brio: 5, Qdis: 0.20,
  })],
  ['toma galería', vista3dToma, calcularToma({ tipo: 'galeria', K: 1e-3, H: 4, h: 1, R: 50, Lgaleria: 20 })],
  ['rápida lisa', vista3dRapida, calcularRapida({ ...carabuco, tipoPoza: 'USBR II' })],
  ['rápida escalonada', vista3dRapida,
    calcularEscalonada({ Q: 0.20583255, b: 0.6, h: 0.5, l: 0.6667, alturaTotal: 1 })],
  ['caída vertical', vista3dRapida, calcularCaidaVertical({ Q: 1, b: 1, dz: 2 })],
];

// Huellas SHA-256 de referencia de los SVG.
const hashesSvg = {
  'canal': '7f12b81f4ddbfd23e81d9c991369f68c4c63f6a880a164286813a6f31311ebd9',
  'resalto': '3cef4b855d4d0e21a2a339306184b6a1194c6b8fc8c2761572bf9e6900e289e6',
  'remanso': 'a7d7a9629a33ff390b4e389954a712b4e9068bb9bd3bcd1bf7db78fa389d9a7d',
  'aforo': 'c643c6038139d15157957f88fd3153215e25102327f62f9bb8c86798ca1a505f',
  'toma lateral': 'a60d1ba79017747b13f9601213d485c72f86f7d77257c85b6c9e326bb70b4562',
  'toma tirolesa': 'f6300390a88c22b1106b5493bdbc14bd4805fe0d3f41d6961e8a4ed2ebd49099',
  'toma galería': '00b3699a432122dd94287bd57d29b4354cd5e35cbf3222d1dc39923862284d44',
  'rápida lisa': '646e9afd89854a80f53bcc4f32f8e5b4a1d0542765885af4fe8cf04d568be594',
  'rápida escalonada': 'aec1935469a15dcfb691aac83fddea8ea5993c78bc3cee255545c5626cb2c94c',
  'caída vertical': '6421f535d556ddfa770b020cc588289810baf0565ab33d08c62ce7fddb7b2c16',
};

for (const [nombre, vista, r] of casosDatos) {
  test(`la vista de ${nombre} conserva el SVG y entrega datos encajados`, () => {
    const svg = vista(r);
    assert.equal(createHash('sha256').update(svg).digest('hex'), hashesSvg[nombre]);
    const { ancho, alto, poligonos, rotulos, flecha } = vista(r, { datos: true, ancho: 300, alto: 180 });
    assert.equal(ancho, 300);
    assert.equal(alto, 180);
    assert.ok(poligonos.filter(({ relleno }) => relleno).length >= 6);
    assert.equal(Boolean(flecha), svg.includes('id="flujo"'));
    if (flecha) assert.equal(flecha.rotulo.texto, 'Flujo');
    const puntos = [
      ...poligonos.flatMap((poligono) => poligono.puntos),
      ...rotulos.map(({ p }) => p),
      ...(flecha ? [...flecha.puntos, flecha.rotulo.p] : []),
    ];
    for (const [u, v] of puntos) {
      assert.ok(Number.isFinite(u) && u >= 0 && u <= ancho, `u = ${u}`);
      assert.ok(Number.isFinite(v) && v >= 0 && v <= alto, `v = ${v}`);
    }
  });
}

test('escenaDatos conserva el orden y el estilo de las caras y líneas', () => {
  const cerca = cara([[0, 0, 0], [0, 1, 0], [0, 0, 1]], { trazo: '#111111' });
  const lejos = cara([[3, 0, 0], [3, 1, 0], [3, 0, 1]], { trazo: '#222222', opacidad: 0.5 });
  const referencia = { puntos3d: [[0, 0, 0], [3, 0, 0]], trazo: '#333333', guiones: '6 4' };
  const datos = escenaDatos([cerca, lejos], { lineas: [referencia], rotulos: ['Nivel'] });
  assert.deepEqual(datos.poligonos.map(({ trazo }) => trazo), ['#222222', '#111111', '#333333']);
  assert.notEqual(datos.poligonos[0].relleno, lejos.relleno);
  assert.equal(datos.poligonos[0].opacidad, 0.5);
  assert.equal(datos.poligonos[2].guiones, '6 4');
  assert.deepEqual(datos.rotulos, [{ p: [12, 12], texto: 'Nivel' }]);
  assert.equal(datos.flecha, null);
});

test('la vista 3D de USBR III rotula longitud, posición y alturas', () => {
  const r = calcularRapida(carabuco);
  assert.equal(r.poza.tipo, 'USBR III');
  const svg = vista3dRapida(r);
  comprobarSvg(svg);
  for (const cota of ['L_III =', '0.8·y₂ =', 'h3 =', 'h4 =']) assert.ok(svg.includes(cota), cota);
});
