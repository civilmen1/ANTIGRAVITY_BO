const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularResalto } = require('../src/calc/resalto');
const { metodoDirecto, metodoTramosFijos } = require('../src/calc/remanso');
const { calcularAforo, disenarParshall, resolverCarga, resolverAbertura } = require('../src/calc/aforos');
const planos = require('../src/draw/planos');
const { calcularCanal } = require('../src/calc/canal');
const { dxfLamina } = require('../src/draw/dxfLamina');
const { todos: canales } = require('./casosDxf');
const { ZONA, ESCALAS, textoEscala } = require('../src/draw/laminaA3');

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
  [calcularAforo({ tipo: 'parshall', W: 0.3048, Ha: 0.2 }), 'AFORADOR PARSHALL', 'CORTE C–C · GARGANTA'],
  [calcularAforo({ tipo: 'creager', L: 10, h: 1, P: 4, Hd: 1 }), 'VERTEDERO DE CIMACIO CREAGER (PERFIL WES)', 'L′'],
  [calcularAforo({ tipo: 'crestaAncha', b: 2, Lc: 1, h: 0.30, P: 0.5 }), 'VERTEDERO DE CRESTA ANCHA', 'yc'],
  [calcularAforo({ tipo: 'lateral', B: 2, P: 0.5, Q1: 2, y1: 1, L: 1, Cm: 0.6 }), 'VERTEDERO LATERAL', 'Superficie esquemática'],
];
const casos = [
  ['Resalto', resalto, 'RESALTO HIDRÁULICO', 'RE-01', resalto.y2.toFixed(3), '5.000 m³/s'],
  ['Remanso', remanso, 'PERFIL DE FLUJO GRADUALMENTE VARIADO', 'RM-01', remanso.L.toFixed(3), '2.500 m'],
  ...aforos.map(([r, titulo, rotulo]) => ['Aforo', r, titulo, 'AF-01', r.Q.toFixed(3), rotulo]),
];

