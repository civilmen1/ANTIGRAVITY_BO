const test = require('node:test');
const assert = require('node:assert/strict');
const { revisar } = require('../../frava-canal/test/desarrollo');
const { mapaIsovalores } = require('../../frava-canal/src/draw/isovalores');
const { lineas, placaResortes } = require('../src/calc/placaResortes');
const { perimetro, calcularLosaCimentacion, sensibilidadBalasto } = require('../src/calc/losaCimentacion');
const { OBRAS } = require('../src/ui/menu');
const { calcular } = require('../src/ui/datos');
const { baseLosa, pegarCargas, ajustarEjes } = require('../src/ui/datosLosa');
const { llevarDiseno, vacio } = require('../src/ui/datosCostos');
const { acerosZapataCsv, despieceZapata } = require('../src/draw/acerosZapata');
const { vistaZapata, planoZapataDxf, planoZapataHtml, datosPlanoZapata } = require('../src/draw/planosZapata');
const { resumenLosa, memoriaLosaHtml } = require('../src/draw/memoriaLosa');
const { mapasZapata } = require('../src/draw/mapasZapata');

const cerca = (a, b, tol = 1e-7) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), a + ' ≠ ' + b);
const tipo = 'losaCimentacion';

test('Westergaard, carga puntual distribuida en nueve nodos y equilibrio', () => {
  const h = 0.5,
    E = 4700000 * Math.sqrt(21),
    k = 30000,
    D = (E * h ** 3) / (12 * 0.96),
    l = (D / k) ** 0.25;
  const xs = lineas([6 * l], 0.1, 12 * l, l / 2),
    n = xs.length,
    centro = (n * n - 1) / 2;
  const F = new Float64Array(n * n);
  for (const i of [-1, 0, 1])
    for (const j of [-1, 0, 1]) F[centro + i + j * n] = 1000 * (i ? 0.25 : 0.5) * (j ? 0.25 : 0.5);
  const {
    area,
    soluciones: [{ w }],
  } = placaResortes(xs, xs, h, E, k, [F]);
  cerca(w[centro] / ((1000 * l * l) / (8 * D)), 1, 0.006);
  cerca(
    w.reduce((s, v, i) => s + k * v * area[i], 0),
    1000,
    1e-5
  );
});

test('Presión de losa rígida con resultante excéntrica', () => {
  const { resultado: r } = calcularLosaCimentacion({
    ...baseLosa,
    h: 1.5,
    Df: 2,
    k: 100,
    PD: [
      [300, 450, 360],
      [450, 700, 540],
      [300, 450, 360],
    ],
  });
  for (const q of ['qmax', 'qmin']) cerca(r[q], r.rigida[q], 0.01);
});

test('Tiempo, equilibrio y simetría del ejemplo y límite de 2600 nodos', () => {
  const inicio = performance.now();
  const { resultado: r } = calcularLosaCimentacion(baseLosa);
  assert.ok(performance.now() - inicio < 1000);
  cerca(r.reaccion, r.carga + r.peso);
  r.mapa.q.forEach((row, j) =>
    row.forEach((v, i) => {
      cerca(v, row.at(-1 - i));
      cerca(v, r.mapa.q.at(-1 - j)[i]);
    })
  );
  const xs = Array.from({ length: 50 }, (_, i) => i / 2),
    ys = [...xs, 25, 25.5];
  const t = performance.now();
  const F = new Float64Array(2600);
  F[1200] = 100;
  const {
    soluciones: [{ w }],
    area,
  } = placaResortes(xs, ys, 0.5, 2e7, 20000, [F, F]);
  assert.ok(performance.now() - t < 5000);
  cerca(
    w.reduce((s, v, i) => s + v * area[i] * 20000, 0),
    100
  );
  assert.match(calcularLosaCimentacion({ ...baseLosa, malla: 0.1 }).errores.join(' '), /aumente la malla/);
});

