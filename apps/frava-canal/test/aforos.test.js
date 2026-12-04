const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularAforo, resolverCarga, resolverAbertura } = require('../src/calc/aforos');
const { memoriaAforoHtml } = require('../src/draw/memoriaAforo');

function cerca(valor, esperado, tolerancia) {
  assert.ok(Math.abs(valor - esperado) <= tolerancia, `${valor} debe aproximarse a ${esperado}`);
}

const datosCompuerta = { tipo: 'compuerta', a: 0.30, y1: 1.20, b: 1, Cc: 0.61 };

test('Francis aplica la longitud efectiva de la cresta', () => {
  const entrada = { tipo: 'francis', L: 1, h: 0.20 };
  const libre = calcularAforo(entrada);
  assert.equal(libre.ok, true);
  cerca(libre.Q, 0.16457, 1e-4);
  const contraido = calcularAforo({ ...entrada, N: 2 });
  assert.equal(contraido.ok, true);
  cerca(contraido.Le, 0.96, 1e-12);
  cerca(contraido.Q, 0.96 * libre.Q, 1e-12);
  assert.equal(contraido.coeficientes[0].estado, 'VERIFICADO');
});

test('Compuerta calcula velocidad, descarga y tirante contraído', () => {
  const Cv = 0.960 + 0.0979 * (0.30 / 1.20);
  const Cd = 0.61 * Cv / Math.sqrt(1 + (0.61 * 0.30) / 1.20);
  const Q = Cd * 1.0 * 0.30 * Math.sqrt(2 * 9.81 * 1.20);
  const resultado = calcularAforo(datosCompuerta);
  assert.equal(resultado.ok, true);
  cerca(resultado.Cv, Cv, 1e-3);
  cerca(resultado.Cd, Cd, 1e-3);
  cerca(resultado.Q, Q, 1e-3);
  cerca(resultado.y2, 0.61 * 0.30, 1e-12);
});

test('Orificios circular y rectangular usan su área y permiten editar Cd', () => {
  const h = 0.4;
  for (const [dimensiones, area] of [
    [{ forma: 'circular', diametro: 0.2 }, Math.PI * 0.1 ** 2],
    [{ forma: 'rectangular', ancho: 0.5, alto: 0.2, Cd: 0.65 }, 0.1],
  ]) {
    const r = calcularAforo({ tipo: 'orificio', h, ...dimensiones });
    assert.equal(r.ok, true);
    cerca(r.A, area, 1e-12);
    cerca(r.Q, (dimensiones.Cd ?? 0.61) * area * Math.sqrt(2 * 9.81 * h), 1e-12);
  }
});

test('Parshall convierte a SI y aumenta el caudal con la carga y la garganta', () => {
  const entrada = { tipo: 'parshall', W: 0.3048, Ha: 0.30 };
  const Q = 4 * (0.30 / 0.3048) ** 1.522 * 0.0283168;
  const resultado = calcularAforo(entrada);
  assert.equal(resultado.ok, true);
  cerca(resultado.Q, Q, 1e-10);
  assert.ok(calcularAforo({ ...entrada, Ha: 0.35 }).Q > resultado.Q);
  assert.ok(calcularAforo({ ...entrada, W: 0.6096 }).Q > resultado.Q);
});

test('Parshall acepta las gargantas especificadas y avisa al superar su límite', () => {
  for (const [pies, limite] of [
    [0.25, 0.5], [0.5, 0.6], [0.75, 0.6], [1, 0.7], [1.5, 0.7],
    [2, 0.7], [3, 0.7], [4, 0.7], [5, 0.7], [6, 0.7], [7, 0.7], [8, 0.7],
  ]) {
    const entrada = { tipo: 'parshall', W: pies * 0.3048, Ha: 0.30 };
    const libre = calcularAforo({ ...entrada, Hb: limite * 0.30 });
    assert.equal(libre.ok, true);
    assert.deepEqual(libre.avisos, []);
    const sumergido = calcularAforo({ ...entrada, Hb: (limite + 0.01) * 0.30 });
    assert.equal(sumergido.ok, true);
    assert.equal(sumergido.Q, libre.Q);
    assert.deepEqual(sumergido.avisos, ['Flujo sumergido: el caudal libre sobrestima; corregir según USBR']);
  }
});

