const test = require('node:test');
const assert = require('node:assert/strict');
const { calcular, inicial } = require('../src/ui/datos');
const { acerosZapataCsv } = require('../src/draw/acerosZapata');
const { datosPlanoZapata, planoZapataHtml, planoZapataDxf } = require('../src/draw/planosZapata');

test('La planta rectangular y el corte mantienen cantidad, orientación y recubrimiento del CSV', () => {
  const caso = calcular('verificar', { ...inicial.verificar, B: 2.5 });
  assert.equal(acerosZapataCsv(caso), [
    'Posicion,Diametro_mm,Cantidad,Longitud_m,Peso_kg',
    'X,16,9,2.35,33.4', 'Y,16,12,1.85,35.0', 'Pasadores,16,4,1.09,6.9', 'Total,,,,75.3', '',
  ].join('\n'));
  const [planta, corte] = datosPlanoZapata(caso).grupos;
  const acero = v => v.trazos.filter(t => t.capa === 'S-CONC-RBAR');
  const barras = acero(planta).filter(t => t.puntos.length === 2);
  assert.equal(acero(planta).length, 25);
  assert.equal(barras.length, 21);
  for (const { puntos: [[x, y], [u, w]] } of barras) {
    assert.ok(Math.abs((u - x + w - y) * planta.factor - (x === u ? 1.85 : 2.35)) < 1e-9);
  }
  assert.equal(barras.filter(t => t.puntos[0][1] === t.puntos[1][1]).length, 9);
  assert.equal(acero(corte).filter(t => t.relleno).length, 12);
  assert.equal(acero(corte).filter(t => !t.relleno).length, 5);
});

test('El dimensionado usa las tres dimensiones adoptadas y las escalas de cada vista', () => {
  const caso = calcular('dimensionar', { ...inicial.dimensionar, relacion: 1.5 });
  const { B, L, h } = caso.resultado;
  const [planta, corte, iso] = datosPlanoZapata(caso).grupos;
  for (const [vista, alto] of [[planta, L], [corte, h]]) {
    const { puntos: [[x, y], , [u, w]] } = vista.trazos.find(t => t.capa === 'S-CONC');
    assert.ok(Math.abs((u - x) * vista.factor - B) < 1e-9);
    assert.ok(Math.abs((w - y) * vista.factor - alto) < 1e-9);
    assert.ok(vista.rotulos.some(t => t.valor === 'Escala 1:' + vista.factor * 1000));
  }
  assert.ok(iso.rotulos.some(t => t.valor === 'Sin escala'));
});

test('El gancho se indica cuando corresponde y el peso total se redondea al final', () => {
  const caso = calcular('verificar', { ...inicial.verificar, diametro: 25, h: .55 });
  assert.match(acerosZapataCsv(caso), /Total,,,,123\.8\n$/);
  for (const generar of [planoZapataHtml, planoZapataDxf]) {
    assert.match(generar(caso), /Ganchos de 90°/);
    const sinGancho = generar(calcular('verificar', inicial.verificar));
    assert.doesNotMatch(sinGancho, /Ganchos de 90°/);
    assert.match(sinGancho, /incluyen su gancho/);
    assert.match(generar(caso), /incluyen su gancho/);
  }
});

test('No se genera armado para una sección insuficiente a flexión', () => {
  const caso = calcular('verificar', { ...inicial.verificar, h: .11 });
  assert.ok(caso.ok);
  for (const generar of [acerosZapataCsv, planoZapataDxf, planoZapataHtml]) {
    assert.throws(() => generar(caso), /flexión/);
  }
});
