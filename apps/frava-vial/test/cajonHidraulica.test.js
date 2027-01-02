const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularCajonHidraulica, ENTRADAS_CAJON } = require('../src/calc/cajonHidraulica');

const pie = 0.3048;
const base = { Q: 1, B: 2, D: 2, S: 0, L: 30, TW: 0, cotaEntrada: 100, entrada: '8-2' };
const calcular = cambios => calcularCajonHidraulica({ ...base, ...cambios });

// HDS-5, ejemplos en pies y pies cúbicos por segundo. Tolerancias de 089.
for (const [dg, caudal, tw, ancho, altura, entrada, carga, tolerancia] of [
  ['1.4', 300, 4, 6, 5, '8-2', 7.9, 0.04],
  ['1.4', 300, 4, 5, 5, '8-2', 9.65, 0.03],
  ['1.4', 300, 4, 5, 5, '10-2', 8.6, 0.04],
  ['1.5', 400, 2.6, 7, 7, '8-2', 8.1, 0.05],
  ['1.5', 600, 3.1, 7, 7, '8-2', 11.6, 0.04],
]) {
  test(`DG ${dg}, ${ancho}×${altura}, entrada ${entrada}, ${caudal} ft³/s`, () => {
    const { resultado: r } = calcular({ Q: caudal * pie ** 3, TW: tw * pie,
      B: ancho * pie, D: altura * pie, entrada, cotaEntrada: 100 * pie,
      L: (dg === '1.4' ? 250 : 200) * pie, S: dg === '1.4' ? 0.02 : 0.05 });
    assert.equal(r.control, 'entrada');
    assert.ok(Math.abs(r.HWi / (carga * pie) - 1) <= tolerancia);
    if (ancho === 5 && entrada === '8-2') assert.ok(Math.abs(r.vSalida / (20.8 * pie) - 1) <= 0.05);
  });
}

test('la transición une los extremos de las dos curvas de cada entrada', () => {
  for (const entrada of Object.keys(ENTRADAS_CAJON)) {
    const en = x => calcular({ entrada, B: 1, D: 1, Q: x / 1.811 }).resultado;
    const a = en(3.5), medio = en(3.75), b = en(4);
    assert.equal(a.regimen, 'no sumergido');
    assert.equal(medio.regimen, 'transicion');
    assert.equal(b.regimen, 'sumergido');
    assert.ok(Math.abs(medio.HWi - (a.HWi + b.HWi) / 2) < 1e-12);
    assert.match(medio.notas.join(' '), /interpolación lineal/);
  }
});

test('remanso desde el crítico en solera horizontal y pérdida de control en pendiente fuerte', () => {
  const r = calcular({}).resultado;
  assert.equal(r.control, 'salida');
  assert.equal(r.metodoSalida, 'remanso');
  assert.ok(Math.abs(r.HWo - 0.524224) < 1e-5);
  assert.equal(r.ySalida, r.dc);
  const fuerte = calcular({ S: 0.03 }).resultado;
  assert.equal(fuerte.metodoSalida, 'supercritico');
  assert.equal(fuerte.HWo, null);
  assert.equal(fuerte.HW, fuerte.HWi);
});

test('sobrevertido conserva el caudal y satisface la ecuación del vertedero', () => {
  const r = calcular({ Q: 25, S: 0.03, longitudCorona: 30, cotaCorona: 102.5 }).resultado;
  const { hay, Qcajon, Qcorona, HWr } = r.sobrevertido;
  assert.ok(hay && Qcorona > 0 && Qcajon > 0);
  assert.equal(Qcajon + Qcorona, r.Qd);
  assert.ok(Math.abs(Qcorona - 0.552 * 3 * 30 * HWr ** 1.5) < 1e-8);
  assert.equal(HWr, r.cotaHW - 102.5);
  assert.equal(r.HW, calcular({ Q: Qcajon, S: 0.03 }).resultado.HW);
  assert.ok(Math.abs(r.vSalida * base.B * r.ySalida - Qcajon) < 1e-10);
  assert.match(r.avisos.join(' '), /sobrevertido/);
  assert.match(r.notas.join(' '), /Fig. 3.11/);
});

test('el clima se aplica antes de repartir el caudal entre celdas', () => {
  const r = calcular({ Q: 20, fClima: 1.2, nCeldas: 3 }).resultado;
  assert.equal(r.qCelda, 8);
  assert.equal(r.HW, calcular({ Q: 8 }).resultado.HW);
  assert.deepEqual(r.sobrevertido, { hay: false, Qcajon: 24, Qcorona: 0, HWr: 0 });
  assert.match(r.notas.join(' '), /fClima = 1.2.*HEC-17/);
  assert.match(r.avisos.join(' '), /HY-8/);
});

test('exceder la carga admisible conserva el cálculo y la velocidad genera un aviso', () => {
  const r = calcular({ Q: 25, HWadm: 1, vAdm: 1 });
  assert.ok(r.ok && !r.resultado.cumple);
  assert.match(r.errores.join(' '), /HWadm/);
  assert.match(r.avisos.join(' '), /HEC-14/);
  assert.equal(r.resultado.dc, base.D);
});

test('rechaza datos inválidos y omite parámetros de vertedero sin corona', () => {
  for (const dato of [{ Q: NaN }, { B: 0 }, { D: -1 }, { S: -1 }, { L: Infinity }, { TW: -1 },
    { n: 0 }, { nCeldas: 1.5 }, { nCeldas: 7 }, { entrada: 'constructor' }, { fClima: 0.9 },
    { cotaEntrada: null }, { cotaCorona: 103 }, { cotaCorona: 103, longitudCorona: 10, kt: -1 }]) {
    const r = calcular(dato);
    assert.ok(!r.ok && r.errores.length);
  }
  assert.ok(calcular({ longitudCorona: -1, kt: -1, Cr: 0 }).ok);
  assert.equal(calcularCajonHidraulica(null).ok, false);
});

test('con sobrevertido todo el estado corresponde a Qcajon, incluso con varias celdas', () => {
  const datos = { nCeldas: 2, S: 0.03 };
  const r = calcular({ ...datos, Q: 40, fClima: 1.25, longitudCorona: 60, cotaCorona: 102.5 }).resultado;
  assert.equal(r.Qd, 50);
  assert.ok(r.sobrevertido.hay);
  const solo = calcular({ ...datos, Q: r.sobrevertido.Qcajon }).resultado;
  for (const campo of ['qCelda', 'x', 'regimen', 'dc', 'Hc', 'HWi', 'H', 'ho', 'HWo', 'metodoSalida',
    'control', 'HW', 'cotaHW', 'yn', 'ySalida', 'vSalida', 'FrSalida']) {
    assert.equal(r[campo], solo[campo], campo);
  }
});
