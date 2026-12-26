const test = require('node:test');
const assert = require('node:assert/strict');
const { inicial, calcular } = require('../src/ui/datos');
const { civil3dPavimento } = require('../src/draw/civil3dPavimento');
const { datosPlanoPavimento, planoPavimentoHtml, planoPavimentoDxf } = require('../src/draw/planosPavimento');

const via = { carriles: 2, anchoCarril: 3.5, bombeo: 2, berma: 1 };
const flexible = { tipo: 'flexible', via, ...calcular('flexible', inicial.flexible) };

test('Civil 3D recibe el ancho por carril, el bombeo hacia afuera y los espesores adoptados', () => {
  assert.deepEqual(civil3dPavimento(flexible).trim().split(/\r?\n/), [
    'Parametro,Valor,Unidad', 'Subassembly,LaneSuperelevationAOR,', 'Width,3.5,m', 'Default Slope,-2,%',
    'Pave1 Depth,0.130,m', 'Pave2 Depth,0.000,m', 'Base Depth,0.152,m', 'Subbase Depth,0.102,m',
  ]);
});

test('rígido con k directo sin subbase solo dibuja la losa', () => {
  const { subbase, roca, Mr, LS, ...d } = inicial.rigido;
  const caso = { tipo: 'rigido', via, ...calcular('rigido', { ...d, k: 50 }) };
  assert.equal(caso.ok, true);
  assert.match(civil3dPavimento(caso), /Base Depth,0.000,m\r\nSubbase Depth,0.000,m/);
  assert.deepEqual(datosPlanoPavimento(caso).grupos[1].trazos.filter(t => t.relleno).map(t => t.capa), ['C-ROAD-PAVE']);
  assert.match(planoPavimentoHtml(caso), /k = 50.0 MPa\/m/);
});

test('dos semicalzadas simétricas, con escala normalizada que cambia solo en la sección', () => {
  for (const [carriles, escala] of [[2, 50], [4, 75]]) {
    const caso = { ...flexible, via: { ...via, carriles } };
    const [seccion, detalle] = datosPlanoPavimento(caso).grupos;
    assert.equal(seccion.factor, escala / 1000);
    assert.equal(detalle.factor, .01);
    const [a, b, c] = seccion.trazos.find(t => t.capa === 'C-ROAD-PAVE').puntos;
    assert.equal(a[1], c[1]);
    assert.ok(Math.abs((b[1] - a[1]) / (b[0] - a[0]) - .02) < 1e-9);
    for (const texto of [planoPavimentoHtml(caso), planoPavimentoDxf(caso)]) {
      for (const valor of ['Indicadas', 'Escala 1:' + escala, 'Escala 1:10', 'FRAVA Pavimento v', 'ΔPSI']) {
        assert.ok(texto.includes(valor), valor);
      }
    }
  }
});

test('ambas exportaciones rechazan una vía inválida', () => {
  for (const generar of [civil3dPavimento, planoPavimentoDxf]) {
    assert.throws(() => generar({ ...flexible, via: { ...via, carriles: 1.5 } }), /carriles/);
  }
});

test('La salida para PDF y SVG conserva el contenido anterior al cambio de color DXF', () => {
  const meta = { fecha: '04/12/2026' };
  const html = planoPavimentoHtml(flexible, meta);
  assert.equal(require('node:crypto').createHash('sha256').update(html).digest('hex'),
    '842579d332de7704569d5c584edb1561f5987a8761df07d159acef251b42e90a');
});
