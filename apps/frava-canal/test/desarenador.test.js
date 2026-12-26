const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularDesarenador } = require('../src/calc/desarenador');
const { G, bordoLibreUSBR } = require('../src/calc/canal');
const { memoriaDesarenadorHtml } = require('../src/draw/memoriaDesarenador');

const ejemplo = { Q: 1, d: 0.5, h: 1.5, C: 2, rhoS: 2.43, llegada: { b: 1.1, z: 0.5, n: 0.025, S: 0.002 } };
const cerca = (real, esperado) => assert.ok(Math.abs(real / esperado - 1) <= 0.005, `${real} ≈ ${esperado}`);

test('Villón §6.6, referencia derivada con caída de Arkhangelski aislada', () => {
  const r = calcularDesarenador(ejemplo, { caida: 'arkhangelski' });
  assert.ok(r.ok, r.errores.join(' '));
  assert.equal(r.a, 44);
  for (const [real, esperado] of [
    [r.v, 0.3111], [r.w, 0.054], [r.longitudes.simple, 8.64], [r.b, 2.143], [r.t, 27.78], [r.V, 27.78],
    [r.caidas.owens, 0.0342], [r.caidas.scottiFoglieni, 0.0891], [r.alfaBestelli, 0.1078],
    [r.longitudes.levin, 22.80], [r.longitudes.eghiazaroff, 23.34], [r.K, 1.528], [r.longitudes.K, 13.20],
    [r.vertedero.Lv, 4], [r.vertedero.alfa, 69.50], [r.vertedero.R, 3.298],
    [r.vertedero.L1, 3.089], [r.vertedero.Lmedia, 3.544],
  ]) cerca(real, esperado);
  assert.equal(r.adoptado, 'eghiazaroff');
  assert.equal(r.L, 23.4);
  assert.ok(r.volumenSuficiente);
});

test('promedia las caídas, redondea la compuerta y verifica el muro', () => {
  const r = calcularDesarenador({ ...ejemplo, metodo: 'simple' });
  assert.ok(r.ok);
  cerca(r.w, (0.054 + 0.0342265394 + 0.0891205831) / 3);
  cerca(r.Lt, (r.b - r.T2) / (2 * Math.tan(Math.PI / 8)));
  cerca(r.LT, r.Lt + r.L + r.vertedero.Lmedia);
  cerca(r.H, r.h + (r.LT - r.Lt) * 0.02);
  cerca(r.hc, r.H - 0.25);
  cerca(r.Qlavado, r.Q + r.V / 600);
  cerca(r.Qlavado, 0.6 * r.ladoNecesario ** 2 * Math.sqrt(2 * G * (r.H - r.ladoNecesario / 2)));
  assert.equal(r.l, Math.ceil(r.ladoNecesario * 20) / 20);
  assert.ok(r.volumenSuficiente);
  assert.equal(r.alturaMuro, r.H + bordoLibreUSBR(r.Q, r.H).BL);
  assert.match(memoriaDesarenadorHtml(r), /F-6\.8/);
  assert.match(memoriaDesarenadorHtml(r), /α limitado a 90° según F-6\.9\. Con C &lt; 90 el método no sirve/);
});

test('interpolación de Arkhangelski y promedio sin Owens para cuarzo fuera de sus intervalos', () => {
  const r = calcularDesarenador({ ...ejemplo, d: 0.75 });
  assert.ok(r.ok);
  cerca(r.caidas.arkhangelski, 0.07695);
  assert.equal(r.caidas.owens, null);
  cerca(r.w, (r.caidas.arkhangelski + r.caidas.scottiFoglieni) / 2);
});

test('rechaza turbulencia excesiva, diámetro fuera de tabla y arco sin solución física', () => {
  for (const [cambios, mensaje] of [[{ v: 0.8 }, /w ≤ w′/], [{ d: 5.01 }, /fuera de la tabla/],
    [{ v: 0.2 }, /α limitado a 90° según F-6\.9\. Con C < 90 el método no sirve/]]) {
    const r = calcularDesarenador({ ...ejemplo, ...cambios });
    assert.equal(r.ok, false);
    assert.match(r.errores[0], mensaje);
  }
});
