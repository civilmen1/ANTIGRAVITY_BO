const test = require('node:test');
const assert = require('node:assert/strict');
const { racional, Cponderado, intensidadIDF, kirpich, pendienteMinimaPluvial, calcularPluvial, ROTULO, NOTA_CLIMA } =
  require('../src/calc/pluvial');
const { memoriaPluvialHtml } = require('../src/draw/memoriaPluvial');
const { curvaIdfSvg, datosLaminaSumidero } = require('../src/draw/esquemasPluvial');
const { calcularSumidero } = require('../src/calc/sumideros');
const { casoPluvial } = require('../tools/casos_agua');

const cerca = (valor, esperado, tolerancia = 1e-9) => assert.ok(Math.abs(valor - esperado) < tolerancia, `${valor} ≈ ${esperado}`);

test('IDF oficiales de La Paz y Santa Cruz y aumento climático', () => {
  const d = { estacion: 'paz-baja', t: 10, f: 2 };
  const paz = 113.362 * 2 ** 0.6655 / 10 ** 0.8371;
  cerca(intensidadIDF(d).i, paz);
  cerca(intensidadIDF({ ...d, factorClimatico: 1.2 }).i, 1.2 * paz);
  cerca(intensidadIDF({ estacion: 'santa-cruz', t: 15, f: 5 }).i, 393.70 * 5 ** 0.3556 / 15 ** 0.7016);
  assert.ok(intensidadIDF({ ...d, t: 5 }).avisos.length);
  assert.ok(intensidadIDF({ ...d, f: 6 }).avisos.length);
  assert.match(curvaIdfSvg({ ...d, factorClimatico: 1.2 }), /Intensidad base/);
});

test('racional en m³/s con los límites de la Tabla 4.1', () => {
  cerca(racional({ C: 0.6, i: 100, A: 2 }).Q, 1 / 3);
  const mediano = racional({ C: 0.6, i: 100, A: 60 });
  assert.match(mediano.avisos[0], /racional modificado/i);
  cerca(mediano.factor, 0.99);
  assert.equal(racional({ C: 0.6, i: 100, A: 600 }).ok, false);
  cerca(Cponderado([{ area: 1, C: 0.3 }, { area: 2, C: 0.6 }]), 0.5);
});

test('Kirpich rural y urbano y pendientes mínimas de la Tabla 4.5', () => {
  const d = { L: 0.8, S: 0.05 };
  const esperado = 3.989 * 0.8 ** 0.77 * 0.05 ** -0.385;
  cerca(kirpich(d), esperado);
  cerca(kirpich({ ...d, urbano: true }), esperado * 0.6);
  for (const [D, S] of [[0.20, 5.98], [0.50, 2.39], [1.00, 1.20]]) {
    cerca(1000 * pendienteMinimaPluvial(D), S, 0.02);
  }
});

test('cuatro cámaras acumulan área, prolongan tc y cumplen hidráulica', () => {
  const r = calcularPluvial(casoPluvial);
  assert.ok(r.ok, r.errores.join('\n'));
  assert.equal(r.camaras.length, 4);
  for (const [i, t] of r.tramos.entries()) {
    cerca(t.A, 0.3 * (i + 1));
    cerca(t.AC, t.A * 0.60);
    cerca(t.tt, t.L / (60 * t.v));
    assert.ok(t.errorViaje <= 0.10);
    assert.ok(t.tau >= 1.5 && t.v <= 5 + 1e-8);
    if (i > 0) {
      assert.ok(t.tc > r.tramos[i - 1].tc);
      assert.ok(t.i < r.tramos[i - 1].i);
    }
  }
  assert.ok(r.camaras.at(-1).tc > r.camaras.at(-2).tc);
});

test('en confluencias se adopta el tiempo mayor y se suma un sanitario mayor al 5 %', () => {
  const r = calcularPluvial({
    ...casoPluvial,
    camaras: `${casoPluvial.camaras}\nE 25 30 100`,
    tramos: `${casoPluvial.tramos}\nT4;E;B;80;V;0,35;0,8;5`,
  });
  assert.ok(r.ok, r.errores.join('\n'));
  const t2 = r.tramos.find((t) => t.id === 'T2');
  const t4 = r.tramos.find((t) => t.id === 'T4');
  cerca(t2.AC, 0.3 * 0.6 * 2 + 0.35 * 0.8);
  assert.ok(t2.tcEntrada >= t4.tcLlegada - 1e-9);
  cerca(t4.Q, t4.Qpluvial * 1000 + 5);
});

test('memoria conserva rótulo, nota de clima, referencia y firmas', () => {
  const r = calcularPluvial({ ...casoPluvial, clima: 'ea20', factorClimatico: 1.2 });
  assert.ok(r.ok, r.errores.join('\n'));
  const html = memoriaPluvialHtml(r);
  for (const texto of [ROTULO, NOTA_CLIMA, 'Environment Agency', 'fragmento']) assert.ok(html.includes(texto));
  assert.doesNotMatch(html, /preliminar/i);
});

test('el colector comercial conserva la pendiente del terreno y el flujo libre', () => {
  const r = calcularPluvial(casoPluvial);
  assert.equal(r.ok, true, r.errores.join(' '));
  assert.ok(r.tramos.every((t) => t.yD <= 0.85 && Math.abs(t.S - 0.02) < 1e-9));
  assert.deepEqual(r.tramos.map((t) => t.D), [0.20, 0.20, 0.25]);
  assert.ok(r.camaras.find((c) => c.id === 'D').profundidad < 1.87);
});

for (const [tipo, entrada] of [['ventana', {}], ['combinado', { I: 0.07 }],
  ['reja', { I: 0.10, puntoBajo: true, tipoBajo: 'reja' }]]) {
  test(`SP-01 ${tipo}: la conexión atraviesa el muro por encima de la losa`, () => {
    const r = calcularSumidero(entrada);
    assert.ok(r.ok);
    const { escala, grupos } = datosLaminaSumidero(r);
    const corte = grupos[3];
    const [losa, , muro] = corte.trazos.filter(({ relleno }) => relleno);
    const piso = Math.max(...losa.puntos.map(([, y]) => y));
    const [caraInterior, caraExterior] = muro.puntos.slice(0, 2).map(([x]) => x);
    const rasante = Math.max(...muro.puntos.map(([, y]) => y));
    const bordes = corte.trazos.filter(({ capa, puntos: [a, b], trazo }) =>
      capa === 'C-CANL-AGUA' && !trazo && a[0] === caraInterior && b[0] > caraExterior);
    assert.equal(bordes.length, 2);
    const [solera, clave] = bordes.map(({ puntos: [[, a], [, b]] }) => {
      assert.equal(a, b);
      assert.ok(a >= piso && a <= rasante);
      return a;
    }).sort((a, b) => a - b);
    cerca(clave, muro.puntos[0][1]);
    cerca(clave - solera, r.entrada.D * 1000 / escala);
    const eje = corte.trazos.find(({ capa, trazo }) => capa === 'C-CANL-AGUA' && trazo?.length === 4);
    for (const [, y] of eje.puntos) cerca(y, (solera + clave) / 2);
    assert.ok(corte.rotulos.some(({ valor }) => valor === 'Eje −0,90 m'));
  });
}
