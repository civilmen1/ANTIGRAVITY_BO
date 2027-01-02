const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularEmpuje } = require('../src/calc/empujes');
const { calcularVoladizo } = require('../src/calc/voladizo');
const { calcularGravedad } = require('../src/calc/gravedad');
const { calcularGavion } = require('../src/calc/gavion');
const { calcularCirculo, calcularTalud } = require('../src/calc/talud');

const mider = { phi: 32, kh: 0.133, kv: 0.02 };
for (const [fuente, datos, campo, esperado, tolerancia] of [
  ['MAN-4 p16', { phi: 30, beta: 69.435, delta: 30 }, 'KaCoulomb', 0.5088, 0.0001],
  ['MAN-4 p19', { phi: 30, beta: 77.565, delta: 30 }, 'KaCoulomb', 0.4098, 0.0001],
  ['MI-VE p2–3', { phi: 34, i: 25 }, 'KaRankineInclinado', 0.3847, 0.0001],
  ['MI-VE p2–3', { phi: 34, i: 34, delta: 17 }, 'KaCoulomb', 0.7187, 0.0001],
  ['MI-DER p5', mider, 'KaRankine', 0.307, 0.001],
  ['MI-DER p5', mider, 'K0', 0.470, 0.001],
  ['COR-024 p10', { phi: 30, kh: 0.10 }, 'KAE', 0.3966, 0.0001],
  ['MI-DER p8', mider, 'theta', 7.75, 0.03],
  ['MI-DER p8', mider, 'psi', 2.157, 0.002],
  ['MI-DER p8', mider, 'KAE', 0.393, 0.001],
]) {
  test(`${fuente} · ${campo} ≈ ${esperado}`, () => {
    const { resultado } = calcularEmpuje(datos);
    assert.ok(Math.abs(resultado[campo] - esperado) < tolerancia, String(resultado[campo]));
  });
}

const muro = { gamma: 18, phi: 32, mu: 0.55, qadm: 250 };
const vol = { ...muro, H: 5, B: 3.8, puntera: 0.8, espesorCorona: 0.25, espesorBase: 0.45,
  espesorZapata: 0.5, phi: 30, q: 10, kh: 0.1 };
const gra = { ...muro, H: 4, B: 2.4, corona: 0.6 };
const g = 9.80665;
const gav = { ...muro, hiladas: [3, 2, 1.5, 1].map(ancho => ({ ancho, alto: 1 })),
  gammaPiedra: 2.43 * g, gamma: 1.8 * g, phi: 30, q: 3 * g };
const tal = { H: 8, beta: 33.69, gamma: 19, c: 10, phi: 28 };
const cir = { ...tal, xc: 4, yc: 14, R: 15 };

test('MAN-4 p16–24 con altura, brazos y paréntesis corregidos', () => {
  const r = calcularGavion(gav).resultado;
  assert.ok(Math.abs(r.H - 4.187) < 0.001);
  assert.ok(Math.abs(r.W / g - 12.75) < 0.01);
  assert.ok(Math.abs(r.estatico.Mr - 411.28) < 0.01);
  assert.deepEqual(r.juntas.map(j => j.hilada), [2, 3, 4]);
  assert.ok(Math.abs(r.juntas[0].sigmaMax - 86.643) < 0.001);
  assert.ok(Math.abs(r.juntas[0].sigmaAdm / g - 55.05) < 1e-9);
  assert.deepEqual(calcularGavion({ ...gav, kh: 0.1 }).resultado.juntas, r.juntas);
});

test('Voladizo con y sin inercia del relleno', () => {
  const a = calcularVoladizo(vol).resultado;
  const b = calcularVoladizo({ ...vol, inerciaRelleno: false }).resultado;
  assert.deepEqual(a.estatico, b.estatico);
  assert.ok(Math.abs(a.sismo.Hh - b.sismo.Hh - vol.kh * a.Wrelleno) < 1e-9);
  assert.equal(a.sismo.N, b.sismo.N);
});

