const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularDiagrama } = require('../src/calc/diagrama');
const { verificarColumna } = require('../src/calc/verificar');
const { despiece, acerosCsv } = require('../src/draw/acerosColumna');
const { datosPlanoColumna, planoColumnaDxf } = require('../src/draw/planosColumna');

const armado = { barrasX: 5, barrasY: 3, diametro: 20 };
const datos = { b: 360, h: 460, Pu: 100, fc: 25, armado };
const obra = { tipo: 'verificar', altura: 3, separacionEstribos: 200, datos };

test('Se admite el mínimo libre y se avisa por separado del traslapo', () => {
  const v = verificarColumna(datos);
  assert.deepEqual(v.resultado.detalle.separacion, { x: 40, y: 150 });
  assert.equal(v.resultado.detalle.grapasY, 0);
  assert.equal(v.resultado.cumple, true);
  assert.match(v.avisos.join(' '), /C\.7\.6\.4/);
  assert.doesNotMatch(v.avisos.join(' '), /C\.7\.6\.3/);
  for (const motor of [verificarColumna, calcularDiagrama]) {
    const r = motor({ ...datos, b: 359, h: 461 });
    assert.equal(r.resultado.cumpleSeparacion, false);
    assert.equal(r.resultado.detalle.grapasY, 1);
    assert.match(r.avisos.join(' '), /C\.7\.6\.3/);
    if (motor === verificarColumna) assert.equal(r.resultado.cumple, false);
    else assert.equal(r.resultado.detalle.empalme, undefined);
  }
});

test('Clase B con tracción solo en Y, barra mayor de 20 y mínimo a compresión', () => {
  const d = { ...datos, b: 500, armado: { ...armado, diametro: 25 } };
  const e = verificarColumna({ ...d, Muy: -150 }).resultado.detalle.empalme;
  assert.equal(e.traccion, true);
  assert.equal(e.longitud, 1.3 * 420 * 25 / (1.7 * 5));
  const centrada = verificarColumna({ ...datos, fy: 280, armado: { ...armado, diametro: 12 } });
  assert.deepEqual(centrada.resultado.detalle.empalme, { traccion: false, longitud: 300 });
});

test('Las grapas alternan con simetría siempre que sea posible', () => {
  for (let n = 3; n <= 20; n++) {
    const b = 120 + 80 * (n - 1);
    const { grapas } = despiece({ ...obra, datos: { ...datos, b, armado: { ...armado, barrasX: n } } });
    const indices = (grapas[0]?.trazos ?? []).map(([a]) => Math.round(a[0] / 0.08 + (n - 1) / 2));
    assert.equal(indices.length, Math.floor((n - 2) / 2));
    const apoyos = [0, ...indices, n - 1];
    assert.ok(apoyos.slice(1).every((j, i) => j - apoyos[i] <= 2 && j > apoyos[i]));
    if (n % 2 || indices.length % 2 === 0) assert.deepEqual(indices, indices.map(j => n - 1 - j).reverse());
  }
});

test('La sección, la vista 3D y la planilla comparten las grapas por nivel', () => {
  const caso = { ...obra, datos: { ...datos, h: 600 } };
  const [corte, , iso] = datosPlanoColumna(caso).grupos;
  assert.equal(corte.trazos.filter(t => t.capa === 'S-CONC-RBAR' && t.contorno).length, 2);
  assert.equal(iso.trazos.filter(t => t.capa === 'S-CONC-RBAR' && t.puntos.length === 3).length, 32);
  assert.match(acerosCsv(caso), /Grapa X,10,16,0\.52.*\nGrapa Y,10,16,0\.28/);
  const dxf = planoColumnaDxf(caso);
  assert.match(dxf, /Primer estribo/);
  assert.match(dxf, /Empalme/);
  assert.equal(dxf.match(/AcDbCircle\n/g).length, 12);
});

test('La cuerda circular usa el radio del acero y el empalme usa el momento compuesto', () => {
  for (const refuerzoTransversal of ['estribos', 'espiral']) {
    const d = { seccion: 'circular', D: 500, Pu: 100, Mux: -90, Muy: 120, refuerzoTransversal,
      armado: { barras: 9, diametro: 20 } };
    const { resultado: r } = verificarColumna(d);
    assert.deepEqual(r.detalle.separacion, { x: 380 * Math.sin(Math.PI / 9) - 20 });
    assert.equal(r.detalle.empalme.traccion, true);
    assert.equal(r.detalle.grapasX + r.detalle.grapasY, 0);
    assert.doesNotMatch(acerosCsv({ ...obra, datos: d }), /Grapa/);
  }
});

test('El recubrimiento insuficiente y el traslapo generan avisos sin invalidar la resistencia', () => {
  const d = { ...datos, fc: 20, fy: 500, armado: { ...armado, recubrimiento: 30 } };
  const v = verificarColumna(d);
  assert.equal(v.resultado.cumple, true);
  assert.equal(v.resultado.detalle.empalme.longitud, (0.13 * 500 - 24) * 20 * (4 / 3));
  for (const cita of ['C.7.7.1', 'C.7.6.4']) assert.ok(v.avisos.some(aviso => aviso.includes(cita)));
});
