const test = require('node:test');
const assert = require('node:assert/strict');
const { casos, revisar } = require('../../frava-canal/test/desarrollo');
const { calcular } = require('../src/ui/datos');
const { memorias } = require('../tools/memorias_viga');

const lista = casos('viga').filter(c => ['flexion', 'cortante'].includes(c.tipo));
lista.push({ id: 'sin raíz con armado indicado', tipo: 'flexion', datos: { b: 300, h: 500, fc: 25, Mu: 900, barras: 4 } });
lista.push({ id: 'transición', tipo: 'flexion', datos: { b: 300, h: 500, fc: 35, Mu: 250, barras: 6, diametro: 25 } });
for (const { id, tipo, datos } of lista) test('Desarrollo · ' + id, () => {
  const { ok, resultado: r } = calcular(tipo, datos);
  if (!ok) return assert.match(id, /-mal/);
  const html = memorias[tipo](datos, r);
  // Sin raíz ni barras indicadas no hay resistencia numérica ni armado que desarrollar.
  const pasos = revisar(r.barras === null ? id : 'viga-' + tipo + '-0', html);
  if (tipo === 'flexion') {
    assert.equal(pasos.some(p => p[0] === 'Acero por análisis'), r.AsReq != null);
    assert.equal(pasos.some(p => p[0] === 'Número de barras'), r.barras != null && datos.barras === undefined);
    if (r.barras === null) assert.deepEqual(pasos.map(p => p[0]), ['Canto útil', 'Acero mínimo', 'Longitud de desarrollo']);
    if (id === 'transición') assert.ok(r.phi > 0.65 && r.phi < 0.90);
  } else {
    assert.equal(pasos.some(p => p[0] === 'Separación adoptada'), r.s != null);
    assert.equal(pasos.some(p => p[0] === 'Por cálculo'), r.sCalculo != null);
    if (r.Vs > r.VsMax / 2) assert.match(html, /mín\(d\/4; 300\)/);
  }
});
