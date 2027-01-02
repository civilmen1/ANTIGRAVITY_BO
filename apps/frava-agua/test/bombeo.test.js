const test = require('node:test');
const assert = require('node:assert/strict');
const { apertura } = require('../src/ui/ejemplos');
const { camposBombeo, formularioBombeo } = require('../src/ui/datosBombeo');
const { calcularBombeo, hidraulica, alturaBombas } = require('../src/calc/bombeo');
const { mapasAgua, casoAgua } = require('../src/draw/mapasAgua');
const { vistasAgua } = require('../src/draw/vistasAgua');
const { memoriaBombeoHtml } = require('../src/draw/memoriaBombeo');
const { revisar } = require('../../frava-canal/test/desarrollo');
const { circulares } = require('../../../web/desarrollo');

const ejemplo = apertura('bombeo');
const base = formularioBombeo(ejemplo);
const calcular = cambios => calcularBombeo({ ...base.entrada, ...cambios });

test('Bombeo convierte unidades, propone Qmáx.d y no conserva valores ocultos', () => {
  const d = { ...ejemplo, tipo: 'sumergible', Qmaxd: '', Ds: 'inválido', E: '', material: 'aceroRev' };
  const r = formularioBombeo(d, { Qmaxd: 6.25 });
  assert.ok(r.ok);
  assert.equal(r.Qb, 12.5);
  assert.equal(r.entrada.E, 2.1e10);
  assert.equal(r.entrada.D, .1016);
  assert.equal(r.entrada.holgura, .15);
  assert.equal(r.entrada.e, .0045);
  assert.equal(r.cnps, null);
  for (const k of ['cnpsRequerida', 'Ds', 'Ls', 'cotaBomba', 'E', 'descanso']) assert.ok(!camposBombeo(d).includes(k));
  assert.equal(formularioBombeo(ejemplo, { Qmaxd: 6.25 }).Qb, 10);
});

test('La parábola usa el caudal unitario y la CNPS la succión de mayor caudal', () => {
  const r = calcular({ unidades: 3, habitantes: 20001 });
  assert.equal(r.enMarcha, 2);
  assert.equal(r.instaladas, 4);
  assert.equal(r.grupo, 2 * r.potenciaUnidad.kW);
  for (const [q,H] of r.entrada.curva) assert.equal(alturaBombas(r, 2*q), H);
  assert.ok(r.Qop > r.Qb);
  assert.ok(Math.abs(alturaBombas(r, r.Qop) - r.Hop) < 1e-10);
  assert.equal(r.sCritica.perdida, hidraulica(r, r.Qop).s.perdida);
  assert.equal(calcular({ curva: [[0, 120], [2, 110], [4, 90]] }).Qop, null);
});

test('La protección declarada no corrige la presión en régimen ni oculta la envolvente', () => {
  const r = calcular({ presionTrabajo: 60, proteccion: true });
  assert.ok(r.necesitaProteccion && r.cumpleAriete && !r.cumplePresion && !r.cumple);
  assert.match(memoriaBombeoHtml(r), /Se necesita protección contra ariete/);
});

test('El valor presente excluye diámetros inadmisibles y admite tasa cero', () => {
  const economia = { alternativas: [[.04, 0], [.1016, 60], [.1524, 100]], tarifa: .7, tasa: 0, anios: 10, k1: 1.2 };
  const r = calcular({ economia });
  assert.equal(r.economia.alternativas[0].valida, false);
  assert.notEqual(r.economia.recomendada, 0);
  assert.equal(r.economia.factor, 10);
  assert.equal(calcular({ economia, presionTrabajo: 5 }).economia.recomendada, null);
  assert.deepEqual(circulares(revisar('agua-bombeo-0', memoriaBombeoHtml(r))), []);
});

test('El mapa coincide con Hb y los esquemas y cuentas se generan en ambas configuraciones', () => {
  for (const r of [base, calcular({ metodo: 'dw', temperatura: 7 }),
    calcular({ tipo: 'sumergible', curva: null, almacena: true, descanso: 8 })]) {
    const [m] = mapasAgua('bombeo', casoAgua(r));
    assert.equal(m.valores[m.ys.indexOf(r.Qb)][m.xs.indexOf(r.entrada.D*1000)], r.Hb);
    for (const vista of vistasAgua('bombeo', r)) {
      const salida = vista.generar();
      assert.match(salida.xml ?? salida, /<svg/);
      assert.doesNotMatch(salida.xml ?? salida, /NaN|undefined|Infinity/);
    }
    assert.deepEqual(circulares(revisar('agua-bombeo-0', memoriaBombeoHtml(r))), []);
  }
});
