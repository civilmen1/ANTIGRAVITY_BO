const test = require('node:test');
const assert = require('node:assert/strict');
const { factorEquivalencia, calcularZr, espesorAdoptado } = require('../src/calc/aashto93');
const { calcularTransito } = require('../src/calc/transito');
const { calcularFlexible } = require('../src/calc/flexible');
const { calcularRigido } = require('../src/calc/rigido');

const MPa = psi => psi / 145.0377377;
const cerca = (valor, esperado, tol) => assert.ok(Math.abs(valor - esperado) <= tol,
  `${valor} difiere de ${esperado} en más de ${tol}`);

const flexible = { pavimento: 'flexible', SN: 3, pt: 2.5 };
const b3 = {
  W18: 4000000, R: 90, So: 0.442, pt: 1.5, CBR: 3, redondeo: 1.27,
  carpeta: { E: MPa(435000) }, base: { E: MPa(28000), a: 0.13 }, subbase: { E: MPa(15000), a: 0.11 },
};
const b5 = {
  W18: 5970149, R: 90, So: 0.342, pt: 1.5, Sc: MPa(650), Ec: MPa(4000000), J: 3.2,
  Mr: MPa(5161), subbase: { espesor: 15.24, E: MPa(15000) }, roca: 1.5, LS: 1,
};

test('FAC-F pp. 4–6 y FAC-R p. 1, cargas convertidas de kips a toneladas', () => {
  const rigido = { pavimento: 'rigido', D: 8 * 2.54, pt: 2 };
  for (const [datos, eje, kips, esperado] of [
    [flexible, 'sencillo', 22, 2.17], [flexible, 'tandem', 36, 1.38],
    [flexible, 'tridem', 54, 1.66], [rigido, 'sencillo', 22, 2.35],
  ]) {
    const { LEF } = factorEquivalencia({ ...datos, eje, cargaT: kips * 0.45359237 }).resultado;
    cerca(LEF, esperado, 0.005);
  }
});

test('Zr reproduce DAP-03 p. 53 y conserva precisión en la cola', () => {
  for (const [R, z] of [[80, -0.8416], [90, -1.2816], [99.9, -3.0902]]) {
    cerca(calcularZr(R), z, 0.00005);
  }
  assert.equal(calcularZr(50), 0);
  cerca(calcularZr(90), -1.2815515655446004, 1e-9);
  cerca(calcularZr(99.999), -4.264890793923, 1e-9);
});

test('Tránsito con eje estándar, tasas cero y compuesta y distribuciones editables', () => {
  const eje = { tipo: 'sencillo', cargaT: 18 * 0.45359237 };
  const datos = { ...flexible, anios: 2, vehiculos: [
    { nombre: 'A', tmda: 10, ejes: [eje] }, { nombre: 'B', tmda: 5, ejes: [eje, eje] },
  ] };
  const { resultado, notas } = calcularTransito(datos);
  assert.equal(resultado.G, 2);
  assert.equal(resultado.W18, 7300);
  assert.deepEqual(resultado.filas[1], { nombre: 'B', factorVehiculo: 2, W18: 3650 });
  assert.equal(notas.length, 2);
  const compuesto = calcularTransito({ ...datos, crecimiento: 0.05, DS: 0.6, DL: 0.8 }).resultado;
  cerca(compuesto.G, 2.05, 1e-12);
  cerca(compuesto.W18, 20 * 365 * 2.05 * 0.6 * 0.8, 1e-9);
});

test('B1, GUAY p. 1, números estructurales sobre base y subrasante', () => {
  const r = calcularFlexible({
    W18: 2139916, R: 80, So: 0.49, pt: 2.5, Mr: MPa(18641), carpeta: { a: 0.42 },
    base: { E: MPa(37050), a: 0.12, m: 1.1 }, subbase: { E: MPa(37050), a: 0.11, m: 1.1 },
  }).resultado;
  cerca(r.SN1, 2, 0.005);
  cerca(r.SN3, 2.610, 0.005);
  assert.equal(r.capas[1].Dreq, 0);
  assert.equal(r.capas[1].D, 15.24);
});

