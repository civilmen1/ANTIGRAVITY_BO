const assert = require('node:assert/strict');
const test = require('node:test');
const { calcularRed, leerRed } = require('../src/calc/red');
const { casosRed } = require('../tools/casos_agua');
const { memoriaRedHtml } = require('../src/draw/memoriaRed');
const { laminaRedHtml, dxfRed, datosPlantaRed } = require('../src/draw/plantaRed');

const cerca = (a, b, tolerancia = 1e-6) => assert.ok(Math.abs(a - b) <= tolerancia, `${a} ≈ ${b}`);

test('lector: coma decimal, tabulación, punto y coma y columnas opcionales', () => {
  const r = leerRed('R;0;0;100;R\nA\t10,5\t0\t80\t0,2', 'T;R;A;;pead;135,5');
  assert.deepEqual(r.errores, []);
  assert.equal(r.nudos[1].x, 10.5);
  assert.equal(r.nudos[1].demanda, 0.2);
  assert.equal(r.tramos[0].L, undefined);
  assert.equal(r.tramos[0].material, 'pead');
  assert.equal(r.tramos[0].C, 135.5);
});

test('red abierta: acumulación y carga piezométrica', () => {
  const r = calcularRed(casosRed.abierta);
  assert.ok(r.ok, r.errores.join('\n'));
  assert.equal(r.tipo, 'abierta');
  assert.equal(r.iteraciones, 0);
  assert.deepEqual(r.tramos.map((t) => t.Q), [3, 2, 1]);
  // A mano: h_i = 100·(Q_i/(0,2785·140·0,0762^2,63))^(1/0,54), Q_i en m³/s.
  const denominador = 0.2785 * 140 * 0.0762 ** 2.63;
  const [h1, h2, h3] = [0.003, 0.002, 0.001].map((q) => 100 * (q / denominador) ** (1 / 0.54));
  [100, 100 - h1, 100 - h1 - h2, 100 - h1 - h2 - h3].forEach((h, i) => cerca(r.nudos[i].piezo, h));
});

function verificarBalance(r) {
  for (const n of r.nudos.filter(({ reservorio }) => !reservorio)) {
    const neto = r.tramos.reduce((suma, t) => suma + (t.b === n.id ? t.Q : t.a === n.id ? -t.Q : 0), 0);
    cerca(neto, n.demanda);
  }
}

test('malla cuadrada: cierre, balance e independencia del árbol y orientación', () => {
  const datos = casosRed.cerrada;
  const r = calcularRed(datos);
  assert.ok(r.ok, r.errores.join('\n'));
  const invertidos = datos.tramos.split('\n').reverse().map((fila) => {
    const [id, a, b] = fila.split(' ');
    return `${id} ${b} ${a}`;
  }).join('\n');
  const otro = calcularRed({ ...datos, tramos: invertidos, automatico: false,
    diametrosPorTramo: Object.fromEntries(r.tramos.map((t) => [t.id, t.D])) });
  assert.ok(otro.ok);
  for (const resultado of [r, otro]) {
    assert.equal(resultado.tipo, 'cerrada');
    assert.equal(resultado.cierres.length, 1);
    assert.ok(Math.abs(resultado.cierres[0].h) <= 0.10);
    assert.ok(Math.abs(resultado.cierres[0].q) <= 0.10);
    verificarBalance(resultado);
  }
  for (const t of r.tramos) cerca(t.Q, -otro.tramos.find(({ id }) => id === t.id).Q);
});

test('dos mallas: convergencia en hasta 50 iteraciones', () => {
  const r = calcularRed(casosRed.dosMallas);
  assert.ok(r.ok, r.errores.join('\n'));
  assert.equal(r.cierres.length, 2);
  assert.ok(r.iteraciones <= 50);
  verificarBalance(r);
});

test('reparto: toma Qdis de Población y conserva el caudal total', () => {
  const datos = { ...casosRed.abierta, nudos: 'R 0 0 100 R\nA 100 0 80\nB 200 0 80\nC 300 0 80',
    poblacion: { ok: true, Pf: 2500, Qmaxh: 3, Qmaxd: 3.5, Qi: 0.5 } };
  const r = calcularRed(datos);
  assert.ok(r.ok, r.errores.join('\n'));
  cerca(r.Qdemanda, 4);
  assert.deepEqual(r.nudos.map((n) => n.demanda), [0, 1.6, 1.6, 0.8]);
  assert.match(calcularRed({ ...datos, conexiones: 29 }).avisos.join(), /simultaneidad/);
  assert.equal(calcularRed({ ...datos, conexiones: 29 }).ok, false);
});

test('desconexión, estática, caudal mínimo y velocidad con catálogo agotado', () => {
  const datos = casosRed.abierta;
  assert.match(calcularRed({ ...datos, tramos: 'T1 R A' }).errores.join(), /desconectados/);
  const estatica = (nivel) => calcularRed({ ...datos, nudos: datos.nudos.replace('100 R', `${nivel} R`) });
  const aviso = estatica(145);
  assert.ok(aviso.ok);
  assert.match(aviso.avisos.join(), /10 % del área ≤ 60 y hasta 5 % ≤ 70/);
  assert.match(estatica(155).errores.join(), /superior a 70/);
  assert.match(calcularRed({ ...datos, nudos: datos.nudos.replace('80 1', '80 0,05') }).errores.join(), /0,10 l\/s/);
  const velocidad = calcularRed({ Pf: 2500, nudos: 'R 0 0 100 R\nA 10 0 80 150', tramos: 'T1 R A' });
  assert.equal(velocidad.tramos[0].D, 0.254);
  assert.match(velocidad.errores.join(), /T1: velocidad mayor/);
});

test('entregables de red y escala de planta superior a 1:2000', () => {
  const r = calcularRed(casosRed.cerrada);
  for (const salida of [memoriaRedHtml(r), laminaRedHtml(r), dxfRed(r)]) {
    assert.doesNotMatch(salida, /preliminar/i);
    assert.match(salida, /FRAVA Agua/);
  }
  assert.match(memoriaRedHtml(r), />Firma</);
  const lejos = { ...r, nudos: r.nudos.map((n) => ({ ...n, x: n.x * 12 })) };
  assert.ok(datosPlantaRed(lejos).escala > 2000);
});
