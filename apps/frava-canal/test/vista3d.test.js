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
  GIRO_Z_GRADOS, girarZ, isometrica, cara, escena, escenaDatos, extruir, vista3dCanal, vista3dResalto, vista3dRemanso, vista3dAforo,
  vista3dToma, vista3dRapida, vista3dTransicion, vista3dDesarenador, vista3dPuenteCanal,
  vista3dSifon, vista3dAlcantarilla, vista3dTomaCanal,
} = require('../src/draw/vista3d');
const { calcularTransicion } = require('../src/calc/transiciones');
const { calcularDesarenador } = require('../src/calc/desarenador');
const { calcularPuenteCanal } = require('../src/calc/puenteCanal');
const { calcularSifon } = require('../src/calc/sifon');
const { calcularAlcantarilla } = require('../src/calc/alcantarilla');
const { calcularTomaCanal, REFERENCIA_TOMA_CANAL } = require('../src/calc/tomaCanal');
const { vista3dLateralVillon } = require('../src/draw/planos');
const { todos } = require('./casosDxf');

test('proyección a 30° y desplazamiento vertical', () => {
  const escala = 4;
  const [u, v] = isometrica([1, 0, 0], { escala });
  // cos(30°) = √3/2 y sen(30°) = 1/2. El eje longitudinal sube en pantalla.
  assert.ok(Math.abs(u - 2 * Math.sqrt(3)) < 1e-12);
  assert.ok(Math.abs(v + 2) < 1e-12);
  assert.deepEqual(isometrica([0, 0, 2], { escala }), [0, -8]);
});

test('girarZ aplica 100° horarios y conserva la cota y la longitud en planta', () => {
  assert.equal(GIRO_Z_GRADOS, -100);
  const [x, y, z] = girarZ([1, 0, 0], -100);
  assert.ok(Math.abs(x + 0.1736481776669303) < 1e-12);
  assert.ok(Math.abs(y + 0.984807753012208) < 1e-12);
  assert.equal(z, 0);
  const [u, v, cota] = girarZ([3, 4, 7], -100);
  assert.ok(Math.abs(Math.hypot(u, v) - 5) < 1e-12);
  assert.equal(cota, 7);
});

test('escenaDatos proyecta el giro horario después de orientar desde aguas abajo', () => {
  const puntos = [[-2, -1, -3], [2, 1, 3]];
  for (const desdeAguasAbajo of [false, true]) {
    const proyectados = puntos.map(([x, y, z]) =>
      isometrica(girarZ(desdeAguasAbajo ? [-y, x, z] : [x, y, z], -100)));
    const [u, v] = proyectados[1];
    const escala = Math.min(168 / Math.abs(u), 98 / Math.abs(v));
    const datos = escenaDatos([cara(puntos)], { desdeAguasAbajo });
    datos.poligonos[0].puntos.forEach(([x, y], i) => {
      assert.ok(Math.abs(x - (180 + proyectados[i][0] * escala)) < 1e-12);
      assert.ok(Math.abs(y - (110 + proyectados[i][1] * escala)) < 1e-12);
    });
  }
});

