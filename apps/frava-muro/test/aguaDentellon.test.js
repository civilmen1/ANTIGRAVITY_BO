const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularVoladizo } = require('../src/calc/voladizo');
const { calcular, inicial, completar } = require('../src/ui/datos');
const { mapasMuro } = require('../src/draw/mapasMuro');
const { planoMuroHtml, planoMuroDxf, vistaMuro } = require('../src/draw/planosMuro');
const { casosVoladizo, memorias } = require('../tools/memorias_muro');

const base = inicial.voladizo;
const agua = casosVoladizo['voladizo-agua'];
const diente = casosVoladizo['voladizo-dentellon'];
const ambos = casosVoladizo['voladizo-agua-dentellon'];
const cerca = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, a + ' ≠ ' + b);

test('Los ceros conservan el resultado original y desaparecen de la entrada', () => {
  const d = { ...base, nivelAgua: 0, dentellonAncho: 0, dentellonProfundidad: 0 };
  const seco = calcularVoladizo(d);
  assert.deepEqual(seco, calcularVoladizo(base));
  cerca(seco.resultado.estatico.FSd, 1.7397);
  cerca(seco.resultado.estatico.FSv, 3.8918025);
  cerca(seco.resultado.sismo.sigmaMax, 154.70589070098382);
  assert.deepEqual(calcular('voladizo', { ...d, gammaSat: '', dentellonX: '' }).entrada, base);
  for (const k of ['agua', 'drenado', 'dentellon']) assert.ok(!(k in calcularVoladizo(d).resultado));
});

test('Agua a 2 m, carga efectiva por capas y sismo drenado', () => {
  const r = calcularVoladizo(agua).resultado, seco = calcularVoladizo(base).resultado;
  cerca(r.agua.Ew, 19.62);
  cerca(r.agua.U, 37.278);
  cerca(r.Ea, (81 + 108 + 20.38 + 50) / 3);
  cerca(r.Wrelleno, 2.55 * (18 * 4.5 + 2 * 1.5));
  cerca(r.estatico.Mv, (81 * 3 + 108 + 20.38 * 2 / 3 + 125) / 3 + 19.62 * 2 / 3 + 37.278 * 7.6 / 3);
  assert.deepEqual(r.drenado, seco.estatico);
  assert.deepEqual(r.sismo, seco.sismo);
});

test('Dentellón seco y sumergido, con y sin activo y con fracción sísmica', () => {
  const s = calcularVoladizo(diente).resultado;
  cerca(s.estatico.Pp, 54 * .18);
  cerca(s.sismo.Pp, .67 * 54 * .18);
  cerca(s.estatico.Pad, 21.08);
  const r = calcularVoladizo(ambos).resultado;
  cerca(r.estatico.Pp, 3 * 8.19 * .78);
  cerca(r.estatico.Pad, (84.38 * .6 + 8.19 * .18) / 3);
  cerca(r.drenado.Pp, 42.12);
  const sin = calcularVoladizo({ ...ambos, activoDentellon: false });
  cerca(sin.resultado.estatico.FSd, (.55 * r.estatico.N + 3 * 8.19 * .78) / (r.Ea + 19.62));
  cerca(sin.resultado.estatico.e, r.estatico.e);
  assert.match(sin.avisos.join(' '), /No se suma el empuje activo/);
});

test('La presión drenada gobierna el veredicto y el mapa de uso', () => {
  const c = calcular('voladizo', { ...base, H: 6.8, B: 5.1, puntera: 2.25, espesorZapata: .65,
    gamma: 17, phi: 37.7, q: 0, kh: 0, nivelAgua: 3.35, qadm: 85, fsVuelco: 1.2, fsDeslizamiento: .8, excentricidad: .33 });
  assert.ok(c.resultado.estatico.cumple && !c.resultado.drenado.cumple && !c.resultado.cumple);
  const [uso, , mapa] = mapasMuro('voladizo', c);
  cerca(uso.valores[6][6], c.resultado.drenado.sigmaMax / 85);
  assert.equal(mapa.id, 'agua');
  assert.deepEqual([mapa.ys[0], mapa.ys.at(-1)], [0, 6.8]);
  cerca(mapa.valores[6][6], c.resultado.estatico.FSd);
  assert.deepEqual(mapasMuro('voladizo', calcular('voladizo', base), 'agua'), []);
});

test('Referencias editables y campos ocultos, incompletos o fuera de rango', () => {
  const d = completar('voladizo', { ...ambos, gamma: 19, gammaSat: 21, phi: 31, puntera: .9 });
  assert.deepEqual([d.gammaFundacion, d.gammaSat, d.phiFundacion, d.dentellonX], [19, 21, 31, .9]);
  assert.equal(completar('voladizo', { ...base, nivelAgua: 1, gamma: 19 }).gammaSat, 19);
  assert.ok(!('fraccionPasivoSismo' in d));
  for (const k of ['nivelAgua', 'gammaSat', 'dentellonAncho', 'dentellonProfundidad', 'dentellonX',
    'phiFundacion', 'gammaFundacion', 'coberturaFrente', 'fraccionPasivo', 'fraccionPasivoSismo']) {
    for (const v of ['', '-', ',', '0,']) assert.equal(calcular('voladizo', { ...ambos, kh: .1, [k]: v }).ok, false, k);
  }
  for (const cambio of [{ nivelAgua: 6 }, { gammaSat: 17 }, { dentellonAncho: 0 }, { dentellonX: 3.6 },
    { gammaFundacion: 9 }, { activoDentellon: 1 }, { fraccionPasivo: 2 }]) {
    assert.equal(calcularVoladizo({ ...ambos, ...cambio }).ok, false);
  }
});

test('Memoria, vistas y DXF distinguen agua, estado drenado y dentellón', () => {
  const c = calcular('voladizo', { ...ambos, kh: .1 });
  for (const texto of [memorias.voladizo(c.entrada, c.resultado), planoMuroHtml('voladizo', c), planoMuroDxf('voladizo', c)]) {
    assert.match(texto, /Drenado/);
    assert.match(texto, /Subpresión/);
    assert.match(texto, /El sismo se verifica con el relleno drenado/);
    assert.doesNotMatch(texto, /Se omiten el empuje pasivo|No se modela empuje|Relleno drenado, sin empuje|NaN/);
  }
  assert.match(vistaMuro('voladizo', c, 'presiones'), /Subpresión/);
  assert.match(vistaMuro('voladizo', c, '3d'), /D 0.60/);
  assert.match(vistaMuro('voladizo', c, 'planta'), /stroke-dasharray/);
  assert.match(vistaMuro('voladizo', c, 'perfil'), /hw 2.00/);
  assert.match(planoMuroDxf('voladizo', c), /S-CONC\n100\nAcDbPolyline\n 90\n12\n 70\n1/);
});
