const test = require('node:test');
const assert = require('node:assert/strict');
const { bloqueCircular } = require('../src/calc/circular');
const { calcularDiagrama } = require('../src/calc/diagrama');
const { verificarColumna } = require('../src/calc/verificar');
const { calcularEsbeltez } = require('../src/calc/esbeltez');
const { calcularTransversal } = require('../src/calc/transversal');

const circular = { seccion: 'circular', D: 500, armado: { barras: 8, diametro: 20 } };
const espiral = { seccion: 'circular', D: 500, refuerzoTransversal: 'espiral',
  diametroLongitudinal: 20, diametroTransversal: 10, separacion: 50 };

test('Bloque circular en media sección y sección completa', () => {
  const { area, brazo } = bloqueCircular(500, 250);
  assert.ok(Math.abs(area - Math.PI * 250 ** 2 / 2) < 1e-9);
  assert.ok(Math.abs(brazo - 4 * 250 / (3 * Math.PI)) < 1e-9);
  assert.deepEqual(bloqueCircular(500, 500), { area: Math.PI * 250 ** 2, brazo: 0 });
});

test('Con cinco barras la profundidad extrema corresponde a la barra más alejada', () => {
  const armado = { barras: 5, diametro: 20 };
  const { resultado, notas } = calcularDiagrama({ ...circular, armado });
  assert.equal(resultado.curva.length, 26);
  assert.ok(Math.abs(resultado.traccionControlada.c - 0.375 * (250 + 190 * Math.cos(Math.PI / 5))) < 1e-9);
  assert.match(notas.join(' '), /giro del armado/);
  for (const [refuerzoTransversal, barras] of [['estribos', 3], ['espiral', 5], ['estribos', 4.5]]) {
    const caso = calcularDiagrama({ ...circular, refuerzoTransversal, armado: { ...armado, barras } });
    assert.equal(caso.ok, false);
    assert.match(caso.errores[0], /C\.10\.9\.2/);
  }
});

test('Los momentos con signo se componen sin Bresler', () => {
  const caso = verificarColumna({ ...circular, Pu: 900, Mux: -120, Muy: 160 });
  assert.equal(caso.resultado.Mu, 200);
  assert.equal(caso.resultado.biaxial, false);
  assert.deepEqual(caso.resultado, verificarColumna({ ...circular, Pu: 900, Mux: 200 }).resultado);
  assert.match(caso.notas.join(' '), /se componen/);
});

test('Esbeltez circular en el límite y con momento mínimo', () => {
  const datos = { seccion: 'circular', D: 400, Pu: 500, M2: 0 };
  assert.equal(calcularEsbeltez({ ...datos, lu: 2200 }).resultado.esbelta, false);
  const r = calcularEsbeltez({ ...datos, lu: 4000 }).resultado;
  assert.equal(r.esbeltez, 40);
  assert.equal(r.M2min, 13.5);
  assert.equal(r.Mc, r.delta * r.M2min);
});

test('Estribos en el límite de 32 mm y avisos independientes', () => {
  const datos = { b: 600, h: 500, diametroLongitudinal: 32, diametroTransversal: 10, separacion: 480 };
  const caso = calcularTransversal(datos);
  assert.equal(caso.resultado.cumple, true);
  assert.equal(caso.resultado.separacionMaxima, 480);
  assert.match(caso.notas.join(' '), /ganchos/);
  const falla = calcularTransversal({ ...datos, diametroLongitudinal: 36, separacion: 481 });
  assert.equal(falla.resultado.diametroMinimo, 12);
  assert.equal(falla.avisos.length, 2);
});

test('Espiral con paso libre inclusivo, límite de fyt y tres incumplimientos', () => {
  for (const separacion of [35, 85]) {
    assert.equal(calcularTransversal({ ...espiral, separacion }).resultado.cumplePaso, true);
  }
  assert.deepEqual(calcularTransversal({ ...espiral, fyt: 800 }), calcularTransversal({ ...espiral, fyt: 700 }));
  const caso = calcularTransversal({ ...espiral, diametroTransversal: 8, separacion: 100 });
  assert.equal(caso.resultado.cumple, false);
  assert.equal(caso.avisos.length, 3);
  assert.match(caso.notas.join(' '), /C\.21/);
  for (const cambio of [{ seccion: 'rectangular', b: 400, h: 400 }, { D: 90 }, { separacion: 10 }, { fyt: 0 }]) {
    assert.equal(calcularTransversal({ ...espiral, ...cambio }).ok, false);
  }
});
