const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularToma, calcularColchon, conductividadGaleria } = require('../src/calc/tomas');
const { memoriaTomaHtml } = require('../src/draw/memoriaToma');

const lateral = { tipo: 'lateral', Q: 2.8, H: 1, Z: 0.10, M: 2.037, K: 0.85, Vr: 0.218, Vc: 1 };
const azud = { L: 40, P: 3, Qcrecida: 400, dn: 2.5 };
const tirolesa = { tipo: 'tirolesa', a: 0.02, t: 0.0254, alfa: 20, mu: 0.62,
  b: 5, L: 0.30, Qmax: 0.15, Brio: 5, Qdis: 0.20 };
const galeria = { tipo: 'galeria', K: 1e-3, H: 4, h: 1, R: 50, Lgaleria: 20 };

function cerca(valor, referencia, tolerancia) {
  assert.ok(Math.abs(valor - referencia) <= tolerancia, `${valor} fuera de ${referencia} ± ${tolerancia}`);
}

test('Krochin 5.1: ventana sumergida, barrotes y ángulo de entrada', () => {
  const r = calcularToma(lateral);
  assert.ok(r.ok, r.errores.join(' '));
  cerca(r.s, 0.575, 1e-12);
  cerca(r.b, 2.812, 1e-3);
  cerca(r.alfa, 77.41, 0.01);
  // Criterio de la tarea: redondeo hacia arriba con el ancho libre sin redondear.
  assert.equal(r.n, 15);
  assert.equal(r.barrotes, 14);
  cerca(r.B, 4.212, 1e-3);
  // Krochin adopta b = 2.8 m para calcular el ancho total de su ejemplo.
  const anchoAdoptado = Number(r.b.toFixed(1));
  cerca(anchoAdoptado + (Math.round(anchoAdoptado / 0.20) - 1) * 0.10, 4.1, 1e-12);
});

test('la sumergencia interpola la tabla y admite descarga libre', () => {
  cerca(calcularToma({ ...lateral, Z: 0.09 }).s, (0.575 + 0.515) / 2, 1e-12);
  const libre = calcularToma({ ...lateral, Z: 0.7 });
  assert.equal(libre.s, 1);
  assert.ok(libre.avisos.includes('descarga libre'));
  assert.equal(calcularToma({ ...lateral, Z: 0 }).ok, false);
  assert.equal(calcularToma({ ...lateral, Vr: 2 }).ok, false);
  assert.equal(calcularToma({ ...lateral, M: undefined }).ok, false);
});

test('Krochin 5.3: transición de dos arcos tangentes con cinco estaciones', () => {
  const { transicion, B } = calcularToma({ ...lateral, anchoCanal: 1.30 });
  const { L, radio, puntos } = transicion;
  cerca(radio / L, 1.183, 1e-3);
  assert.deepEqual(puntos.map(({ x }) => x / L), [0, 0.25, 0.5, 0.75, 1]);
  cerca(puntos[0].ancho, B, 1e-12);
  cerca(puntos[2].ancho, (B + 1.30) / 2, 1e-12);
  cerca(puntos[4].ancho, 1.30, 1e-12);
  assert.ok(puntos[1].ancho > B - (B - 1.30) / 4);
});

test('Krochin 5.5: carga de crecida y dos pasadas del colchón', () => {
  const r = calcularToma({ ...lateral, azud });
  assert.ok(r.ok, r.errores.join(' '));
  const { H0, colchon: { primera, segunda } } = r.azud;
  cerca(H0, 2.744, 1e-3);
  cerca(primera.d1, 1.103, 1e-3);
  cerca(segunda.T0, primera.T0 + primera.Y, 1e-12);
  cerca(segunda.longitud, 6.9 * (segunda.d2 - segunda.d1), 1e-12);
  const forzada = calcularColchon({ ...azud, T0: 7.55 });
  cerca(forzada.d1, 0.923, 0.923 * 0.01);
  cerca(forzada.d2, 4.26, 4.26 * 0.01);
});

