const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularCanal, geom, tiranteNormal, tiranteCritico, bMaxEficiencia } = require('../src/calc/canal');

test('tirante normal satisface Manning (Q recalculado = Q dado)', () => {
  const d = { Q: 1.5, S: 0.0008, n: 0.014, z: 1, b: 1.0, modo: 'fijo' };
  const y = tiranteNormal(d);
  const { A, R } = geom(d.b, y, d.z);
  const Q = (A * Math.pow(R, 2 / 3) * Math.sqrt(d.S)) / d.n;
  assert.ok(Math.abs(Q - d.Q) < 1e-4, `Q=${Q}`);
});

test('caso rectangular conocido: b=3, n=0.013, S=0.0016, Q=10 -> yn ≈ 1.36 m', () => {
  // Rectangular: A·R^(2/3) = Q n / sqrt(S) = 3.25 ; resolviendo -> y ≈ 1.36 m
  const y = tiranteNormal({ Q: 10, S: 0.0016, n: 0.013, z: 0, b: 3, modo: 'fijo' });
  assert.ok(Math.abs(y - 1.36) < 0.01, `y=${y}`);
});

test('tirante crítico rectangular = (q²/g)^(1/3)', () => {
  const yc = tiranteCritico({ Q: 6, z: 0, b: 2 });
  assert.ok(Math.abs(yc - Math.cbrt(9 / 9.81)) < 1e-5);
});

test('máxima eficiencia: R = y/2', () => {
  const y = 0.8, z = 1;
  const b = bMaxEficiencia(y, z);
  assert.ok(Math.abs(geom(b, y, z).R - y / 2) < 1e-9);
});

test('calcularCanal devuelve geometría, bordo libre y verificaciones', () => {
  const r = calcularCanal({ Q: 0.5, S: 0.001, z: 1, b: 0.6, modo: 'fijo', revestimiento: 'concreto' });
  assert.equal(r.ok, true);
  assert.ok(r.H > r.y && r.BL >= 0.1);
  assert.ok(Math.abs(r.H * 20 - Math.round(r.H * 20)) < 1e-9, 'H redondeado a 5 cm');
  assert.equal(r.verificaciones.length, 3);
  assert.equal(r.regimen, 'Subcrítico');
});

test('modo eficiente redondea b y mantiene Q', () => {
  const r = calcularCanal({ Q: 2, S: 0.0005, z: 1.5, modo: 'eficiente', revestimiento: 'mamposteria' });
  const { A, R } = geom(r.b, r.y, 1.5);
  const Q = (A * Math.pow(R, 2 / 3) * Math.sqrt(0.0005)) / r.entrada.n;
  assert.ok(Math.abs(Q - 2) < 1e-3);
});

test('valida entradas', () => {
  const r = calcularCanal({ Q: 0, S: 0.001, z: 1, b: 1 });
  assert.equal(r.ok, false);
  assert.ok(r.errores.length >= 1);
});

test('criterio práctico de bordo libre da BL menor o igual que USBR en canal pequeño', () => {
  const base = { Q: 0.8, S: 0.001, z: 1, b: 0.6, modo: 'fijo' };
  const u = calcularCanal(base);
  const p = calcularCanal({ ...base, criterioBL: 'practico' });
  assert.ok(p.H <= u.H);
  assert.ok(p.BL >= 0.15);
});

test('canal en tierra ignora el espesor y calcula la excavación sin sobreancho', () => {
  const r = calcularCanal({ Q: 0.5, S: 0.001, z: 1, b: 0.6, revestimiento: 'tierra', espesor: 0.075 });
  assert.equal(r.ok, true);
  assert.equal(r.entrada.espesor, 0);
  assert.equal(r.concretoPorM, 0);
  assert.equal(r.concretoTotal, 0);
  assert.equal(r.excavacionPorM, r.H * (r.b + r.entrada.z * r.H));
  assert.equal(r.excavacionTotal, r.excavacionPorM * r.entrada.longitud);
});

test('canal de concreto conserva los cómputos del caso de referencia', () => {
  const r = calcularCanal({ Q: 0.5, S: 0.001, z: 1, b: 0.6, revestimiento: 'concreto' });
  assert.equal(r.entrada.espesor, 0.075);
  assert.ok(Math.abs(r.concretoPorM - 0.25713203435596427) < 1e-9);
  assert.ok(Math.abs(r.concretoTotal - 25.713203435596427) < 1e-9);
  assert.ok(Math.abs(r.excavacionPorM - 1.961875) < 1e-9);
  assert.ok(Math.abs(r.excavacionTotal - 196.1875) < 1e-9);
});
