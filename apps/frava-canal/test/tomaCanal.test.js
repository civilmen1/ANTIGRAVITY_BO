const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularTomaCanal, REFERENCIA_TOMA_CANAL } = require('../src/calc/tomaCanal');
const { memoriaTomaCanalHtml } = require('../src/draw/memoriaTomaCanal');

const calcular = (datos = {}) => calcularTomaCanal({ ...REFERENCIA_TOMA_CANAL, ...datos });

test('toma de canal a canal: reproduce el ejemplo derivado de la p. 181', () => {
  const r = calcular();
  assert.equal(r.ok, true);
  const esperados = {
    y1: 0.8406, y2: 0.5098, areaRequerida: 0.1869, Dcalc: 0.4878, D: 0.508,
    v: 0.9868, hv: 0.0496, dh: 0.0916, Sme: 0.1645, Sms: 0.0762, B: 0.813, h: 0.2615,
    SLAC: 100.8406, cotaA: 100.5791, cotaB: 100.1681, cotaB2: 100.6761, cotaC: 100.0665,
    SLAL: 100.749, cotaD: 100.1648, cotaE: 100.2392, T2: 1.3196, Lsalida: 1.525,
    LHinds: 0.9797,
  };
  for (const [clave, esperado] of Object.entries(esperados)) {
    const esCota = /^(cota|SLA)/.test(clave);
    const tolerancia = esCota ? 1e-3 : 1e-3 * Math.abs(esperado);
    assert.ok(Math.abs(r[clave] - esperado) <= tolerancia, `${clave}: ${r[clave]} ≈ ${esperado}`);
  }
  assert.equal(r.sumergencias.ec10_9, 0.508);
  assert.equal(r.pulgadas, 20);
  assert.deepEqual(r.avisos, []);
  assert.equal(r.muros[0].altura, r.SLAC - r.cotaC + r.BL1);
  assert.equal(r.muros[1].altura, r.y2 + r.BL2);
  assert.ok(r.muros.every(({ estado }) => estado === 'DERIVADO'));

  const candidato = r.candidatos.find(({ pulgadas }) => pulgadas === 18);
  assert.equal(candidato.cumple, false);
  assert.ok(candidato.v > 1.07 && Math.abs(candidato.v - 1.218) < 0.001218);
});

test('toma de canal a canal: verifica el talud, el aviso de fondo y el límite de diámetro', () => {
  const { principal, lateral } = REFERENCIA_TOMA_CANAL;
  const suave = calcular({ lateral: { ...lateral, S: 0.0005 } });
  assert.equal(suave.ok, true);
  assert.ok(suave.cotaE < suave.cotaD);
  assert.match(suave.avisos.join(), /el fondo del lateral queda bajo la salida del tubo/i);
  const empinada = calcular({ lateral: { ...lateral, S: 0.2 } });
  assert.equal(empinada.ok, false);
  assert.match(empinada.errores.join(), /4H:1V/);
  const excedida = calcular({ principal: { ...principal, Q: 3 }, lateral: { ...lateral, Q: 3 } });
  assert.equal(excedida.ok, false);
  assert.match(excedida.errores.join(), /mayor diámetro/);
});

test('toma de canal a canal: aplica ambos criterios de entrada y documenta la elección', () => {
  const habitual = calcular();
  const alternativa = calcular({ criterioSme: 'ec10_9' });
  assert.equal(alternativa.ok, true);
  assert.equal(habitual.Sme, 1.78 * habitual.hv + 0.0762);
  assert.equal(alternativa.Sme, alternativa.D);
  assert.equal(alternativa.cotaB, alternativa.SLAC - alternativa.Sme - alternativa.D);
  assert.match(memoriaTomaCanalHtml(alternativa), /Sme · ec\. 10\.9[\s\S]+Sme · ec\. 10\.10/);
});

test('toma de canal a canal: la ec. 10.6 se muestra solo para los coeficientes indicados', () => {
  const habitual = calcular();
  assert.equal(habitual.dhEc10_6, (1.5 + 0.028 * habitual.entrada.L / habitual.D ** 1.333) * habitual.hv);
  assert.match(memoriaTomaCanalHtml(habitual), /Ec\. 10\.6/);
  for (const datos of [{ Ke: 0.23 }, { nTubo: 0.013 }]) {
    const r = calcular(datos);
    assert.equal(r.ok, true);
    assert.equal(r.dhEc10_6, null);
    assert.doesNotMatch(memoriaTomaCanalHtml(r), /Ec\. 10\.6/);
  }
});
