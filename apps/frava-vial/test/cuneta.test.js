const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularCuneta } = require('../src/calc/cuneta');

const base = { z1: 4, z2: 25, SL: 0.01, n: 0.016, h: 0.30 };
const lluvia = { C: 0.8, i: 90, anchoTributario: 10, longitud: 500 };

test('HEC-22, ejemplo 5.3 paso 2, ancho de inundación de 6.4 pies', () => {
  const { resultado: r } = calcularCuneta({ ...base, Q: 0.050 });
  assert.ok(Math.abs(r.T / (6.4 * 0.3048) - 1) <= 0.02);
  assert.equal(r.Sx, 1 / 29);
  assert.equal(r.Lmax, null);
  assert.ok(r.cumple);
});

test('método racional con clima y longitud de alivio a capacidad plena', () => {
  const datos = { ...base, ...lluvia, fClima: 1.2 };
  const r = calcularCuneta(datos).resultado;
  // 5000 m² × 0.09 m/h × 0.8 × 1.2 = 432 m³/h = 0.12 m³/s.
  assert.ok(Math.abs(r.Qd - 0.12) < 1e-12);
  const limite = calcularCuneta({ ...datos, longitud: r.Lmax }).resultado;
  assert.ok(Math.abs(limite.y - base.h) < 1e-12);
  assert.ok(Math.abs(limite.Qd - r.Qmax) < 1e-12);
});

test('el desborde no invalida el cálculo', () => {
  const r = calcularCuneta({ ...base, Q: 0.05, h: 0.03 });
  assert.ok(r.ok && !r.resultado.cumple);
  assert.ok(r.resultado.Qd > r.resultado.Qmax);
});

test('el revestimiento aporta Manning y el límite de velocidad', () => {
  const datos = { Q: 0.5, SL: 0.1, z1: 3, z2: 1, h: 0.5 };
  const r = calcularCuneta({ ...datos, revestimiento: 'tierra' });
  assert.equal(r.resultado.V, calcularCuneta({ ...datos, n: 0.025 }).resultado.V);
  assert.match(r.avisos.join(' '), /velocidad.*0.7/);
  assert.match(r.avisos.join(' '), /supercrítico/);
});

test('rechaza taludes, rugosidad, lluvia, clima y caudales inválidos', () => {
  for (const dato of [{ z1: 0 }, { z2: NaN }, { SL: 0 }, { h: -1 }, { n: 0 }, { revestimiento: '__proto__' },
    { C: 1.1 }, { i: Infinity }, { longitud: 0 }, { anchoTributario: -1 }, { Q: '1' }, { Q: 0 }, { fClima: 0.8 }]) {
    const r = calcularCuneta({ ...base, ...lluvia, ...dato });
    assert.ok(!r.ok && r.errores.length);
  }
  assert.equal(calcularCuneta(null).ok, false);
});
