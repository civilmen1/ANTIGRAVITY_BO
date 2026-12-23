const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularPiso } = require('../src/calc/piso');
const { inicial, calcular } = require('../src/ui/datos');
const { casos, memorias } = require('../tools/memorias_pavimento');
const { filasCargas, importarCargas, csvCargas } = require('../src/draw/cargasPiso');
const { filasTexto } = require('../../frava-agua/src/calc/tablaPuntos');
const { escribirXlsx, leerXlsx } = require('../../frava-agua/src/calc/xlsx');

const base = inicial.piso;
test('Piso · a 2h se une el par solo para flexión y se verifica cada placa', () => {
  const par = { ...base.cargas[0], x: 360 };
  const { resultado, avisos } = calcularPiso({ ...base, cargas: [par, { ...par, apoyos: 1 }] });
  const [doble, simple] = resultado.cargas;
  assert.equal(doble.solicitacion, 168);
  assert.ok(doble.radio > simple.radio);
  assert.deepEqual(doble.punzonamiento, simple.punzonamiento);
  assert.ok(avisos.some(a => a.includes('2h')));
  assert.equal(calcular('piso', { ...base, fR1: '' }).resultado, null);
});

test('Piso · búsqueda sin solución y espesores incompatibles con cuatro apoyos', () => {
  const { entrada, resultado } = calcular('piso', { ...base, modo: 'dimensionar',
    cargas: [{ tipo: 'puntual', apoyos: 4, x: 400, y: 800, valor: 5000 }] });
  assert.equal(resultado.h, null);
  assert.equal(resultado.curva.length, 26);
  assert.ok(resultado.curva[4].relacion > 1);
  assert.equal(resultado.curva[5].relacion, null);
  assert.match(memorias.piso(entrada, resultado), /Sin solución/);
});

test('Piso · planillas de cargas en Excel, CSV y texto pegado', () => {
  for (const [id, { cargas }] of Object.entries(casos)) {
    if (!id.startsWith('piso-')) continue;
    assert.deepEqual(importarCargas(filasTexto(csvCargas(cargas))), cargas);
    const libro = escribirXlsx([{ nombre: 'CARGAS', filas: filasCargas(cargas) }]);
    assert.deepEqual(importarCargas(leerXlsx(libro, 'CARGAS').filas), cargas);
  }
  assert.deepEqual(importarCargas(filasTexto('Muro\tLineal\t12,5\tOtra\tBorde')),
    [{ nombre: 'Muro', tipo: 'lineal', valor: 12.5, clase: 'otra', ubicacion: 'borde' }]);
  assert.throws(() => importarCargas([['Pata', 'puntual', 10, 'otra', 'borde', 4]]), /Ubicación/);
});

test('PCA · se limita solo el daño presentado en la tabla de espesores', () => {
  const { entrada, resultado } = calcular('pca', casos['pca-autopista']);
  const tabla = memorias.pca(entrada, resultado).split('class="desempeno"')[1].split('</table>')[0];
  assert.ok(resultado.curva.some(p => p.fatiga > 1000));
  assert.match(tabla, /&gt; 1000/);
  assert.doesNotMatch(tabla, /\de[+-]\d/i);
});

test('Piso · la memoria usa los rótulos de pantalla y conserva los datos de exportación', () => {
  for (const [id, junta] of [['piso-almacen', 'Serrada'], ['piso-dimensionado', 'Dilatación']]) {
    const { entrada, resultado } = calcular('piso', casos[id]);
    const datos = JSON.stringify(entrada);
    const html = memorias.piso(entrada, resultado);
    for (const texto of [junta, 'Puntual', 'Uniforme', 'Lineal', 'Estantería definida', 'Dinámica', 'Otra', 'Interior', 'Borde', 'Junta']) {
      assert.ok(html.includes('>' + texto + '<'), texto);
    }
    assert.match(html, /3 · Borde<\/text>/);
    assert.equal(JSON.stringify(entrada), datos);
    assert.match(csvCargas(entrada.cargas), /estanteria/);
  }
});
