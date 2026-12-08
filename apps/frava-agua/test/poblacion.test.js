const assert = require('node:assert/strict');
const test = require('node:test');
const {
  PERIODOS_DISENO, METODOS, DOTACION, NOTAS_DOTACION, K1, K2, INCENDIO,
  proyectar, indiceDesdeCensos, calcularPoblacion,
} = require('../src/calc/poblacion');
const { svgProyeccion, svgCaudales } = require('../src/draw/graficosPoblacion');
const { memoriaPoblacionHtml } = require('../src/draw/memoriaPoblacion');
const { calcularFormulario } = require('../src/ui/datosPoblacion');
const { variablesPoblacion } = require('../src/ui/variablesDiseno');
const { optimizarDiseno } = require('../../frava-canal/src/calc/optimizar');

const entrada = {
  Po: 5000, anioBase: 2026, t: 20, i: 2.5, metodo: 'geometrico',
  zona: 'altiplano', Do: 100, d: 1, k1: 1.20, k2: 1.80, incendio: 'auto',
};
const cerca = (valor, esperado) =>
  assert.ok(Math.abs(valor - esperado) <= Math.abs(esperado) * 1e-6, `${valor} ≠ ${esperado}`);

test('proyecta por los métodos aritmético, geométrico y exponencial', () => {
  for (const [metodo, esperado] of Object.entries({ aritmetico: 7500, geometrico: 8193.0822, exponencial: 8243.6064 })) {
    cerca(proyectar({ ...entrada, metodo }).Pf, esperado);
  }
});

test('la curva logística reproduce censos y detecta la falta de saturación', () => {
  const base = { metodo: 'logistica', Po: 1000, censos: { P1: 1500, P2: 2000, t1: 10 } };
  const r = proyectar({ ...base, t: 20 });
  cerca(r.L, 3000);
  cerca(r.m, 2);
  cerca(r.a, Math.log(0.5) / 10);
  cerca(r.Pf, 2000);
  cerca(proyectar({ ...base, t: 10 }).Pf, 1500);
  assert.match(proyectar({ ...base, censos: { ...base.censos, P2: 2250 }, t: 20 }).error, /saturación/);
  assert.match(proyectar({ ...base, censos: undefined, t: 20 }).error, /censos equidistantes/);
});

test('estima el índice de crecimiento desde los censos', () => {
  const censos = { P1: 5000, P2: 6500, n: 10 };
  cerca(indiceDesdeCensos({ ...censos, metodo: 'geometrico' }), 2.658363);
  cerca(indiceDesdeCensos({ ...censos, metodo: 'aritmetico' }), 3);
  cerca(indiceDesdeCensos({ ...censos, metodo: 'exponencial' }), 10 * Math.log(1.3));
});

test('proyecta la dotación y aplica k2 al máximo diario', () => {
  const r = calcularPoblacion(entrada);
  assert.ok(r.ok);
  cerca(r.Df, 122.0190);
  cerca(r.Qmd, 11.57074);
  cerca(r.Qmaxd, 13.88489);
  cerca(r.Qmaxh, 24.99279);
  assert.deepEqual(r.rangoDotacion, [80, 100]);
  assert.deepEqual(r.rangoK2, [2, 1.8]);
  assert.equal(r.curva.geometrico.length, 21);
  assert.equal(r.curva.geometrico[0].Pf, entrada.Po);
  cerca(r.curva.geometrico.at(-1).Pf, r.Pf);
});

test('interpola k2 con la población futura y respeta los extremos', () => {
  const d = { ...entrada, i: 0, k2: undefined, densidad: 200 };
  for (const [Po, esperado] of [[1000, 2.1], [2000, 2], [6000, 1.9], [10000, 1.8], [150000, 1.5]]) {
    const r = calcularPoblacion({ ...d, Po });
    assert.ok(r.ok);
    assert.ok(r.k2Interpolado);
    cerca(r.k2, esperado);
  }
});

test('avisa criterios observables y bloquea entradas inválidas', () => {
  const aritmetico = calcularPoblacion({ ...entrada, Po: 20000, metodo: 'aritmetico', incendio: 'no' });
  assert.ok(aritmetico.ok);
  assert.match(aritmetico.avisos.join('\n'), /Aritmético no previsto.*Geométrico/);
  const piletas = calcularPoblacion({ ...entrada, Do: 25, i: 0.5 });
  assert.ok(piletas.ok);
  assert.match(piletas.avisos.join('\n'), /piletas públicas/);
  assert.match(piletas.avisos.join('\n'), /menor que 1 %/);
  for (const cambios of [{ k1: 1.6 }, { d: 0.4 }, { t: 51 }, { Po: undefined }, { Do: 0 }, { metodo: 'otro' }, { t: 0 }]) {
    assert.equal(calcularPoblacion({ ...entrada, ...cambios }).ok, false);
  }
});

