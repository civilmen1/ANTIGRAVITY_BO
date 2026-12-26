const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularFlexion, momentoNominal } = require('../src/calc/flexion');
const { calcularCortante } = require('../src/calc/cortante');
const { calcularFlecha, seccionAgrietada } = require('../src/calc/flecha');

const base = { b: 300, h: 508, fc: 25 };
const servicio = { ...base, L: 6, wD: 5, barras: 4 };

// Ficha §8. Se usan las áreas del ejemplo, incluidas las supuestas para #36 y #32.
test('McCormac 2.10, 2.49 y 2.51, momentos nominales en kN·m', () => {
  const r = momentoNominal({ b: 300, d: 430, fc: 28, fy: 420 }, 1530);
  assert.ok(Math.abs(r.a - 90) < 0.1);
  assert.ok(Math.abs(r.Mn - 247.4) < 0.1);
  const p49 = momentoNominal({ b: 320, d: 600, fc: 28, fy: 350 }, 3 * 1006);
  const p51 = momentoNominal({ b: 400, d: 660, fc: 42, fy: 420 }, 3 * 819);
  assert.ok(Math.abs(p49.Mn - 560.5) < 0.1);
  assert.ok(Math.abs(p51.Mn - 643.8) < 0.1);
});

test('McCormac 2.3, sección agrietada convertida a mm', () => {
  const pulgada = 25.4;
  const { x, Icr } = seccionAgrietada(12 * pulgada, 17 * pulgada, 3 * pulgada ** 2, 9);
  assert.ok(Math.abs(x / pulgada - 6.781) < 0.001);
  assert.ok(Math.abs(Icr / pulgada ** 4 - 4067) < 0.5);
});

test('Control de As mínimo y Vc con d de 450 mm y dispensa de C.10.5.3', () => {
  const r = calcularFlexion({ ...base, Mu: 20 }).resultado;
  assert.equal(r.d, 450);
  assert.equal(r.AsMin, 450);
  assert.equal(r.As, 4 * r.AsReq / 3);
  assert.equal(r.barras, 2);
  assert.ok(r.AsProvisto < r.AsMin && r.cumpleMinimo && r.cumple);
  assert.equal(r.ld, 640);
  assert.equal(r.sMaxFisuracion, 255);
  const corte = calcularCortante({ ...base, Vu: 0 }).resultado;
  assert.ok(Math.abs(corte.Vc - 114.75) < 1e-9);
  assert.ok(Math.abs(corte.phiVc - 86.06) < 0.005);
});

test('Una sección insuficiente admite revisar las barras indicadas', () => {
  const datos = { ...base, Mu: 900 };
  const automatico = calcularFlexion(datos);
  assert.equal(automatico.ok, true);
  assert.deepEqual(automatico.resultado, { d: 450, AsMin: 450, ld: 640,
    AsReq: null, As: null, barras: null, cumple: false });
  const r = calcularFlexion({ ...datos, barras: 4 }).resultado;
  assert.equal(r.AsReq, null);
  assert.equal(r.As, null);
  assert.ok(r.phiMn > 0 && !r.cumpleResistencia && !r.cumple);
});

test('La ductilidad puede gobernar aun con resistencia suficiente', () => {
  const r = calcularFlexion({ ...base, Mu: 100, barras: 6, diametro: 25 }).resultado;
  assert.ok(r.et < 0.004 && r.phi > 0.65 && r.phi < 0.9);
  assert.ok(r.cumpleResistencia && !r.cumpleDuctilidad && !r.cumple);
});

test('La separación de dos barras en una viga ancha excede C.10-4', () => {
  const r = calcularFlexion({ ...base, b: 500, Mu: 20, barras: 2 }).resultado;
  assert.ok(r.separacion > r.sMaxFisuracion && !r.cumpleFisuracion && !r.cumple);
});