test('B3, DAP-03 pp. 74–77, mínimos y aportes de las tres capas', () => {
  const { resultado: r, avisos } = calcularFlexible(b3);
  cerca(r.SN1, 2.524, 0.002);
  cerca(r.SN2, 3.114, 0.002);
  cerca(r.SN3, 4.545, 0.002);
  cerca(r.Mr, MPa(4500), 1e-10);
  assert.deepEqual(r.capas.map(c => c.D), [6, 6, 10.5].map(x => x * 2.54));
  cerca(r.SNtotal, 4.575, 1e-10);
  assert.equal(r.cumple, true);
  assert.match(avisos.join(), /condición de falla/);
  assert.equal(espesorAdoptado(6 + 1e-10, 0.5), 6);
  assert.equal(espesorAdoptado(6 + 1e-8, 0.5), 6.5);
});

test('B5, DAP-04 pp. 42–43, roca, pérdida de soporte y losa', () => {
  const r = calcularRigido(b5).resultado;
  cerca(r.kInf / 0.2714471, 262, 1);
  cerca(r.kRf / 0.2714471, 329, 1);
  cerca(r.k / 0.2714471, 109, 1);
  cerca(r.Dreq / 2.54, 8.81, 0.02);
  assert.equal(r.D, 9 * 2.54);
});

test('El k directo es final y la roca a 120 pulgadas ya no corrige el apoyo', () => {
  const directo = calcularRigido({ ...b5, k: 50, LS: 3 }).resultado;
  assert.equal(directo.k, 50);
  assert.equal(directo.kInf, null);
  assert.equal(directo.kRf, null);
  const sinBase = calcularRigido({ ...b5, subbase: null, roca: 3.048, LS: 0 }).resultado;
  assert.equal(sinBase.kRf, null);
  cerca(sinBase.k, 5161 / 19.4 * 0.2714471, 1e-10);
});

test('Los avisos de correlaciones y So permiten revisar el diseño', () => {
  const f = calcularFlexible({ ...b3, So: 0.6, base: { CBR: 200 }, subbase: { CBR: 150 } });
  assert.equal(f.ok, false);
  assert.match(f.errores.join(), /40 ksi/);
  for (const patron of [/So/, /15–30 ksi/, /10–20 ksi/]) assert.match(f.avisos.join(), patron);
  const r = calcularRigido({ ...b5, So: 0.5, subbase: { E: 200, espesor: 20 } });
  assert.equal(r.ok, true);
  assert.match(r.avisos.join(), /ESB\/Mr/);
  assert.match(r.avisos.join(), /So/);
});

test('Las entradas inválidas identifican el problema en español', () => {
  for (const [salida, patron] of [
    [calcularFlexible({ ...b3, R: 49 }), /R debe estar/],
    [calcularFlexible({ ...b3, CBR: 10 }), /ingresa Mr/],
    [calcularRigido({ ...b5, LS: 1.5 }), /LS debe ser/],
    [calcularRigido({ ...b5, pt: 4.5 }), /menor que pi/],
    [calcularFlexible({ ...b3, pt: 1.49 }), /pt debe/],
    [factorEquivalencia({ ...flexible, eje: 'otro', cargaT: 4 }), /eje debe/],
    [factorEquivalencia({ ...flexible, eje: 'tandem', cargaT: 4, pt: 1.5 }), /mayor que/],
    [calcularTransito({ ...flexible, anios: 10, vehiculos: [null] }), /al menos un eje/],
  ]) {
    assert.equal(salida.ok, false);
    assert.equal(salida.resultado, null);
    assert.match(salida.errores.join(), patron);
  }
});