test('Presión triangular, trapecial y criterios configurables', () => {
  const a = calcularGravedad({ ...gra, B: 1.6 }).resultado;
  assert.equal(a.estatico.sigmaMin, 0);
  assert.equal(a.estatico.cumpleExcentricidad, false);
  assert.equal(calcularGravedad({ ...gra, B: 1.6, excentricidad: 0.25 }).resultado.cumple, true);
  const b = calcularGravedad({ ...gra, kh: 0.1, qadmSismo: 1, fsVuelcoSismo: 10 }).resultado;
  assert.ok(b.estatico.sigmaMin > 0 && b.estatico.cumple);
  assert.equal(b.sismo.cumplePresion, false);
  assert.equal(b.sismo.cumpleVuelco, false);
  assert.equal(b.cumple, false);
});

test('GEO5-Y p41–42, Bishop y Fellenius coinciden con φ = 0', () => {
  const r = calcularCirculo({ ...cir, c: 40, phi: 0 }).resultado;
  assert.ok(Math.abs(r.FS - r.FSfellenius) < 1e-9);
});

test('El círculo crítico se puede recalcular con sismo, poros y profundidad limitada', () => {
  const d = { ...tal, kh: 0.1, ru: 0.2, profundidadMax: 0, fsMinimo: 2, dovelas: 200 };
  const { FS, FSfellenius, cumple, xc, yc, R } = calcularTalud(d).resultado;
  assert.ok(yc > d.H && yc - R >= -1e-9 && FS > 0);
  assert.equal(FSfellenius, null);
  assert.equal(cumple, false);
  assert.deepEqual(calcularCirculo({ ...d, xc, yc, R }).resultado, { FS, FSfellenius, cumple });
});

for (const [calcular, base, cambios] of [
  [calcularEmpuje, { phi: 30 }, [
    { phi: 0 }, { phi: 50 }, { i: -1 }, { i: 35 }, { beta: 20, delta: 20 }, { beta: 0 },
    { kh: 0.1, kv: 1 }, { kh: 0.2, i: 28 }, { beta: 31, delta: 30, kh: 0.1 }, { kh: -1 },
  ]],
  [calcularVoladizo, vol, [
    { B: 1 }, { espesorBase: 0.2 }, { espesorZapata: 5 }, { puntera: -1 }, { gammaHormigon: 0 },
    { gamma: 0 }, { mu: 0 }, { qadm: 0 }, { phi: 50 }, { q: -1 }, { i: 28, kh: 0.2 },
    { inerciaRelleno: 'no' }, { puntoSismo: NaN },
  ]],
  [calcularGravedad, gra, [
    { B: 0.5 }, { B: 0.6 }, { frente: -1 }, { gammaMuro: 0 }, { delta: 33 }, { delta: -1 },
    { H: 0 }, { corona: 0 }, { i: 34 }, { q: -1 }, { fsVuelco: 'dos' },
  ]],
  [calcularGavion, gav, [
    { hiladas: [] }, { hiladas: [null] }, { hiladas: [{ alto: 0, ancho: 1 }] },
    { hiladas: [{ alto: 1, ancho: 0 }] }, { hiladas: [{ alto: 1, ancho: 1, desfase: 1 }] },
    { hiladas: [{ alto: 1, ancho: 1, desfase: -1 }] }, { alfa: 20 }, { alfa: -1 },
    { gammaGavion: 0 }, { porosidad: 1 }, { gammaPiedra: -1 }, { Pu: 0 },
    { hiladas: [{ ancho: 4, alto: 0.5 }] },
    { hiladas: [{ ancho: 2, alto: 1 }, { ancho: 0.2, alto: 2 }] },
  ]],
  [calcularCirculo, cir, [
    { yc: 8 }, { profundidadMax: 0 }, { R: 1 }, { R: 0 }, { xc: NaN }, { xc: 80, kh: 0, R: 7 },
    { H: 0 }, { beta: 4 }, { beta: 90 }, { gamma: 0 }, { c: -1 }, { phi: -1 }, { phi: 50 },
    { c: 0, phi: 0 }, { ru: -1 }, { ru: 1 }, { kh: -1 }, { kh: 0.5 }, { profundidadMax: -1 },
    { dovelas: 9 }, { dovelas: 201 }, { dovelas: 10.5 }, { fsMinimo: 0 },
  ]],
  [calcularTalud, tal, [{ H: 0 }, { H: 1e-9 }]],
]) {
  for (const cambio of cambios) {
    test(`${calcular.name} rechaza ${JSON.stringify(cambio)}`, () => {
      const r = calcular({ ...base, ...cambio });
      assert.equal(r.ok, false);
      assert.equal(r.resultado, null);
      assert.ok(r.errores[0]?.length > 0);
    });
  }
}
