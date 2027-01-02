const test = require('node:test');
const assert = require('node:assert/strict');
const { calcular, inicial } = require('../src/ui/datos');
const { mapasLosa, idsMapas } = require('../src/draw/mapasLosa');
const { vistaLosa } = require('../src/draw/planosLosa');
const { vistasLosa } = require('../src/draw/vistasLosa');
const { comparaciones, luzMaxima } = require('../src/draw/graficasLosa');

const fallos = {
  panel: { h: 70, cargaViva: 5000 }, directo: { ln: 3 }, unaDireccion: { h: 120 },
  nervada: { s: 700 }, vigueta: { ln: 7.5, h: 150, cargaViva: 5 },
};

for (const tipo of Object.keys(fallos)) {
  for (const falla of [false, true]) {
    test(tipo + ' · vistas, mapas y gráficas ' + (falla ? 'con incumplimiento' : 'con diseño válido'), () => {
      const caso = calcular(tipo, { ...inicial[tipo], ...(falla ? fallos[tipo] : {}) });
      const { entrada: d, resultado: r } = caso;
      assert.equal(caso.ok, true);
      assert.equal(tipo === 'directo' ? d.ln >= r.lnEfectiva : r.cumple, !falla);
      for (const [id] of vistasLosa(tipo)) {
        const svg = vistaLosa(caso, id);
        assert.match(svg, /^<svg .*viewBox=/);
        assert.doesNotMatch(svg, /NaN|Infinity|undefined/);
        if (id === '3d') assert.notEqual(svg, vistaLosa(caso, id, { giro: 25, elevacion: 15 }));
      }
      for (const id of idsMapas(tipo)) {
        const mapas = mapasLosa(tipo, caso, id);
        assert.equal(mapas.length, 1);
        const [{ xs, ys, punto, valores, limite }] = mapas;
        assert.equal(xs.length, 13);
        assert.equal(ys.length, 13);
        const valor = valores[ys.indexOf(punto.y)][xs.indexOf(punto.x)];
        if (id === 'acero') {
          const areas = Object.values(r.armado ?? r.nervio ?? r.franjas).map(f => f?.AsReq).filter(Number.isFinite);
          assert.equal(valor, areas.length ? Math.max(...areas) : null);
        } else if (id === 'momento') {
          assert.equal(valor, r.Mo ?? r.Mu);
          assert.equal(limite?.valor ?? null, r.momentoSerie ?? null);
        } else {
          assert.equal(limite.valor, 1);
          assert.equal(valor <= 1, r.cumpleEspesor && (r.cortante?.cumple ?? r.cumpleCortante));
        }
      }
      const html = comparaciones(tipo, d, r);
      assert.match(html, /Máx /);
      assert.doesNotMatch(html, /NaN|Infinity|undefined/);
      if (r.armado) assert.ok(html.includes(r.armado.aPos.M.toFixed(2)));
      if (r.series) assert.ok(html.includes(r.Mu.toFixed(2)));
      if (r.Mo) assert.ok(html.includes(r.franjaCentral.positivo.toFixed(1)));
      if (r.franjas || r.nervio) {
        assert.match(html, /Vano .*1\/8/);
        assert.doesNotMatch(html, /Interior|Exterior/);
      }
    });
  }
}

test('Luz máxima satisface el motor y falla al sumar un centímetro', () => {
  const d = inicial.vigueta;
  const r = calcular('vigueta', d).resultado;
  for (const serie of Object.keys(r.series)) {
    const ln = luzMaxima(d, serie, r.largoMaximo);
    assert.ok(calcular('vigueta', { ...d, serie, ln }).resultado.cumple);
    assert.equal(calcular('vigueta', { ...d, serie, ln: ln + .01 }).resultado.cumple, false);
  }
});

test('Carga nula, caso inválido y envolvente del tramo continuo', () => {
  assert.deepEqual(mapasLosa('panel', { ok: false }), []);
  const caso = calcular('unaDireccion', { ...inicial.unaDireccion, tramo: 'extremo', cargaViva: 0 });
  const [mapa] = mapasLosa('unaDireccion', caso, 'acero');
  assert.equal(mapa.ys[0], 0);
  assert.ok(mapa.ys.at(-1) > 0);
  const html = comparaciones('unaDireccion', caso.entrada, caso.resultado);
  assert.match(html, /Exterior .*1\/24/);
  assert.match(html, /Interior .*1\/10/);
  assert.match(html, /Vano .*1\/14/);
});
