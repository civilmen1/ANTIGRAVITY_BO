const test = require('node:test');
const assert = require('node:assert/strict');
const { tiranteNormal, tiranteCritico, G } = require('../src/calc/canal');
const { propiedades, bMaxEficiencia } = require('../src/calc/secciones');

function compararConManual(actual, esperado) {
  for (const [magnitud, referencia] of Object.entries(esperado)) {
    const valor = actual[magnitud];
    assert.ok(Math.abs(valor - referencia) <= 1e-3 * Math.abs(referencia),
      `${magnitud}: calculado ${valor}, HCanales ${referencia}`);
  }
}

function magnitudes({ Q, seccion, b, z, diametro, p }, y) {
  assert.ok(Number.isFinite(y) && y > 0, `Tirante calculado: ${y}`);
  const { A, P, T } = propiedades(seccion, { b, z, D: diametro, p }, y);
  const V = Q / A;
  return { y, b, A, P, R: A / P, T, V, Fr: V / Math.sqrt(G * A / T), E: y + V ** 2 / (2 * G) };
}

test('HCanales problema 1 (pág. 14): tirante normal trapezoidal', () => {
  const datos = { seccion: 'trapezoidal', Q: 0.5, b: 0.5, z: 1, n: 0.014, S: 0.001 };
  compararConManual(magnitudes(datos, tiranteNormal(datos)), {
    y: 0.5203, A: 0.5309, P: 1.9717, R: 0.2693, T: 1.5406, V: 0.9418, Fr: 0.5123, E: 0.5655,
  });
});

test('HCanales problema 2 (pág. 15): tirante normal rectangular', () => {
  const datos = { seccion: 'rectangular', Q: 2, b: 1.5, n: 0.014, S: 0.0008 };
  compararConManual(magnitudes(datos, tiranteNormal(datos)), {
    y: 1.1241, A: 1.6862, P: 3.7482, R: 0.4499, V: 1.1861, Fr: 0.3572, E: 1.1958,
  });
});

test('HCanales problema 3 (pág. 17): tirante normal parabólico', () => {
  const datos = { seccion: 'parabolica', Q: 2.5, n: 0.025, S: 0.0005, p: 3 ** 2 / (8 * 1.7354) };
  compararConManual(magnitudes(datos, tiranteNormal(datos)), {
    y: 1.7354, A: 3.4708, P: 4.8026, R: 0.7227, V: 0.7203, Fr: 0.2138, E: 1.7618,
  });
});

test('HCanales problema 4 (págs. 18–19): tirante normal circular', () => {
  const datos = { seccion: 'circular', Q: 1.8, diametro: 2, n: 0.014, S: 0.001 };
  compararConManual(magnitudes(datos, tiranteNormal(datos)), {
    y: 0.8830, A: 1.3373, P: 2.9070, R: 0.4600, T: 1.9863, V: 1.3460, Fr: 0.5238, E: 0.9753,
  });
});

test('HCanales problema 5 (pág. 20): máxima eficiencia trapezoidal sin redondear b', () => {
  const datos = { seccion: 'trapezoidal', Q: 3, z: 1, n: 0.014, S: 0.001 };
  const { seccion, Q, z, n, S } = datos;
  const factorManning = Math.sqrt(S) / n;

  // Con b de máxima eficiencia, el caudal de Manning crece con el tirante.
  let inferior = 0;
  let superior = 2;
  while (superior - inferior > 1e-12) {
    const medio = (inferior + superior) / 2;
    const b = bMaxEficiencia(medio, z);
    const { A, P } = propiedades(seccion, { b, z }, medio);
    const caudal = factorManning * A * (A / P) ** (2 / 3);
    if (caudal < Q) inferior = medio;
    else superior = medio;
  }

  const y = (inferior + superior) / 2;
  const actual = magnitudes({ ...datos, b: bMaxEficiencia(y, z) }, y);
  compararConManual(actual, {
    y: 1.0549, b: 0.8739, A: 2.0346, P: 3.8575, R: 0.5274, T: 2.9836, V: 1.4745, Fr: 0.5701, E: 1.1657,
  });
  const caudal = factorManning * actual.A * actual.R ** (2 / 3);
  assert.ok(Math.abs(caudal - Q) < 1e-9, `Manning: Q=${caudal}, esperado ${Q}`);
  assert.ok(Math.abs(actual.R - y / 2) < 1e-9, `R=${actual.R}, y/2=${y / 2}`);
});

test('HCanales problema 6 (pág. 22): tirante crítico trapezoidal', () => {
  const datos = { seccion: 'trapezoidal', Q: 2.5, b: 2, z: 1.5 };
  compararConManual(magnitudes(datos, tiranteCritico(datos)), {
    y: 0.4778, A: 1.2981, P: 3.7228, R: 0.3487, T: 3.4335, V: 1.9258, Fr: 1, E: 0.6669,
  });
});

test('HCanales problema 7 (pág. 23): tirante crítico parabólico', () => {
  const datos = { seccion: 'parabolica', Q: 3, p: 4 ** 2 / (8 * 0.5784) };
  const y = tiranteCritico(datos);
  const actual = magnitudes(datos, y);
  compararConManual(actual, { y: 0.5784, A: 1.5425, V: 1.9450, Fr: 1, E: 0.7712 });

  const X = Math.sqrt(2 * datos.p * y);
  const proporcion = X / datos.p;
  const perimetroExacto = X * Math.sqrt(1 + proporcion ** 2) + datos.p * Math.asinh(proporcion);
  assert.ok(Math.abs(actual.P - perimetroExacto) < 1e-9,
    `P=${actual.P}, perímetro exacto=${perimetroExacto}`);

  // La ecuación 27 del manual aproxima el perímetro cuando y/T ≤ 0.25.
  assert.ok(y / actual.T <= 0.25);
  const perimetroAproximado = actual.T + 8 * y ** 2 / (3 * actual.T);
  compararConManual({ P: perimetroAproximado }, { P: 4.2230 });
});

test('HCanales problema 8 (pág. 24): tirante crítico circular', () => {
  const datos = { seccion: 'circular', Q: 5, diametro: 2.5 };
  compararConManual(magnitudes(datos, tiranteCritico(datos)), {
    y: 1.0033, A: 1.8416, P: 3.4303, R: 0.5369, V: 2.7150, Fr: 1, E: 1.3790,
  });
});