test('Corte de borde en U y esquina en L, con columna al ras', () => {
  const corte = (y) => perimetro([true, y], [0.25, 0.25], { cx: 0.5, cy: 0.5, fc: 21 }, 500, 1000, 100);
  const b = corte(false);
  cerca(b.bo, 2500);
  cerca(b.Vu, 925);
  cerca(b.Mx, 275 - 75 * 0.15);
  cerca(b.My, 0);
  cerca(b.vu, 0.74 + (((Math.sqrt(3) - 1) / 2) * 263.75 * 0.525) / 0.09296875 / 1000);
  const c = corte(true);
  cerca(c.bo, 1500);
  cerca(c.Vu, 943.75);
  cerca(c.Mx, 312.5 - 56.25 * 0.1875);
  cerca(c.My, c.Mx);
  // En la esquina abierta (0,0) no hay hormigón en el perímetro.
  cerca(c.vu, 943.75 / 750 + (0.4 * 301.953125 * (0.5625 - 0.1875)) / 0.0517578125 / 1000);
});

test('Pegado atómico, orden por nombre, filas inválidas y persistencia al quitar ejes', () => {
  const d = ajustarEjes(ajustarEjes(baseLosa, 'sx', [5]), 'sy', [4]);
  const texto = 'B1;33,5;0\nA1\t12.5\t3\nA2   100  3\nB2;30;4';
  for (const cabecera of ['', 'Columna\tPD\tPL\r\n']) {
    const a = pegarCargas(cabecera + texto, d);
    assert.deepEqual(a.PD, [
      [12.5, 33.5],
      [100, 30],
    ]);
    assert.deepEqual(ajustarEjes(a, 'sx', [5, 5]).PL, [
      [3, 0, ''],
      [3, 4, ''],
    ]);
  }
  const copia = structuredClone(d);
  for (const [s, fila] of [
    [texto.replace('12.5', 'x'), 2],
    [texto + '\nC1;2;2', 5],
    [texto.replace('A2', 'B1'), 3],
    [texto.slice(0, -8), 4],
    [texto.replace(';30;', ';;'), 4],
  ])
    assert.throws(() => pegarCargas(s, d), new RegExp('Fila ' + fila));
  assert.deepEqual(d, copia);
});

test('Ruta de pantalla, mapas, memoria, lámina, DXF, planilla y comparación', () => {
  assert.equal(OBRAS[OBRAS.findIndex((o) => o.id === 'corrida') + 1].id, tipo);
  const c = calcular(tipo, { ...baseLosa, h: '0,55' }),
    { entrada: d, resultado: r } = c;
  assert.ok(c.ok && r.cumple);
  assert.ok(resumenLosa(d, r).verificaciones.every((v) => v[3] === 'Cumple'));
  const mapas = mapasZapata(tipo, c);
  assert.equal(mapas.length, 6);
  for (const m of mapas) {
    assert.equal(m.contorno.length, 9);
    assert.match(mapaIsovalores(m), /Máx/);
  }
  for (const vista of ['3d', 'planta', 'perfil']) assert.match(vistaZapata(c, vista), /<svg/);
  for (const grupo of datosPlanoZapata(c).grupos.slice(0, 2)) {
    const cajas = grupo.trazos.filter((a) => a.capa === 'S-CONC');
    for (const a of grupo.trazos.filter((a) => a.capa === 'S-CONC-RBAR'))
      for (const [x, y] of a.puntos)
        assert.ok(
          cajas.some(({ puntos: [[izq, base], , [der, cima]] }) => x >= izq && x <= der && y >= base && y <= cima)
        );
  }
  const sen = sensibilidadBalasto(d);
  assert.deepEqual(
    sen.map((a) => a.k),
    [10000, 20000, 40000]
  );
  const html = memoriaLosaHtml(d, r, {}, sen);
  revisar('zapata-losaCimentacion-0', html);
  for (const doc of [html, planoZapataHtml(c), planoZapataDxf(c)]) assert.doesNotMatch(doc, /NaN|undefined|Infinity/);
  const a = llevarDiseno(vacio, tipo, d, r).alternativas.find((a) => a.origen === tipo);
  const kg = a.partidas.find((p) => p.clave === 'acero').cantidad;
  cerca(kg, despieceZapata(c).total);
  assert.equal(kg.toFixed(1), acerosZapataCsv(c).trim().split(',').at(-1));
  assert.deepEqual(a.condiciones, { carga: r.carga, A: r.A, B: r.B, qadm: d.qadm });
});
