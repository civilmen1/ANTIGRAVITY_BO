const test = require('node:test');
const assert = require('node:assert/strict');
const { inicial, calcular } = require('../src/ui/datos');
const { mapasPavimento } = require('../src/draw/mapasPavimento');
const { idsVistas, vistaPavimento } = require('../src/draw/vistasPavimento');
const { graficasPavimento } = require('../src/draw/graficasPavimento');
const { memorias } = require('../tools/memorias_pavimento');

for (const tipo of Object.keys(inicial)) {
  test(tipo + ' · vistas y mapas del mismo diseño', () => {
    const caso = calcular(tipo, inicial[tipo]);
    const { entrada, resultado } = caso;
    assert.deepEqual(mapasPavimento(tipo, { ok: false }), []);
    const mapas = mapasPavimento(tipo, caso);
    assert.equal(mapas.length, ['losa', 'mecanicista'].includes(tipo) ? 2 : 1);
    for (const m of mapas) {
      const i = m.xs.indexOf(m.punto.x), j = m.ys.indexOf(m.punto.y);
      assert.ok(Number.isFinite(m.valores[j][i]));
      if (tipo === 'juntas') assert.equal(m.limite.valor, 1);
      assert.equal(mapasPavimento(tipo, caso, m.id).length, 1);
    }
    const html = memorias[tipo](entrada, resultado);
    assert.ok(html.indexOf('Verificaciones') < html.indexOf('Gráficas de diseño'));
    assert.ok(html.indexOf('Gráficas de diseño') < html.indexOf('Observaciones'));
    for (const id of idsVistas(tipo, resultado)) {
      const { xml } = vistaPavimento(tipo, caso, id);
      assert.match(xml, /^<svg/);
      assert.doesNotMatch(xml, /NaN|undefined|Infinity/);
      if (id === '3d') assert.notEqual(vistaPavimento(tipo, caso, id, { giro: 83 }).xml, xml);
    }
    assert.doesNotMatch(html, /NaN|undefined|Infinity/);
  });
}

for (const h of [200, 210]) {
  test('PCA · punto de diseño y gráficas a ' + h + ' mm', () => {
    const caso = calcular('pca', { ...inicial.pca, modo: 'verificar', h });
    const { entrada, resultado: r } = caso;
    assert.equal(r.cumple, h === 210);
    const [m] = mapasPavimento('pca', caso);
    assert.deepEqual(m.niveles, [25, 50, 75, 100, 150, 200]);
    assert.equal(m.valores[m.ys.indexOf(h)][m.xs.indexOf(entrada.k)], Math.max(r.fatiga, r.erosion));
    const figuras = graficasPavimento('pca', entrada, r);
    assert.equal(figuras.length, 2);
    assert.ok(figuras[0].xml.includes('diseño ' + r.fatiga.toFixed(2)));
    assert.ok(figuras[0].xml.includes('diseño ' + r.erosion.toFixed(2)));
    assert.match(figuras[1].xml, /simple.*tandem.*tridem/);
  });
}

test('Tránsito · años enteros, tasa nula, W18 en millones y crecimiento acumulado', () => {
  const caso = calcular('transito', { ...inicial.transito, crecimiento: 0 });
  const [m] = mapasPavimento('transito', caso);
  assert.ok(m.xs.every(Number.isInteger));
  assert.equal(m.valores[m.ys.indexOf(0)][m.xs.indexOf(20)], caso.resultado.W18 / 1e6);
  const [g] = graficasPavimento('transito', caso.entrada, caso.resultado, null, 'anual');
  assert.ok(g.xml.includes(caso.resultado.G.toFixed(2)));
});

test('Piso sin solución · conserva planta y zonas calculables, sin inventar espesor', () => {
  const caso = calcular('piso', { ...inicial.piso, modo: 'dimensionar',
    cargas: [{ tipo: 'puntual', apoyos: 4, x: 400, y: 800, valor: 5000 }] });
  assert.equal(caso.resultado.h, null);
  assert.deepEqual(idsVistas('piso', caso.resultado), ['planta']);
  const [mapa] = mapasPavimento('piso', caso);
  assert.equal(mapa.punto, undefined);
  assert.ok(mapa.valores.flat().some(Number.isFinite));
  assert.ok(mapa.valores.flat().includes(null));
});

test('Amarre fuera de la tabla de pasadores · conserva la barra calculada', () => {
  const caso = calcular('amarre', { ...inicial.amarre, h: .35, W: 9 });
  const { xml } = vistaPavimento('amarre', caso, 'perfil');
  assert.ok(xml.includes('Amarre Ø12.7'));
  assert.ok(xml.includes(Math.round(caso.resultado.separacion * 100) + ' cm'));
});

test('Estaciones y contraste · mapas, curvas y veredicto con W18 recalculado', () => {
  const { casos } = require('../tools/memorias_pavimento');
  for (const id of ['flexible-estaciones', 'flexible-contraste', 'rigido-estaciones']) {
    const tipo = id.split('-')[0];
    const caso = calcular(tipo, casos[id]);
    const { entrada, resultado: r } = caso;
    const [m] = mapasPavimento(tipo, caso);
    const y = tipo === 'flexible' ? r.Mr : r.Sc;
    assert.equal(m.punto.y, y);
    assert.ok(m.valores.flat().every(Number.isFinite));
    assert.ok(Math.abs(m.valores[m.ys.indexOf(y)][m.xs.indexOf(m.punto.x)] - (r.SN3 ?? r.Dreq)) < 1e-8);
    assert.equal(r.contraste.cumple, id !== 'flexible-contraste');
    assert.equal(r.cumple, r.contraste.cumple);
    assert.equal(calcular(tipo, { ...entrada, W18: entrada.W18 * 1.01 }).ok, false);
    assert.doesNotMatch(memorias[tipo](entrada, r), /NaN|undefined|Infinity|sin datos/);
  }
});