test('calcula Qi y Vi, verifica la red y exige datos de incendio', () => {
  const base = { ...entrada, Po: 50000, i: 0, incendio: 'auto' };
  const r = calcularPoblacion({ ...base, densidad: 200 });
  assert.ok(r.ok);
  cerca(r.Qi, 16);
  cerca(r.Vi, 115.2);
  assert.match(r.avisos.join('\n'), /justificar su omisión/);
  cerca(r.componentes.find(({ criterio }) => criterio === 'Qmáx.h + Qi').caudal, r.Qmaxh + r.Qi);
  cerca(r.componentes.find(({ criterio }) => criterio.startsWith('máx(')).caudal, Math.max(r.Qmaxh, r.Qmaxd + r.Qi));
  assert.match(calcularPoblacion(base).errores.join('\n'), /densidad/);
  assert.match(calcularPoblacion({ ...base, densidad: 200, duracionIncendio: 5 }).errores.join('\n'), /duración/);
  assert.equal(calcularPoblacion({ ...base, Po: 150000, densidad: 301, incendio: 'no' }).Qi, 32);
});

test('transcribe las tablas y las notas de la NB 689', () => {
  assert.deepEqual(DOTACION.altiplano[3], [80, 100]);
  assert.deepEqual(DOTACION.llanos[5], [250, 350]);
  assert.deepEqual(DOTACION.valles[0], [50, 70]);
  assert.match(NOTAS_DOTACION[1], /estudio social/);
  assert.match(NOTAS_DOTACION[4], /estudio socioeconómico/);
  assert.deepEqual(METODOS.aritmetico, ['permitido', 'permitido', 'no', 'no']);
  assert.deepEqual(METODOS.exponencial, ['justificar', 'justificar', 'recomendable', 'permitido']);
  assert.deepEqual(METODOS.logistica, ['no', 'no', 'no', 'permitido']);
  assert.deepEqual(PERIODOS_DISENO.Aducción, [[20], [30]]);
  assert.deepEqual(PERIODOS_DISENO['Obra de captación'], [[10, 20], [30]]);
  assert.deepEqual(PERIODOS_DISENO['Equipos eléctricos'], [[5, 10], [5, 10]]);
  assert.deepEqual(K1, [1.2, 1.5]);
  assert.deepEqual(K2.slice(0, 3).map(({ rango }) => rango), [[2.2, 2], [2, 1.8], [1.8, 1.5]]);
  assert.deepEqual(INCENDIO, { baja: 10, media: 16, alta: 32 });
});

test('genera SVG de proyección y caudales', () => {
  const r = calcularPoblacion(entrada);
  const svg = svgProyeccion(r, '#123456');
  assert.match(svg, /^<svg xmlns="http:\/\/www.w3.org\/2000\/svg".*<\/svg>$/s);
  assert.equal((svg.match(/<path /g) ?? []).length, Object.values(r.metodosPermitidos).filter((estado) => estado !== 'no').length);
  assert.match(svg, /stroke="#123456" stroke-width="3.5"/);
  assert.equal((svgCaudales(r).match(/<rect /g) ?? []).length, 3);
});

test('la memoria cita la norma y deja constancia de las observaciones', () => {
  const html = memoriaPoblacionHtml(calcularPoblacion(entrada));
  for (const texto of ['NB 689', 'p. 23', 'Sistema de agua potable', 'Geométrico (elegido)', 'cambio climático', 'Firma']) {
    assert.ok(html.includes(texto), texto);
  }
  assert.doesNotMatch(html, /preliminar/i);
});

test('el optimizador ajusta Do al borde sin mover datos del sitio', () => {
  const datos = { ...entrada, Do: '300', Po: '5000', i: '2,5', k2: '' };
  const resultado = calcularFormulario(datos);
  const propuesta = optimizarDiseno({ datos, calcular: calcularFormulario, variables: variablesPoblacion(resultado) });
  assert.equal(Number(propuesta.datos.Do), 100);
  for (const campo of ['Po', 'i', 't', 'zona', 'metodo', 'P1', 'P2', 't1']) {
    assert.equal(propuesta.datos[campo], datos[campo]);
  }
  assert.equal(propuesta.datos.k2, '');
});

test('muestra años sin agrupación y población entera redondeada hacia arriba', () => {
  const r = calcularPoblacion({ ...entrada, metodo: 'exponencial' });
  assert.ok(r.Pf < 8244);
  const svg = svgProyeccion(r);
  const html = memoriaPoblacionHtml(r);
  assert.match(svg, />2046<\/text>/);
  assert.doesNotMatch(svg, /2\.046|8\.243,606/);
  for (const salida of [svg, html]) assert.match(salida, /8[.\s]?244 hab/);
});

test('la memoria de población numera sus encabezados consecutivamente', () => {
  const html = memoriaPoblacionHtml(calcularPoblacion(entrada));
  assert.match(html, /<h2>\d+\. Trazabilidad/);
  assert.match(html, /<h2>\d+\. Control del documento/);
  const encabezados = [...html.matchAll(/<h2>([^<]*)<\/h2>/g)];
  encabezados.forEach(([, titulo], i) => assert.ok(titulo.startsWith(`${i + 1}. `), titulo));
});

test('omite la barra Qi cuando el incendio no se considera', () => {
  const sin = calcularPoblacion({ ...entrada, incendio: 'no' });
  const con = calcularPoblacion({ ...entrada, incendio: 'si', densidad: 200 });
  const svg = svgCaudales(sin);
  assert.doesNotMatch(svg, />Qi<\/text>/);
  assert.match(svg, /Incendio no considerado/);
  assert.match(svgCaudales(con), />Qi<\/text>/);
});
