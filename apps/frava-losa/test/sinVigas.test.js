const test = require('node:test');
const assert = require('node:assert/strict');
const { revisar } = require('../../frava-canal/test/desarrollo');
const { calcular, inicial } = require('../src/ui/datos');
const { memoriaSinVigasHtml, resumenSinVigas } = require('../src/draw/memoriaSinVigas');
const { armadoSinVigas } = require('../src/draw/planoSinVigas');
const { planoLosaHtml, planoLosaDxf, datosPlanoLosa, vistaLosa } = require('../src/draw/planosLosa');
const { acerosLosaCsv } = require('../src/draw/acerosLosa');
const { mapasLosa } = require('../src/draw/mapasLosa');
const { vistasLosa } = require('../src/draw/vistasLosa');

const caso = cambios => calcular('sinVigas', { ...inicial.sinVigas, ...cambios });
const cerca = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, a + ' ≠ ' + b);

test('Sin vigas · interpolación de espesores, cambio de capas y ámbito de aplicación', () => {
  const { resultado: r } = caso({ fy: 350, l2: 7 });
  cerca(r.hMinimo, (6550 / 33 + 6550 / 30) / 2);
  assert.deepEqual(r.direcciones.map(e => e.d), [182, 194]);
  assert.equal(caso({ l2: 6 }).resultado.direcciones[0].d, 194);
  assert.equal(caso({ l1: 12 }).resultado.cumpleMetodo, false);
  assert.equal(caso({ vanos1: 2 }).resultado.cumpleMetodo, false);
  assert.equal(caso({ fy: 521 }).ok, false);
  assert.equal(caso({ vano2: 'simple' }).ok, false);
  assert.equal(caso({ h: '' }).ok, false);
});

test('Sin vigas · perímetro de borde, caras no simétricas y alternativa por flexión', () => {
  const { resultado: r } = caso();
  const c = r.columnas[1], [t] = c.transferencias;
  cerca(c.bo, 2 * (450 + 94) + 450 + 188);
  assert.ok(t.xg > t.b1 / 2);
  assert.equal(t.vu, Math.max(t.dentro, t.fuera));
  assert.equal(t.barrasExtra, 2);
  const borde = caso({ c1: 250, c2: 250 }).resultado.columnas[1];
  const normal = borde.transferencias[0];
  assert.ok(normal.dentro > borde.phiVn && borde.Vu <= .75 * borde.phiVc);
  assert.equal(normal.modo, 'flexion');
  assert.equal(normal.gammaV, 0);
  const esquina = caso({ vano2: 'extremo', fc: 35, h: 260, l1: 7.5, l2: 7.5 }).resultado.columnas[3];
  assert.ok(esquina.vuMax < esquina.phiVn && esquina.Vu > esquina.limite);
  assert.equal(esquina.cumple, false);
});

