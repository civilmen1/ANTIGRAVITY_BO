const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularAlcantarilla } = require('../src/calc/alcantarilla');
const { bordoLibreUSBR } = require('../src/calc/canal');
const { memoriaAlcantarillaHtml } = require('../src/draw/memoriaAlcantarilla');

// Enunciado p. 167, H supuesto y referencias derivadas de las ecuaciones.
const datos = { Q: 0.5, b: 0.8, zCanal: 1, n: 0.025, S: 0.0005, cotaA: 105.5,
  H: 1, transicion: 'tierra', nTubo: 0.014, So: 0.005, Ke: 0.5, anchoCamino: 6, zCamino: 1.5,
  cobertura: 0.60, longitudTubo: 1 };

test('alcantarilla de Villón p. 167 con H supuesto', () => {
  const r = calcularAlcantarilla(datos);
  assert.equal(r.ok, true);
  const magnitudes = { y: 0.70668, T: 2.21336, D: 0.8382, v: 0.90612, hv: 0.041848,
    LsinRedondear: 6.7317, L: 7, deltaZ: 0.035, hfE: 0.0090505, hT1: 0.071822,
    L1: 2.5146, L2: 3.3528, hT2: 0.071951 };
  for (const [campo, esperado] of Object.entries(magnitudes)) {
    assert.ok(Math.abs(r[campo] - esperado) <= esperado * 0.005, campo);
  }
  const cotas = { NAEA: 106.2067, cotaB: 105.3057, cotaF: 106.7439, cotaE: 106.50,
    cotaC: 105.2707, NASA: 106.1349, cotaD: 105.4282 };
  for (const [campo, esperado] of Object.entries(cotas)) {
    assert.ok(Math.abs(r[campo] - esperado) <= 0.001, campo);
  }
  assert.ok(Math.abs(r.taludTransicion.entrada - 12.94) <= 12.94 * 0.005);
  assert.equal(r.pulgadas, 33);
  assert.ok(r.hT2 > r.hT1);
  assert.match(r.avisos.join(' '), /aumentar D o revisar/);
  assert.equal(r.muros[0].espesor, 0.3);
  assert.deepEqual(r.muros[1].dentellon, { profundidad: 0.6, ancho: 0.4 });
  assert.equal(r.muros[0].altura, r.cotaF - r.cotaB);
  assert.equal(r.muros[1].altura, r.cotaF - r.cotaC);
  assert.match(memoriaAlcantarillaHtml(r), /0\.0828.*0\.083\./);
});

test('tabla 9.1 por material, errata de tierra y exigencia de concreto', () => {
  const concreto = calcularAlcantarilla({ ...datos, transicion: 'concreto' });
  assert.equal(concreto.pulgadas, 27);
  assert.match(concreto.avisos.join(' '), /USBR exige transición de concreto/);
  const hueco = calcularAlcantarilla({ ...datos, Q: 0.113, H: undefined });
  assert.equal(hueco.pulgadas, 18);
  assert.match(hueco.avisos.join(' '), /hueco/);
  assert.match(calcularAlcantarilla({ ...datos, Q: 3 }).errores[0], /tabla 9\.1/);
  assert.match(calcularAlcantarilla({ ...datos, Q: 2.8, transicion: 'concreto' }).errores[0], /tabla 9\.1/);
  const ferrocarril = calcularAlcantarilla({ ...datos, tipoCruce: 'ferrocarril', cobertura: undefined });
  assert.equal(ferrocarril.entrada.cobertura, 0.9);
  assert.match(ferrocarril.avisos.join(' '), /concreto por Ferrocarril/);
});

test('bordo libre USBR, redondeo comercial y errores de perfil', () => {
  const r = calcularAlcantarilla({ ...datos, H: undefined, cobertura: 0.70, longitudTubo: 2.4 });
  assert.equal(r.ok, true);
  assert.equal(r.H, r.y + bordoLibreUSBR(datos.Q, r.y).BL);
  assert.equal(r.L, 3 * 2.4);
  assert.ok(r.L >= r.LsinRedondear && r.L - 2.4 < r.LsinRedondear);
  assert.match(calcularAlcantarilla({ ...datos, So: 0.003 }).errores[0], /0\.005/);
  assert.match(calcularAlcantarilla({ ...datos, H: 2 }).errores[0], /camino queda bajo la corona/);
});
