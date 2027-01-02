const test = require('node:test');
const assert = require('node:assert/strict');
const { inicial, calcular } = require('../src/ui/datos');
const { controlesNudo, memoriaNudoHtml } = require('../src/draw/memoriaNudo');
const { planoNudoHtml, planoNudoDxf, acerosNudoCsv } = require('../src/draw/planosNudo');
const { revisar } = require('../../frava-canal/test/desarrollo');

const caso = cambios => calcular('nudo', { ...inicial.nudo, ...cambios });

test('Nudo de cubierta sin transversales excluye datos ocultos y comprueba cada sentido', () => {
  const { entrada, resultado: r } = caso({ nVigas: 1, nTrans: 0, columnaSuperior: false,
    H: '', PuSupMin: '', PuSupMax: '', bt: '', ht: '', nSup: 2, nInf: 5 });
  for (const k of ['H', 'PuSupMin', 'PuSupMax', 'bt', 'ht']) assert.ok(!(k in entrada));
  assert.equal(r.Vcol, 0);
  assert.equal(r.Vj, r.Tpos);
  assert.equal(r.MncSup, 0);
  assert.equal(r.Hj, entrada.hv);
  assert.equal(r.sentidos.length, 2);
  revisar('nudo', memoriaNudoHtml(entrada, r));
});

test('Ø36 conserva el canto, la cabida y el anclaje con la raíz de cada categoría', () => {
  for (const disipacion of ['especial', 'moderada']) {
    const { resultado: r } = caso({ nVigas: 1, dSup: 36, fc: 70, disipacion });
    assert.equal(r.dSupViga, 432);
    assert.equal(r.superior.nMaxCapa, 3);
    const esperado = disipacion === 'especial' ? 420 * 36 / (5.4 * Math.sqrt(70)) : 0.24 * 420 * 36 / 8.3;
    assert.ok(Math.abs(r.ldhSup - esperado) < 1e-8);
  }
  assert.equal(caso({ dInf: 37 }).ok, false);
});

test('C.21-4 en el umbral y cortante en DMO quedan como referencias', () => {
  for (const disipacion of ['especial', 'moderada']) {
    const { entrada, resultado: r } = caso({ disipacion, PuInfMin: -200, PuInfMax: 700, PuSupMax: 700, excentricidad: 200 });
    const controles = controlesNudo(entrada, r);
    assert.ok(r.phiVn < r.Vj);
    assert.equal(controles.some(([k]) => k.includes('C.21-4')), disipacion === 'moderada');
    assert.equal(controles.some(([k]) => k.includes('C.21.7.4')), disipacion === 'especial');
    for (const p of r.cargas) assert.ok(Math.abs(p.Pn - p.Pu) < 1e-8);
  }
  assert.match(caso({ PuInfMax: 8000 }).errores.join(' '), /Verificar/);
});

test('Cuatro caras cubiertas con distinta altura no reducen el acero', () => {
  const base = { bv: 500, bt: 500 };
  const normal = caso({ ...base, ht: 400 }), reducido = caso(base);
  assert.equal(normal.resultado.gamma, 1.7);
  assert.equal(normal.resultado.reducido, false);
  assert.equal(reducido.resultado.reducido, true);
  assert.ok(reducido.resultado.sNudo > normal.resultado.sNudo);
  const csv = acerosNudoCsv(reducido);
  assert.doesNotMatch(csv, /Longitudinal/);
  assert.ok(csv.includes('Estribo,10,' + reducido.resultado.nEstribos + ','));
  assert.match(csv, /Grapa X[\s\S]+Grapa Y/);
});

test('Sin paso factible no se inventan cantidades ni separaciones', () => {
  const c = caso({ estribo: 1 });
  assert.equal(c.resultado.nEstribos, null);
  assert.equal(c.resultado.cumple, false);
  assert.equal(acerosNudoCsv(c), '');
  for (const salida of [planoNudoHtml(c), planoNudoDxf(c), memoriaNudoHtml(c.entrada, c.resultado)]) {
    assert.doesNotMatch(salida, /NaN|Infinity|undefined|c\/0 cm|PLANILLA DE ACEROS/);
  }
});