const datosCarga = [
  [{ tipo: 'orificio', forma: 'rectangular', ancho: 0.5, alto: 0.3 }, 0.40],
  [{ tipo: 'francis', L: 1, N: 2 }, 0.20],
  [{ tipo: 'thomson' }, 0.30],
  [{ tipo: 'parshall', W: 0.3048 }, 0.30],
];

for (const [datos, h] of datosCarga) {
  test(`La carga inversa reproduce el caudal de ${datos.tipo}`, () => {
    const directo = calcularAforo({ ...datos, h });
    assert.equal(directo.ok, true);
    const inverso = resolverCarga({ ...datos, Q: directo.Q });
    assert.equal(inverso.ok, true);
    cerca(inverso.h, h, 1e-6);
    const verificacion = calcularAforo({ ...datos, h: inverso.h });
    cerca(verificacion.Q, directo.Q, 1e-6);
  });
}

test('La abertura inversa reproduce el caudal de la compuerta', () => {
  const { a, ...datos } = datosCompuerta;
  const directo = calcularAforo(datosCompuerta);
  const inverso = resolverAbertura({ ...datos, Q: directo.Q });
  assert.equal(inverso.ok, true);
  cerca(inverso.a, a, 1e-6);
  cerca(calcularAforo({ ...datos, a: inverso.a }).Q, directo.Q, 1e-6);
});

test('Valida las condiciones de las ecuaciones y los caudales inversos alcanzables', () => {
  assert.equal(calcularAforo({ ...datosCompuerta, a: 1.20 }).ok, false);
  assert.equal(calcularAforo({ tipo: 'thomson', h: 0 }).ok, false);
  assert.equal(calcularAforo({ tipo: 'parshall', W: 0.2, Ha: 0.3 }).ok, false);
  const orificio = { tipo: 'orificio', diametro: 0.4 };
  assert.deepEqual(calcularAforo({ ...orificio, h: 0.19 }).errores,
    ['h debe ser mayor que la mitad de la altura del orificio']);
  assert.equal(resolverCarga({ ...orificio, Q: 0.001 }).ok, false);
  assert.equal(resolverCarga({ tipo: 'francis', L: 1, N: 2, Q: 100 }).ok, false);
  assert.equal(resolverAbertura({ ...datosCompuerta, Q: 100 }).ok, false);
});

test('La memoria genera HTML A4 y SVG para todas las estructuras', () => {
  const resultados = datosCarga.map(([datos, h]) => calcularAforo({ ...datos, h }));
  resultados.push(calcularAforo(datosCompuerta), calcularAforo({ tipo: 'orificio', diametro: 0.2, h: 0.3 }));
  for (const r of resultados) {
    assert.equal(r.ok, true);
    const html = memoriaAforoHtml(r, { proyecto: 'Riego <piloto>', fecha: '2026-12-04' });
    assert.doesNotMatch(html, /undefined|NaN|null/);
    assert.match(html, /size:A4/);
    assert.match(html, /<svg/);
    assert.match(html, /m³\/s/);
    assert.match(html, /Riego &lt;piloto&gt;/);
  }
  const sumergido = calcularAforo({ tipo: 'parshall', W: 0.3048, Ha: 0.3, Hb: 0.25 });
  assert.match(memoriaAforoHtml(sumergido), /Flujo sumergido/);
  const inverso = resolverAbertura({ ...datosCompuerta, Q: calcularAforo(datosCompuerta).Q });
  const htmlInverso = memoriaAforoHtml(inverso);
  assert.match(htmlInverso, /Caudal solicitado Q/);
  assert.match(htmlInverso, /Resultados<\/h2>\s*<table><tr><th scope="row">Abertura a/);
});
