const test = require('node:test');
const assert = require('node:assert/strict');
const { calcular, inicial } = require('../src/ui/datos');
const { OBRAS } = require('../src/ui/menu');
const { acerosZapataCsv } = require('../src/draw/acerosZapata');
const { datosPlanoZapata, planoZapataDxf, planoZapataHtml } = require('../src/draw/planosZapata');

const acero = v => v.trazos.filter(t => t.capa === 'S-CONC-RBAR' && !t.relleno);
const cerca = (valor, esperado) => assert.ok(Math.abs(valor - esperado) < 1e-9, valor + ' ≠ ' + esperado);

function alturas(corte) {
  const base = corte.trazos.find(t => t.capa === 'S-CONC').puntos[0][1];
  return acero(corte).map(t => (t.puntos[0][1] - base) * corte.factor);
}

test('Combinada con columna de borde, dos caras de acero y franjas acotadas', () => {
  const caso = calcular('combinada', inicial.combinada);
  const [planta, corte] = datosPlanoZapata(caso).grupos;
  const piezas = acero(planta);
  assert.equal(piezas.length, 10 + 15 + 4 + 5 + 4 + 7);
  const inferior = piezas[0], superior = piezas[10], primera = piezas[25];
  assert.equal(inferior.trazo, undefined);
  assert.ok(superior.trazo);
  cerca((primera.puntos[0][0] - planta.trazos[0].puntos[0][0]) * planta.factor, .085);
  const [abajo, arriba] = alturas(corte);
  cerca(abajo, .085);
  cerca(arriba, .615);
  assert.match(planoZapataDxf(caso), /S-CONC-RBAR\n  6\nDASHED/);
  assert.match(planoZapataHtml(caso), /Transversal en el resto: As ≥ 1260 mm²\/m/);
  assert.deepEqual(acerosZapataCsv(caso).trim().split('\n').slice(1), [
    'Longitudinal inferior,20,10,5.85,144.3', 'Longitudinal superior,20,15,5.85,216.4',
    'Transversal columna 1,20,4,2.25,22.2', 'Transversal columna 2,20,5,2.25,27.7',
    'Pasadores C1,16,4,1.28,8.1', 'Pasadores C2,16,7,1.28,14.1', 'Total,,,,432.8',
  ]);
});

test('Cabezal con una sola fila en X, empotramiento editable y capacidad insuficiente', () => {
  const caso = calcular('cabezal', { ...inicial.cabezal, nx: 1, ny: 3, empotramiento: 130, Radm: 100 });
  const [planta, corte] = datosPlanoZapata(caso).grupos;
  const pilotes = planta.trazos.filter(t => t.radio);
  assert.equal(pilotes.length, 3);
  cerca(pilotes[0].radio * planta.factor, .2);
  cerca(alturas(corte)[0], .215);
  assert.equal(planoZapataDxf(caso).match(/\nAcDbCircle\n/g).length, 3);
  const html = planoZapataHtml(caso);
  assert.match(html, /Veredicto global · No cumple/);
  assert.match(html, /Empotramiento del pilote 130 mm/);
  assert.match(acerosZapataCsv(caso), /\nX,20,\d+,0.65,.*\nY,20,\d+,3.05,/);
});

test('Las dos obras ofrecen los cuatro entregables y evitan exportar con flexión insuficiente', () => {
  for (const tipo of ['combinada', 'cabezal']) {
    assert.deepEqual(OBRAS.find(o => o.id === tipo).entregables, ['Memoria', 'Plano', 'DXF', 'Aceros']);
    const caso = calcular(tipo, { ...inicial[tipo], h: tipo === 'combinada' ? .12 : .22 });
    assert.ok(caso.ok);
    for (const generar of [planoZapataHtml, planoZapataDxf, acerosZapataCsv]) {
      assert.throws(() => generar(caso), /flexión/);
    }
  }
});

test('La isométrica conserva todas las familias y cantidades de la planilla', () => {
  for (const tipo of ['verificar', 'combinada', 'cabezal']) {
    const caso = calcular(tipo, inicial[tipo]);
    const [planta, , iso] = datosPlanoZapata(caso).grupos;
    const filas = acerosZapataCsv(caso).trim().split('\n').slice(1, -1);
    const cantidad = filas.reduce((s, fila) => s + Number(fila.split(',')[2]), 0);
    assert.equal(acero(iso).length, cantidad);
    assert.ok(acero(iso).every(t => t.contorno === '#B52323'));
    filas.forEach((_, i) => assert.ok(planta.rotulos.some(t => t.valor === 'P' + (i + 1))));
  }
});