test('Cargachi: captación en crecida, obstrucción de diseño y galería colectora', () => {
  const r = calcularToma(tirolesa);
  assert.ok(r.ok, r.errores.join(' '));
  cerca(r.c, 0.24077, 1e-5);
  cerca(r.k, 0.82693, 1e-5);
  cerca(r.Qcap, 0.1278, 1e-4);
  assert.ok(r.avisos.some((aviso) => aviso.includes('no capta Qdis')));
  assert.ok(r.avisos.includes('L adoptado menor que el necesario'));
  assert.equal(calcularToma({ ...tirolesa, obstruccion: 0 }).Qcap, r.Qcap);
  cerca(r.Ldiseno, r.Lnec / 0.8, 1e-12);
  assert.equal(r.galeria.length, 6);
  assert.equal(r.galeria[0].S, undefined);
  const salida = r.galeria[5];
  cerca(salida.Q, tirolesa.Qdis, 1e-12);
  cerca(salida.d, tirolesa.Qdis / (2 * r.entrada.anchoGaleria), 1e-12);
  assert.ok(salida.S > 0 && r.Fr > 0 && r.L_FC > 0);
  cerca(calcularToma({ ...tirolesa, alfa: Math.atan(0.1) * 180 / Math.PI }).CD, 0.466, 1e-12);
  cerca(calcularToma({ ...tirolesa, anchoGaleria: 1 }).galeria[5].d, 0.10, 1e-12);
  assert.equal(calcularToma({ ...tirolesa, obstruccion: 1 }).ok, false);
});

test('Dupuit: aporte bilateral, longitud requerida y validación del tirante', () => {
  const r = calcularToma({ ...galeria, Qdis: 0.012 });
  assert.ok(r.ok, r.errores.join(' '));
  cerca(r.q, 3e-4, 1e-12);
  cerca(r.Q, 0.006, 1e-12);
  cerca(r.Lnecesaria, 40, 1e-12);
  assert.ok(r.avisos.some((aviso) => aviso.includes('suministra el acuífero')));
  assert.equal(calcularToma({ ...galeria, h: 4 }).ok, false);
  assert.equal(calcularToma({ ...galeria, h: 5 }).ok, false);
});

