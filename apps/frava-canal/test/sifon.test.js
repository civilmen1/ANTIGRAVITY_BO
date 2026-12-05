const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularSifon } = require('../src/calc/sifon');

const EJEMPLO = { Q: 1, b: 1, Z: 1, n: 0.025, S: 0.0005, Z6: 81.30, Z5: 80.80, Z2: 80.10, Z1: 80.60, L: 80 };

function cerca(valor, esperado, tolerancia) {
  assert.ok(Math.abs(valor - esperado) <= tolerancia, `Se esperaba ${esperado} y se obtuvo ${valor}`);
}

test('sifón circular del ejemplo de Villón, p. 153 (referencias derivadas)', () => {
  const r = calcularSifon(EJEMPLO);
  assert.ok(r.ok, r.errores.join(' '));
  const referencia = {
    yn: 0.9282, v1: 0.5587, T: 2.8565, D: 0.8128, v: 1.9273, Le: 2.4669, Li: 1.2192,
    y2: 1.4099, d: 0.90874, y5: 1.3991,
    y6: 0.9247, deltaZ: 0.70,
  };
  for (const [campo, valor] of Object.entries(referencia)) cerca(r[campo], valor, 2e-3);
  // Referencias redondeadas a 2 decimales.
  cerca(r.ahogamientoSalida, 55.15, 0.005);
  cerca(r.ahogamientoEntrada, 53.96, 0.005);
  const perdidas = { hf: 0.48741, hts: 0.00458, hs: 0.05626, hcodos: 0.05143, he: 0.09466, hte: 0.00233, hT: 0.69667 };
  for (const [campo, valor] of Object.entries(perdidas)) cerca(r[campo], valor, valor * 0.01);
  assert.ok(r.hT <= r.deltaZ);
  assert.deepEqual(r.avisos.filter((a) => a.includes('supera 50 %')).length, 2);
  assert.ok(r.avisos.some((a) => a.includes('posible doble conteo')));
  cerca(r.secciones[5].H - r.secciones[0].H, r.hT, 1e-8);
});

test('con barril de 200 m el cálculo advierte que las pérdidas superan el desnivel', () => {
  const r = calcularSifon({ ...EJEMPLO, L: 200 });
  assert.ok(r.ok && r.hT > r.deltaZ);
  assert.ok(r.avisos.some((a) => a.includes('aumentar D o el desnivel')));
});

test('un ahogamiento de entrada inferior al 10 % impide el diseño', () => {
  const r = calcularSifon({ ...EJEMPLO, Z5: 81.24 });
  assert.equal(r.ok, false);
  assert.match(r.errores[0], /ahogamiento a la entrada es inferior a 10 %/);
});

test('el recubrimiento limita la cota del fondo y avisa si el perfil impuesto es somero', () => {
  const e = { ...EJEMPLO, cotaTerreno: 80.3, cotaCauce: 80.0 };
  const r = calcularSifon(e);
  assert.ok(r.ok);
  cerca(r.recubrimiento.cauce, 1.5, 1e-8);
  cerca(r.recubrimiento.fondo, r.recubrimiento.cotaMaxima, 1e-8);
  const somero = calcularSifon({ ...e, fondoBarril: 79.5 });
  assert.ok(somero.ok && somero.avisos.some((a) => a.includes('no cumple el recubrimiento')));
});

test('la rejilla suma una pérdida en el balance y exige ambas áreas', () => {
  const r = calcularSifon({ ...EJEMPLO, An: 0.8, Ag: 1 });
  assert.ok(r.ok && r.hrejilla > 0);
  cerca(r.secciones[5].H - r.secciones[0].H, r.hT, 1e-8);
  assert.equal(calcularSifon({ ...EJEMPLO, An: 0.8 }).ok, false);
});