for (const cambios of [{}, { vano1: 'interior' }, { vano2: 'extremo' },
  { vano2: 'extremo', vano1: 'interior' }, { cargaViva: 40 }, { h: 110 }, { c1: 250, c2: 250 }]) {
  test('Sin vigas · desarrollo y vistas ' + JSON.stringify(cambios), () => {
    const calculo = caso(cambios);
    const { entrada: d, resultado: r } = calculo;
    const html = memoriaSinVigasHtml(d, r);
    assert.doesNotMatch(html, /NaN|Infinity|undefined/);
    revisar('losa-sinVigas-0', html);
    assert.equal(resumenSinVigas(d, r).controles.every(f => f[2]), r.cumple);
    for (const [id] of vistasLosa('sinVigas')) assert.match(vistaLosa(calculo, id), /^<svg /);
    assert.notEqual(vistaLosa(calculo, '3d'), vistaLosa(calculo, '3d', { giro: 35 }));
    const [mapa] = mapasLosa('sinVigas', calculo);
    assert.equal(mapa.decimales, 2);
    cerca(mapa.valores[6][6], Math.max(...r.columnas.map(c => c.vuMax / c.phiVn)));
    if (!r.cumpleFlexion || !r.cumpleTransferencia) return;
    const modelo = armadoSinVigas(calculo);
    const csv = acerosLosaCsv(modelo).trim().split('\n');
    const plano = datosPlanoLosa(modelo);
    const n = modelo.barras.reduce((a, f) => a + f.cantidad, 0);
    for (const v of [plano.grupos[0], plano.grupos[3]]) {
      assert.equal(v.trazos.filter(t => t.capa === 'S-CONC-RBAR').length, n);
    }
    assert.equal(csv.length, modelo.barras.length + 2);
    for (const [i, f] of modelo.barras.entries()) {
      const campos = csv[i + 1].split(',');
      assert.equal(Number(campos[2]), f.piezas.length);
      for (const { puntos: [a, b] } of f.piezas) {
        cerca(b[f.i] - a[f.i] + (f.gancho?.longitud ?? 0) / 1000, f.longitud);
      }
    }
    const extras = modelo.apoyos.flatMap(a => a.columna.transferencias).reduce((n, t) => n + t.barrasExtra, 0);
    assert.equal(modelo.barras.filter(f => !f.s).reduce((n, f) => n + f.cantidad, 0), extras);
    for (const i of [0, 1]) {
      const superiores = modelo.barras.filter(f => f.i === i && f.superior).flatMap(f => f.piezas);
      for (const { apoyo, puntos: [a, b] } of superiores) {
        if (!apoyo) continue;
        for (const { puntos: [u, v] } of superiores) {
          if (a === u || u[i] >= b[i] || v[i] <= a[i]) continue;
          assert.ok(Math.abs(u[1 - i] - a[1 - i]) * 1000 >= d.diametro + Math.max(25, d.diametro) - 1e-8);
        }
      }
    }
    assert.match(planoLosaHtml(modelo), /PLANILLA DE ACEROS/);
    assert.match(planoLosaDxf(modelo), /AC1024/);
  });
}

test('Sin vigas · las superiores de borde se anclan con gancho dentro de la columna', () => {
  for (const [cambios, angulo] of [[{}, 180], [{ h: 260, vano2: 'extremo' }, 90]]) {
    const calculo = caso(cambios), { d, r, barras } = armadoSinVigas(calculo);
    const borde = barras.filter(f => f.gancho);
    assert.ok(borde.length >= 4);
    for (const f of borde) {
      assert.equal(f.gancho.angulo, angulo);
      assert.ok(f.gancho.cabe);
      for (const { puntos: [a], trazo } of f.piezas) {
        cerca(a[f.i], (d.recubrimiento - r.direcciones[f.i].c / 2) / 1000);
        const zs = trazo.map(p => p[2]);
        assert.ok(Math.min(...zs) >= (d.recubrimiento + d.diametro / 2 - d.h / 2) / 1000 - 1e-9);
      }
    }
    assert.match(planoLosaHtml(armadoSinVigas(calculo)), new RegExp('gancho de ' + angulo + '°'));
    assert.doesNotMatch(planoLosaDxf(armadoSinVigas(calculo)), /sin ganchos/);
  }
  assert.ok(caso({ h: 125, diametro: 16 }).avisos.some(a => a.includes('no cabe en el espesor')));
});

test('Una dirección · controla la fisuración incluso con barras grandes', () => {
  const { entrada, resultado } = calcular('unaDireccion', { ...inicial.unaDireccion, diametro: 16, fc: 70 });
  assert.equal(resultado.sMax, 300);
  assert.equal(resultado.franjas.positivo.s, 300);
  const html = require('../src/draw/memoriaUnaDireccion').memoriaUnaDireccionHtml(entrada, resultado);
  assert.match(html, /C.10.6.4/);
  revisar('losa-unaDireccion-0', html);
});