test('Los umbrales de cortante incluyen la igualdad y se redondea hacia abajo', () => {
  const phiVc = calcularCortante({ ...base, Vu: 0 }).resultado.phiVc;
  const sin = calcularCortante({ ...base, Vu: phiVc / 2 }).resultado;
  assert.equal(sin.estribos, 'ninguno');
  assert.equal(sin.s, null);
  assert.equal(sin.phiVn, phiVc);
  for (const campo of ['sMinimo', 'sMaximo', 'sCalculo']) assert.ok(!(campo in sin));
  const min = calcularCortante({ ...base, Vu: phiVc }).resultado;
  assert.equal(min.estribos, 'minimo');
  assert.equal(min.sCalculo, null);
  assert.equal(min.s, 220);
  const fuerte = calcularCortante({ ...base, Vu: 330 }).resultado;
  assert.equal(fuerte.estribos, 'calculo');
  assert.equal(fuerte.sMaximo, 112.5);
  assert.equal(fuerte.s, 90);
  assert.ok(fuerte.phiVn >= 330 && fuerte.cumple);
  assert.equal(calcularCortante({ ...base, Vu: 520 }).resultado.cumple, false);
});

test('Para fc de 70 MPa se limita la raíz en Vc y VsMax y fyt a 420 MPa', () => {
  const r = calcularCortante({ ...base, fc: 70, fyt: 500, Vu: 100 }).resultado;
  assert.equal(r.Vc, 0.17 * 8.3 * 300 * 450 / 1000);
  assert.equal(r.VsMax, 0.66 * 8.3 * 300 * 450 / 1000);
  assert.equal(r.sMinimo, r.Av * 420 / (0.062 * Math.sqrt(70) * 300));
});

test('Branson distingue las cargas muerta, sostenida y conjunta', () => {
  const r = calcularFlecha({ ...servicio, wL: 20, fraccionSostenida: 0.5,
    AsCompresion: 270, xi: 1.4, limiteTotal: 480 }).resultado;
  assert.equal(r.IeD, r.Ig);
  assert.ok(r.IeD > r.IeS && r.IeS > r.IeDL && r.IeDL > r.Icr);
  assert.equal(r.lambda, 1.4 / 1.1);
  assert.equal(r.flechaTotal, r.flechaDiferida + r.flechaViva);
  assert.equal(r.limiteTotal, 12.5);
  assert.equal(r.hMinimo, 375);
});

test('EST-016, cortante y límite de flecha viva con luz libre de 4,05 m', () => {
  const r = calcularCortante({ ...base, b: 1000, h: 212, Vu: 0 }).resultado;
  assert.ok(Math.abs(r.phiVc - 98.2) < 0.05);
  const f = calcularFlecha({ ...servicio, L: 4.05 }).resultado;
  assert.equal(f.limiteViva, 11.25);
  assert.equal(f.flechaViva, 0);
  assert.equal(f.flechaTotal, 2 * f.flechaD);
});

for (const [tipo, calcular, datos, rechazos] of [
  ['flexión', calcularFlexion, { ...base, Mu: 100 }, [
    { b: 0 }, { h: 0 }, { recubrimiento: 0 }, { estribo: 0 }, { diametro: 0 },
    { fc: 16 }, { fc: 71 }, { fy: 279 }, { fy: 551 }, { diametro: 9 }, { diametro: 33 },
    { h: 58 }, { b: 116 }, { Mu: 0 }, { barras: 1 }, { barras: 2.5 }, { barras: null },
  ]],
  ['cortante', calcularCortante, { ...base, Vu: 100 }, [
    { Vu: -1 }, { ramas: 1 }, { fyt: 0 }, { Vu: 3000 },
  ]],
  ['flecha', calcularFlecha, servicio, [
    { L: 0 }, { wD: 0 }, { wL: -1 }, { barras: 1 }, { fraccionSostenida: -0.1 },
    { fraccionSostenida: 1.1 }, { xi: 0.9 }, { xi: 2.1 }, { AsCompresion: -1 },
    { limiteViva: 0 }, { limiteTotal: 0 },
  ]],
]) {
  for (const cambio of rechazos) {
    test(tipo + ' rechaza ' + JSON.stringify(cambio), () => {
      const r = calcular({ ...datos, ...cambio });
      assert.equal(r.ok, false);
      assert.equal(r.resultado, null);
      assert.ok(r.errores[0].length > 0);
    });
  }
}
