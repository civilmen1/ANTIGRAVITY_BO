const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularZapata } = require('../src/calc/zapata');
const { dimensionarZapata } = require('../src/calc/dimensionar');

const cargas = { cx: 0.4, cy: 0.4, PD: 350, PL: 200, fc: 25, qadm: 196, Df: 1.5 };
const base = { ...cargas, B: 2, L: 2, h: 0.5 };

function resultado(cambios, calcular = calcularZapata) {
  const salida = calcular({ ...(calcular === calcularZapata ? base : cargas), ...cambios });
  assert.equal(salida.ok, true, salida.errores.join(' '));
  return salida.resultado;
}

const escalera = { B: 2.4, L: 1.2, h: 0.4, diametro: 12 };
test('Z1 EST-016, cortante por metro', () => {
  const r = resultado(escalera);
  assert.equal(r.dx, 319);
  assert.equal(Math.round(r.cortanteX.phiVc / escalera.L), 203);
});
test('Z2 EST-016, acero mínimo por metro', () => {
  assert.equal(Math.round(resultado(escalera).flexionX.AsMin / escalera.L), 720);
});
test('Z3 EST-016, aplastamiento en MPa', () => {
  assert.equal((resultado({}).aplastamiento.phiPnbColumna * 1000 / 160000).toFixed(2), '13.81');
});
test('Z4 CIM-CAS, razón de cortantes a igual canto útil', () => {
  const valores = [1.05, 0.75].map(B => resultado({ B, L: B, h: 0.3, recubrimiento: 29.6, diametro: 12 }));
  assert.ok(Math.abs(valores[0].cortanteX.phiVc / valores[1].cortanteX.phiVc - 18.05 / 12.89) < 0.001);
});
test('Punzonamiento de columna interior con d de 400 mm', () => {
  const r = resultado({ h: 0.491 });
  assert.equal(r.punzonamiento.bo, 3200);
  assert.equal(r.punzonamiento.phiVc / 0.75, 2112);
});
for (const [diametro, ld] of [[16, 640], [25, 1235]]) {
  test(`Desarrollo de Ø${diametro}`, () => {
    assert.equal(Math.round(resultado({ diametro }).desarrollo.ld), ld);
  });
}
test('Flexión, recuperar 100 kN·m con el acero requerido', () => {
  const r = resultado({ L: 1, h: 0.483, PD: 625 / 1.4, PL: 0 });
  const As = r.flexionX.AsReq, a = As * 420 / (0.85 * 25 * 1000);
  assert.ok(Math.abs(0.9 * As * 420 * (400 - a / 2) / 1e6 - 100) < 1e-7);
});
test('La sección insuficiente conserva el acero mínimo y no propone barras', () => {
  const r = resultado({ PD: 5000, h: 0.2 });
  assert.equal(r.cumple, false);
  assert.equal(r.flexionX.cumple, false);
  assert.ok(r.flexionX.AsMin > 0);
  for (const campo of ['AsReq', 'As', 'barras', 'separacion']) assert.equal(r.flexionX[campo], null);
});
test('Un gancho viable cumple sin aviso', () => {
  const r = resultado({ diametro: 25, h: .55 });
  assert.equal(r.desarrollo.cumple, false);
  assert.equal(r.anclajeX.tipo, 'gancho');
  assert.deepEqual(r.avisos, []);
  assert.equal(r.cumple, true);
});
test('Presión triangular en y, con pérdida de contacto', () => {
  const r = resultado({ MyD: -200, MyL: -100, qadm: 1000 });
  assert.equal(r.qmin, 0);
  assert.equal(r.contactoTotal, false);
  assert.equal(r.cumplePresion, true);
  assert.equal(r.cumple, false);
});
test('La combinación de mayor presión puede diferir de la de mayor axial', () => {
  const r = resultado({ MxD: 150, MxL: -100 });
  assert.equal(r.combinacion, '1.4D');
  assert.equal(r.Pu, 740);
});
test('Tanteo desde la planta mínima al aumentar el espesor', () => {
  const { B, L, h, cumple } = resultado({}, dimensionarZapata);
  assert.deepEqual([B, L, h, cumple], [1.85, 1.85, 0.50, true]);
});
test('El aplastamiento no detiene el tanteo', () => {
  const r = resultado({ cx: 0.1, cy: 0.1 }, dimensionarZapata);
  assert.equal(r.aplastamiento.cumple, false);
  assert.equal(r.cumple, false);
});

for (const campo of ['B', 'L', 'h', 'cx', 'cy', 'PD', 'qadm', 'fcColumna', 'recubrimiento', 'gammaSuelo', 'gammaHormigon']) {
  test(`Rechaza ${campo} nulo`, () => {
    assert.equal(calcularZapata({ ...base, [campo]: 0 }).ok, false);
  });
}
for (const [nombre, cambios, calcular = calcularZapata] of [
  ['carga viva negativa', { PL: -1 }], ['momento no finito', { MyL: NaN }],
  ['profundidad insuficiente', { Df: 0.3 }], ['columna ancha', { cx: 2.5 }], ['columna larga', { cy: 2 }],
  ['despegue biaxial', { PD: 100, PL: 0, MxD: 60, MyD: 60 }],
  ['resultante fuera en x', { PD: 50, PL: 0, MxD: 200 }], ['resultante fuera en y', { MyD: 800 }],
  ['despegue biaxial solo al mayorar', { MxD: 80, MyD: 50 }],
  ['canto útil insuficiente', { h: 0.09 }],
  ['fc bajo', { fc: 16 }], ['fc alto', { fc: 71 }], ['fy bajo', { fy: 279 }], ['fy alto', { fy: 551 }],
  ['diámetro pequeño', { diametro: 9 }], ['diámetro grande', { diametro: 33 }],
  ['relación pequeña', { relacion: 0.49 }, dimensionarZapata], ['relación grande', { relacion: 3.1 }, dimensionarZapata],
  ['hMin bajo', { hMin: 0.19 }, dimensionarZapata], ['hMin alto', { hMin: 2.01 }, dimensionarZapata],
  ['sin planta admisible', { PD: 90000, qadm: 50 }, dimensionarZapata],
  ['sin altura admisible', { PD: 90000, qadm: 2000, hMin: 2 }, dimensionarZapata],
]) {
  test(`Rechaza ${nombre}`, () => {
    const salida = calcular({ ...base, ...cambios });
    assert.equal(salida.ok, false);
    assert.equal(salida.resultado, null);
    assert.ok(salida.errores[0]);
  });
}
