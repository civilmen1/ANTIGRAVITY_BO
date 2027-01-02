const test = require('node:test');
const assert = require('node:assert/strict');
const { revisar } = require('../../frava-canal/test/desarrollo');
const { calcularFlexible } = require('../src/calc/flexible');
const { filaCarpeta, intervalosK } = require('../src/calc/ktheta');
const { PSI_MPA, CM_IN } = require('../src/calc/aashto93');
const { calcular, inicial } = require('../src/ui/datos');
const { vacio, llevarDiseno } = require('../src/ui/datosCostos');
const { memoriaFlexibleHtml } = require('../src/draw/memoriaFlexible');
const { civil3dPavimento } = require('../src/draw/civil3dPavimento');
const { planoPavimentoDxf } = require('../src/draw/planosPavimento');
const { graficasPavimento } = require('../src/draw/graficasPavimento');

const base = { k1: 8000, k2: 0.6, humedad: 'seca' };
const subbase = { ...base, k2: 0.5 };
const ejemplo = { W18: 4e6, R: 90, So: 0.442, pi: 4.2, pt: 1.5, Mr: 5161 / PSI_MPA,
  carpeta: { a: 0.44 }, base, subbase, redondeo: CM_IN / 2, subbaseMin: 6 * CM_IN };
const resolver = cambios => calcularFlexible({ ...ejemplo, ...cambios });

test('DAP-03 p. 79 · ejemplo 2, con la recta deducida y sin límites en la primera fila', () => {
  for (const [mr, theta, psi, espesores] of [[5161, 7.272, 26308, [6, 6, 8]], [9090, 10.478, 32754, [5.5, 6, 6]]]) {
    const { resultado: r, avisos } = resolver({ Mr: mr / PSI_MPA });
    assert.deepEqual(r.iteraciones.map(p => p.fila), [0, 2]);
    assert.ok(r.iteraciones[0].psi > 40000);
    if (mr === 5161) assert.deepEqual(avisos, ['pt = 1.5 corresponde a la condición de falla.']);
    assert.ok(Math.abs(r.materialesCapa[1].theta - theta) < 0.005);
    assert.ok(Math.abs(r.materialesCapa[1].psi - psi) < 7);
    assert.equal(Math.round(r.materialesCapa[2].psi), 17889);
    assert.deepEqual(r.capas.map(c => c.D), espesores.map(x => x * CM_IN));
  }
});

test('Bordes de la carpeta y subbase con carpeta constructiva', () => {
  for (const [plg, fila] of [[1.99, 0], [2, 1], [4, 1], [4.01, 2], [6, 2], [6.01, 3]])
    assert.equal(filaCarpeta(plg * CM_IN), fila);
  const r = resolver({ base: { tratamiento: 'cemento', E: 5000 } }).resultado;
  assert.equal(r.materialesCapa[2].theta, 7.5);
  assert.ok(!('iteraciones' in r));
});

test('Se rechazan datos incompletos, incompatibles y límites finales', () => {
  for (const cambio of [{ k1: 0 }, { k2: -1 }, { humedad: 'otra' }, { E: 150 }, { CBR: 80 },
    { tratamiento: 'asfalto' }, { k1: 1000 }, { k1: 30000 }])
    assert.equal(resolver({ base: { ...base, ...cambio } }).resultado, null);
  for (const k of Object.keys(base))
    assert.equal(calcular('flexible', { ...ejemplo, base: { ...base, [k]: '' } }).ok, false);
  assert.equal(resolver({ carpeta: { ...base, a: 0.44 } }).ok, false);
  assert.equal(resolver({ Mr: 2999 / PSI_MPA }).ok, false);
});

test('Avisos por humedad, Mr y espesor adoptado', () => {
  assert.deepEqual(intervalosK('subbase', 'saturada').k1, [1500, 4000]);
  const b = { k1: 5500, k2: 0.6, humedad: 'seca' };
  const alto = resolver({ base: b, Mr: 18000 / PSI_MPA });
  assert.equal(alto.resultado.materialesCapa[1].theta, resolver({ base: b, Mr: 15000 / PSI_MPA }).resultado.materialesCapa[1].theta);
  assert.match(alto.avisos.join(), /15 000/);
  assert.match(alto.avisos.join(), /k1/);
  assert.match(resolver({ subbase: { ...subbase, k2: 0.65 } }).avisos.join(), /k2/);
  for (const plg of [4, 6, 12, 13]) {
    const c = resolver({ Mr: 9090 / PSI_MPA, subbaseMin: plg * CM_IN });
    assert.equal(c.avisos.some(a => /espesor de la subbase/.test(a)), plg < 6 || plg > 12);
  }
});

test('E y CBR conservan las salidas sin campos ni gráficas k-θ', () => {
  for (const d of [inicial.flexible, { ...ejemplo, base: { CBR: 80 }, subbase: { CBR: 30 } }]) {
    const { resultado: r } = calcular('flexible', d);
    assert.ok(!('iteraciones' in r));
    assert.ok(r.materialesCapa.every(c => !('theta' in c)));
    assert.doesNotMatch(memoriaFlexibleHtml(d, r, {}), /θ/);
  }
});

test('El diseño k-θ alimenta memoria, gráficas, lámina, Civil 3D y costos', () => {
  const caso = { tipo: 'flexible', via: { carriles: 2, anchoCarril: 3.5, bombeo: 2, berma: 1 },
    ...calcular('flexible', { ...ejemplo, base: { ...base, k2: '0,6' } }) };
  const { entrada, resultado: r } = caso;
  const h = memoriaFlexibleHtml(entrada, r, {});
  revisar('pavimento-flexible-1', h);
  assert.match(h, /mínimos cuadrados/);
  assert.equal(h.match(/Iteración \d/g).length, r.iteraciones.length);
  for (const id of ['theta-base', 'theta-subbase'])
    assert.match(graficasPavimento('flexible', entrada, r, null, id)[0].xml, /r="4"/);
  assert.match(planoPavimentoDxf(caso), /ENTITIES/);
  assert.match(civil3dPavimento(caso), /Subbase Depth,0.203,m/);
  assert.ok(llevarDiseno(vacio, 'flexible', entrada, r).alternativas.some(a => a.origen === 'flexible'));
});
