const test = require('node:test');
const assert = require('node:assert/strict');
const { casos, revisar } = require('../../frava-canal/test/desarrollo');
const { calcular } = require('../src/ui/datos');
const { memorias, casos: ejemplos, casosV2 } = require('../tools/memorias_viga');

const lista = [
  ...casos('viga'), ...casos('viga', 'viga_v2'),
  ...Object.entries(ejemplos).map(([id, datos]) => ({ id, tipo: id.split('-')[1], datos })),
  ...Object.entries(casosV2).map(([id, [tipo, datos]]) => ({ id, tipo, datos })),
].filter(c => c.tipo !== 'alternativas');
lista.push({ id: 'sin raíz con armado indicado', tipo: 'flexion', datos: { b: 300, h: 500, fc: 25, Mu: 900, barras: 4 } });
lista.push({ id: 'transición', tipo: 'flexion', datos: { b: 300, h: 500, fc: 35, Mu: 250, barras: 6, diametro: 25 } });
for (const { id, tipo, datos } of lista) test('Desarrollo · ' + id, () => {
  const { ok, resultado: r } = calcular(tipo, datos);
  if (!ok) return assert.match(id, /mal/);
  const html = memorias[tipo](datos, r);
  // Sin raíz ni barras indicadas no hay resistencia numérica ni armado que desarrollar.
  const pasos = revisar(r.barras === null ? id : 'viga-' + tipo + '-0', html);
  if (tipo === 'flexion') {
    assert.equal(pasos.some(p => p[0] === 'Acero por análisis'), r.AsReq != null);
    assert.equal(pasos.some(p => p[0] === 'Número de barras'), r.barras != null && datos.barras === undefined);
    if (r.barras === null) assert.deepEqual(pasos.map(p => p[0]), ['Canto útil', 'Acero mínimo', 'Longitud de desarrollo']);
    if (id === 'transición') assert.ok(r.phi > 0.65 && r.phi < 0.90);
  } else if (tipo === 'flexionT') {
    assert.equal(pasos.some(p => p[0] === 'Acero por análisis'), r.AsReq != null);
    if (r.barras && r.enAla === false) assert.match(html, /Bloque en el alma/);
    if (r.barras && !datos.barras) assert.match(html, /hallado por búsqueda/);
  } else if (tipo === 'flecha' || tipo === 'flechaT') {
    const inercias = pasos.filter(p => p[0].startsWith('Inercia '));
    assert.equal(inercias.length, 5);
    assert.ok(inercias.every(p => p[4] === '10⁶ mm⁴'));
    for (const p of inercias.slice(0, 2)) assert.match(p[2], /\/10\^6$/);
    for (const nombre of ['Inercia efectiva', 'Flecha inmediata', 'Momento de servicio']) {
      assert.equal(pasos.filter(p => p[0] === nombre).length, 3);
    }
  } else if (tipo === 'cortante') {
    assert.equal(pasos.some(p => p[0] === 'Separación adoptada'), r.s != null);
    assert.equal(pasos.some(p => p[0] === 'Por cálculo'), r.sCalculo != null);
    if (r.Vs > r.VsMax / 2) assert.match(html, /mín\(d\/4; 300\)/);
  }
});

test('El redondeo de As conserva la barra adicional solo cuando hace falta', () => {
  const { areaBarra } = require('../src/calc/seccion');
  const { momentoNominal } = require('../src/calc/flexion');
  const base = { b: 300, h: 500, fc: 25, fy: 420, diametro: 16 };
  for (const exceso of [0.000001, 0.1]) {
    const As = areaBarra(16) * (6 + exceso);
    const Mu = 0.9 * momentoNominal({ ...base, d: 442 }, As).Mn;
    const { entrada, resultado } = calcular('flexion', { ...base, Mu });
    assert.equal(resultado.barras, 7);
    const filas = revisar('viga-flexion-0', memorias.flexion(entrada, resultado));
    const cuenta = filas.find(p => p[0] === 'Número de barras')[2];
    assert.ok(cuenta.includes(String(Number(As.toPrecision(exceso < 0.01 ? 9 : 6)))));
  }
});
