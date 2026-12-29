const test = require('node:test');
const assert = require('node:assert/strict');
const { revisar } = require('../../frava-canal/test/desarrollo');
const { calcular, calcularSeccion, inicial, inicialV2 } = require('../src/ui/datos');
const { armadoViga, acerosVigaCsv, cortanteAlma } = require('../src/draw/acerosViga');
const { planoVigaHtml, planoVigaDxf, vistaViga } = require('../src/draw/planosViga');
const { memorias } = require('../tools/memorias_viga');

test('Siete Ø16 en 200 mm conservan la demanda y fallan por cabida', () => {
  const f = calcular('flexion', { ...inicial.flexion, b: 200, Mu: 180 });
  const r = f.resultado;
  assert.deepEqual([r.barras, r.separacionLibre, r.nMaxCapa, r.cumpleCabida, r.cumple], [7, -2, 3, false, false]);
  assert.equal(r.ld, 960);
  assert.match(memorias.flexion(f.entrada, r), /Cabida · C.7.6.1/);
  const a = armadoViga(6, f, calcular('cortante', { ...inicial.cortante, b: 200 }));
  for (const plano of [planoVigaHtml(a), planoVigaDxf(a)]) assert.match(plano, /No cumple C.7.6.1/);
});

test('El empalme se calcula antes de aplicar el mínimo y sin barras se limita la raíz', () => {
  const d = { ...inicial.flexion, h: 900, fc: 70, fy: 280, diametro: 10, diametroPiel: '' };
  const f = calcular('flexion', d);
  assert.ok(!('diametroPiel' in f.entrada));
  // El armado automático queda congestionado. Con dos barras rige el mínimo en ambos empalmes.
  assert.ok(f.resultado.separacionLibre < d.diametro);
  const l0 = 280 * 10 / (1.4 * 8.3);
  assert.deepEqual(f.resultado.detalle, { ld: 300, ldSuperior: 1.3 * l0, ldh: 150,
    empalme: 1.3 * l0, empalmeSuperior: 1.3 * 1.3 * l0, piel: null });
  const dos = calcular('flexion', { ...d, barras: 2 }).resultado;
  assert.equal(dos.detalle.empalmeSuperior, 300);
  const sin = calcular('flexion', { ...d, Mu: 100000, diametro: 32 }).resultado;
  assert.equal(sin.ld, 280 * 32 / (1.7 * 8.3));
  assert.ok(!('detalle' in sin));
});

test('En dos capas la piel parte de dt y su diámetro sólo cambia el dibujo y el peso', () => {
  const datos = { ...inicialV2.flexionT, h: 1100, n1: 4, n2: 2 };
  const base = calcularSeccion('flexionT', datos);
  const f = calcularSeccion('flexionT', { ...datos, diametroPiel: '12' });
  assert.equal(base.entrada.diametroPiel, 10);
  assert.equal(base.resultado.phiMn, f.resultado.phiMn);
  assert.deepEqual(f.resultado.detalle.piel, { zona: 487.5, n: 2, separacion: 243.75 });
  assert.equal(calcularSeccion('flexionT', { ...datos, diametroPiel: '' }).ok, false);
  revisar('viga-flexionT-0', memorias.flexionT(f.entrada, f.resultado));
  const a = armadoViga(8, f, calcular('cortante', cortanteAlma(f, inicial.cortante)));
  assert.match(acerosVigaCsv(a), /Piel,12,4,8.00,28.4/);
  assert.equal((planoVigaDxf(a).match(/AcDbCircle\n 10\n[^\n]+\n 20\n[^\n]+\n 30\n0\n 40\n0.006\n/g) ?? []).length, 4);
  assert.equal(vistaViga(a, 'seccion').match(/<circle /g).length, 10);
  assert.equal(vistaViga(a, 'perfil').match(/stroke="#B52323"/g).length, 4 + a.cantidad);
  assert.equal(vistaViga(a, '3d').match(/stroke="#B52323"/g).length, 10 + a.cantidad);
});

test('Recubrimiento y cabida en servicio sólo generan avisos', () => {
  for (const [tipo, d] of Object.entries({ ...inicial, ...inicialV2 })) {
    const caso = calcular(tipo, { ...d, recubrimiento: 35 });
    assert.ok(caso.ok, tipo);
    assert.match(caso.avisos.join(), /C\.7\.7\.1/);
  }
  for (const [tipo, d] of [['flecha', { ...inicial.flecha, barras: 9 }],
    ['flechaT', { ...inicialV2.flechaT, barras: [6, 0] }]]) {
    const caso = calcular(tipo, { ...d, L: 3 });
    assert.match(caso.avisos.join(), /no caben/);
    assert.equal(caso.resultado.cumple, true);
  }
});