test('DAP-03 pp. 60–73 · correlaciones, límites y carpeta constructiva', () => {
  const base = { tratamiento: 'cemento', E: 4750 };
  const datos = { ...b3, base, carpeta: { a: 0.42, espesor: 10.32 } };
  const r = calcularFlexible(datos).resultado;
  cerca(r.capas[1].a, 0.184, 0.001);
  assert.equal(r.SN1, null);
  assert.equal(r.capas[0].Dreq, 10.32);
  assert.equal(r.capas[0].D, 10.32);
  assert.equal(r.capas[1].m, 1);
  for (const cambios of [{ m: 0.9 }, { CBR: 60 }, { E: 2500 }, { tratamiento: 'otro' }])
    assert.equal(calcularFlexible({ ...datos, base: { ...base, ...cambios } }).ok, false);
  const ensayo = calcularFlexible({ ...datos, base: { ...base, a: 0.09 } });
  assert.equal(ensayo.resultado.capas[1].a, 0.09);
  assert.match(ensayo.avisos.join(), /0.1–0.28/);
  const mezcla = calcularFlexible({ ...b3, carpeta: { estabilidad: 12 }, base: { tratamiento: 'asfalto', estabilidad: 8 } });
  assert.equal(mezcla.resultado.capas[0].a, 0.44);
  assert.equal(mezcla.resultado.capas[1].a, 0.30);
  assert.match(calcularFlexible({ ...b3, carpeta: { E: 500 } }).errores.join(), /ensayo/);
});

test('DAP-03 p. 57 · la época húmeda aumenta el SN frente al promedio aritmético', () => {
  const { CBR, ...d } = b3;
  const estaciones = [{ meses: 4, Mr: MPa(3000) }, { meses: 8, Mr: MPa(9000) }];
  const datos = { ...d, pt: 2.5, So: 0.44 };
  const r = calcularFlexible({ ...datos, estaciones }).resultado;
  cerca(r.SN3, 5.13, 0.01);
  cerca(calcularFlexible({ ...datos, Mr: MPa(7000) }).resultado.SN3, 4.42, 0.01);
  assert.equal(calcularFlexible({ ...b3, estaciones }).ok, false);
  assert.equal(calcularFlexible({ ...d, estaciones: [{ meses: 11.5, Mr: 50 }] }).ok, false);
});

test('DAP-04 pp. 22–32 · rotura promedio y reacción estacional con roca y LS', () => {
  const { Mr, Sc, ...d } = b5;
  for (const [IQI, esperado] of [[1.10, 4.79], [1.24, 4.91]]) {
    const r = calcularRigido({ ...d, MR: 4.2, CV: 15, IQI, estaciones: [{ meses: 12, Mr }] }).resultado;
    cerca(r.Sc, esperado, 0.006);
    cerca(r.k, calcularRigido(b5).resultado.k, 1e-8);
    cerca(r.kEfectivo, r.estaciones[0].kRf, 1e-8);
    assert.equal(r.kInf, null);
    assert.equal(r.kRf, null);
  }
  const k = (E, tipo) => calcularRigido({ ...b5, subbase: { E, tipo, espesor: 15 } }).resultado.k;
  assert.equal(k(5000), k(4 * Mr));
  assert.ok(k(5000, 'tratada') > k(5000));
});

test('DAP-03 p. 75 · el 50 % del agua drena en 0.75 días', () => {
  const { calcularDrenaje } = require('../src/calc/drenaje');
  const d = { porosidad: 0.15, permeabilidad: 20, bombeo: 2, pendiente: 4, ancho: 4 };
  const r = calcularDrenaje(d).resultado;
  cerca(r.iR, 4.47, 0.005);
  cerca(r.LR, 8.94, 0.005);
  cerca(r.T50, 0.75, 1e-10);
  assert.equal(r.calidad, 'Buena');
  assert.ok(calcularDrenaje({ ...d, porosidad: 0.16 }).avisos.length);
  assert.equal(calcularDrenaje({ ...d, bombeo: 0 }).ok, false);
});
