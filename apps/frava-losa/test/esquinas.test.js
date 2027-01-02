const test = require('node:test');
const assert = require('node:assert/strict');
const { inicial, calcular } = require('../src/ui/datos');
const { armadoLosa } = require('../src/draw/acerosLosa');
const { resumenPanel } = require('../src/draw/memoriaPanel');
const { comparaciones } = require('../src/draw/graficasLosa');

const panel = (caso, datos = {}) => calcular('panel', { ...inicial.panel, caso, ...datos });
const dos = n => Number(n.toFixed(2));

test('Los cinco casos sin esquinas conservan momentos positivos, armado y veredicto', () => {
  for (const [caso, a, b] of [[2, 5.69472, 3.723], [3, 6.78528, 5.7], [5, 6.51264, 3.297],
    [8, 6.51264, 4.575], [9, 6.06528, 3.57]]) {
    const r = panel(caso).resultado;
    assert.equal(r.esquinas, null);
    assert.ok(r.cumple);
    assert.ok(Math.abs(r.momentos.MaPos - a) < 1e-10 && Math.abs(r.momentos.MbPos - b) < 1e-10);
    assert.deepEqual([r.armado.aPos.s, r.armado.bPos.s], [290, 290]);
  }
});

test('Bordes exteriores, momento creciente y aprovechamiento del acero continuo', () => {
  for (const [caso, cuales] of [[1, ['NE', 'SE', 'SO', 'NO']], [4, ['SO']], [6, ['SE', 'SO']], [7, ['SO', 'NO']]]) {
    let M = 0;
    for (const cargaViva of [0, 2, 6, 10, 14, 20]) {
      const { esquinas: e, armado } = panel(caso, { cargaViva }).resultado;
      assert.deepEqual(e.cuales, cuales);
      assert.ok(e.M >= M);
      M = e.M;
      for (const [f, base] of [[e.inferiorA, armado.aPos], [e.inferiorB, armado.bPos]]) {
        assert.equal(f.AsPanel, base.AsProvisto);
        if (f.AsPanel >= f.As) {
          assert.equal(f.s, null);
          assert.equal(f.AsAdicional, 0);
          assert.equal(f.AsProvisto, f.AsPanel);
        }
      }
    }
  }
});

test('Ejemplos de C.13.3.6 de la ficha de esquinas', () => {
  // El encabezado indica 2 kN/m², pero las cifras publicadas corresponden a 3.
  // Se comprueban ambas entradas con los resultados independientes de validar_losa.py.
  const casoUno = panel(1, { h: 160, cargaViva: 2 }).resultado;
  const uno = casoUno.esquinas;
  assert.deepEqual([dos(uno.M), dos(casoUno.momentos.MbPos)], [8.61, 5.52]);
  const publicado = panel(1, { h: 160, cargaViva: 3 }).resultado;
  assert.deepEqual([dos(publicado.esquinas.M), dos(publicado.momentos.MbPos)], [10.04, 6.44]);
  const { entrada, resultado } = panel(7, { la: 5, cargaViva: 14 });
  const siete = resultado.esquinas;
  assert.deepEqual([uno.lado, dos(siete.M), siete.lado], [1, 24.65, 1]);
  for (const [f, As, s, phiMn] of [[uno.superiorA, 288, 270, 14.53], [uno.superiorB, 288, 270, 13.43],
    [siete.superiorA, 545.17, 140, 25.33], [siete.superiorB, 597.74, 130, 24.90]]) {
    assert.deepEqual([dos(f.As), f.s, dos(f.phiMn)], [As, s, phiMn]);
  }
  for (const [f, base, mas, s] of [[uno.inferiorA, 290.89, 0, null], [uno.inferiorB, 290.89, 0, null],
    [siete.inferiorA, 490.87, 54.30, 300], [siete.inferiorB, 604.15, 0, null]]) {
    assert.deepEqual([dos(f.AsPanel), dos(f.AsAdicional), f.s], [base, mas, s]);
  }
  const grafica = comparaciones('panel', entrada, resultado);
  assert.equal((grafica.match(/Esquina (superior|inferior) (corta|larga) · φMn/g) || []).length, 4);
});

test('A igual separación, cuatro esquinas cuadruplican las piezas de cada capa', () => {
  const piezas = caso => armadoLosa(panel(caso), 1).refuerzo.map(f => f.cantidad);
  assert.deepEqual(piezas(4), [4, 4]);
  assert.deepEqual(piezas(1), piezas(4).map(n => n * 4));
});

test('La esquina superior larga puede gobernar el veredicto por sí sola', () => {
  const { entrada, resultado: r, avisos } = panel(1, { h: 120, cargaViva: 22 });
  assert.ok(r.cumpleEspesor && r.cortante.cumple && Object.values(r.armado).every(f => !f || f.cumple));
  assert.equal(r.esquinas.superiorB.cumple, false);
  assert.equal(r.esquinas.cumple, false);
  assert.equal(r.cumple, false);
  const control = resumenPanel(entrada, r).controles.find(([t]) => t.includes('Esquina superior larga'));
  assert.match(control[3], /εt = 0.0039$/);
  assert.equal(avisos.length, 1);
  assert.match(avisos[0], /Esquina superior larga.*espesor/);
});
