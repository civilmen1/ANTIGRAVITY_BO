const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularLosa } = require('../src/calc/losa');
const { calcularJuntas } = require('../src/calc/juntas');
const { calcularPasadores } = require('../src/calc/pasadores');
const { calcularAmarre } = require('../src/calc/amarre');

const losa = { h: 0.25, k: 27, P: 44.5, a: 0.15 };

test('MAR pp. 45–49, esfuerzos en kPa y deflexiones en mm', () => {
  const { resultado: r, notas } = calcularLosa(losa);
  assert.equal(Math.round(r.esquina.sigma), 1333);
  assert.equal(r.interior.delta.toFixed(3), '0.174');
  assert.equal(Math.round(r.borde.sigma), 1997);
  assert.equal(r.borde.delta.toFixed(3), '0.536');
  assert.equal(r.alabeo, undefined);
  assert.equal(r.fatiga, undefined);
  assert.ok(notas.some(n => n.includes('elementos finitos')));
});

test('Bradbury conserva el signo y no cambia la fatiga de borde', () => {
  const datos = { ...losa, h: 0.2, E: 27, k: 100, P: 40, Sc: 4.5 };
  const { resultado: r } = calcularLosa({ ...datos, L: 4.5, W: 3.6, dTsuperior: -10, dTinferior: -4 });
  assert.ok(Math.abs(r.alabeo.sigmaXInterior + 1020) < 2);
  assert.deepEqual(r.fatiga, calcularLosa(datos).resultado.fatiga);
  assert.equal(calcularLosa({ ...datos, L: 4.5 }).ok, false);
});

test('PCA distingue fatiga ilimitada y las dos ramas finitas', () => {
  const sigma = calcularLosa(losa).resultado.borde.sigma;
  for (const [SR, n] of [[0.44, null], [0.5, 762043], [0.6, 30960]]) {
    const { fatiga } = calcularLosa({ ...losa, Sc: sigma / (1000 * SR) }).resultado;
    assert.equal(fatiga.ilimitada, n === null);
    if (n === null) assert.equal(fatiga.repeticiones, null);
    else assert.ok(Math.abs(fatiga.repeticiones / n - 1) < 0.001);
  }
});

test('juntas incluye los límites de longitud y de abertura y avisa por separado', () => {
  const datos = { h: 0.25, k: 27, dT: 0, epsilon: 0.0005 };
  assert.equal(calcularJuntas({ ...datos, L: 2.5 }).avisos.length, 0);
  assert.equal(calcularJuntas({ ...datos, L: 4.5 }).avisos.length, 1);
  assert.equal(calcularJuntas({ ...datos, L: 4.51 }).avisos.length, 2);
});

test('Friberg reproduce MAR p. 63 con 20 kN en la dovela y conserva la tabla PCA', () => {
  const datos = { ...losa, h: 0.21, Kc: 81.5, fc: 35, diametro: 25.4 };
  const { sumaFactores } = calcularPasadores(datos).resultado;
  const { resultado: r, avisos } = calcularPasadores({ ...datos, P: 40 * sumaFactores });
  assert.equal(r.diametroTabla, 28.6);
  assert.equal(r.admisible, 35);
  assert.equal(r.esfuerzo.toFixed(1), '30.4');
  assert.equal(avisos.length, 0);
  assert.equal(calcularPasadores({ ...datos, P: 60 * sumaFactores }).avisos.length, 1);
});

test('el reparto interior reduce la carga máxima y conserva el 50 % transferido', () => {
  const datos = { ...losa, ancho: 4.25, separacion: 0.5 };
  const borde = calcularPasadores(datos).resultado;
  const centro = calcularPasadores({ ...datos, posicion: 'interior' }).resultado;
  assert.equal(centro.pasadores, 8);
  assert.ok(centro.Pt < borde.Pt);
  assert.ok(Math.abs(centro.Pt * centro.sumaFactores - losa.P / 2) < 1e-10);
});

test('amarre aplica la longitud FHWA o redondea hacia arriba por adherencia', () => {
  const datos = { h: 0.25, W: 3.6 };
  const barra = calcularAmarre(datos).resultado;
  assert.equal(barra.separacion, 1.2);
  assert.equal(barra.longitud, 0.81);
  const otra = calcularAmarre({ ...datos, fy: 420, diametro: 12 }).resultado;
  assert.equal(otra.longitudFHWA, null);
  assert.ok(otra.adherencia <= 2400);
  assert.ok(otra.longitud - otra.longitudAdherencia < 0.05);
});

test('datos inválidos devuelven errores sin resultados parciales', () => {
  for (const salida of [calcularLosa({ ...losa, h: 0.10, k: 300, a: 0.4 }),
    calcularJuntas(null), calcularPasadores({ ...losa, Ed: 0 }),
    calcularAmarre({ h: 0.45, W: 12, diametro: 8 })]) {
    assert.equal(salida.ok, false);
    assert.ok(salida.errores.length);
    assert.equal(salida.resultado, null);
  }
});