for (const [modulo, r, titulo, codigo, valor, rotulo] of casos) {
  test(`lámina ${codigo} · ${r.tipo ?? modulo}`, () => {
    const { html, escala } = planos[`lamina${modulo}Html`](r);
    const dxf = planos[`dxf${modulo}`](r);
    comprobarVentanas(html, dxf);
    for (const salida of [html, dxf]) {
      for (const texto of [titulo, codigo, valor, rotulo]) assert.ok(salida.includes(texto), texto);
      for (const texto of ['VISTA ISOMÉTRICA', 'PLANTA', 'CORTE A–A', r.tipo === 'parshall' ? 'CORTE C–C' : 'CORTE B–B', 'ALTURA DE MURO']) {
        assert.ok(salida.includes(texto), texto);
      }
      for (const { altura } of r.muros) assert.ok(salida.includes(`${altura.toFixed(2)} m`));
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
    if (r.tipo === 'parshall') {
      for (const salida of [html, dxf]) {
        for (const letra of ['A', '2/3A', 'B', 'T', 'G', 'W', 'E', 'N', 'K']) {
          assert.ok(salida.includes(`${letra} = `), letra);
        }
        assert.doesNotMatch(salida, /S\/E/);
        assert.match(salida, /fracciones leídas de figura; verificar/);
      }
      assert.match(html, /H muro = 0\.91 m/);
    } else if (r.muros.length) {
      assert.match(html, /Corona de muro/);
      assert.match(html, /H muro = \d+\.\d{2} m/);
      assert.match(html, /BL = \d+\.\d{2} m/);
    } else {
      assert.match(html, /Altura de muro: no aplica/);
    }
    if (modulo === 'Remanso') {
      assert.match(html, /CORTE B–B · INICIO · MURO MÁXIMO/);
      assert.match(html, /CORTE D–D/);
      assert.doesNotMatch(html, /CORTE C–C/);
    } else assert.match(html, /CORTE C–C/);
    assert.match(dxf, /  0\nHATCH\n(?:(?!  0\n)[^\n]*\n)*?  8\nC-ANNO-ISOM\n/);
    assert.match(dxf, /  0\nLAYER\n(?:(?!  0\n)[^\n]*\n)*?  2\nC-ANNO-ISOM\n/);
  });
}

function comprobarVentanas(html, dxf) {
  for (const salida of [html, dxf]) {
    assert.doesNotMatch(salida, /app 01 de 10/);
    assert.match(salida, /HOJA 1 DE 1/);
  }
  assert.equal([...dxf.matchAll(/^  0\nVIEWPORT$/gm)].length,
    [...html.matchAll(/<g aria-label="/g)].length + 1);
  for (const [, escala] of html.matchAll(/(?:Esc\. (?:H )?| · V )1:(\d+)/g)) {
    assert.ok(ESCALAS.includes(Number(escala)), escala);
  }
}

test('el DXF usa tipos de línea CAD', () => {
  const { readFileSync } = require('node:fs');
  for (const ruta of ['../src/draw/dxfLamina', '../src/draw/planos']) {
    assert.doesNotMatch(readFileSync(require.resolve(ruta), 'utf8'), /segmentosTrazo/);
  }
  assert.match(planos.dxfResalto(resalto), /  6\nDASHED\n100\nAcDbPolyline/);
});

function polilineasDxf(dxf, capa) {
  return [...dxf.matchAll(/^  0\nLWPOLYLINE\n((?:(?!  0\n)[^\n]*\n)*)/gm)]
    .map(([, datos]) => datos)
    .filter((datos) => datos.includes(`  8\n${capa}\n`))
    .map((datos) => ({
      gruesa: capa === 'C-ANNO-MURO',
      puntos: [...datos.matchAll(/^ 10\n([^\n]+)\n 20\n([^\n]+)/gm)]
        .map(([, x, y]) => [Number(x), Number(y)]),
    }));
}

const isometricas = [
  ...Object.entries(canales).map(([caso, entrada]) => [`Canal ${caso}`, () => dxfLamina(calcularCanal(entrada))]),
  ...casos.map(([modulo, r, titulo]) => [titulo, () => ({
    dxf: planos[`dxf${modulo}`](r),
    escala: planos[`lamina${modulo}Html`](r).escala,
  })]),
];

for (const [titulo, generar] of isometricas) {
  test(`la geometría isométrica llena su zona · ${titulo}`, () => {
    const { dxf } = generar();
    const [, altoPapel, altoModelo] = dxf.match(/ 41\n([^\n]+)\n 68\n2\n 69\n2\n[^]*? 45\n([^\n]+)/);
    const mmPorMetro = Number(altoPapel) / Number(altoModelo);
    const puntos = polilineasDxf(dxf, 'C-ANNO-ISOM').flatMap(({ puntos }) => puntos);
    for (const [, datos] of dxf.matchAll(/^  0\nHATCH\n((?:(?!  0\n)[^\n]*\n)*)/gm)) {
      if (!datos.includes('  8\nC-ANNO-ISOM\n')) continue;
      const vertices = [...datos.matchAll(/^ 10\n([^\n]+)\n 20\n([^\n]+)/gm)].slice(1);
      puntos.push(...vertices.map(([, x, y]) => [Number(x), Number(y)]));
    }
    assert.ok(puntos.length);
    const [ancho, alto] = [0, 1].map((eje) => {
      const valores = puntos.map((p) => p[eje]);
      return (Math.max(...valores) - Math.min(...valores)) * mmPorMetro;
    });
    const subtitulos = [...dxf.matchAll(/^  0\nTEXT\n((?:(?!  0\n)[^\n]*\n)*)/gm)]
      .map(([, datos]) => datos)
      .filter((datos) => datos.includes('  8\nC-ANNO-ISOM\n'));
    assert.ok(subtitulos.every((datos) => !datos.includes('  1\nFlujo\n')));
    const zona = planos.ZONA_ISOMETRICA;
    const altoLibre = zona.alto - subtitulos.length * 3.2;
    assert.ok(ancho <= zona.ancho + 1e-6 && alto <= altoLibre + 1e-6);
    assert.ok(ancho >= 0.60 * (ZONA.w / 2) || alto >= 0.60 * altoLibre, `${ancho} × ${alto} mm`);
    assert.ok(ancho >= zona.ancho - 1e-6 || alto >= altoLibre - 1e-6,
      `Figura ${ancho} × ${alto} mm, espacio libre ${zona.ancho} × ${altoLibre} mm`);
  });
}

const aforosConMuroOpcional = [
  calcularAforo({ tipo: 'francis', L: 1, h: 0.2, P: 0.5 }),
  calcularAforo({ tipo: 'thomson', h: 0.3, P: 0.5 }),
];
for (const r of [
  ...aforosConMuroOpcional,
  ...aforos.map(([r]) => r).filter((r) => r.muros.length),
]) {
  test(`la corona A–A parte de la solera de aproximación · ${r.tipo}`, () => {
    const { escala } = planos.laminaAforoHtml(r);
    const escalaH = escala.escalaH ?? escala, escalaV = escala.escalaV ?? escala;
    const dxf = planos.dxfAforo(r);
    const cerca = (a, b) => Math.abs(a - b) < 1e-8;
    const soleras = polilineasDxf(dxf, 'C-TOPO-EXST');
    if (r.tipo === 'parshall') {
      const solera = soleras.find(({ puntos }) => puntos.length === 5);
      const corona = polilineasDxf(dxf, 'C-ANNO-MURO').find(({ puntos }) => puntos.length === 5);
      assert.ok(solera && corona);
      for (const [i, [x, z]] of solera.puntos.entries()) {
        assert.ok(cerca(corona.puntos[i][0], x));
        assert.ok(cerca(corona.puntos[i][1], z + r.dimensiones.E));
      }
      return;
    }
    const coronas = polilineasDxf(dxf, 'C-ANNO-MURO').filter(({ gruesa, puntos }) =>
      gruesa && puntos.length === 2 && cerca(puntos[0][1], puntos[1][1]));
    const desnivel = r.muros[0].altura * escalaH / escalaV;
    assert.ok(coronas.some(({ puntos: [[x, y], [fin]] }) =>
      fin > x && soleras.some(({ puntos: [inicio, extremo] }) =>
        cerca(inicio[0], x) && extremo[0] >= fin - 1e-8
        && cerca(y, inicio[1] + desnivel) && cerca(inicio[1], extremo[1]))));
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

test('RM-01 une la corona con la solera y conserva la altura en cada progresiva', () => {
  const { escala: { escalaH, escalaV } } = planos.laminaRemansoHtml(remanso);
  const dxf = planos.dxfRemanso(remanso);
  const filas = [...remanso.filas].sort((a, b) => a.x - b.x);
  const muros = polilineasDxf(dxf, 'C-CANL-SECT');
  const corona = polilineasDxf(dxf, 'C-ANNO-MURO').find(({ gruesa, puntos }) => gruesa && puntos.length === filas.length).puntos;
  const cerca = (a, b) => Math.abs(a - b) < 1e-8;
  const { puntos: [inicio, fin] } = polilineasDxf(dxf, 'C-TOPO-EXST').find(({ puntos }) =>
    puntos.length === 2 && cerca(puntos[1][0] - puntos[0][0], remanso.L));
  for (const [i, { x, muro }] of filas.entries()) {
    const [px, py] = corona[i];
    assert.ok(cerca(px, inicio[0] + x - filas[0].x));
    const solera = inicio[1] - remanso.entrada.S0 * (x - filas[0].x) * escalaH / escalaV;
    assert.ok(cerca(py, solera + muro.altura * escalaH / escalaV));
  }
  for (const [base, cima] of [[inicio, corona[0]], [fin, corona.at(-1)]]) {
    assert.ok(muros.some(({ puntos }) => puntos.length === 2
      && puntos.every((p, i) => p.every((v, eje) => cerca(v, [base, cima][i][eje])))));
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

test('RE-01 acota y₂ y rellena el agua en el corte', () => {
  const { html } = planos.laminaResaltoHtml(resalto);
  assert.match(html, /CORTE C–C · POZA \(y₂\)<\/text>[\s\S]*?>y = [\d.]+ m<\/text>/);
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

const { calcularToma } = require('../src/calc/tomas');
const { calcularRapida, calcularEscalonada, calcularCaidaVertical } = require('../src/calc/rapidas');
const tomaLateral = calcularToma({ tipo: 'lateral', Q: 2.8, H: 1, Z: 0.10, M: 2.037,
  K: 0.85, Vr: 0.218, Vc: 1, anchoCanal: 1.30, azud: { L: 40, P: 3, Qcrecida: 400, dn: 2.5 } });
const tirolesa = calcularToma({ tipo: 'tirolesa', a: 0.02, t: 0.0254, alfa: 20,
  mu: 0.62, b: 5, L: 0.30, Qmax: 0.15, Brio: 5, Qdis: 0.20 });
const galeria = calcularToma({ tipo: 'galeria', K: 1e-3, H: 4, h: 1, R: 50, Lgaleria: 20 });
const galeriaCepis = calcularToma({ tipo: 'galeria', caso: 'superior', K: 0.0005,
  H: 15, s: 2, r: 0.1, i: 0.112, Lgaleria: 100, NEestiaje: 1.5 });
const rapida = calcularRapida({ Q: 4.46, b: 2.5, n: 0.015, S0: 0.27, y0: 0.69,
  dx: 0.7164, longitud: 22 * 0.7164, cotaInicio: 300, dn: 1 });
const escalonada = calcularEscalonada({ Q: 0.20583255, b: 0.6, h: 0.5, l: 0.6667, alturaTotal: 1 });
const caida = calcularCaidaVertical({ Q: 1, b: 1, dz: 2 });

const obras = [
  ['Toma', tomaLateral, 'ABCD'], ['Toma', tirolesa, 'ABC'],
  ['Rapida', rapida, 'ABCD'], ['Rapida', escalonada, 'AB'], ['Rapida', caida, 'ABC'],
];

for (const [modulo, r, letras] of obras) {
  test(`zonas y alturas de muro · ${r.tipo}`, () => {
    const { html } = planos[`lamina${modulo}Html`](r);
    const dxf = planos[`dxf${modulo}`](r);
    for (const salida of [html, dxf]) {
      for (const texto of ['VISTA ISOMÉTRICA', 'Sin escala', 'PLANTA', 'ALTURA DE MURO']) {
        assert.ok(salida.includes(texto), texto);
      }
      for (const letra of letras) {
        assert.ok(salida.includes(`CORTE ${letra}–${letra}`), letra);
      }
      for (const { nombre, altura, estado } of r.muros) {
        const etiquetas = {
          'Muro de encauzamiento aguas arriba': 'entrada',
          'Muro del canal de toma': 'toma',
          'Muro de la rápida (inicio)': 'inicio',
          'Muro de la rápida (pie)': 'pie',
          'Muro de la rápida escalonada': 'escalones',
          'Muro del canal de llegada': 'llegada',
        };
        const etiqueta = etiquetas[nombre] ?? nombre.replace(/^Muro (?:de la |del )?/i, '');
        assert.ok(salida.includes(`ALTURA DE MURO · ${etiqueta}`));
        assert.ok(salida.includes(`${altura.toFixed(2)} m·${estado}`));
      }
      if (!r.muros.length) assert.match(salida, /No se calcula el muro de cámaras ni del pozo: falta NEestiaje/);
      assert.doesNotMatch(salida, /\b(?:undefined|NaN|null)\b/);
    }
    assert.match(dxf, /  0\nHATCH\n(?:(?!  0\n)[^\n]*\n)*?  8\nC-ANNO-ISOM\n/);
    assert.match(dxf, /  0\nLAYER\n(?:(?!  0\n)[^\n]*\n)*?  2\nC-ANNO-ISOM\n/);
  });
}

function cajaVista(svg) {
  const puntos = [...svg.matchAll(/(?:points="|[ML] )([^"<]+)(?:"| Z)/g)]
    .flatMap(([, coordenadas]) => [...coordenadas.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)]
      .map(([, x, y]) => [Number(x), Number(y)]));
  for (const [, px, py, ancla, h, giro, texto] of svg.matchAll(
    /<text x="([^"]+)" y="([^"]+)" text-anchor="([^"]+)" font-size="([^"]+)"(?: font-weight="700")?(?: transform="rotate\(([-\d]+) [^"]+\)")?[^>]*>([^<]+)<\/text>/g)) {
    const x = Number(px), y = Number(py), alto = Number(h);
    const ancho = texto.replace(/&[^;]+;/g, 'x').length * alto * 0.55;
    const izquierda = ancla === 'middle' ? -ancho / 2 : ancla === 'end' ? -ancho : 0;
    for (const dx of [izquierda, izquierda + ancho]) {
      for (const dy of [-alto, 0]) puntos.push(giro === '-90' ? [x + dy, y - dx] : [x + dx, y + dy]);
    }
  }
  assert.ok(puntos.length);
  return [0, 1].map((eje) => {
    const valores = puntos.map((punto) => punto[eje]);
    return [Math.min(...valores), Math.max(...valores)];
  });
}

for (const [titulo, generar, vista, primero, segundo] of [
  ['LI y Corona de muro', () => planos.laminaRapidaHtml(calcularEscalonada({
    ...escalonada.entrada, alturaTotal: 5,
  })).html, /<g aria-label="CORTE A–A[^"]*">([^]*?)<\/g>/,
  /<text [^>]*>LI = [^<]+<\/text>/, /<text [^>]*>Corona de muro<\/text>/],
  ['L azud y franja del río', () => planos.laminaTomaHtml(tomaLateral).html,
  /<g aria-label="PLANTA[^"]*">([^]*?)<\/g>/,
  /<text [^>]*>L azud = [^<]+<\/text>/, /<polygon [^>]*id="franja-rio"[^>]*>/],
]) {
  test(`${titulo} tienen cajas separadas por al menos 1 mm`, () => {
    const [, svg] = generar().match(vista);
    const a = cajaVista(svg.match(primero)[0]);
    const b = cajaVista(svg.match(segundo)[0]);
    assert.ok(a.some(([min, max], eje) => max + 1 <= b[eje][0] || min - 1 >= b[eje][1]),
      JSON.stringify({ a, b }));
  });
}

for (const [titulo, generar] of [
  ...Object.entries(canales).map(([caso, entrada]) => [`Canal ${caso}`, () => planos.datosCanal(calcularCanal(entrada), {}).figura((x, y) => [x, y])]),
  ...casos.map(([modulo, r, titulo, , , rotulo]) =>
    [r.tipo === 'orificio' ? `${titulo} · ${rotulo}` : titulo, () => planos[`lamina${modulo}Html`](r).html]),
  ...aforosConMuroOpcional.map((r) => [`Aforo ${r.tipo} con muro`, () => planos.laminaAforoHtml(r).html]),
  ...obras.map(([modulo, r]) => [`${modulo} ${r.tipo}`, () => planos[`lamina${modulo}Html`](r).html]),
]) {
  test(`la caja isométrica queda separada de las otras vistas · ${titulo}`, () => {
    const grupos = [...generar().matchAll(/<g aria-label="([^"]+)">([^]*?)<\/g>/g)];
    const [isometrica, ...otras] = grupos;
    assert.equal(isometrica?.[1], 'VISTA ISOMÉTRICA');
    assert.ok(otras.length >= 3);
    const caja = cajaVista(isometrica[2]);
    for (const [, tituloVista, svg] of otras) {
      const vista = cajaVista(svg);
      assert.ok(caja.some(([min, max], eje) => max < vista[eje][0] || min > vista[eje][1]),
        `${tituloVista} ${JSON.stringify({ caja, vista })}`);
    }
  });
}

for (const [modulo, r, titulo, valores, rotulos] of [
  ['Toma', tomaLateral, 'TOMA LATERAL CON AZUD',
    [tomaLateral.Q, tomaLateral.b, tomaLateral.s, tomaLateral.B, tomaLateral.entrada.M,
      tomaLateral.entrada.K, tomaLateral.azud.H0, tomaLateral.transicion.L,
      ...tomaLateral.transicion.puntos.map(({ ancho }) => ancho),
      ...['d1', 'd2', 'Y', 'longitud'].map((campo) => tomaLateral.azud.colchon.segunda[campo])],
    ['CORTE B–B · VENTANA', 'CORTE A–A · DEL AZUD', 'SELECCIONADO', 'Krochin',
      'Coeficiente M', 'Coeficiente K', 'Azud C / Ka (verif.)', 'k contraído / Kc (sel.)']],
  ['Toma', tirolesa, 'TOMA TIROLESA (REJILLA DE FONDO)',
    [tirolesa.c, tirolesa.k, tirolesa.h, tirolesa.Lnec, tirolesa.Ldiseno, tirolesa.Qcap, tirolesa.L_FC,
      ...['Qdis', 'Qmax', 'L', 'mu', 'a', 't'].map((campo) => tirolesa.entrada[campo])],
    ['Barrotes esquemáticos', 'GTZ', 'French']],
  ['Toma', galeria, 'GALERÍA FILTRANTE', [galeria.Q, galeria.Ldis, galeria.conducto.D, galeria.conducto.V, galeria.orificios.Ve],
    ['0.0003 m³/s/m', 'Dupuit, dos caras']],
  ['Rapida', rapida, 'RÁPIDA Y POZA DISIPADORA',
    [rapida.entrada.Q, rapida.entrada.b, rapida.yc, rapida.y1, rapida.F1, rapida.y2, rapida.poza.LB,
      rapida.poza.tiranteRequerido, rapida.deltaZ, rapida.perfil.at(-1).muro, rapida.perfil.at(-1).muroAire],
    [rapida.pozaRecomendada, 'CORTE AL PIE', 'Carabuco', 'ΔZ']],
  ['Rapida', escalonada, 'RÁPIDA ESCALONADA',
    ['q', 'yc', 'dc_onset', 'Fstar', 'LI', 'di', 'do', 'y90', 'muro'].map((campo) => escalonada[campo]),
    [escalonada.regimen, 'fuera del tramo', 'Chanson']],
  ['Rapida', caida, 'CAÍDA VERTICAL',
    ['q', 'yc', 'D', 'y1', 'y2', 'Ld', 'Lj', 'escalonFinal'].map((campo) => caida[campo]),
    ['Chorro esquemático', 'Rand']],
]) {
  const codigo = modulo === 'Toma' ? 'TO-01' : 'RA-01';
  test(`${codigo} · ${r.tipo} incluye los resultados del motor`, () => {
    assert.ok(r.ok, r.errores.join(' '));
    const { html, escala } = planos[`lamina${modulo}Html`](r);
    const dxf = planos[`dxf${modulo}`](r);
    comprobarVentanas(html, dxf);
    for (const salida of [html, dxf]) {
      for (const texto of [titulo, codigo, ...valores.map((v) => v.toFixed(3)), ...rotulos]) {
        assert.ok(salida.includes(texto), texto);
      }
      assert.doesNotMatch(salida, /\b(?:undefined|NaN|null|Infinity)\b|__[^\r\n]+?__/);
    }
    assert.match(dxf, /^  0\nSECTION\n  2\nHEADER\n  9\n\$ACADVER\n  1\nAC1024\n/);
    for (const capa of ['C-CANL-AGUA', 'C-CANL-REVS', 'C-ANNO-DIMS', 'C-ANNO-TTLB']) {
      assert.match(dxf, new RegExp(`\\n  8\\n${capa}\\n`));
    }
    if (r === rapida) {
      assert.ok(html.includes(`Esc. ${textoEscala(escala)}`));
      assert.match(html, /stroke-dasharray="3 1\.5"/);
    }
  });
}

test('TO-01 de CEPIS acota la carga, el arenero y la altura de ambas paredes', () => {
  const { html } = planos.laminaTomaHtml(galeriaCepis);
  const dxf = planos.dxfToma(galeriaCepis);
  comprobarVentanas(html, dxf);
  for (const salida of [html, dxf]) {
    for (const texto of ['PLANTA · ESQUEMA', 'CORTE A–A · PERFIL LONGITUDINAL', 'CORTE B–B · ZANJA Y FORRO',
      'DETALLE DEL DREN', 'DETALLE DE CÁMARA', 'DETALLE DE POZO', 'VISTA ISOMÉTRICA', 'Carga mín. = 0.30 m', 'Arenero = 0.60 m',
      'Ø 10 mm · Tresbolillo', 'Escalines', 'Válvula', 'Nivel de estiaje', 'Estrato impermeable',
      ...galeriaCepis.muros.map(({ altura }) => `H muro = ${altura.toFixed(2)} m`)]) {
      assert.ok(salida.includes(texto), texto);
    }
    assert.doesNotMatch(salida, /preliminar|\b(?:undefined|NaN|null)\b/i);
  }
  const [, planta] = html.match(/<g aria-label="PLANTA · ESQUEMA">([^]*?)<\/g>/);
  const estructuras = [...galeriaCepis.camaras.inspeccion.map((_, i) => [`C${i + 1}`, `C${i + 1}`]),
    ['Pozo', 'Pozo colector']];
  for (const [id, rotulo] of estructuras) {
    assert.ok(planta.includes(`id="estructura-${id}"`), id);
    assert.equal(planta.split(`>${rotulo}</text>`).length - 1, 1, rotulo);
  }
  assert.match(planta, />Distancia ≥ 15 m a fuentes de contaminación<\/text>/);
  const sinEstiaje = planos.laminaTomaHtml(galeria).html;
  assert.match(sinEstiaje, /H muro · sin dato/);
  assert.doesNotMatch(sinEstiaje, /H muro =/);
});

test('TO-01 de galería indica las escalas y conserva las distancias en papel', () => {
  const profundo = calcularToma({ ...galeriaCepis.entrada, tipo: 'galeria', NEestiaje: 20 });
  for (const r of [galeria, galeriaCepis, profundo]) {
    assert.ok(r.ok, r.errores.join(' '));
    const { html, escala } = planos.laminaTomaHtml(r);
    const dxf = planos.dxfToma(r);
    assert.equal(escala, 'Indicadas');
    assert.match(html, />Indicadas<\/text>/);
    assert.match(dxf, /  1\nIndicadas\n[^]*?  2\nESCALA\n/);
    const vistas = Object.fromEntries([...html.matchAll(/<g aria-label="([^"]+)">([^]*?)<\/g>/g)]
      .map(([, titulo, contenido]) => [titulo, contenido]));
    const perfil = vistas['CORTE A–A · PERFIL LONGITUDINAL'];
    const [, escalaH, escalaV] = perfil.match(/Esc\. H 1:(\d+) · V 1:(\d+)/);
    const planta = vistas['PLANTA · ESQUEMA'];
    assert.ok(planta.includes(`Esc. 1:${escalaH}`));
    assert.match(planta, /ancho exagerado/);
    for (const titulo of ['CORTE B–B · ZANJA Y FORRO', 'DETALLE DE CÁMARA', 'DETALLE DE POZO']) {
      assert.match(vistas[titulo], /Esc\. 1:\d+/);
    }
    for (const titulo of ['VISTA ISOMÉTRICA', 'DETALLE DEL DREN']) {
      assert.match(vistas[titulo], /Sin escala/);
    }
    const puntos = (vista, id) => [...vista.matchAll(/points="([^"]+)" id="([^"]+)"/g)]
      .find(([, , nombre]) => nombre === id)[1].split(' ').map((xy) => xy.split(',').map(Number));
    const clave = puntos(perfil, 'Clave del dren');
    const fondo = puntos(perfil, 'Fondo del dren');
    const zanja = puntos(perfil, 'Fondo de la zanja');
    if (r === profundo) {
      assert.ok(zanja[1][1] - fondo[1][1] < 1.5);
      for (const nombre of ['Clave del dren', 'Fondo del dren', 'Fondo de la zanja']) {
        assert.ok(perfil.includes(`${nombre} · −`) || perfil.includes(`${nombre} · -`), nombre);
      }
    }
    const plantaZanja = puntos(planta, 'zanja-en-planta');
    const cerca = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, `${a} ≠ ${b}`);
    cerca(clave[1][0] - clave[0][0], r.Ldis * 1000 / escalaH);
    cerca(plantaZanja[1][0] - plantaZanja[0][0], r.Ldis * 1000 / escalaH);
    for (const extremo of [0, 1]) {
      cerca(fondo[extremo][1] - clave[extremo][1], r.conducto.D * 1000 / escalaV);
      cerca(zanja[extremo][1] - fondo[extremo][1], r.forro.espesorTotalMin * 1000 / escalaV);
    }
  }
});

test('TO-01 y RA-01 admiten resultados con datos opcionales ausentes', () => {
  const lateralSinAzud = calcularToma({ tipo: 'lateral', Q: 2.8, H: 1, Z: 0.1, M: 2.037 });
  const rejillaCorta = calcularToma({ ...tirolesa.entrada, tipo: 'tirolesa', b: 1 });
  const rapidaSinPoza = calcularRapida({ Q: 1, b: 1, n: 0.015, S0: 0.01, longitud: 2 });
  const escaleraSinAltura = calcularEscalonada({ ...escalonada.entrada, alturaTotal: undefined });
  for (const [modulo, r, rotulo] of [
    ['Toma', lateralSinAzud, 'Azud sin datos.'],
    ['Toma', rejillaCorta, 'Barrotes a escala'],
    ['Rapida', rapidaSinPoza, 'sin poza (resalto ondular)'],
    ['Rapida', escaleraSinAltura, 'Altura total sin datos.'],
  ]) {
    assert.ok(r.ok, r.errores.join(' '));
    for (const salida of [planos[`lamina${modulo}Html`](r).html, planos[`dxf${modulo}`](r)]) {
      assert.ok(salida.includes(rotulo));
      assert.doesNotMatch(salida, /\b(?:undefined|NaN|null|Infinity)\b/);
    }
  }
});

for (const [exportar, r, figuras] of [
  [planos.dxfToma, tomaLateral, [['C-CANL-REVS', 2, 'azud-en-planta'], ['C-CANL-AGUA', null, 'agua-azud']]],
  [planos.dxfToma, tirolesa, [['C-CANL-SECT', 3, 'contorno-azud'], ['C-CANL-SECT', 6, 'fondo-colector']]],
  [planos.dxfToma, galeria, [['C-CANL-AGUA', 2, 'nivel de estiaje'], ['C-CANL-SECT', null, 'tubo'],
    ['C-TOPO-EXST', null, 'geomembrana'], ['C-ANNO-MURO', 2, 'pared']]],
  [planos.dxfRapida, rapida, [['C-CANL-REVS', 5, 'bloques-poza'], ['C-CANL-REVS', 5, 'umbral-poza']]],
  [planos.dxfRapida, escalonada, [['C-CANL-SECT', 6, 'escalones'], ['C-ANNO-DIMS', null, 'pseudo-solera']]],
  [planos.dxfRapida, caida, [['C-CANL-AGUA', 20, 'chorro y resalto']]],
]) {
  test(`DXF de ${r.tipo} contiene las geometrías en sus capas`, () => {
    const dxf = exportar(r);
    const polilineas = [...dxf.matchAll(/  0\nLWPOLYLINE\n[^]*?  8\n([^\n]+)\n100\nAcDbPolyline\n 90\n(\d+)\n/g)];
    const restantes = polilineas.map(([, capa, vertices]) => [capa, Number(vertices)]);
    for (const [capa, vertices, figura] of figuras) {
      const indice = restantes.findIndex(([c, n]) => c === capa && (vertices === null || vertices === n));
      assert.ok(indice >= 0, figura);
      restantes.splice(indice, 1);
    }
  });
}

test('TO-01 solo esquematiza la rejilla cuando supera los 60 barrotes', () => {
  const a = 0.03125, t = 0.03125;
  for (const cantidad of [15, 60, 61]) {
    const r = calcularToma({ ...tirolesa.entrada, tipo: 'tirolesa', a, t, b: cantidad * (a + t) - a });
    for (const salida of [planos.laminaTomaHtml(r).html, planos.dxfToma(r)]) {
      if (cantidad <= 60) {
        assert.match(salida, /Barrotes a escala/);
        assert.doesNotMatch(salida, /Barrotes esquemáticos/);
      } else {
        assert.match(salida, /Barrotes esquemáticos \(61 en total\)/);
      }
    }
  }
});

function cruzaInterior([a, b], { x1, x2, y1, y2 }) {
  // Recorta el segmento a la caja de tinta. Los bordes quedan fuera
  // para que un extremo de guía junto al texto no cuente como cruce.
  let desde = 0, hasta = 1;
  for (const [i, min, max] of [[0, x1, x2], [1, y1, y2]]) {
    const cambio = b[i] - a[i];
    if (cambio === 0) {
      if (a[i] <= min || a[i] >= max) return false;
      continue;
    }
    const t1 = (min - a[i]) / cambio, t2 = (max - a[i]) / cambio;
    desde = Math.max(desde, Math.min(t1, t2));
    hasta = Math.min(hasta, Math.max(t1, t2));
  }
  return desde < hasta;
}

for (const [caso, entrada] of Object.entries(canales)) {
  test(`el tirante de B–B queda separado del agua · Canal ${caso}`, () => {
    const svg = planos.datosCanal(calcularCanal(entrada), {}).figura((x, y) => [x, y]);
    const [, corte] = svg.match(/<g aria-label="CORTE B–B[^"]*">([^]*?)<\/g>/);
    const [texto] = corte.match(/<text [^>]*>y = [^<]+<\/text>/);
    const [[x1, x2], [y1, y2]] = cajaVista(texto);
    const [agua] = [...corte.matchAll(/<polyline points="([^"]+)"[^>]*stroke="#0B6AA8"[^>]*>/g)]
      .map(([, puntos]) => puntos.split(' ').map((punto) => punto.split(',').map(Number)))
      .filter((puntos) => puntos.length === 2 && puntos[0][1] === puntos[1][1]);
    assert.ok(agua, 'Línea del agua');
    assert.ok(!cruzaInterior(agua, { x1, x2, y1, y2 }));
  });
}

for (const [exportar, r] of [
  [planos.laminaTomaHtml, tomaLateral], [planos.laminaTomaHtml, tirolesa],
  [planos.laminaTomaHtml, galeria], [planos.laminaTomaHtml, galeriaCepis], [planos.laminaRapidaHtml, rapida],
  [planos.laminaRapidaHtml, escalonada], [planos.laminaRapidaHtml, caida],
]) {
  test(`lámina de ${r.tipo} aprovecha el alto y separa los rótulos de las vistas`, () => {
    const { html } = exportar(r);
    const figura = html.slice(html.search(/<(polygon|polyline) /), html.indexOf('<rect x="24"'));
    const ordenadas = [...figura.matchAll(/points="([^"]+)"/g)]
      .flatMap(([, puntos]) => puntos.split(' ').map((p) => Number(p.split(',')[1])));
    // La ventana de las obras comienza en y = 40 mm y termina en y = 226 mm.
    assert.ok(Math.max(...ordenadas) - Math.min(...ordenadas) >= 0.70 * (226 - 40));
    const cajas = [...figura.matchAll(/<text x="([^"]+)" y="([^"]+)" text-anchor="(middle|start)" font-size="([^"]+)"(?: transform="rotate\(([-\d]+) [^"]+\)")?>([^<]+)<\/text>/g)]
      .map(([, x, y, ancla, h, giro, valor]) => {
        const altura = Number(h), ancho = valor.length * altura * 0.55;
        const izquierda = Number(x), base = Number(y);
        if (giro === '-90') {
          return { valor, x1: izquierda - altura, x2: izquierda,
            y1: base - ancho / 2, y2: base + ancho / 2 };
        }
        const x1 = ancla === 'middle' ? izquierda - ancho / 2 : izquierda;
        return { valor, x1, x2: x1 + ancho, y1: base - altura, y2: base };
      });
    const lineas = [...figura.matchAll(/<polyline points="([^"]+)"(?: id="([^"]+)")?[^>]*stroke-width="0\.18"/g)]
      .map(([, puntos, id]) => ({
        id,
        puntos: puntos.split(' ').map((p) => p.split(',').map(Number)),
      }));
    for (const caja of cajas) {
      const tinta = { x1: caja.x1 + 0.3, x2: caja.x2 - 0.3, y1: caja.y1 + 0.3, y2: caja.y2 - 0.3 };
      for (const { id, puntos } of lineas) {
        const cruza = puntos.slice(1).some((p, i) => cruzaInterior([puntos[i], p], tinta));
        assert.ok(!cruza, `${caja.valor} / ${id ?? 'línea de cota'} ${JSON.stringify({ puntos, tinta })}`);
      }
    }
    assert.ok(cajas.length > 4);
    for (const [i, a] of cajas.entries()) {
      for (const b of cajas.slice(i + 1)) {
        const traslape = a.x1 < b.x2 && b.x1 < a.x2 && a.y1 < b.y2 && b.y1 < a.y2;
        assert.ok(!traslape, `${a.valor} / ${b.valor}`);
      }
    }
  });
}

test('TO-01 traza el arco de α entre la dirección del río y el eje de la toma', () => {
  const { html } = planos.laminaTomaHtml(tomaLateral);
  const puntos = (id) => html.match(new RegExp(`points="([^"]+)" id="${id}"`))[1]
    .split(' ').map((p) => p.split(',').map(Number));
  const [origen] = puntos('eje-toma');
  const arco = puntos('arco-alfa');
  const [inicioRio, finRio] = puntos('direccion-rio');
  assert.deepEqual(inicioRio, origen);
  assert.equal(arco.length, 11);
  assert.equal(arco[0][0], origen[0]);
  for (const [x, y] of arco) {
    assert.ok(Math.abs(Math.hypot(x - origen[0], y - origen[1]) -
      Math.hypot(arco[0][0] - origen[0], arco[0][1] - origen[1])) < 1e-9);
  }
  const [x, y] = arco.at(-1);
  assert.ok(Math.abs((x - origen[0]) * (finRio[1] - origen[1]) -
    (y - origen[1]) * (finRio[0] - origen[0])) < 1e-9);
  assert.match(html, /α = 77\.41°/);
});

test('TO-01 acota los cuatro anchos posteriores a la ventana con marcas y extensiones', () => {
  const { html } = planos.laminaTomaHtml(tomaLateral);
  const cotas = [...html.matchAll(/<polyline points="([^"]+)"(?: id="([^"]+)")?[^>]*stroke-width="0\.18"/g)];
  for (const [i, ancho] of ['3.861', '2.756', '1.651', '1.300'].entries()) {
    const indice = cotas.findIndex(([, , id]) => id === `ancho-transicion-${i + 1}`);
    assert.ok(indice >= 0, ancho);
    const [, linea] = cotas[indice];
    const [izq, der] = linea.split(' ');
    const extensiones = [cotas[indice + 2][1], cotas[indice + 4][1]];
    for (const [j, extremo] of [izq, der].entries()) {
      const [origen, destino] = extensiones[j].split(' ');
      assert.equal(destino, extremo);
      assert.equal(origen.split(',')[0], destino.split(',')[0]);
      assert.notEqual(origen, destino);
      const diagonal = cotas[indice + 1 + j * 2][1].split(' ').map((p) => p.split(',').map(Number));
      extremo.split(',').map(Number).forEach((coord, eje) => {
        assert.ok(Math.abs((diagonal[0][eje] + diagonal[1][eje]) / 2 - coord) < 1e-9);
      });
    }
    assert.ok(html.includes(`>${ancho} m</text>`));
  }
});

test('TO-01 identifica la distribución sin escala a partir de 61 barrotes', () => {
  const a = 0.03125, t = 0.03125;
  for (const cantidad of [60, 61]) {
    const r = calcularToma({ ...tirolesa.entrada, tipo: 'tirolesa', a, t, b: cantidad * (a + t) - a });
    for (const salida of [planos.laminaTomaHtml(r).html, planos.dxfToma(r)]) {
      assert.equal(salida.includes('Distribución de barrotes sin escala'), cantidad > 60);
    }
  }
});

test('RA-01 muestra seis escalones y marca el final del tramo A–A en planta', () => {
  const r = calcularEscalonada({ ...escalonada.entrada, alturaTotal: 5 });
  const { html } = planos.laminaRapidaHtml(r);
  const [, escalones] = html.match(/points="([^"]+)" id="escalones"/);
  const puntos = escalones.split(' ').map((p) => p.split(',').map(Number));
  const contrahuellas = puntos.slice(1).filter(([x, y], i) => x === puntos[i][0] && y > puntos[i][1]);
  assert.equal(contrahuellas.length, 6);
  const [, planta] = html.match(/<g aria-label="PLANTA">([^]*?)<\/g>/);
  assert.match(planta, /stroke-dasharray="5 1.2"/);
  assert.match(planta, />A–A<\/text>/);
  assert.match(html, /El quiebre en planta indica la continuación/);
});

test('el cajetín HTML muestra la hoja, versión e historial reciente', () => {
  const revisiones = ['Archivo anterior', 'Primera corrección', 'Ajuste <intermedio>', 'M'.repeat(61)]
    .map((motivo, rev) => ({ rev, fecha: '04/12/2026', motivo }));
  const { html } = planos.laminaResaltoHtml(resalto, {
    revision: 2, hoja: 2, hojas: 3, version: '1.2.3', revisiones,
  });
  assert.match(html, /HOJA 2 DE 3/);
  assert.match(html, /RE-01 · REV\. 2/);
  assert.match(html, /FRAVA Canal v1\.2\.3/);
  assert.match(html, /M{60}<\/text>[\s\S]*Ajuste &lt;intermedio&gt;[\s\S]*Primera corrección/);
  assert.doesNotMatch(html, /Archivo anterior|M{61}/);
});

test('el cajetín HTML usa los valores por omisión ante metadatos inválidos', () => {
  const { html } = planos.laminaResaltoHtml(resalto, { hoja: 5, hojas: 3, revision: -1 });
  assert.match(html, /HOJA 1 DE 1/);
  assert.match(html, /RE-01 · REV\. 0/);
  assert.doesNotMatch(html, /NaN|undefined/);
});

test('RA-01 de USBR III muestra las cotas de longitud, posición y alturas', () => {
  assert.equal(rapida.poza.tipo, 'USBR III');
  for (const dibujo of [planos.laminaRapidaHtml(rapida).html, planos.dxfRapida(rapida)]) {
    assert.doesNotMatch(dibujo, /NaN|undefined/);
    for (const cota of ['L_III =', '0.8·y₂ =', 'h3 =', 'h4 =']) assert.ok(dibujo.includes(cota), cota);
  }
});

test('La lámina Parshall de diseño dibuja las cotas del canal y la garganta recomendada', () => {
  const r = disenarParshall({ Q: 0.7892874328707523, b: 0.92, z: 1.5, S: 0.0005, n: 0.013, H: 1.20 });
  const { html } = planos.laminaAforoHtml(r);
  for (const rotulo of ['X cresta = 0.073 m', 'Fondo E1 = 100.000 m', 'Cresta E2 = 100.073 m',
    'y_arriba = 0.755 m', 'H canal = 1.200 m', 'BL = 0.445 m', 'W = 0.610 m']) {
    assert.ok(html.includes(rotulo), rotulo);
  }
  assert.doesNotMatch(html, /NaN|undefined/);
});

function comprobarCotaSeparadaDeSolera(corte) {
  const lineas = [...corte.matchAll(/<polyline points="([^"]+)"/g)]
    .map(([, puntos]) => puntos.split(' ').map((p) => p.split(',').map(Number)));
  const seccion = lineas.find((puntos) => puntos.length === 4 && puntos[1][1] === puntos[2][1]
    && puntos[0][1] < puntos[1][1] && puntos[3][1] < puntos[2][1]);
  assert.ok(seccion, 'contorno de la sección');
  const solera = seccion[1][1];
  const bajoSolera = lineas.filter((puntos) => puntos.some(([, y]) => y > solera + 1));
  assert.equal(bajoSolera.length, 3, 'cota de ancho y sus dos marcas');
  assert.ok(bajoSolera.every((puntos) => puntos.every(([, y]) => y > solera)));
  assert.match(corte, />b = [\d.]+ m<\/text>/);
}

test('TR-01 muestra ambas plantas, perfil, tres cortes y sus cotas de muro', () => {
  const { calcularTransicion } = require('../src/calc/transiciones');
  const r = calcularTransicion({ Q: 5, bf: 3, nf: 0.015, bc: 5, Zc: 1.5, S: 0.0005, n: 0.025, dh: 0.10, K: 0.20 });
  const { html, escala } = planos.laminaTransicionHtml(r);
  const dxf = planos.dxfTransicion(r);
  assert.equal(escala, 'Indicadas');
  assert.match(html, />Indicadas<\/text>/);
  assert.match(dxf, /  1\nIndicadas\n[^]*?  2\nESCALA\n/);
  comprobarVentanas(html, dxf);
  const vistas = [...html.matchAll(/<g aria-label="([^"]+)">([\s\S]*?)<\/g>/g)];
  const plantas = vistas.filter(([, titulo]) => titulo.startsWith('PLANTA ·'));
  assert.equal(plantas.length, 2);
  for (const [, , contenido] of plantas) {
    assert.equal((contenido.match(/stroke-dasharray="5 1.2"/g) ?? []).length, 4);
    for (const letra of ['A', 'B', 'C', 'D']) assert.ok(contenido.includes(`>${letra}–${letra}</text>`));
  }
  const perfil = vistas.find(([, titulo]) => titulo.startsWith('CORTE A'))[2];
  assert.match(perfil, />Fondo<\/text>/);
  assert.match(perfil, />Lámina de agua<\/text>/);
  for (const [letra, denominador] of [['B', 50], ['C', 50], ['D', 125]]) {
    const [, , corte] = vistas.find(([, titulo]) => titulo.startsWith(`CORTE ${letra}–${letra}`));
    assert.ok(corte.includes(`>Esc. 1:${denominador}</text>`));
    comprobarCotaSeparadaDeSolera(corte);
  }
  for (const salida of [html, dxf]) {
    for (const etiqueta of [
      'TR-01', 'PLANTA · ALABEADA', 'PLANTA · RECTA', 'PERFIL LONGITUDINAL', 'VISTA ISOMÉTRICA',
      'CORTE B–B · RECTANGULAR', 'CORTE C–C · L/2', 'CORTE D–D · TRAPEZOIDAL', 'Δh = 0.100 m',
    ]) assert.ok(salida.includes(etiqueta), etiqueta);
    assert.equal((salida.match(/H muro = /g) ?? []).length, 3);
    assert.equal((salida.match(/BL = /g) ?? []).length, 3);
  }
});

test('DS-01 incluye planta, dos cortes, detalle, isometría y alturas de muro', () => {
  const { calcularDesarenador } = require('../src/calc/desarenador');
  const r = calcularDesarenador({ Q: 1, rhoS: 2.43, llegada: { b: 1.1, z: 0.5, n: 0.025, S: 0.002 } });
  assert.ok(r.ok);
  const { html, escala } = planos.laminaDesarenadorHtml(r);
  const dxf = planos.dxfDesarenador(r);
  assert.equal(escala, 'Indicadas');
  for (const salida of [html, dxf]) {
    for (const texto of ['DS-01', 'PLANTA', 'CORTE A–A', 'CORTE B–B', 'DETALLE DE COMPUERTA',
      'VISTA ISOMÉTRICA', 'Indicadas', 'canal directo (opcional con 2 cámaras)']) {
      assert.ok(salida.includes(texto), texto);
    }
    assert.equal((salida.match(/H muro = /g) ?? []).length, 2);
  }
  assert.match(html, /vertedero-curvo/);
  assert.match(dxf, /DASHED/);
});

test('AF-01 de Villón incluye escalas locales, perfil de la cresta y corte trapezoidal', () => {
  const r = calcularAforo({ tipo: 'lateralVillon', b: 2, z: 1, n: 0.015, S: 0.001, a: 0.85, L: 6, y1: 1.05 });
  assert.ok(r.ok);
  const { html, escala } = planos.laminaAforoHtml(r);
  assert.equal(escala, 'Indicadas');
  assert.match(html, /id="perfil-lateral-villon"/);
  const dxf = planos.dxfAforo(r);
  for (const salida of [html, dxf]) {
    for (const texto of ['Indicadas', 'AF-01', 'VISTA ISOMÉTRICA', 'PLANTA DEL CANAL',
      'CORTE A–A · PERFIL DE LA CRESTA', 'CORTE B–B · POR EL VERTEDERO',
      'Qv', 'h₀ =', 'h₁ =', 'H muro =', 'DERIVADO', 'Talud de cresta =']) {
      assert.ok(salida.includes(texto), texto);
    }
  }
});

test('AF-01 de Villón supercrítico dibuja una lámina descendente en el corte A–A', () => {
  const r = calcularAforo({ tipo: 'lateralVillon', regimen: 'supercritico', b: 2, z: 0,
    n: 0.014, S: 0.02, Q0: 3, a: 0.216075, L: 6 });
  assert.ok(r.ok);
  const { html } = planos.laminaAforoHtml(r);
  const dxf = planos.dxfAforo(r);
  for (const salida of [html, dxf]) {
    assert.match(salida, /Régimen/);
    assert.match(salida, /supercrítico/);
  }
  const linea = html.match(/<polyline [^>]*id="perfil-lateral-villon"[^>]*>/)?.[0];
  assert.ok(linea);
  const puntos = linea.match(/points="([^"]+)"/)[1].split(' ').map((p) => p.split(',').map(Number));
  assert.equal(puntos.length, 13);
  // En SVG la coordenada vertical crece hacia abajo.
  assert.ok(puntos.slice(1).every(([x, y], i) => x > puntos[i][0] && y > puntos[i][1]));
});

test('PC-01 incluye planta, perfil, dos cortes, isometría y altura de pared', () => {
  const { calcularPuenteCanal } = require('../src/calc/puenteCanal');
  const r = calcularPuenteCanal({ Q: 0.8, b_canal: 1, Z: 1.5, S: 0.0005, n: 0.025, L_conducto: 25 });
  assert.ok(r.ok);
  const { html, escala } = planos.laminaPuenteCanalHtml(r);
  assert.equal(escala, 'Indicadas');
  const [, perfil] = html.match(/<g aria-label="CORTE A–A · PERFIL LONGITUDINAL">([^]*?)<\/g>/);
  assert.match(perfil, /<polyline [^>]*id="corona-de-muro"[^>]*stroke-width="0\.35"\/>/);
  const dxf = planos.dxfPuenteCanal(r);
  assert.equal(polilineasDxf(dxf, 'C-ANNO-MURO').filter(({ puntos }) => puntos.length === 8).length, 1);
  const [, corte] = html.match(/<g aria-label="CORTE B–B · CANAL TRAPEZOIDAL">([^]*?)<\/g>/);
  comprobarCotaSeparadaDeSolera(corte);
  const escalaCorte = corte.match(/Esc\. 1:(\d+)/);
  assert.ok(escalaCorte && Number(escalaCorte[1]) < 200, escalaCorte?.[0]);
  for (const salida of [html, dxf]) {
    for (const texto of ['PC-01', 'PLANTA', 'CORTE A–A · PERFIL LONGITUDINAL', 'CORTE B–B · CANAL TRAPEZOIDAL',
      'CORTE C–C · CONDUCTO RECTANGULAR', 'VISTA ISOMÉTRICA', 'Indicadas',
      'H muro =', 'BL =', 'Depresión (esquema)', 'diseño estructural aparte']) {
      assert.ok(salida.includes(texto), texto);
    }
  }
});

test('SI-01 presenta planta, perfil H/V, tres cortes y altura del muro en HTML y DXF', () => {
  const { calcularSifon } = require('../src/calc/sifon');
  const r = calcularSifon({ Q: 1, b: 1, Z: 1, n: 0.025, S: 0.0005, Z6: 81.3, Z5: 80.8,
    Z2: 80.1, Z1: 80.6, L: 80, cotaTerreno: 81.2, cotaCauce: 81.0, fondoBarril: 78.6 });
  assert.ok(r.ok);
  const { html, escala } = planos.laminaSifonHtml(r);
  const dxf = planos.dxfSifon(r);
  assert.equal(escala, 'Indicadas');
  for (const documento of [html, dxf]) {
    for (const rotulo of [/SI-01/, /Indicadas/, /PLANTA/, /PERFIL LONGITUDINAL/, /CORTE B–B · TRANSICIÓN DE SALIDA/, /y₂ = 1\.41 m/,
      /CORTE C–C/, /CORTE D–D/, /ISOMÉTRICA/, /H muro =/, /Registro y válvula de purga/, /H 1:\d+.*V 1:\d+/]) {
      assert.match(documento, rotulo);
    }
    assert.doesNotMatch(documento, /NaN|Infinity|undefined/);
  }
});

test('AL-01 presenta planta, perfil, transición, canal y vista isométrica', () => {
  const { calcularAlcantarilla } = require('../src/calc/alcantarilla');
  const r = calcularAlcantarilla({ Q: 0.5, b: 0.8, zCanal: 1, n: 0.025, S: 0.0005,
    cotaA: 105.5, H: 1, anchoCamino: 6 });
  const { html, escala } = planos.laminaAlcantarillaHtml(r);
  const dxf = planos.dxfAlcantarilla(r);
  assert.equal(escala, 'Indicadas');
  const [, corte] = html.match(/<g aria-label="SECCIÓN DEL CANAL">([^]*?)<\/g>/);
  comprobarCotaSeparadaDeSolera(corte);
  for (const contenido of ['AL-01', 'Indicadas', 'PLANTA', 'CORTE A–A', 'CORTE B–B', 'SECCIÓN DEL CANAL',
    'VISTA ISOMÉTRICA', 'H muro =', 'Enrocado', 'Cobertura =', 'hT1 =', 'Dentellón']) {
    assert.ok(html.includes(contenido), contenido);
    assert.ok(dxf.includes(contenido), contenido);
  }
  assert.ok(dxf.includes('DASHED'));
});

test('TC-01 de la toma de canal a canal incluye escalas, cortes y datos hidráulicos', () => {
  const { calcularTomaCanal, REFERENCIA_TOMA_CANAL } = require('../src/calc/tomaCanal');
  const r = calcularTomaCanal(REFERENCIA_TOMA_CANAL);
  const { html, escala } = planos.laminaTomaCanalHtml(r);
  assert.equal(escala, 'Indicadas');
  const dxf = planos.dxfTomaCanal(r);
  for (const formato of [html, dxf]) {
    for (const texto of ['TC-01', 'Indicadas', 'VISTA ISOMÉTRICA', 'PLANTA', 'CORTE A–A', 'CORTE B–B', 'CORTE C–C',
      'Cota A =', 'Cota B =', 'Cota B′ =', 'Cota C =', 'Cota D =', 'Cota E =', 'H muro =',
      'ALTURA DE MURO', 'DERIVADO', 'Compuerta 0.508 × 0.508 m', 'SLAC =', 'SLAL =', 'Sme =', 'Sms =', 'Δh =']) {
      assert.ok(formato.includes(texto), texto);
    }
    assert.doesNotMatch(formato, /preliminar/i);
  }
});

test('RA-01 de Villón acota la trayectoria y el colchón con escalas indicadas', () => {
  const r = calcularRapida({
    Q: 0.35, canal: { b: 0.75, z: 1, n: 0.025, S: 0.0005 },
    n: 0.015, S0: 2 / 106, longitud: 106, dx: 106 / 22,
    cotaInicio: 15.40, cotaFinRapida: 13.40, cotaCanalAbajo: 12.90,
  });
  assert.ok(r.colchon);
  const { html, escala } = planos.laminaRapidaHtml(r);
  assert.equal(escala, 'Indicadas');
  for (const dibujo of [html, planos.dxfRapida(r)]) {
    assert.match(dibujo, /Indicadas/);
    for (const texto of ['y₁ =', 'y₂ =', 'h =', 'Trayectoria', 'A–A', 'B–B', 'C–C']) {
      assert.ok(dibujo.includes(texto), texto);
    }
  }
});

for (const obstaculos of [false, true]) {
  test(`RA-01 de caída Villón ${obstaculos ? 'con' : 'sin'} obstáculos`, () => {
    const r = calcularCaidaVertical({
      Q: 0.5, b: 0.5798, dz: 0.8, canal: { b: 0.5, z: 1, n: 0.025, S: 0.001 }, obstaculos,
    });
    assert.ok(r.ok);
    const { html, escala } = planos.laminaRapidaHtml(r);
    assert.equal(escala, 'Indicadas');
    for (const dibujo of [html, planos.dxfRapida(r)]) {
      for (const texto of ['Indicadas', 'A–A', 'B–B', 'C–C', 'Transición', 'yp=', 'Ld =', 'Lt =',
        'H muro', 'Ventilar la cámara de aire']) {
        assert.ok(dibujo.includes(texto), texto);
      }
      assert.equal(dibujo.includes('Obstáculos'), obstaculos);
      assert.equal(dibujo.includes('Umbral final'), obstaculos);
      assert.doesNotMatch(dibujo, /preliminar/i);
    }
  });
}

test('RA-01 trapezoidal acota talud y ancho superior con colchón rectangular', () => {
  const r = calcularRapida({
    Q: 0.35, b: 0.5, z: 1, n: 0.015, S0: 2 / 106, longitud: 106,
    canal: { b: 0.75, z: 1, n: 0.025, S: 0.0005 },
    cotaInicio: 15.40, cotaFinRapida: 13.40, cotaCanalAbajo: 12.90,
  });
  assert.ok(r.colchon);
  const { html } = planos.laminaRapidaHtml(r);
  for (const dibujo of [html, planos.dxfRapida(r)]) {
    for (const texto of ['CORTE B–B · RÁPIDA', 'Talud 1.000H:1V', 'Ancho superior =',
      'd =', 'b = 0.50 m', 'H muro', 'CORTE C–C · COLCHÓN']) {
      assert.ok(dibujo.includes(texto), texto);
    }
  }
});

const { calcularInfiltracion } = require('../src/calc/infiltracion');
const { calcularTransicion } = require('../src/calc/transiciones');
const { calcularDesarenador } = require('../src/calc/desarenador');
const { calcularPuenteCanal } = require('../src/calc/puenteCanal');
const { calcularSifon } = require('../src/calc/sifon');
const { calcularAlcantarilla } = require('../src/calc/alcantarilla');
const { calcularTomaCanal, REFERENCIA_TOMA_CANAL } = require('../src/calc/tomaCanal');
const bagatzi = { Q0: 2, b: 1, Z: 1.5, n: 0.025, S: 0.0008, L: 9 };
const transicion = { Q: 5, bf: 3, nf: 0.015, bc: 5, Zc: 1.5, S: 0.0005, n: 0.025, dh: 0.10, K: 0.20 };

for (const [nombre, resultados] of [
  ['Canal', Object.values(canales).map(calcularCanal)],
  ['Resalto', [resalto]],
  ['Remanso', [remanso]],
  ['Aforo', [...aforos.map(([r]) => r), calcularAforo({
    tipo: 'lateralVillon', b: 2, z: 1, n: 0.015, S: 0.001, a: 0.85, L: 6, y1: 1.05,
  })]],
  ['Toma', [tomaLateral, tirolesa, galeria, galeriaCepis]],
  ['Rapida', [rapida, escalonada, caida]],
  ['Transicion', [
    calcularTransicion({ ...transicion, tipo: 'expansion' }),
    calcularTransicion({ ...transicion, dh: -0.10, tipo: 'contraccion', tipoPerdida: 'cuadrante' }),
  ]],
  ['Desarenador', [calcularDesarenador({ Q: 1, rhoS: 2.43, llegada: { b: 1.1, z: 0.5, n: 0.025, S: 0.002 } })]],
  ['PuenteCanal', [calcularPuenteCanal({ Q: 0.8, b_canal: 1, Z: 1.5, S: 0.0005, n: 0.025, L_conducto: 25 })]],
  ['Sifon', [calcularSifon({ Q: 1, b: 1, Z: 1, n: 0.025, S: 0.0005, Z6: 81.3, Z5: 80.8,
    Z2: 80.1, Z1: 80.6, L: 80, cotaTerreno: 81.2, cotaCauce: 81.0, fondoBarril: 78.6 })]],
  ['Alcantarilla', [calcularAlcantarilla({ Q: 0.5, b: 0.8, zCanal: 1, n: 0.025, S: 0.0005,
    cotaA: 105.5, H: 1, anchoCamino: 6 })]],
  ['TomaCanal', [calcularTomaCanal(REFERENCIA_TOMA_CANAL)]],
  ['Infiltracion', [
    calcularInfiltracion(bagatzi),
    calcularInfiltracion({ ...bagatzi, espesor: 0.10, kRevestimiento: 2e-6 }),
    calcularInfiltracion({ ...bagatzi, L: 0 }),
  ]],
]) {
  test(`la planta del panel de ${nombre} incluye geometría y flujo`, () => {
    for (const r of resultados) {
      assert.notEqual(r.ok, false, r.errores?.join(', '));
      const svg = planos[`svgPlanta${nombre}`](r);
      assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="360" height="220" viewBox="0 0 360 220">.*<\/svg>$/s);
      assert.match(svg, /<(?:polygon|polyline) points="[-\d., e]+"[^>]*\/>/);
      assert.match(svg, /<polyline [^>]*id="flujo"[^>]*\/>/);
      assert.match(svg, /stroke-width="(?:0\.13|0\.18|0\.35|0\.7)"/);
      assert.doesNotMatch(svg, /preliminar|NaN|Infinity|undefined|cajetín/i);
    }
  });
  const cotasPanel = {
    Sifon: [/b = 1\.000 m/, /Barril Ø [\d.]+ m · L = 80\.000 m/, /Escala transversal exagerada ×3/],
    Desarenador: [/b = [\d.]+ m/, /L = [\d.]+ m/, /R = [\d.]+ m/],
    Alcantarilla: [/b = [\d.]+ m/, /L1 = [\d.]+ m/, /L2 = [\d.]+ m/],
  }[nombre];
  if (cotasPanel) {
    test(`la planta de ${nombre} conserva las cotas y separa los rótulos`, () => {
      for (const r of resultados) {
        const svg = planos[`svgPlanta${nombre}`](r);
        for (const cota of cotasPanel) assert.match(svg, cota);
        assert.match(svg, />Flujo<\/text>/);
        comprobarRotulosSeparados(svg);
        if (nombre === 'Sifon') {
          const bordes = [...svg.matchAll(/<polyline points="([^,]+),([^ ]+) ([^,]+),[^"]+" id="barril-oculto"/g)];
          assert.equal(bordes.length, 2);
          const [, x1, y1, x2] = bordes[0].map(Number);
          const longitud = r.secciones[1].x - r.secciones[4].x;
          const separacion = Math.abs(y1 - Number(bordes[1][2]));
          assert.ok(Math.abs(separacion / r.D - 3 * (x2 - x1) / longitud) < 1e-9);
        }
      }
    });
  }

}

function cajasDeTextosPanel(svg) {
  return [...svg.matchAll(/<text x="([^"]+)" y="([^"]+)" text-anchor="([^"]+)" font-size="([^"]+)"([^>]*)>([^<]*)<\/text>/g)]
    .map(([, x, y, ancla, altura, atributos, valor]) => {
      const h = Number(altura);
      const ancho = [...valor.replace(/&(?:amp|lt|gt|quot|#39);/g, ' ')].length * 0.6 * h;
      const inicio = { start: 0, middle: -ancho / 2, end: -ancho }[ancla];
      const rad = Number(atributos.match(/rotate\(([^ ]+)/)?.[1] ?? 0) * Math.PI / 180;
      const esquinas = [inicio, inicio + ancho].flatMap((u) => [-h, 0].map((v) => [
        Number(x) + u * Math.cos(rad) - v * Math.sin(rad),
        Number(y) + u * Math.sin(rad) + v * Math.cos(rad),
      ]));
      const xs = esquinas.map(([x]) => x), ys = esquinas.map(([, y]) => y);
      return { valor, izq: Math.min(...xs), der: Math.max(...xs), sup: Math.min(...ys), inf: Math.max(...ys) };
    });
}

function comprobarRotulosSeparados(svg) {
  const cajas = cajasDeTextosPanel(svg);
  for (const [i, a] of cajas.entries()) {
    for (const b of cajas.slice(i + 1)) {
      assert.ok(a.der <= b.izq || b.der <= a.izq || a.inf <= b.sup || b.inf <= a.sup,
        `«${a.valor}» se cruza con «${b.valor}»`);
    }
  }
}

test('la flecha de Bagatzi sigue el eje de la franja de agua', () => {
  const svg = planos.svgPlantaInfiltracion(calcularInfiltracion(bagatzi));
  const puntos = (elemento, atributo) => {
    const etiqueta = svg.match(new RegExp(`<${elemento} points="([^"]+)"[^>]*${atributo}`));
    assert.ok(etiqueta, atributo);
    return etiqueta[1].split(' ').map((p) => p.split(',').map(Number));
  };
  const agua = puntos('polygon', 'fill="#D8EAF6"');
  const flecha = puntos('polyline', 'id="flujo"');
  const xs = agua.map(([x]) => x), ys = agua.map(([, y]) => y);
  const eje = (Math.min(...ys) + Math.max(...ys)) / 2;
  for (const [x, y] of flecha) {
    assert.ok(x >= Math.min(...xs) && x <= Math.max(...xs));
    assert.ok(Math.abs(y - eje) < 1e-9);
  }
});

test('la planta de Bagatzi acota L y muestra el caudal al inicio y al final del tramo', () => {
  const r = calcularInfiltracion({ ...bagatzi, espesor: 0.10, kRevestimiento: 2e-6 });
  const svg = planos.svgPlantaInfiltracion(r);
  assert.match(svg, /Q₀ = 2\.000 m³\/s/);
  assert.match(svg, new RegExp(`Q final = ${r.revestimiento.Qf.toFixed(3).replace('.', '\\.')} m³/s`));
  assert.match(svg, /L = 9\.000 km/);
});
