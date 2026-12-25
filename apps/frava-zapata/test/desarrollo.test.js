const test = require('node:test');
const assert = require('node:assert/strict');
const { casos, revisar } = require('../../frava-canal/test/desarrollo');
const { calcularZapata } = require('../src/calc/zapata');
const { dimensionarZapata } = require('../src/calc/dimensionar');
const { memoriaZapataHtml } = require('../src/draw/memoriaZapata');

const lista = casos('zapata');
const base = lista.find(c => c.id === 'zap-base').datos;
lista.push(
  { id: 'despegue Y', tipo: 'zapata', datos: { ...base, L: 2.2, PD: 150, PL: 50, MyD: -110, MyL: -40 } },
  { id: 'combinaciones distintas', tipo: 'zapata', datos: { ...base, PD: 150, PL: 50, MxD: 65, MxL: -35 } },
  { id: 'perímetro exterior', tipo: 'zapata', datos: { ...base, B: 0.7 } },
  { id: 'sin raíz', tipo: 'zapata', datos: { ...base, h: 0.15, PD: 5000, Df: 1 } });
for (const { id, tipo, datos } of lista) test('Desarrollo · ' + id, () => {
  const dimensionar = tipo === 'dimensionar';
  const { ok, resultado: r } = (dimensionar ? dimensionarZapata : calcularZapata)(datos);
  if (!ok) return assert.match(id, /-mal/);
  const html = memoriaZapataHtml(datos, r);
  const pasos = revisar(dimensionar ? 'zapata-dimensionar-0' : 'zapata-verificar-0', html);
  if (!r.contactoTotal) assert.match(html, r.ex ? /B\/2 − ex/ : /L\/2 − ey/);
  if (id === 'combinaciones distintas') {
    assert.ok(r.contactoTotal);
    assert.equal(r.combinacion, '1.4D');
    assert.equal(r.Pu, 260);
    assert.match(html, /qu = 2·P/);
  }
  assert.equal(pasos.filter(p => p[0] === 'Acero requerido').length,
    [r.flexionX, r.flexionY].filter(f => f.AsReq != null).length);
});
