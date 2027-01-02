const test = require('node:test');
const assert = require('node:assert/strict');
const { crearSeccion } = require('../../frava-columna/src/calc/seccion');
const { flexionColumna } = require('../src/calc/unionMomento');
const { calcularZapata } = require('../src/calc/zapata');
const { calcular, inicial, completar } = require('../src/ui/datos');
const { casos } = require('../tools/memorias_zapata');
const { filasZapata, memoriaZapataHtml } = require('../src/draw/memoriaZapata');
const { filasTraccion } = require('../src/draw/memoriaUnion');
const { despieceZapata } = require('../src/draw/acerosZapata');
const { datosPlanoZapata, planoZapataDxf, vistaZapata } = require('../src/draw/planosZapata');

for (const [lado, diametro, barrasY, girada, P, esperado] of [
  [400, 16, 3, false, 460, 181.41], [400, 16, 3, true, 460, 172.32], [500, 25, 2, false, 1400, 349.36],
]) test('Compatibilidad de la unión · φMn = ' + esperado + ' kN·m', () => {
  const s = crearSeccion({ b: lado, h: lado, fc: 25,
    armado: { barrasX: lado === 400 ? 4 : 2, barrasY, diametro } }, girada);
  const p = flexionColumna(s, P);
  assert.ok(Math.abs(p.phiPn - P) < 1e-8);
  assert.equal(+p.phiMn.toFixed(2), esperado);
  assert.equal(flexionColumna(s, s.resumen.phiPnMax + 1), null);
});

test('Pantalla inicial y verificación sin momentos', () => {
  for (const tipo of ['verificar', 'dimensionar', 'cabezal']) {
    const { entrada, resultado: r } = calcular(tipo, inicial[tipo]);
    assert.equal(r.unionMomento, null);
    assert.equal(r.conMomentos, false);
    assert.ok(!('recubrimientoColumna' in entrada) && !('estriboColumna' in entrada));
    const { vu, Vu, bo } = r.punzonamientoMomento;
    assert.ok(Math.abs(vu - Vu * 1000 / (bo * r.d)) < 1e-12);
    if (tipo !== 'cabezal') assert.doesNotMatch(JSON.stringify(filasZapata(r)), /con momento|a tracción/);
  }
});

test('En el límite del núcleo hay momento y aún no hay tracción', () => {
  const d = { ...inicial.verificar, PD: 300, PL: 0, MxD: 20, recubrimientoColumna: -1 };
  const r = calcularZapata(d).resultado;
  assert.ok(r.conMomentos && !r.traccionUnion);
  assert.match(JSON.stringify(filasZapata(r)), /Punzonamiento con momento/);
  assert.equal(calcularZapata({ ...d, MxD: 20.001 }).ok, false);
});

test('Cambiar el signo o girar los ejes conserva la demanda y el aprovechamiento', () => {
  const d = { ...inicial.verificar, B: 3, L: 2.6, cx: .35, cy: .5, MxD: 50, MyD: 30 };
  const a = calcularZapata(d).resultado;
  for (const b of [calcularZapata({ ...d, MxD: -50 }).resultado,
    calcularZapata({ ...d, B: d.L, L: d.B, cx: d.cy, cy: d.cx, MxD: 30, MyD: 50 }).resultado]) {
    assert.equal(b.unionMomento.barras, a.unionMomento.barras);
    assert.ok(Math.abs(b.unionMomento.uso - a.unionMomento.uso) < 1e-10);
    assert.ok(Math.abs(b.punzonamientoMomento.vu - a.punzonamientoMomento.vu) < 1e-10);
  }
});

test('Pilotes exteriores, interiores y parciales transmiten fracciones distintas de Mx', () => {
  const r = calcular('cabezal', { ...inicial.cabezal, nx: 3, ny: 3, sx: .55, sy: 1.2, MxD: 150 }).resultado;
  // Dos filas completas y la fila central con fracción 0.36875, de tres filas iguales.
  assert.ok(Math.abs(r.punzonamientoMomento.Mx - 180 * (2 + .36875) / 3) < 1e-10);
  assert.equal(r.punzonamientoMomento.fueraPilotes[4], 0);
});

test('El formulario, la planilla y el dibujo usan el mismo arreglo y traslapo', () => {
  for (const tipo of ['verificar', 'cabezal']) {
    const d = casos[tipo === 'verificar' ? 'zapata-union' : 'cabezal-union'];
    const caso = calcular(tipo, d), u = caso.resultado.unionMomento;
    assert.equal(completar(d, tipo).estriboColumna, 10);
    assert.equal(caso.entrada.recubrimientoColumna, 40);
    assert.ok(u.cumple && caso.resultado.cumpleUnion);
    assert.match(JSON.stringify(filasTraccion(u)), /Traslapo a tracción/);
    const p = despieceZapata(caso).filas.at(-1);
    assert.equal(p.cantidad, u.barras);
    assert.equal(p.longitud, u.longitud / 1000);
    const [planta, corte] = datosPlanoZapata(caso).grupos;
    const patas = planta.trazos.filter(t => t.capa === 'S-CONC-RBAR' && t.puntos.length > 2);
    assert.equal(patas.length, u.barras);
    for (const [i, n] of [u.nx, u.ny].entries()) {
      const coords = patas.map(t => (t.puntos[0][i] - planta.centro[i]) * planta.factor);
      assert.equal(new Set(coords.map(x => x.toFixed(8))).size, n);
      assert.ok(Math.abs(Math.max(...coords) - (i ? d.cy : d.cx) / 2 + u.d0 / 1000) < 1e-9);
    }
    assert.ok(corte.rotulos.some(t => t.valor.includes(u.traslapo.toFixed(1))));
    assert.match(vistaZapata(caso, '3d'), /<svg/);
    assert.ok(planoZapataDxf(caso).includes(u.nx + ' por cara X'));
  }
});

test('Sin arreglo viable se conserva el diagnóstico incluso al dimensionar', () => {
  const d = casos['zapata-union-no-cumple'];
  const caso = calcular('verificar', d);
  for (const { resultado: r } of [caso, calcular('dimensionar', { ...d, hMin: .3, relacion: 1 })]) {
    assert.equal(r.unionMomento.barras, null);
    assert.ok(!r.cumpleUnion && !r.cumple);
    assert.match(r.avisos.join(' '), /Aumente la sección de la columna o el diámetro/);
  }
  assert.match(memoriaZapataHtml(caso.entrada, caso.resultado), /Barras de la unión<\/td><td>—/);
  assert.match(planoZapataDxf(caso), /Aumente la columna/);
});
