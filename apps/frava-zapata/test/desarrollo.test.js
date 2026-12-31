const test = require('node:test');
const assert = require('node:assert/strict');
const { casos, revisar } = require('../../frava-canal/test/desarrollo');
const { calcularZapata } = require('../src/calc/zapata');
const { dimensionarZapata } = require('../src/calc/dimensionar');
const { memoriaZapataHtml } = require('../src/draw/memoriaZapata');

const ejemplos = Object.entries(require('../tools/memorias_zapata').casos).map(([id, datos]) =>
  ({ id, datos, tipo: id === 'zapata-dimensionada' ? 'dimensionar' : id.split('-')[0] }));
const lista = [...casos('zapata'), ...ejemplos.filter(c => ['zapata', 'dimensionar'].includes(c.tipo))];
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
  const momentos = ['MxD', 'MxL', 'MyD', 'MyL'].some(k => datos[k]);
  assert.equal(pasos.filter(p => / · M[xy]$/.test(p[0])).length, momentos ? 4 : 0);
  assert.doesNotMatch(html, /Coeficiente del bloque|0\.5·db|1·db/);
  assert.match(html, /dx = h·1000 − rec − db\/2/);
  assert.match(html, /d = h·1000 − rec − db</);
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

const { calcularPilote } = require('../src/calc/pilote');
const { calcularCombinada } = require('../src/calc/combinada');
const { calcularCabezal } = require('../src/calc/cabezal');
const { memoriaPiloteHtml } = require('../src/draw/memoriaPilote');
const { memoriaCombinadaHtml } = require('../src/draw/memoriaCombinada');
const { memoriaCabezalHtml } = require('../src/draw/memoriaCabezal');
const herramientas = {
  pilote: [calcularPilote, memoriaPiloteHtml],
  combinada: [calcularCombinada, memoriaCombinadaHtml],
  cabezal: [calcularCabezal, memoriaCabezalHtml],
};
for (const { id, tipo, datos } of [...casos('zapata', 'zapata_v2'), ...casos('zapata', 'pilote'), ...ejemplos.filter(c => c.tipo in herramientas)]) {
  test('Desarrollo · ' + tipo + ' · ' + id, () => {
    const [calcular, memoria] = herramientas[tipo];
    const { ok, resultado, errores } = calcular(datos);
    if (!ok) return assert.ok(errores.length && !resultado);
    const pasos = revisar('zapata-' + tipo + '-0', memoria(datos, resultado));
    if (tipo === 'cabezal' && (resultado.cortanteX.Vu === 0 || resultado.cortanteY.Vu === 0)) {
      assert.ok(pasos.some(p => p[0] === 'Ningún pilote fuera de la sección' && p[3] === '0.00'));
    }
    if (tipo === 'combinada') {
      assert.equal(pasos.filter(p => p[0] === 'Momento crítico').length, 2);
      if (id === 'combinada-lindero') {
        const punzon = pasos.filter(p => p[0] === 'Cortante crítico').at(-1);
        assert.equal(punzon[3], resultado.punzonamiento2.Vu.toFixed(1));
      }
    }
    if (tipo === 'pilote') assert.equal(pasos.filter(p => p[0] === 'Longitud en contacto').length, resultado.capas.length);
  });
}
