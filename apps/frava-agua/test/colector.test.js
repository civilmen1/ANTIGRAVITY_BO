const assert = require('node:assert/strict');
const test = require('node:test');
const { seccionParcial, manning, pendienteMinima, tension, velocidadCritica } = require('../src/calc/colector');

const cerca = (a, b, tol = 1e-8) => assert.ok(Math.abs(a - b) <= tol, `${a} ≈ ${b}`);

test('pendientes de las Tablas 2.9 y 2.10 en por mil', () => {
  for (const [D, s10, s15] of [[0.10, 7.98, 6.68], [0.20, 3.99, 3.34], [0.40, 1.99, 1.67], [1, 0.80, 0.67]]) {
    cerca(pendienteMinima(D, { relacion: 0.10 }) * 1000, s10, 0.01);
    cerca(pendienteMinima(D) * 1000, s15, 0.01);
    cerca(pendienteMinima(D, { tau: 0.6 }), 0.6 * pendienteMinima(D));
  }
});

test('Manning reproduce el tirante y la tensión de la Tabla 2.11', () => {
  const D = 0.20, S = 0.00334;
  const Qll = 0.312 / 0.013 * D ** (8 / 3) * Math.sqrt(S);
  const r = manning({ D, S, Q: 0.15 * Qll });
  cerca(r.yD, 0.2618, 0.002);
  cerca(r.tau, 1, 0.03);
  cerca(r.RH / D, 0.1525, 0.001);
  cerca(r.Qll, Qll);
  cerca(r.Vll, 0.397 / 0.013 * D ** (2 / 3) * Math.sqrt(S));
  cerca(tension(r.RH, S), r.tau);
  cerca(velocidadCritica(r.RH), 6 * Math.sqrt(9.81 * r.RH));
});

test('Manning usa la rama ascendente y rechaza caudales sobre el máximo', () => {
  const D = 0.2, S = 0.005;
  const llena = manning({ D, S, Q: 0 });
  assert.equal(llena.y, 0);
  const r = manning({ D, S, Q: 1.07 * llena.Qll });
  assert.ok(r.yD < 0.9382);
  assert.throws(() => manning({ D, S, Q: 1.08 * llena.Qll }), /capacidad máxima/);
  const media = seccionParcial(D, D / 2);
  cerca(media.theta, Math.PI);
  cerca(media.A, Math.PI * D ** 2 / 8);
  cerca(media.P, Math.PI * D / 2);
  cerca(media.T, D);
});