test('la escena dibuja al final la cara más cercana', () => {
  const cerca = cara([[0, 0, 0], [1, 0, 0], [0, 0, 1]], { trazo: '#111111' });
  const lejos = cara([[0, 3, 0], [1, 3, 0], [0, 3, 1]], { trazo: '#222222' });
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
  assert.match(html, /<h2>2\. Método y ecuaciones[^]*3\. Desarrollo numérico[^]*4\. Resultados[^]*Figura: vista isométrica esquemática \(no a escala para construcción\)/);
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
  // El promedio de las orillas cancela el ancho. Restar la pendiente
  // proyectada del eje longitudinal deja la variación de cota.
  const [ux, vx] = isometrica(girarZ([1, 0, 0], -100));
  const cotas = superficies.flatMap(([a, b, c, d]) => [[a, b], [c, d]])
    .map(([a, b]) => (a[1] + b[1] - (a[0] + b[0]) * vx / ux) / 2);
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

test('La escena de galería incluye un prisma por cámara y uno para el pozo', () => {
  const r = calcularToma({ tipo: 'galeria', K: 1e-3, H: 4, h: 1, R: 50, Lgaleria: 120, NEestiaje: 1.5 });
  assert.ok(r.ok, r.errores.join(' '));
  assert.ok(r.camaras.inspeccion.length > 1);
  const { poligonos } = vista3dToma(r, { datos: true });
  const prismas = new Map();
  for (const { parte, puntos } of poligonos) {
    assert.ok(puntos.flat().every(Number.isFinite));
    if (parte) prismas.set(parte, (prismas.get(parte) ?? 0) + 1);
  }
  assert.equal(prismas.size, r.camaras.inspeccion.length + 1);
  assert.equal(prismas.get('Pozo'), 6);
  assert.ok([...prismas.values()].every((caras) => caras === 6));
});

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

// La rápida se orienta primero desde aguas abajo. El promedio de las
// orillas cancela el ancho y la pendiente proyectada permite recuperar z.
const [avanceX, avanceY] = isometrica(girarZ([0, 1, 0], -100));
const [anchoX] = isometrica(girarZ([-1, 0, 0], -100));

function cotasProyectadas(svg, parte) {
  const tramos = [...svg.matchAll(new RegExp(`data-parte="${parte}" points="([^"]+)"`, 'g'))];
  assert.ok(tramos.length > 0);
  const seccion = ([u1, v1], [u2, v2]) => {
    const avance = (u1 + u2) / 2;
    return { avance, cota: avance * avanceY / avanceX - (v1 + v2) / 2 };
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
  const escala = Math.abs(b[0] - a[0]) / Math.abs(anchoX * r.entrada.b);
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
  assert.ok(Math.abs(ultima[0] - primera[0] - 2 * r.entrada.l * escala * avanceX) < 0.03);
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
  'canal': 'f6bfb6de4eac53ac60efc32636fc4c7221f397627045ef6129bb911c5fde03d6',
  'resalto': 'ce25afbc22c3042929a4cf713d5d5e1b18b70ef914668fbcdd7623d736efb217',
  'remanso': 'b31dfb65fa7d5079774beeb07796494f3c09e29fc17dca45d5cc10a4fc8b9ce7',
  'aforo': '2d29cb08521d26248ba9159173f911e0b67ff359a245a1f8d3c34aabcaa6dc8c',
  'toma lateral': 'c43f7c24619a29b9ae549bcaa9031aaaab6cee945a816854778cd4462125c87d',
  'toma tirolesa': '558b7213fca22e863daf48ffd44ee5ce73730b55972fa247e9d34aae5be64b26',
  'toma galería': '34363c470d4f681fb8fa9b1acfcdcbc1a9988e67483c5a79a2ee29862b5f1c8a',
  'rápida lisa': '1c22346988e731c02a179bfbbc91eff4e58e59fd1ea7ced1dbe899eb684e93e1',
  'rápida escalonada': 'da42d400493b03c9261b5fd92188682785da3db28573565c2f67aa8efb77e030',
  'caída vertical': '9c698f7c2f712d69fb0c333b33033134a8406bf89730a9bc630288a5b68cf5a1',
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
  const cerca = cara([[0, 0, 0], [1, 0, 0], [0, 0, 1]], { trazo: '#111111' });
  const lejos = cara([[0, 3, 0], [1, 3, 0], [0, 3, 1]], { trazo: '#222222', opacidad: 0.5 });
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

test('la solera del colchón de Villón está por debajo del pie de la rápida', () => {
  const r = calcularRapida({
    Q: 0.35, canal: { b: 0.75, z: 1, n: 0.025, S: 0.0005 },
    n: 0.015, S0: 2 / 106, longitud: 106, dx: 106 / 22,
    cotaInicio: 15.40, cotaFinRapida: 13.40, cotaCanalAbajo: 12.90,
  });
  assert.ok(r.colchon);
  const { poligonos } = vista3dRapida(r, { datos: true });
  const partes = (parte) => poligonos.filter((poligono) => poligono.parte === parte);
  assert.ok(partes('transicion-entrada').length && partes('transicion-salida').length);
  assert.ok(partes('trayectoria').length > 1);
  const extremos = ({ puntos: [a, b, c, d] }) => [
    [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
    [(c[0] + d[0]) / 2, (c[1] + d[1]) / 2],
  ];
  const [a, b] = extremos(partes('colchon')[0]);
  const pendiente = (b[1] - a[1]) / (b[0] - a[0]);
  const ordenada = ([x, y]) => y - pendiente * x;
  const pies = partes('solera-rapida').flatMap(extremos);
  assert.ok(ordenada(a) > Math.max(...pies.map(ordenada)));
});

test('la caída Villón representa los dados a 0.4·yc de ancho y separación', () => {
  const b = 0.5798;
  const r = calcularCaidaVertical({
    Q: 0.5, b, dz: 0.8, canal: { b: 0.5, z: 1, n: 0.025, S: 0.001 }, obstaculos: true,
  });
  assert.ok(r.ok);
  const { poligonos } = vista3dRapida(r, { datos: true });
  const caras = poligonos.filter(({ parte }) => parte === 'dado-caida');
  const ancho = 0.4 * r.yc;
  const cantidad = Math.floor((b + ancho) / (2 * ancho));
  assert.equal(caras.length, 6 * cantidad);

  // La cara inferior conserva el orden del perímetro de la extrusión. Su primera
  // arista es transversal y la segunda longitudinal en la proyección girada.
  const transversal = isometrica(girarZ([-1, 0, 0], GIRO_Z_GRADOS));
  const longitudinal = isometrica(girarZ([0, 1, 0], GIRO_Z_GRADOS));
  const paralelo = ([a, b], [x, y]) => Math.abs(a * y - b * x) < 1e-8 && a * x + b * y > 0;
  const vector = (a, b) => [b[0] - a[0], b[1] - a[1]];
  const bases = caras.map(({ puntos }) => puntos).filter(([a, b, c]) =>
    paralelo(vector(a, b), transversal) && paralelo(vector(b, c), longitudinal));
  assert.equal(bases.length, cantidad);
  const norma = ([x, y]) => Math.hypot(x, y);
  const paso = norma(vector(bases[0][0], bases[0][1]));
  const caraVertical = caras.map(({ puntos }) => puntos).find(([a, b, c]) =>
    paralelo(vector(a, b), transversal) && paralelo(vector(b, c), [0, -1]));
  assert.ok(caraVertical);
  const escala = norma(vector(caraVertical[1], caraVertical[2])) / (0.8 * r.yc);
  assert.ok(Math.abs(paso / (escala * norma(transversal)) - ancho) < 1e-9);
  const bordes = bases.map(([p]) => p[0] * transversal[0] + p[1] * transversal[1]).sort((a, b) => a - b);
  for (let i = 1; i < bordes.length; i++) {
    assert.ok(Math.abs((bordes[i] - bordes[i - 1]) / norma(transversal) / paso - 2) < 1e-9);
  }
  for (const parte of ['transicion-entrada', 'transicion-salida', 'umbral-final']) {
    assert.ok(poligonos.some((poligono) => poligono.parte === parte), parte);
  }
});

// SVG del caso A capturado antes de modificar la cámara.
const svgCanalBase = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="220" viewBox="0 0 360 220">
<polygon points="334.83,121.89 346.67,112.13 131.14,25.00 119.30,34.76" fill="#a8571b" stroke="#0E1B26" stroke-width="0.5" stroke-linejoin="round" fill-opacity="0.6"/>
<polygon points="290.44,157.22 334.83,121.89 119.30,34.76 74.92,70.09" fill="#a8571b" stroke="#0E1B26" stroke-width="0.5" stroke-linejoin="round" fill-opacity="0.6"/>
<polygon points="288.87,158.52 290.44,157.22 74.92,70.09 73.35,71.39" fill="#c5d1cf" stroke="#0E1B26" stroke-width="0.5" stroke-linejoin="round" fill-opacity="1"/>
<polygon points="273.80,194.64 290.44,157.22 74.92,70.09 58.27,107.51" fill="#c1cccb" stroke="#0E1B26" stroke-width="0.5" stroke-linejoin="round" fill-opacity="1"/>
<polygon points="273.34,193.44 288.87,158.52 73.35,71.39 57.81,106.31" fill="#c1cccb" stroke="#0E1B26" stroke-width="0.5" stroke-linejoin="round" fill-opacity="1"/>
<polygon points="266.22,200.89 273.80,194.64 58.27,107.51 50.69,113.76" fill="#c5d1cf" stroke="#0E1B26" stroke-width="0.5" stroke-linejoin="round" fill-opacity="1"/>
<polygon points="266.68,198.93 273.34,193.44 57.81,106.31 51.15,111.80" fill="#c5d1cf" stroke="#0E1B26" stroke-width="0.5" stroke-linejoin="round" fill-opacity="1"/>
<polygon points="258.73,194.17 281.29,175.57 65.76,88.44 43.20,107.04" fill="#0b6aa8" stroke="#0B6AA8" stroke-width="0.5" stroke-linejoin="round" fill-opacity="0.75"/>
<polygon points="251.14,189.63 266.68,198.93 51.15,111.80 35.62,102.50" fill="#9da7a5" stroke="#0E1B26" stroke-width="0.5" stroke-linejoin="round" fill-opacity="1"/>
<polygon points="249.58,190.92 266.22,200.89 50.69,113.76 34.05,103.79" fill="#9da7a5" stroke="#0E1B26" stroke-width="0.5" stroke-linejoin="round" fill-opacity="1"/>
<polygon points="251.14,189.63 249.58,190.92 34.05,103.79 35.62,102.50" fill="#c5d1cf" stroke="#0E1B26" stroke-width="0.5" stroke-linejoin="round" fill-opacity="1"/>
<polygon points="228.86,208.00 249.58,190.92 34.05,103.79 13.33,120.87" fill="#a8571b" stroke="#0E1B26" stroke-width="0.5" stroke-linejoin="round" fill-opacity="0.6"/>
<polygon points="258.73,194.17 266.68,198.93 273.34,193.44 281.29,175.57" fill="#a1afb8" stroke="#0B6AA8" stroke-width="0.5" stroke-linejoin="round" fill-opacity="1"/>
<polygon points="249.58,190.92 266.22,200.89 273.80,194.64 290.44,157.22 288.87,158.52 273.34,193.44 266.68,198.93 251.14,189.63" fill="#939c9b" stroke="#0E1B26" stroke-width="0.5" stroke-linejoin="round" fill-opacity="1"/>
<text x="12" y="12" fill="#0E1B26" font-family="sans-serif" font-size="11">y = 0.54 m · b = 0.45 m</text>
<polygon id="flujo" points="221.69,166.44 178.59,149.02 176.10,151.06 149.31,136.07 182.87,145.48 180.39,147.53 223.50,164.95" fill="#FFFFFF" stroke="#0E1B26" stroke-width="0.75" stroke-linejoin="round"/>
<text x="201.69" y="151.15" font-family="sans-serif" font-size="11" fill="#0E1B26" stroke="#FFFFFF" stroke-width="2" paint-order="stroke">Flujo</text>
</svg>`;

test('la cámara predeterminada conserva los elementos y las coordenadas del canal', () => {
  const coordenadas = /\b(points|x|y)="([^"]*)"/g;
  const comparar = (svg) => {
    const valores = [];
    const estructura = svg.replace(coordenadas, (_, atributo, valor) => {
      valores.push(...valor.split(/[ ,]+/).map(Number));
      return atributo;
    });
    return { estructura, valores };
  };
  const r = calcularCanal(todos.A);
  const base = comparar(svgCanalBase.replace(/>\n</g, '><'));
  const actual = comparar(vista3dCanal(r));
  assert.equal(actual.estructura, base.estructura);
  assert.equal(actual.valores.length, base.valores.length);
  actual.valores.forEach((valor, i) => assert.ok(Math.abs(valor - base.valores[i]) <= 0.010000000001));

  const girado = vista3dCanal(r, { giro: -10 });
  assert.notEqual(girado, vista3dCanal(r));
  comprobarSvg(girado);
});

test('la elevación de 89.9° proyecta casi en planta', () => {
  const giro = 20;
  const entrada = [3, 1, 0];
  const puntos = [entrada.map((v) => -v), entrada];
  const [x, y] = girarZ(entrada, giro);
  const { poligonos } = escenaDatos([cara(puntos)], { giro, elevacion: 89.9 });
  const [u, v] = poligonos[0].puntos[1];
  const escala = (u - 180) / ((x + y) / Math.SQRT2);
  // v crece hacia abajo en el SVG.
  assert.ok(Math.abs((v - 110) / escala - (y - x) / Math.SQRT2) < 1e-5);
});

const casosOrbitales = new Map(casosDatos.map(([, vista, r]) => [vista, r]));
for (const [vista, r] of [
  [vista3dTransicion, calcularTransicion({ Q: 5, bf: 3, nf: 0.015, bc: 5, Zc: 1.5,
    S: 0.0005, n: 0.025, dh: 0.10, K: 0.20 })],
  [vista3dDesarenador, calcularDesarenador({ Q: 1, rhoS: 2.43, llegada: { b: 1.1, z: 0.5, n: 0.025, S: 0.002 } })],
  [vista3dPuenteCanal, calcularPuenteCanal({ Q: 0.8, b_canal: 1, Z: 1.5, S: 0.0005, n: 0.025, L_conducto: 25 })],
  [vista3dSifon, calcularSifon({ Q: 1, b: 1, Z: 1, n: 0.025, S: 0.0005, Z6: 81.3, Z5: 80.8,
    Z2: 80.1, Z1: 80.6, L: 80, cotaTerreno: 81.2, cotaCauce: 81.0, fondoBarril: 78.6 })],
  [vista3dAlcantarilla, calcularAlcantarilla({ Q: 0.5, b: 0.8, zCanal: 1, n: 0.025,
    S: 0.0005, cotaA: 105.50, H: 1, anchoCamino: 6 })],
  [vista3dTomaCanal, calcularTomaCanal(REFERENCIA_TOMA_CANAL)],
  [vista3dLateralVillon, calcularAforo({ tipo: 'lateralVillon', b: 2, z: 1, n: 0.015, S: 0.001, a: 0.85, L: 6, y1: 1.05 })],
]) casosOrbitales.set(vista, r);

for (const [vista, r] of casosOrbitales) {
  test(`${vista.name} propaga el giro y la elevación`, () => {
    assert.notEqual(r.ok, false, r.errores?.join(' '));
    const inicial = vista(r);
    const conGiro = vista(r, { giro: 20 });
    const orbital = vista(r, { giro: 20, elevacion: 60 });
    assert.notEqual(conGiro, inicial);
    assert.notEqual(orbital, conGiro);
    assert.match(orbital, /^<svg.*<polygon/);
    assert.doesNotMatch(orbital, /NaN|undefined|null|Infinity/);
    if (inicial.includes('id="flujo"')) assert.match(orbital, /id="flujo"/);
    assert.deepEqual(orbital.match(/>[^<]*<\/text>/g), inicial.match(/>[^<]*<\/text>/g));
  });
}

test('el 3D y el corte de Bagatzi muestran filtración por el fondo y los dos taludes', () => {
  const { calcularInfiltracion } = require('../src/calc/infiltracion');
  const { seccionInfiltracion, vista3dInfiltracion, svgCorteInfiltracion } = require('../src/draw/vista3d');
  const datos = { Q0: 2, b: 1, Z: 1.5, n: 0.025, S: 0.0008, L: 9 };
  for (const entrada of [datos, { ...datos, espesor: 0.10, kRevestimiento: 2e-6 }]) {
    const r = calcularInfiltracion(entrada);
    assert.ok(r.ok);
    assert.equal(seccionInfiltracion(r).entrada.espesor, entrada.espesor ?? 0);
    const corte = svgCorteInfiltracion(r);
    assert.match(corte, /Pérdida por infiltración · [^<]+ m³\/s por km/);
    for (const svg of [vista3dInfiltracion(r), vista3dInfiltracion(r, { giro: 95, elevacion: 50 }), corte]) {
      assert.match(svg, /^<svg[\s\S]+<\/svg>$/);
      assert.equal([...svg.matchAll(/data-parte="filtracion"/g)].length, 3);
      assert.doesNotMatch(svg, /NaN|Infinity|undefined/);
    }
  }
});
