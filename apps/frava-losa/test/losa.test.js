const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const tablas = require('../src/calc/tablasMetodo3');
const { coeficientesMetodo3 } = require('../src/calc/coeficientes');
const { calcularPanel } = require('../src/calc/panel');
const { calcularDirecto } = require('../src/calc/directo');

const panel = { la: 4, lb: 5, caso: 2, h: 150, cargaMuerta: 1.4, cargaViva: 5 };
const directo = { qu: 14, l1: 5, l2: 5, ln: 4.6 };

test('Las cuatro tablas coinciden celda por celda con el CSV de NSR-10', () => {
  const ruta = path.join(__dirname, '../../../codex/fuentes/losa_metodo3_nsr10.csv');
  const filas = fs.readFileSync(ruta, 'utf8').trim().split(/\r?\n/).slice(1);
  assert.equal(filas.length, 88);
  for (const fila of filas) {
    const [tabla, m, dir, ...valores] = fila.split(';');
    assert.deepEqual(tablas[tabla][Number(m)][dir], valores.map(v => v === '-' ? null : Number(v)), fila);
  }
});

test('Interpolación en m = 0,825 y conservación de carga en nodos y puntos medios', () => {
  assert.equal(coeficientesMetodo3(0.825, 2).CaNeg, 0.0625);
  assert.equal(coeficientesMetodo3(0.825, 3).CaNeg, null);
  for (let caso = 1; caso <= 9; caso++) {
    for (let i = 20; i <= 40; i++) {
      const { qa, qb } = coeficientesMetodo3(i / 40, caso);
      assert.ok(Math.abs(qa + qb - 1) < 1e-12);
    }
  }
});

test('Ficha §6, panel de 4 × 5 m con cuatro bordes continuos', () => {
  const r = calcularPanel(panel).resultado;
  assert.deepEqual([r.pesoPropio, r.qDu, r.qLu, r.qu], [3.6, 6, 8, 14]);
  const M = r.momentos;
  assert.deepEqual([M.MaNeg, M.MbNeg, M.MaPos], [14.56, 9.45, 7.744]);
  assert.ok(Math.abs(M.MbPos - 5.05) < 1e-12);
  assert.deepEqual([M.MaNegDiscontinuo, M.MbNegDiscontinuo], [null, null]);
  assert.ok(Math.abs(r.hMinimo - 116.4) < 0.01);
  assert.deepEqual([r.dA, r.dB, r.AsMin, r.sMax], [125, 115, 270, 300]);
  assert.equal(r.armado.aNeg.s, 240);
  assert.equal(r.armado.bPos.As, r.AsMin);
  assert.equal(r.cargaVigaLarga, 19.88);
  assert.equal(r.cargaVigaCorta, 56 / 3);
  assert.equal(r.cumple, true);
});

test('Caso 6, un borde largo continuo y tres discontinuos', () => {
  const { momentos: M, armado } = calcularPanel({ ...panel, caso: 6 }).resultado;
  assert.ok(M.MaNeg > 0);
  assert.equal(M.MbNeg, null);
  assert.equal(armado.bNeg, null);
  assert.equal(armado.aNegDiscontinuo.M, M.MaPos / 3);
  assert.equal(armado.bNegDiscontinuo.M, M.MbPos / 3);
});

test('Una sección insuficiente da un resultado válido que no cumple', () => {
  const r = calcularPanel({ ...panel, cargaViva: 200 }).resultado;
  assert.equal(r.cumple, false);
  assert.equal(r.cortante.cumple, false);
  assert.deepEqual(r.armado.aNeg, { M: r.momentos.MaNeg, d: 125, AsReq: null, As: null, s: null, cumple: false });
});

test('Ficha §6, momento estático y vano interior', () => {
  const r = calcularDirecto(directo).resultado;
  assert.ok(Math.abs(r.Mo - 185.15) < 1e-10);
  assert.ok(Math.abs(r.momentos.negInterior - 120.35) < 0.005);
  assert.ok(Math.abs(r.momentos.positivo - 64.80) < 0.005);
  for (const f of [r.momentos, r.franjaColumna, r.franjaCentral]) assert.equal(f.negExterior, null);
});

test('Vano extremo, límite de luz libre y reparto transversal con βt', () => {
  for (const [betaT, porcentaje] of [[0, 1], [1, 0.9], [2.5, 0.75], [4, 0.75]]) {
    const r = calcularDirecto({ ...directo, vano: 'extremo', ln: 3, l2: 6, betaT }).resultado;
    assert.equal(r.lnEfectiva, 3.25);
    assert.deepEqual([r.anchoFranjaColumna, r.anchoFranjaCentral], [2.5, 3.5]);
    assert.equal(r.franjaColumna.negExterior, r.momentos.negExterior * porcentaje);
    for (const k of Object.keys(r.momentos)) {
      assert.equal(r.franjaCentral[k] + r.franjaColumna[k], r.momentos[k]);
    }
  }
});

for (const [tipo, calcular, base, invalidos] of [
  ['panel', calcularPanel, panel, [
    { caso: 0 }, { caso: 10 }, { caso: 1.5 }, { caso: '2' }, { la: 0 }, { lb: 0 }, { h: 0 },
    { recubrimiento: 0 }, { pesoHormigon: 0 }, { factorMuerta: 0 }, { factorViva: 0 },
    { cargaMuerta: -1 }, { cargaViva: -1 }, { cargaViva: null }, { fc: 16 }, { fc: 71 },
    { fy: 279 }, { fy: 551 }, { diametro: 7 }, { diametro: 26 }, { la: 6 }, { la: 2 }, { h: 35 },
  ]],
  ['directo', calcularDirecto, directo, [
    { qu: 0 }, { l1: 0 }, { l2: 0 }, { ln: 0 }, { ln: 6 }, { l2: 2 }, { l2: 11 },
    { vano: 'otro' }, { bordeExterior: 'otro' }, { betaT: -1 },
  ]],
]) {
  for (const cambio of invalidos) {
    test(tipo + ' rechaza ' + JSON.stringify(cambio), () => {
      const r = calcular({ ...base, ...cambio });
      assert.equal(r.ok, false);
      assert.equal(r.resultado, null);
      assert.match(r.errores[0], /\S/);
    });
  }
}
