const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularPilote } = require('../src/calc/pilote');
const { BASE, estratosCsv } = require('../src/ui/datosPilote');
const { memoriaPiloteHtml } = require('../src/draw/memoriaPilote');
const { materialesPiloteCsv } = require('../src/draw/planoPilote');
const { datosPlanoZapata, planoZapataHtml } = require('../src/draw/planosZapata');

test('La memoria oculta columnas vacías y mantiene el encabezado de importación', () => {
  const d = { ...BASE, estratos: [{ ...BASE.estratos[0], negativa: true, cuResidual: 0 }, BASE.estratos[1]] };
  const html = memoriaPiloteHtml(d, calcularPilote(d).resultado);
  for (const texto of ['Peso específico saturado γsat', 'Cohesión residual', 'Ángulo de fricción φ',
    'Cohesivo', 'Granular', 'Excavado', 'Hormigón', '<td>por defecto</td>', '<td>0</td>']) assert.ok(html.includes(texto), texto);
  assert.doesNotMatch(html, /<th[^>]*>(Adhesión α|Factor Nq|Coeficiente K)/);
  assert.match(estratosCsv(d.estratos), /^\uFEFFnombre;tipo;espesor \(m\);gamma /);
});

test('El bloque rectangular conserva X e Y y la perforación incluye la cabeza de cada pilote', () => {
  const entrada = { ...BASE, grupo: { nx: 3, ny: 2, s: 1.8 }, estratos: [{ ...BASE.estratos[0], espesor: 18 }] };
  const caso = { entrada, ...calcularPilote(entrada) };
  const [, planta] = datosPlanoZapata(caso).grupos;
  const borde = planta.trazos.find(t => t.trazo);
  const [[x, y], , [u, w]] = borde.puntos;
  assert.equal(((u - x) * planta.factor).toFixed(2), '4.20');
  assert.equal(((w - y) * planta.factor).toFixed(2), '2.40');
  assert.match(materialesPiloteCsv(caso), /Perforación desde la superficie,81.000,m,/);
  assert.match(planoZapataHtml(caso), /PLANTA DEL GRUPO/);
});

test('La longitud fraccionaria se señala sin añadir vértices a la curva del motor', () => {
  const entrada = { ...BASE, L: 12.25 };
  const caso = { entrada, ...calcularPilote(entrada) };
  const curva = datosPlanoZapata(caso).grupos.at(-1);
  const trazo = curva.trazos.find(t => t.capa === 'C-ANNO-GRAF' && !t.relleno);
  assert.equal(trazo.puntos.length, caso.resultado.curva.length);
  assert.ok(curva.rotulos.some(t => t.valor.includes('Punto elegido · 12.25 m')));
});

test('La salida para PDF y SVG conserva el contenido anterior al cambio de color DXF', () => {
  const meta = { fecha: '04/12/2026' };
  const html = planoZapataHtml({ entrada: BASE, ...calcularPilote(BASE) }, meta);
  assert.equal(require('node:crypto').createHash('sha256').update(html).digest('hex'),
    '8ddb1b036e2e9530b1f2d97e7b45a99ac5347fea8d5262162d49b332ed4d9b2a');
});
