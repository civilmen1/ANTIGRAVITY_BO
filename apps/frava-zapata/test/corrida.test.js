const test = require('node:test');
const assert = require('node:assert/strict');
const { revisar } = require('../../frava-canal/test/desarrollo');
const { baseCorrida, calcular } = require('../src/ui/datos');
const { OBRAS } = require('../src/ui/menu');
const { disenoZapata, llevarDiseno, vacio, fhwa } = require('../src/ui/datosCostos');
const { acerosZapataCsv, despieceZapata, tieneArmado } = require('../src/draw/acerosZapata');
const { vistaZapata, planoZapataDxf, planoZapataHtml, datosPlanoZapata } = require('../src/draw/planosZapata');
const { resumenCorrida, memoriaCorridaHtml } = require('../src/draw/memoriaCorrida');
const { mapasZapata } = require('../src/draw/mapasZapata');

const caso = cambios => calcular('corrida', { ...baseCorrida, ...cambios });
const cerca = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, a + ' ≠ ' + b);

test('Equilibrio de la presión lineal y triangular por metro', () => {
  for (const MD of [2, -3, 40]) {
    const { entrada: { B, ML }, resultado: r } = caso({ MD });
    const ancho = r.contactoTotal ? B : 3 * (B / 2 - r.e);
    cerca((r.qmax + r.qmin) * ancho / 2, r.Ptotal);
    const x = r.contactoTotal ? (r.qmax - r.qmin) * B ** 2 / 12 : r.Ptotal * (B / 2 - ancho / 3);
    cerca(x, Math.abs(MD + ML));
  }
  const a = caso({ muro: 'albanileria' }).resultado, b = caso().resultado;
  cerca(a.brazo - b.brazo, baseCorrida.t / 4);
  assert.ok(a.momento > b.momento);
  cerca(a.cortante.Vu, b.cortante.Vu);
  assert.equal(a.aplastamiento.phiPnbColumna, null);
  const aviso = caso({ MD: 9, ML: 5 }).resultado;
  assert.ok(aviso.traccionUnion && !aviso.cumplePresion && !aviso.cumple);
  const sinExceso = caso({ MD: 9, ML: 5, qadm: 250 }).resultado;
  assert.ok(sinExceso.traccionUnion && sinExceso.cumple);
});

test('Empalme al superar 12 m útiles y longitud completa de planilla', () => {
  for (const [L, n] of [[12, 0], [12.15, 0], [12.16, 1], [40, 3]]) {
    const c = caso({ L }), e = c.resultado.empalme;
    assert.equal(e.cantidad, n);
    cerca(despieceZapata(c).filas[1].longitud, L - .15 + n * e.longitud / 1000);
  }
});

for (const tipo of ['armada', 'simple']) for (const muro of ['hormigon', 'albanileria']) {
  test('Pantalla, verificaciones y documentos de corrida ' + tipo + ' con ' + muro, () => {
    assert.equal(OBRAS[OBRAS.findIndex(o => o.id === 'medianera') + 1].id, 'corrida');
    const c = caso({ muro, tipo, B: '1,2', ...(tipo === 'simple' ? { diametro: '', largoBarra: '' } : {}),
      ...(muro === 'albanileria' ? { fcColumna: '', diametroPasador: '' } : {}) });
    const { entrada: d, resultado: r } = c;
    assert.ok(c.ok && r.cumple);
    assert.equal('diametro' in d, tipo === 'armada');
    assert.equal('diametroPasador' in d, muro === 'hormigon');
    assert.ok(resumenCorrida(d, r).verificaciones.every(f => f[3] === 'Cumple'));
    const mapas = mapasZapata('corrida', c);
    assert.deepEqual(mapas.map(m => m.id), ['presion', 'uso']);
    for (const m of mapas) {
      assert.ok(m.limite && m.decimales === 2);
      const valor = m.valores[m.ys.indexOf(m.punto.y)][m.xs.indexOf(m.punto.x)];
      if (m.id === 'presion') cerca(valor, r.qmax);
      else assert.ok(valor > 0 && valor <= 1);
    }
    for (const vista of ['3d', 'planta', 'perfil']) assert.match(vistaZapata(c, vista), /<svg/);
    const html = memoriaCorridaHtml(d, r);
    revisar('zapata-corrida-0', html);
    assert.doesNotMatch(html, /[Cc]olumna|NaN|undefined|Infinity/);
    const acero = tipo === 'armada' || muro === 'hormigon';
    assert.equal(tieneArmado(r), acero);
    for (const doc of [planoZapataDxf(c), planoZapataHtml(c)]) {
      assert.match(doc, /CORTE A-A/);
      assert.equal(doc.includes('PLANILLA DE ACEROS'), acero);
      assert.doesNotMatch(doc, /NaN|undefined|Infinity/);
    }
    const costo = disenoZapata({ origen: 'corrida', datos: d }).resultado;
    assert.deepEqual(costo.condiciones, { PD: 120, PL: 40, M: 3, L: 15 });
    cerca(costo.aceroPlanilla, despieceZapata(c).total);
    if (acero) assert.equal(costo.aceroPlanilla.toFixed(1), acerosZapataCsv(c).trim().split(',').at(-1));
    else assert.equal(costo.aceroPlanilla, 0);
  });
}

test('Las dos soluciones se comparan sin exigir precio de acero cuando no existe', () => {
  let costos = vacio;
  for (const tipo of ['armada', 'simple', 'armada']) {
    const c = caso({ tipo, muro: 'albanileria' });
    costos = llevarDiseno(costos, 'corrida', c.entrada, c.resultado);
  }
  assert.deepEqual(costos.alternativas.map(a => a.simple), [0, 1]);
  for (const a of costos.alternativas) for (const p of a.partidas) p.precio = 1;
  assert.ok(calcular('costos', { ...fhwa, alternativas: costos.alternativas }).ok);
});

test('Las proyecciones de la parrilla y los pasadores quedan dentro de la obra', () => {
  for (const t of [.2, .3]) for (const L of [2, 15]) {
    const [planta, corte] = datosPlanoZapata(caso({ t, L })).grupos;
    for (const v of [planta, corte]) {
      const cajas = v.trazos.filter(a => a.capa === 'S-CONC');
      for (const a of v.trazos.filter(a => a.capa === 'S-CONC-RBAR')) for (const [x, y] of a.puntos) {
        assert.ok(cajas.some(({ puntos: [[izq, base], , [der, cima]] }) => x >= izq && x <= der && y >= base && y <= cima));
      }
    }
  }
});
