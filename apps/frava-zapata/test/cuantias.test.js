const test = require('node:test');
const assert = require('node:assert/strict');
const { calcular, inicial, baseMedianera, baseCorrida } = require('../src/ui/datos');
const { baseLosa } = require('../src/ui/datosLosa');
const { verificacionesZapata, memoriaZapataHtml } = require('../src/draw/memoriaZapata');
const { resumenCabezal, memoriaCabezalHtml } = require('../src/draw/memoriaCabezal');
const { resumenCombinada, memoriaCombinadaHtml } = require('../src/draw/memoriaCombinada');
const { resumenCorrida } = require('../src/draw/memoriaCorrida');
const { resumenMedianera } = require('../src/draw/memoriaMedianera');
const { resumenLosa } = require('../src/draw/memoriaLosa');
const { planoZapataHtml, planoZapataDxf } = require('../src/draw/planosZapata');
const { calcularCombinada } = require('../src/calc/combinada');

for (const [tipo, datos, resumen, minimas, maximas] of [
  ['verificar', inicial.verificar, verificacionesZapata, 3, 2],
  ['dimensionar', inicial.dimensionar, verificacionesZapata, 3, 2],
  ['cabezal', inicial.cabezal, resumenCabezal, 3, 2],
  ['combinada', inicial.combinada, resumenCombinada, 6, 4],
  ['medianera', baseMedianera, resumenMedianera, 9, 5],
  ['corrida', baseCorrida, resumenCorrida, 3, 1],
  ['corrida', { ...baseCorrida, tipo: 'simple' }, resumenCorrida, 1, 0],
  ['losaCimentacion', baseLosa, resumenLosa, 9, 8],
]) {
  test('Cuantías en verificaciones de ' + tipo + ' ' + (datos.tipo ?? ''), () => {
    const { entrada, resultado } = calcular(tipo, datos);
    const informe = resumen(entrada, resultado);
    const filas = informe.verificaciones ?? informe;
    assert.equal(filas.filter(f => f[0].startsWith('Cuantía mínima')).length, minimas);
    assert.equal(filas.filter(f => f[0].startsWith('Cuantía máxima')).length, maximas);
    for (const [nombre, valor, limite, , , clase] of filas) {
      assert.doesNotMatch(valor + limite, /mm²/);
      if (!nombre.startsWith('Cuantía ')) continue;
      assert.equal(clase, 'detalle');
      assert.match(valor, /%/);
      assert.match(limite, /%/);
      if (nombre.startsWith('Cuantía máxima')) assert.match(limite, /εt = 0.004/);
      if (tipo === 'losaCimentacion' && nombre.startsWith('Cuantía mínima') && !nombre.includes('pasadores'))
        assert.equal(Number.parseFloat(limite.slice(2)), .09);
    }
  });
}

test('La máxima de la franja es el único incumplimiento de la combinada delgada', () => {
  const caso = calcular('combinada', { ...inicial.combinada, h: .4, B: 3, c1x: .25, franja1: .25,
    diametro: 12, diametroPasador: 10, PD1: 300, PD2: 300, PL1: 0, PL2: 0, a1: 1, s: 4 });
  assert.equal(calcularCombinada(caso.entrada).resultado.cumple, true);
  assert.equal(caso.resultado.cumple, false);
  assert.match(caso.avisos[0], /Cuantía máxima · transversal 1 .*Aumente el canto/);
  for (const html of [memoriaCombinadaHtml(caso.entrada, caso.resultado), planoZapataHtml(caso)])
    assert.match(html, /Veredicto global · No cumple/);
  assert.match(planoZapataDxf(caso), /c\/\d+(\.\d)? cm/);
});

test('Una sección inviable mantiene el fallo de flexión y omite su cuantía', () => {
  const { entrada, resultado } = calcular('verificar', { ...inicial.verificar, PD: 5000, h: .2 });
  const filas = verificacionesZapata(entrada, resultado);
  assert.equal(filas.filter(f => f[2] === 'Sin armado viable' && f[3] === 'No cumple').length, 2);
  assert.ok(!filas.some(f => /Cuantía .*flexión/.test(f[0])));
});

test('El cabezal con tracción usa las diez barras de la unión en lugar de las siete de compresión', () => {
  const { entrada, resultado: r } = calcular('cabezal', { ...inicial.cabezal, PD: 700, PL: 350, MxD: 150, MxL: 100 });
  assert.equal(r.unionMomento.barras, 10);
  assert.equal(r.pasadores.barras, 7);
  const fila = resumenCabezal(entrada, r).verificaciones.find(f => f[0].startsWith('Cuantía mínima · pasadores'));
  assert.equal(fila[1], '0.80 %');
  assert.match(memoriaCabezalHtml(entrada, r), /Paso mínimo con empalme[\s\S]*?7\.2<\/td><td class="unidad">cm/);
});

test('Solo se comprueba la cuantía de estribos cuando el cortante los exige', () => {
  for (const cambios of [{}, { PD1: 150, PL1: 50 }]) {
    const { entrada, resultado } = calcular('medianera', { ...baseMedianera, ...cambios });
    const { verificaciones } = resumenMedianera(entrada, resultado);
    assert.equal(verificaciones.some(f => f[0].includes('estribos de viga')), !cambios.PD1);
  }
});

test('La separación se redondea en cm al presentar la memoria y la lámina', () => {
  const caso = calcular('verificar', inicial.verificar);
  assert.match(memoriaZapataHtml(caso.entrada, caso.resultado), /Separación en X<\/td><td>22.93<\/td><td>cm/);
  assert.match(planoZapataHtml(caso), /9 Ø16 c\/22.9 cm/);
});
