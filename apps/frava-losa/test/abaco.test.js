const test = require('node:test');
const assert = require('node:assert/strict');
const { revisar } = require('../../frava-canal/test/desarrollo');
const { calcularSinVigas } = require('../src/calc/sinVigas');
const { inicial, calcular } = require('../src/ui/datos');
const { resumenSinVigas, memoriaSinVigasHtml } = require('../src/draw/memoriaSinVigas');
const { armadoSinVigas } = require('../src/draw/planoSinVigas');
const { datosPlanoLosa, planoLosaDxf } = require('../src/draw/planosLosa');
const { acerosLosaCsv } = require('../src/draw/acerosLosa');
const { mapasLosa } = require('../src/draw/mapasLosa');

const caso = cambios => calcular('sinVigas', { ...inicial.sinVigas, abaco: 'si', ...cambios });
const cerca = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, a + ' ≠ ' + b);

test('Sin ábaco se ignoran las medidas ocultas y cero equivale a omitir la proyección', () => {
  const inicio = calcular('sinVigas', inicial.sinVigas);
  assert.equal(inicio.resultado.abaco, null);
  for (const k of ['hAbaco', 'lAbaco1', 'lAbaco2']) assert.ok(!(k in inicio.entrada));
  assert.deepEqual(caso({ abaco: 'no', hAbaco: '', lAbaco1: -2 }), inicio);
  assert.deepEqual(calcularSinVigas(inicio.entrada), calcularSinVigas({ ...inicio.entrada, hAbaco: 0 }));
  cerca(inicio.resultado.hMinimo, 185);
  cerca(inicio.resultado.dPunzonamiento, 188);
});

test('C.13.2.5 incluye la igualdad en altura y en ambos lados', () => {
  const limite = { hAbaco: 55, lAbaco1: 2, lAbaco2: 5.5 / 3 };
  assert.equal(caso(limite).resultado.abaco.califica, true);
  for (const [k, v] of Object.entries(limite)) {
    const { resultado: r, avisos } = caso({ ...limite, [k]: v - .001 });
    assert.equal(r.abaco.califica, false);
    assert.match(avisos.join(' '), /Solo cuenta para el cortante/);
    for (const e of r.direcciones) assert.equal(e.dNeg, e.d);
  }
});

test('Datos vacíos, dimensiones no positivas, vuelo insuficiente y más de media luz', () => {
  for (const cambios of [{ hAbaco: '' }, { hAbaco: -2 }, { lAbaco1: '' }, { lAbaco2: undefined },
    { lAbaco2: 0 }, { lAbaco1: -1 }, { lAbaco1: .58 }, { lAbaco2: .7 }, { lAbaco1: 3.01 }, { lAbaco2: 2.76 }]) {
    const c = caso(cambios);
    assert.ok(!c.ok && c.errores.length);
  }
});

test('Giro del panel y del ábaco conserva demandas, resistencias y uso', () => {
  const a = caso({ c1: 500 }).resultado;
  const b = caso({ l1: 5.5, l2: 6, c2: 500, vano1: 'interior', vano2: 'extremo', lAbaco1: 2, lAbaco2: 2.2 }).resultado;
  cerca(a.uso, b.uso);
  a.direcciones.forEach((e, i) => {
    const g = b.direcciones[1 - i];
    cerca(e.Mo, g.Mo);
    cerca(e.cortante.Vu, g.cortante.Vu);
    cerca(e.franjas.columna.negInterior.bordeAbaco.phiMn, g.franjas.columna.negInterior.bordeAbaco.phiMn);
  });
});

test('Equilibrio de peso en el apoyo interior y esfuerzo exterior al ampliar la huella', () => {
  const { resultado: r, entrada: d } = caso({ vano1: 'interior' });
  const c = r.columnas[0], A = c.lados[0] * c.lados[1] / 1e6;
  cerca(c.Vu + (r.qu + r.qw) * A, (r.qu + r.abaco.qEquivalente) * d.l1 * d.l2);
  for (const cambios of [{ lAbaco1: 2.5 }, { lAbaco2: 2.3 }, { lAbaco1: 2.5, lAbaco2: 2.3 }]) {
    const mayor = caso({ vano1: 'interior', ...cambios }).resultado;
    assert.ok(mayor.columnas[0].bordeAbaco.vuMax <= c.bordeAbaco.vuMax);
  }
});

for (const cambios of [{}, { vano2: 'extremo' }, { lAbaco1: 1.5 }, { hAbaco: 250 }, { h: 150, cargaViva: 9, hAbaco: 150 }]) {
  test('Resultados, memoria y armado del ábaco ' + JSON.stringify(cambios), () => {
    const c = caso(cambios), { resultado: r, entrada: d } = c;
    const { filas, controles } = resumenSinVigas(d, r);
    assert.equal(filas[0][1], r.abaco.califica ? 'Ábaco' : 'Descolgado para cortante');
    assert.equal(controles.every(f => f[2]), r.cumple);
    const html = memoriaSinVigasHtml(d, r);
    assert.doesNotMatch(html, /NaN|Infinity|undefined/);
    revisar('losa-sinVigas-0', html);
    cerca(mapasLosa('sinVigas', c)[0].valores[6][6], r.uso);
    const modelo = armadoSinVigas(c), plano = datosPlanoLosa(modelo);
    const csv = acerosLosaCsv(modelo);
    assert.match(csv, r.abaco.califica ? /Col 33%/ : /Col 30%/);
    assert.match(planoLosaDxf(modelo), /Ábaco /);
    const detalle = plano.grupos[2];
    const criticas = detalle.trazos.filter(t => t.trazo && t.capa === 'C-ANNO-DIMS');
    assert.equal(criticas.length, 2);
    const xs = criticas[1].puntos.map(p => p[0]);
    cerca((Math.max(...xs) - Math.min(...xs)) * detalle.factor * 1000, modelo.critico.columna.bordeAbaco.lados[0]);
  });
}

test('Los fallos del borde se reflejan en la zona, en el veredicto y en los avisos', () => {
  const flexion = caso({ h: 130, cargaViva: 20, hAbaco: 100, lAbaco1: 2, lAbaco2: 1.84 });
  const zona = flexion.resultado.direcciones[0].franjas.columna.negInterior;
  assert.equal(zona.bordeAbaco.cumple, false);
  assert.equal(zona.cumple, false);
  assert.equal(flexion.resultado.cumpleFlexion, false);
  assert.match(flexion.avisos.join(' '), /más acero o un ábaco más grande/);
  const exterior = caso({ h: 160, cargaViva: 8, hAbaco: 200, l1: 7.5, l2: 7, lAbaco1: 2.5,
    lAbaco2: 2.4, c1: 600, c2: 600, vano2: 'extremo' });
  const r = exterior.resultado;
  assert.ok(r.columnas.every(c => c.cumple));
  assert.equal(r.cumplePunzonamiento, false);
  assert.match(exterior.avisos.join(' '), /ábaco más grande o una losa más gruesa/);
  assert.ok(r.direcciones.every(e => e.cortante.seccion === 'bordeAbaco'));
  cerca(r.uso, Math.max(...r.columnas.map(c => c.bordeAbaco.uso)));
  cerca(mapasLosa('sinVigas', exterior)[0].valores[6][6], r.uso);
});
