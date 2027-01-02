const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularArmado } = require('../src/calc/armado');
const { inicial } = require('../src/ui/datos');
const { OBRAS } = require('../src/ui/menu');
const { planoMuroDxf, planoMuroHtml } = require('../src/draw/planosMuro');

function salidaArmado(cambios = {}) {
  const entrada = { ...inicial.armado, ...cambios };
  return { entrada, ...calcularArmado(entrada) };
}

test('Armado ofrece los cuatro entregables y rotula el cálculo inclinado en A3 y DXF', () => {
  assert.deepEqual(OBRAS.find(o => o.id === 'armado').entregables, ['Memoria', 'Plano', 'DXF', 'Aceros']);
  const salida = salidaArmado({ B: 4.2, i: 15 });
  for (const generar of [planoMuroDxf, planoMuroHtml]) {
    const plano = generar('armado', salida);
    for (const texto of ['Indicadas', 'Pantalla Ø16 c/10 cm', 'Horizontal Ø12 c/32 cm · dos capas',
      'Puntera Ø16 c/22 cm', 'Talón Ø16 c/6 cm · cara superior', 'Temperatura Ø12 c/25 cm',
      'VISTA ISOMÉTRICA', 'Traslapo clase B', 'Cara frontal Ø12 c/41 cm', 'ACI 318-08, según NSR-10 Título C']) {
      assert.ok(plano.includes(texto), texto);
    }
  }
});

test('Los cortes conservan diámetros, recubrimientos y pasos de una capa en metros', () => {
  const salida = salidaArmado({ H: 3, B: 2.2, puntera: .5, espesorBase: .25, espesorZapata: .35,
    diametroHorizontal: 10, diametroTemperatura: 14, recubrimientoPantalla: 40, recubrimientoZapata: 60 });
  const dxf = planoMuroDxf('armado', salida);
  const cortes = [...dxf.matchAll(/S-CONC-RBAR\n100\nAcDbCircle\n 10\n(.+)\n 20\n(.+)\n 30\n0\n 40\n(.+)\n/g)]
    .map(m => m.slice(1).map(Number));
  const { horizontal, temperatura } = salida.resultado;
  const h = cortes.filter(c => Math.abs(c[2] - .005) < 1e-9);
  const t = cortes.filter(c => Math.abs(c[2] - .007) < 1e-9);
  assert.equal(h.length, 1 + Math.floor(2560 / horizontal.separacion));
  assert.equal(t.length, 2 * (1 + Math.floor(2066 / temperatura.separacion)));
  h.forEach(([x, y], i) => {
    assert.ok(Math.abs(x - .689) < 1e-9);
    assert.ok(Math.abs(y - (.395 + i * horizontal.separacion / 1000)) < 1e-9);
  });
  t.forEach(([x], i) => assert.ok(Math.abs(x - (.067 + Math.floor(i / 2) * temperatura.separacion / 1000)) < 1e-9));
  assert.equal(planoMuroHtml('armado', salida).match(/<circle /g).length, h.length + t.length);
});

test('Se indican la cara inferior y los refuerzos sin separación viable', () => {
  const inferior = salidaArmado({ H: 1, B: 4, puntera: 1, q: 0 });
  const delgada = salidaArmado({ H: 7.5, B: 5.2, puntera: 1.2, espesorBase: .7, espesorZapata: .3 });
  for (const generar of [planoMuroDxf, planoMuroHtml]) {
    assert.match(generar('armado', inferior), /Talón Ø16 c\/\d+ cm · cara inferior/);
    const plano = generar('armado', delgada);
    assert.match(plano, /Talón: no cabe/);
    assert.match(plano, /No cumple/);
    assert.throws(() => generar('armado', salidaArmado({ B: 0 })), /Corrige/);
  }
});

test('La llamada de puntera sale por la izquierda y se lee debajo de la zapata y sus cotas', () => {
  const { datosPlanoMuro } = require('../src/draw/planosMuro');
  const meta = { fecha: '04/12/2026' };
  const salida = salidaArmado();
  const [v] = datosPlanoMuro('armado', salida, meta).grupos;
  const [x, y] = v.rotulos.find(t => t.valor.startsWith('Puntera Ø')).p;
  const [u, w] = v.origen.map((a, i) => a + v.centro[i]);
  assert.ok(y < w - 18);
  assert.ok(v.trazos.some(({ puntos: p }) => p.length === 4 && p[0][0] > u && p[1][0] < u &&
    p.at(-1)[0] === x && Math.abs(p.at(-1)[1] - y - 4) < 1e-8));
  assert.equal(require('node:crypto').createHash('sha256').update(planoMuroHtml('armado', salida, meta)).digest('hex'),
    '9d6928c7b1f6e569593abe51dade2a8f283723be7d5f29b5d43922e5e70e95e0');
});

test('La planilla cuenta el gancho en el eje de la puntera y omite secciones inviables', () => {
  const { planillaMuro, acerosMuroCsv } = require('../src/draw/acerosMuro');
  const { entrada, resultado } = salidaArmado({ B: 2.6, puntera: 0.3, kh: 0 });
  const filas = planillaMuro(entrada, resultado);
  assert.equal(resultado.puntera.anclaje.tipo, 'gancho');
  assert.equal(filas.find(f => f[0] === 'Puntera')[4], '2.67');
  assert.equal(filas.find(f => f[0] === 'Temperatura')[3], '20.00');
  assert.match(acerosMuroCsv(filas), /\nTotal,,,,,\d+\.\d{2}\n$/);
  const delgada = salidaArmado({ H: 7.5, B: 5.2, puntera: 1.2, espesorBase: .7, espesorZapata: .3 });
  assert.equal(planillaMuro(delgada.entrada, delgada.resultado), null);
});
