const test = require('node:test');
const assert = require('node:assert/strict');
const { calcular, inicialV2 } = require('../src/ui/datos');
const { armadoTorsion } = require('../src/draw/armadoTorsion');
const { vistasViga } = require('../src/draw/vistasViga');
const { memoriaTorsionHtml } = require('../src/draw/memoriaTorsion');

const caso = cambios => calcular('torsion', { ...inicialV2.torsion, ...cambios });

test('El umbral incluye la igualdad y el ala oculta no interviene', () => {
  const { entrada, resultado: r } = caso({ hf: '' });
  assert.ok(!('hf' in entrada));
  assert.ok(caso({ Tu: r.Tumbral }).resultado.considera);
  assert.equal(caso({ Tu: r.Tumbral - 1e-8 }).resultado.considera, false);
  for (const [hf, usaAla] of [[60, false], [150, true]]) {
    assert.equal(caso({ ladosAla: 2, hf }).resultado.usaAla, usaAla);
  }
});

test('Solo compatibilidad limita el torque y exige redistribuir', () => {
  const equilibrio = caso({ Tu: 40 });
  const c = caso({ Tu: 40, origen: 'compatibilidad' });
  assert.equal(equilibrio.resultado.Td, 40);
  assert.equal(c.resultado.Td, c.resultado.Tmaximo);
  assert.match(c.notas.join(' '), /Redistribuya/);
});

test('La planilla por metro y el tramo de 1.5 m comparten barras y paso', () => {
  const { entrada, resultado: r } = caso({ b: 500, ramas: 4, Tu: 30, Vu: 250, caraTraccion: 'inferior' });
  const a = armadoTorsion(entrada, r);
  assert.equal(a.luz, 1500);
  assert.equal(a.aros.length, 3);
  assert.equal(a.barras.length, r.nTraccion + r.nCompresion + 2 * r.niveles);
  assert.equal(a.barras.filter(t => t.z === a.caras.inferior.z).length, r.nTraccion);
  assert.equal(a.filas.find(f => f[0] === 'Estribo')[2], 1000 / r.s);
  assert.equal(a.filas.find(f => f[0] === 'Rama interior')[2], 2000 / r.s);
  for (let i = 1; i < a.posiciones.length; i++) assert.equal(a.posiciones[i] - a.posiciones[i - 1], r.s);
});

test('Sin torsión ni cortante no hay aros y una viga alta remite al acero de piel', () => {
  const { entrada, resultado: r, notas } = caso({ Tu: 0, Vu: 0, Mu: 0, h: 1000 });
  assert.equal(r.s, null);
  assert.equal(r.phiTn, null);
  assert.equal(armadoTorsion(entrada, r).aros.length, 0);
  assert.match(notas.join(' '), /C.10.6.7/);
  assert.doesNotMatch(memoriaTorsionHtml(entrada, r), /Cuantía mínima · tracción|NaN|undefined|Infinity/);
});

test('Sin raíz de flexión queda el diagnóstico y se omiten las vistas del armado', () => {
  const c = caso({ Mu: 900 });
  assert.equal(armadoTorsion(c.entrada, c.resultado), null);
  assert.ok(vistasViga('torsion', c).every(v => v.mapa));
  assert.match(memoriaTorsionHtml(c.entrada, c.resultado), /Veredicto global · No cumple/);
  assert.match(c.avisos.join(' '), /C.10.2/);
});
