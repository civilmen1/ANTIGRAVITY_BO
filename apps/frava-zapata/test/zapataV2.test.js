const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularCombinada } = require('../src/calc/combinada');
const { calcularCabezal } = require('../src/calc/cabezal');

const combinada = { L: 6, B: 2, h: 0.8, a1: 1, s: 4, c1x: 0.4, c1y: 0.4, c2x: 0.4, c2y: 0.4,
  PD1: 1000 / 1.4, PD2: 1000 / 1.4, qadm: 500, diametro: 20 };
const cabezal = { nx: 2, ny: 2, sx: 1.2, sy: 1.2, borde: 0.4, dp: 0.4, h: 0.9,
  cx: 0.5, cy: 0.5, PD: 1000, Radm: 600, diametro: 20 };

test('Combinada simétrica, presión uniforme y momentos de ambos signos', () => {
  const { resultado: r, notas } = calcularCombinada(combinada);
  assert.equal(r.LIdeal, 6);
  assert.equal(r.qmin, r.qmax);
  assert.ok(Math.abs(r.longitudinalSuperior.Mu - 500) < 1e-8);
  assert.ok(Math.abs(r.longitudinalInferior.Mu - 320 / 3) < 1e-8);
  assert.equal(r.transversalMinimo, 0.0018 * 1000 * combinada.h * 1000);
  assert.ok(r.longitudinalSuperior.separacion <= 450);
  assert.match(notas.join(' '), /presión lineal/);
});

test('La franja editable conserva el perímetro recortado y el momento', () => {
  const datos = { ...combinada, a1: 0.2, s: 5.6 };
  const a = calcularCombinada(datos).resultado;
  const b = calcularCombinada({ ...datos, franja1: 1.2 }).resultado;
  assert.equal(a.punzonamiento1.borde, true);
  assert.ok(Math.abs(a.transversal1.ancho - (0.4 + a.d / 2000)) < 1e-10);
  assert.deepEqual(a.punzonamiento1, b.punzonamiento1);
  assert.equal(a.transversal1.Mu, b.transversal1.Mu);
  assert.equal(b.transversal1.ancho, 1.2);
  assert.equal(calcularCombinada({ ...datos, franja1: 0.3 }).ok, false);
});

test('Combinada distingue la pérdida de contacto de la presión excesiva', () => {
  const fuera = calcularCombinada({ ...combinada, L: 12 });
  assert.equal(fuera.ok, false);
  assert.match(fuera.errores[0], /alargue/i);
  const alta = calcularCombinada({ ...combinada, qadm: 50 });
  assert.equal(alta.ok, true);
  assert.equal(alta.resultado.cumple, false);
  assert.match(alta.avisos.join(' '), /presión/);
});

test('Cabezal, equilibrio de servicio con momento y peso propio', () => {
  const r = calcularCabezal({ ...cabezal, MxD: 240 }).resultado;
  assert.equal(r.Rmax, (cabezal.PD + r.W) / 4 + 100);
  assert.equal(r.Rmin, (cabezal.PD + r.W) / 4 - 100);
  assert.equal(r.RuMax, 490);
  assert.equal(r.d, 705);
  assert.equal(r.punzonamientoPilote.tipo, 'recortado');
  assert.equal(calcularCabezal({ ...cabezal, borde: 0.8 }).resultado.punzonamientoPilote.tipo, 'interior');
});

test('C.15.5.4, eje del pilote 0,10 m fuera del corte en X aporta el 75 %', () => {
  const r = calcularCabezal({ ...cabezal, h: 0.435 }).resultado;
  assert.equal(r.dX, 250);
  assert.ok(Math.abs(r.cortanteX.Vu - 0.75 * 700) < 1e-9);
  assert.equal(r.cumpleAltura, false);
  assert.equal(r.metodoSeccionalObligatorio, true);
});

test('Una fila, perímetro recto y rechazo del momento sin brazo', () => {
  const fila = { ...cabezal, ny: 1, sy: undefined };
  assert.equal(calcularCabezal(fila).resultado.punzonamientoPilote.bo, 800);
  assert.equal(calcularCabezal({ ...fila, MyD: 50 }).ok, false);
  assert.equal(calcularCabezal({ ...fila, nx: 1 }).ok, false);
});

test('Los avisos de revisión se distinguen de la tracción y la sobrecarga', () => {
  const datos = { ...cabezal, sx: 1, PD: 200 };
  const a = calcularCabezal(datos);
  assert.equal(a.resultado.cumple, true);
  assert.match(a.avisos.join(' '), /perímetro conjunto/);
  assert.match(a.avisos.join(' '), /CR15\.5\.4/);
  const b = calcularCabezal({ ...datos, MxD: 300, Radm: 100 });
  assert.equal(b.resultado.cumple, false);
  assert.match(b.avisos.join(' '), /tracción/);
  assert.match(b.avisos.join(' '), /capacidad admisible/);
  assert.deepEqual(b.avisos, b.resultado.avisos);
});