test('las tres memorias tienen nueve secciones, trazabilidad y esquema SVG', () => {
  const casos = [[{ ...lateral, azud, anchoCanal: 1.3 }, 'Krochin'], [tirolesa, 'GTZ'], [galeria, 'Dupuit']];
  for (const [entrada, fuente] of casos) {
    const r = calcularToma(entrada);
    assert.ok(r.ok, r.errores.join(' '));
    const html = memoriaTomaHtml(r, { proyecto: '<Obra>' });
    assert.match(html, /FC-TOM-[0-9A-F]{6}/);
    assert.match(html, /viewBox="0 0 320 130"/);
    assert.deepEqual([...html.matchAll(/<h2>(\d)\./g)].map((m) => Number(m[1])), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
    assert.ok(html.includes(fuente));
    assert.match(html, /Trazabilidad.*SELECCIONADO/s);
    assert.match(html, /&lt;Obra&gt;/);
    assert.doesNotMatch(html, /undefined|NaN|null/);
  }
});

test('las tomas usan el tirante del canal, del azud, del colchón y de la galería colectora', () => {
  const r = calcularToma({ ...lateral, azud });
  const t = calcularToma(tirolesa);
  assert.deepEqual(r.muros.map(({ tirante }) => tirante),
    [azud.P + r.azud.H0, lateral.H - lateral.Z, r.azud.colchon.segunda.d2]);
  assert.equal(t.muros[0].tirante, Math.max(...t.galeria.map(({ d }) => d)));
  for (const { altura, tirante } of [...r.muros, ...t.muros]) {
    assert.ok(Number.isFinite(altura) && altura > tirante);
    assert.ok(Math.abs(altura * 20 - Math.round(altura * 20)) < 1e-9);
  }
  const g = calcularToma({ ...galeria, NEestiaje: 1 });
  assert.deepEqual(g.muros.map(({ estado }) => estado), ['SELECCIONADO', 'SELECCIONADO']);
  cerca(g.muros[0].altura, 2.6, 1e-12);
  cerca(g.muros[1].altura, 2.64, 1e-12);
});

test('CEPIS M1 Anexo II: caudales unitarios y totales de los ejemplos 1 a 5', () => {
  const caso1 = { H: 8, h: 6, i: 0.106, s: 2, S: 0.3, tEquilibrio: 86400 };
  const caso3 = { H: 15, s: 2, r: 0.10, i: 0.112 };
  const caso5 = { H: 25, r: 0.10, z: 2, a: 0.2 };
  const datos = [
    ['maximo', caso1, { q: 0.000424, Q: 0.0424 }],
    ['dosCaras', caso1, { R: 50.91, Q: 0.02750 }],
    ['unaCara', caso1, { R: 50.91, Q: 0.01375 }],
    ['ribera', { ...caso1, D: 25, S: undefined }, { Q: 0.028 }],
    ['superior', caso3, { q: 0.0007076, Q: 0.07076, R: 8.475 }],
    ['hooghoudt', { ...caso3, Dd: 10, Lgaleria: 50 }, { Hd: 3.1447, d: 1.1263, qPrima: 0.00017010, Q: 0.08505 }],
    ['superiorRibera', { ...caso3, D: 20 }, { q: 0.0005929 }],
    ['lecho', caso5, { q: 0.0005590, qTeorico: 0.0018736 }],
    ['moodyRibbens', { ...caso5, S: 0.3 }, { q: 0.0007871 }],
  ];
  for (const [caso, entrada, esperado] of datos) {
    const r = calcularToma({ tipo: 'galeria', caso, K: 0.0005, Lgaleria: 100, ...entrada });
    assert.ok(r.ok, r.errores.join(' '));
    for (const [clave, valor] of Object.entries(esperado)) cerca(r[clave], valor, 0.005 * valor);
  }
});

test('CEPIS M1 Anexo III: estimación de conductividad en SI', () => {
  const ensayos = [
    ['thiem', { Q: 0.0001, R: 1.5, r: 0.50, H_lejano: 1.44, H_cercano: 0.98 }, 3.14e-5],
    ['imagenes', { Q: 0.0005, rImagen: 7.934, r: 2.5, H: 3.5, Ha: 2.6 }, 2.92e-5],
    ['tuboAbierto', { r: 0.025, ho: 0.55, h1: 0.53, dt: 6 }, 7.54e-5],
    ['kirkham', { r: 0.025, h1: 1.61, h2: 1.44, t1: 0, t2: 16, A: 35.7 }, 3.83e-5],
    ['piloto', { Q: 1.4e-6, X: 1.22, L: 15.2, ha: 1.4, hd: 0.98 }, 2.248e-7],
  ];
  for (const [metodo, entrada, valor] of ensayos) {
    const r = conductividadGaleria({ metodo, ...entrada });
    assert.ok(r.ok, r.errores.join(' '));
    cerca(r.kf, valor, 0.005 * valor);
    cerca(r.kfMd, valor * 86400, 0.005 * valor * 86400);
    assert.equal(r.calificacion, metodo === 'piloto' ? 'Acuífero pobre' : 'Acuífero de regular a bueno');
  }
});

test('galería: conducto, orificios, zanja, cámaras, pozo y memoria CEPIS', () => {
  const entrada = { ...galeria, Lgaleria: 100, K: 0.02 / 30, S: 0.002, n: 0.010, NEestiaje: 1 };
  const r = calcularToma(entrada);
  assert.ok(r.ok, r.errores.join(' '));
  cerca(r.Q, 0.02, 1e-12);
  assert.equal(r.conducto.D, 0.30);
  assert.ok(r.conducto.ySobreD <= 0.50);
  const A = r.Qu / (0.03 * 0.55);
  cerca(r.orificios.A, A, 1e-12);
  assert.equal(r.orificios.nPorMetro, Math.ceil(A / (Math.PI * 0.010 ** 2 / 4)));
  const menor = calcularToma({ ...entrada, K: 0.006 / 30 });
  assert.equal(menor.conducto.D, 0.20);
  assert.equal(menor.zanja.anchoZanja, 0.50);
  assert.deepEqual(menor.camaras.inspeccion.map(({ progresiva }) => progresiva), [0, 50]);
  cerca(menor.camaras.inspeccion[1].profundidad, 2.20, 1e-12);
  cerca(menor.pozo.profundidad, 2.30, 1e-12);
  const errata = calcularToma({ ...entrada, K: 0.17 / 30 });
  assert.equal(errata.conducto.D, 0.60);
  assert.equal(errata.ok, false);
  assert.match(errata.errores[0], /anchoZanja/);
  assert.ok(calcularToma({ ...entrada, K: 0.17 / 30, anchoZanja: 1.2 }).ok);
  const html = memoriaTomaHtml(r);
  assert.match(html, /OPS\/CEPIS\/02\.61/);
  assert.match(html, /OPS\/CEPIS\/03\.78/);
  assert.match(html, /Cc = 0\.55/);
});

test('galería: con NEestiaje se seleccionan los muros de las cámaras y el pozo', () => {
  const r = calcularToma({ ...galeria, Lgaleria: 100, K: 0.006 / 30, NEestiaje: 1 });
  assert.ok(r.ok, r.errores.join(' '));
  assert.deepEqual(r.muros.map(({ nombre }) => nombre), [
    'Cámara en progresiva 0 m', 'Cámara en progresiva 50 m', 'Pozo colector',
  ]);
  const alturas = [2.60, 2.70, 2.80];
  r.muros.forEach(({ altura, estado }, indice) => {
    assert.equal(estado, 'SELECCIONADO');
    cerca(altura, alturas[indice], 1e-12);
  });
});

test('galería: sin NEestiaje se informa por qué no se calculan los muros', () => {
  const r = calcularToma(galeria);
  assert.ok(r.ok, r.errores.join(' '));
  assert.deepEqual(r.muros, []);
  assert.match(r.avisos.join('\n'), /No se calcula el muro de cámaras ni del pozo: falta NEestiaje/);
});

test('galería: la longitud puede salir del caudal solicitado y se admite tapón inicial', () => {
  const r = calcularToma({ ...galeria, Lgaleria: undefined, Qdis: 0.002, NEestiaje: 0 });
  assert.ok(r.ok, r.errores.join(' '));
  cerca(r.Q, 0.002, 1e-12);
  assert.equal(r.Ldis, r.Lnecesaria);
  assert.equal(r.camaras.tapónInicial, true);
  assert.deepEqual(r.camaras.inspeccion, []);
});

test('formulario de galería: lee solo campos del caso y distingue porosidad de pendiente', () => {
  const { entradaToma, camposGaleria, INICIAL_TOMA_POR_TIPO, TIPOS_CAPTACION } = require('../src/ui/herramientas');
  const ejemplo = INICIAL_TOMA_POR_TIPO.galeria;
  const formulario = { ...ejemplo, caso: 'moodyRibbens', r: '0,10', z: '2', a: '0,2',
    H: '25', K: '0,0005', porosidad: '0,3', S: '0,002' };
  assert.equal(TIPOS_CAPTACION.length, 9);
  assert.ok(camposGaleria(formulario).includes('porosidad'));
  const entrada = entradaToma(formulario);
  assert.equal(entrada.R, undefined);
  const r = calcularToma(entrada);
  assert.ok(r.ok, r.errores.join(' '));
  cerca(r.q, 0.0007871, 0.0007871 * 0.005);
  assert.equal(r.conducto.S, 0.002);
});

test('lecho de poco espesor: aplica el factor geométrico del caso C2', () => {
  const r = calcularToma({ tipo: 'galeria', caso: 'lecho', K: 0.0005, z: 2, a: 0.2, b: 2.5, r: 0.1, Lgaleria: 50 });
  assert.ok(r.ok, r.errores.join(' '));
  assert.equal(r.bSobreZ, 1.25);
  cerca(r.q, 2 * Math.PI * 0.0005 * 2.2 / (4 * Math.log(39.6)), 1e-12);
  assert.match(memoriaTomaHtml(r), /Acuífero de poco espesor/);
});
