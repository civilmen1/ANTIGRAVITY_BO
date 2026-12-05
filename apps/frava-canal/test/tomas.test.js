const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularToma, calcularColchon } = require('../src/calc/tomas');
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
  assert.deepEqual(r.avisos, ['K y R deben salir de una prueba de bombeo',
    'Dupuit supone acuífero libre homogéneo, dren que penetra hasta la base',
    'La galería filtrante no tiene muros: no aplica']);
  assert.equal(calcularToma({ ...galeria, h: 4 }).ok, false);
  assert.equal(calcularToma({ ...galeria, h: 5 }).ok, false);
});

test('las tres memorias tienen ocho secciones, trazabilidad y esquema SVG', () => {
  const casos = [[{ ...lateral, azud, anchoCanal: 1.3 }, 'Krochin'], [tirolesa, 'GTZ'], [galeria, 'Dupuit']];
  for (const [entrada, fuente] of casos) {
    const r = calcularToma(entrada);
    assert.ok(r.ok, r.errores.join(' '));
    const html = memoriaTomaHtml(r, { proyecto: '<Obra>' });
    assert.match(html, /FC-TOM-[0-9A-F]{6}/);
    assert.match(html, /viewBox="0 0 320 130"/);
    assert.deepEqual([...html.matchAll(/<h2>(\d)\./g)].map((m) => Number(m[1])), [1, 2, 3, 4, 5, 6, 7, 8]);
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
  const g = calcularToma(galeria);
  assert.deepEqual(g.muros, []);
  assert.ok(g.avisos.includes('La galería filtrante no tiene muros: no aplica'));
});
