const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularDiagrama } = require('../src/calc/diagrama');
const { verificarColumna } = require('../src/calc/verificar');
const { calcularEsbeltez } = require('../src/calc/esbeltez');

const armado = { barrasX: 3, barrasY: 3, diametro: 20 };
const base = { b: 400, h: 400, fc: 25, armado };
const columna = { b: 300, h: 300, fc: 25, lu: 4500, Pu: 500, M2: 40 };

test('Ficha §8, tres capas de 942, 628 y 942 mm² a 60, 200 y 340 mm', () => {
  // La ficha redondea el área a 314 mm² por barra. Conservamos d0 = 60 mm.
  const diametro = Math.sqrt(4 * 314 / Math.PI);
  const r = calcularDiagrama({ ...base, armado: { ...armado, diametro, recubrimiento: 50 - diametro / 2 } }).resultado;
  assert.ok(Math.abs(r.Po - 4401.66) < 0.005);
  assert.ok(Math.abs(r.phiPnMax - 2145.81) < 0.005);
  assert.equal(r.curva.length, 26);
  for (const [p, c, Pn, Mn, et, phi, phiPn, phiMn] of [
    [r.curva[6], 400, 3558.8, 130.22, -0.00045, 0.65, 2313.2, 84.64],
    [r.balanceado, 200, 1445, 276.95, 0.0021, 0.65, 939.2, 180.02],
    [r.traccionControlada, 127.5, 610.5, 231.60, 0.005, 0.90, 549.5, 208.44],
    [r.curva[21], 100, 289.2, 200.83, 0.0072, 0.90, 260.3, 180.75],
  ]) {
    assert.equal(p.c, c);
    assert.ok(Math.abs(p.Pn - Pn) <= 0.05);
    assert.ok(Math.abs(p.Mn - Mn) <= 0.005);
    assert.equal(p.et, et);
    assert.equal(p.phi, phi);
    assert.ok(Math.abs(p.phiPn - phiPn) <= 0.050001);
    assert.ok(Math.abs(p.phiMn - phiMn) <= 0.005);
  }
});

test('Área circular sin redondear, β1 a 35 MPa y parámetros editables', () => {
  const r = calcularDiagrama({ ...base, fc: 35, cuantiaMax: 0.015, factorPnMax: 0.8 }).resultado;
  assert.ok(Math.abs(r.Ast - 800 * Math.PI) < 1e-9);
  assert.ok(Math.abs(r.beta1 - 0.80) < 1e-12);
  assert.equal(r.cumpleCuantia, false);
  assert.equal(r.phiPnMax, 0.8 * 0.65 * r.Po);
});

test('El rayo recupera el punto balanceado y la cuantía condiciona el cumplimiento', () => {
  const p = calcularDiagrama(base).resultado.balanceado;
  const r = verificarColumna({ ...base, Pu: p.phiPn / 2, Mux: -p.phiMn / 2 }).resultado;
  assert.ok(Math.abs(r.relacion - 0.5) < 1e-12);
  assert.equal(r.cumple, true);
  const centrada = verificarColumna({ ...base, Pu: 100, cuantiaMax: 0.015 }).resultado;
  assert.equal(centrada.phiPn, centrada.phiPnMax);
  assert.equal(centrada.phiMn, 0);
  assert.equal(centrada.cumple, false);
});

test('Bresler usa el armado girado y avisa por debajo del punto balanceado', () => {
  const datos = { ...base, b: 300, armado: { ...armado, barrasX: 2 }, Pu: 200 };
  const { resultado, avisos } = verificarColumna({ ...datos, Mux: 10, Muy: 180 });
  const girada = verificarColumna({ ...datos, b: 400, h: 300, armado: { ...armado, barrasY: 2 }, Mux: 180 });
  assert.equal(resultado.phiPny, girada.resultado.phiPn);
  assert.equal('phiMn' in resultado, false);
  assert.match(avisos[0], /Bresler/);
});

test('EST-016 C1, excentricidad mínima de 24 mm y Cm unitario con M2 nulo', () => {
  const r = calcularEsbeltez({ ...columna, M2: 0 }).resultado;
  assert.equal(r.M2min * 1000 / columna.Pu, 24);
  assert.equal(r.Cm, 1);
  assert.equal(r.Mc, r.delta * r.M2min);
});

test('En doble curvatura el límite es 40 y la igualdad permite omitir la magnificación', () => {
  const r = calcularEsbeltez({ ...columna, lu: 3600, M2: -10, M1: -10 }).resultado;
  assert.equal(r.limite, 40);
  assert.equal(r.esbelta, false);
  assert.equal(r.Mc, 10);
});

test('Con excentricidad pequeña puede existir intersección aunque la cuantía sea insuficiente', () => {
  const r = verificarColumna({ ...base, Pu: 500, Mux: 1e-7, armado: { ...armado, diametro: 0.01 } });
  assert.equal(r.ok, true);
  assert.equal(r.resultado.cumpleCuantia, false);
  assert.equal(r.resultado.cumple, false);
});

for (const [nombre, calcular, datos, cambios] of [
  ['sección', calcularDiagrama, base, [
    { b: 0 }, { h: -1 }, { fc: 16 }, { fc: 71 }, { fy: 279 }, { fy: 551 },
    { refuerzoTransversal: 'otro' }, { factorPnMax: 0.49 }, { factorPnMax: 1.01 },
    { cuantiaMax: 0 }, { b: 120 }, { h: 120 }, { armado: null },
    ...[{ barrasX: 1 }, { barrasY: 1 }, { barrasX: 2.5 }, { barrasY: 2.5 },
      { diametro: 0 }, { recubrimiento: -1 }, { estribo: -1 }].map(a => ({ armado: { ...armado, ...a } })),
  ]],
  ['verificación', verificarColumna, { ...base, Pu: 500 }, [
    { Pu: 0 }, { Pu: -1 }, { Mux: null }, { Muy: 'a' }, { Mux: 150, armado: { ...armado, diametro: 0.01 } },
  ]],
  ['esbeltez', calcularEsbeltez, columna, [
    { b: 0 }, { h: 0 }, { lu: 0 }, { k: 0 }, { Pu: 0 }, { fc: 16 }, { fc: 71 },
    { betaDns: -0.1 }, { betaDns: 1.1 }, { M1: -41 }, { M2: null },
    { Pu: 0.75 * calcularEsbeltez(columna).resultado.Pc }, { Pu: 2000 },
  ]],
]) {
  for (const cambio of cambios) {
    test(`${nombre} rechaza ${JSON.stringify(cambio)}`, () => {
      const r = calcular({ ...datos, ...cambio });
      assert.equal(r.ok, false);
      assert.equal(r.resultado, null);
      assert.ok(r.errores[0].length > 0);
    });
  }
}
