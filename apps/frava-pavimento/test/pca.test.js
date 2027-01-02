const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularPca, reaccionPca } = require('../src/calc/pca');
const { inicial, calcular } = require('../src/ui/datos');
const { casos, memorias } = require('../tools/memorias_pavimento');
const { filasEjes, csvEjes, importarEjes } = require('../src/draw/ejesPca');
const { filasTexto } = require('../../frava-agua/src/calc/tablaPuntos');
const { leerXlsx, escribirXlsx } = require('../../frava-agua/src/calc/xlsx');

const calle = inicial.pca;

test('PCA 1984 · tablas completas y celdas vacías idénticas a la fuente', () => {
  assert.deepEqual(require('../src/calc/tablasPca'), require('../../../codex/fuentes/pca84-tablas.json'));
});

test('CALLE · primer espesor válido, mecanismo dominante y avisos', () => {
  const { resultado: r, avisos } = calcularPca(calle);
  assert.equal(r.h, 210);
  assert.equal(r.rige, 'erosion');
  assert.equal(r.curva.find(p => p.h === 200).cumple, false);
  assert.equal(r.erosion.toFixed(2), '95.69');
  assert.ok(avisos.some(a => a.includes('10 mm')));
  assert.ok(avisos.some(a => a.includes('pasadores')));
  assert.equal(calcular('pca', { ...calle, MR: '' }).resultado, null);
});

test('Sin extrapolación de k ni espesor, incluso ante una celda vacía', () => {
  assert.equal(reaccionPca(27.13, { tipo: 'granular', espesor: 100 }), 130 * 0.2713);
  assert.equal(reaccionPca(40, { tipo: 'cemento', espesor: 220 }), null);
  const d = { ...casos['pca-autopista'], modo: 'dimensionar', MR: 2.6, transito: { camiones: 9e8 } };
  const { resultado, entrada } = calcular('pca', d);
  assert.equal(resultado.h, null);
  assert.equal(resultado.cumple, false);
  assert.equal(resultado.curva.length, 25);
  assert.match(memorias.pca(entrada, resultado), /Sin solución/);
});

test('Los ejes ligeros admiten repeticiones ilimitadas y no acumulan daño', () => {
  const d = { ...calle, ejes: [{ tipo: 'simple', carga: 5, por1000: 1000 }] };
  const { resultado: r, avisos } = calcularPca(d);
  assert.ok(avisos.some(a => a.includes('80 kN')));
  assert.equal(r.filas[0].Nfatiga, null);
  assert.equal(r.filas[0].Nerosion, null);
  assert.equal(r.fatiga + r.erosion, 0);
});

test('Los cuatro espectros vuelven a entrar desde CSV y Excel sin perder precisión', () => {
  for (const [id, { ejes }] of Object.entries(casos)) {
    if (!id.startsWith('pca-')) continue;
    assert.deepEqual(importarEjes(filasTexto(csvEjes(ejes)), 't'), ejes);
    const libro = escribirXlsx([{ nombre: 'EJES', filas: filasEjes(ejes) }]);
    assert.deepEqual(importarEjes(leerXlsx(libro, 'EJES').filas, 't'), ejes);
  }
  assert.deepEqual(importarEjes(filasTexto('Tándem\t10\t12,5'), 't'),
    [{ tipo: 'tandem', carga: 98.0665, por1000: 12.5 }]);
  assert.throws(() => importarEjes(filasTexto('simple;90;'), 'kN'), /Fila 1/);
});
