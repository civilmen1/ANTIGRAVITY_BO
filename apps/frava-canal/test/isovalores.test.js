const test = require('node:test');
const assert = require('node:assert/strict');
const { isolineas, nivelesRedondos, mapaIsovalores } = require('../src/draw/isovalores');
const { svgGrupo, AGUA, OBRA, LINEA } = require('../src/draw/vista3d');

const eje = {
  nombre: 'x',
  unidad: 'm',
  decimales: 2
};
const xs = Array.from({ length: 41 }, (_, i) => (i - 20) / 10);
const mapa = f => ({
  xs,
  ys: xs,
  ejeX: eje,
  ejeY: {...eje, nombre: 'y' },
  decimales: 2,
  unidad: 'kPa',
  magnitud: 'q',
  valores: xs.map(y => xs.map(x => f(x, y)))
});

test('Plano continuo por nodos y círculo cerrado', () => {
  const [plano] = isolineas({...mapa((x, y) => x - y), niveles: [0] });
  assert.equal(plano.trazos.length, 1);
  assert.ok(plano.trazos[0].every(([x, y]) => x === y));
  const [circulo] = isolineas({...mapa((x, y) => x * x + y * y), niveles: [1] });
  assert.equal(circulo.trazos.length, 1);
  const [t] = circulo.trazos;
  assert.deepEqual(t[0], t.at(-1));
  assert.ok(t.every(([x, y]) => Math.abs(Math.hypot(x, y) - 1) < .002));
});

test('La silla cambia de conexión según el promedio y el hueco interrumpe el trazo', () => {
  const silla = n => isolineas({ xs: [0, 1], ys: [0, 1], valores: [[n, -1], [-1, n]], niveles: [0] })[0].trazos;
  for (const n of [.5, 2]) {
    const t = silla(n).find(t => t.some(p => p[1] === 0));
    assert.equal(t.find(p => p[1] !== 0)[0], n > 1 ? 1 : 0);
  }
  for (const vacio of [null, NaN, Infinity]) {
    const [c] = isolineas({...mapa((x, y) => x === 0 ? vacio : y), niveles: [.25] });
    assert.equal(c.trazos.length, 2);
    assert.ok(c.trazos.flat().every(([x]) => Math.abs(x) >= .1));
  }
});

test('Constante, signos, límites, malla sin datos e interpolación bilineal', () => {
  assert.match(mapaIsovalores(mapa(() => 3)), />3.00</);
  assert.match(mapaIsovalores(mapa(() => null)), /Sin valores/);
  const svg = mapaIsovalores(
      {...mapa((x, y) => x * y), punto: { x: .45, y: .65, texto: 'P' }, limite: { valor: 1, texto: 'Tope' } });
  assert.match(svg, /P 0.29/);
  assert.match(svg, /Tope 1.00/);
  for (const color of [OBRA, LINEA]) assert.ok(svg.toLowerCase().includes(color.toLowerCase()));
  assert.ok(mapaIsovalores(mapa(x => x + 2)).toLowerCase().includes(AGUA.toLowerCase()));
  for (const [a, b] of [[-6, 5], [.0008, .0012], [1234, 9876]]) {
    const niveles = nivelesRedondos(a, b);
    assert.ok(niveles.length >= 4 && niveles.length <= 12 && niveles.every(v => a <= v && v <= b));
  }
});

test('El grupo común reproduce las vistas de las cámaras de purga de Agua', () => {
  const { casosPurga } = require('../../frava-agua/tools/casos_agua');
  const { datosPlanoAgua, vistaOrtogonalAgua, render } = require('../../frava-agua/src/draw/planosAgua');
  for (const [, motor, datos] of casosPurga) {
    const r = motor(datos), { grupos } = datosPlanoAgua(r);
    assert.equal(svgGrupo(grupos[0], render), vistaOrtogonalAgua(r, 'planta'));
    assert.equal(svgGrupo(grupos[2], render), vistaOrtogonalAgua(r, 'corte'));
  }
});

test('Zapata recorta planta y perfil y conserva cotas legibles en un panel de 300 px', () => {
  const { calcular, inicial } = require('../../frava-zapata/src/ui/datos');
  const { vistaZapata } = require('../../frava-zapata/src/draw/planosZapata');
  const { cajaSvg } = require('../src/draw/encuadre');
  const caso = calcular('verificar', inicial.verificar);
  for (const vista of ['planta', 'perfil']) {
    const svg = vistaZapata(caso, vista);
    const [, , ancho, alto] = cajaSvg(svg);
    assert.ok(ancho * alto < (vista === 'planta' ? 136 * 178 : 174 * 88));
    assert.doesNotMatch(svg, />Escala|>PLANTA|>CORTE A/);
    assert.match(svg, />\d+\.\d{2}<\/text>/);
    for (const [, h] of svg.matchAll(/font-size="([\d.]+)"/g)) {
      assert.ok(Number(h) * Math.min(300 / ancho, 210 / alto) >= 9);
    }
  }
});

test('El recorte incluye el radio completo de la sección circular de un pilote', () => {
  const { BASE } = require('../../frava-zapata/src/ui/datosPilote');
  const { calcularPilote } = require('../../frava-zapata/src/calc/pilote');
  const { vistaZapata } = require('../../frava-zapata/src/draw/planosZapata');
  const { cajaSvg } = require('../src/draw/encuadre');
  const svg = vistaZapata({ entrada: BASE, ...calcularPilote(BASE) }, 'planta');
  const [x, y, w, h] = cajaSvg(svg);
  const [, cx, cy, radio] = svg.match(/<circle cx="([^"]+)" cy="([^"]+)" r="([^"]+)"/).map(Number);
  assert.ok(cx - radio > x && cx + radio < x + w && cy - radio > y && cy + radio < y + h);
});
