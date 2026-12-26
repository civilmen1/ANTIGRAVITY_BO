const assert = require('node:assert/strict');
const test = require('node:test');
const { calcularRed } = require('../src/calc/red');
const { casosRed } = require('../tools/casos_agua');
const { datosPlantaRed, vistaPlantaRed, dxfRed } = require('../src/draw/plantaRed');

function caja({ p: [x, y], h, valor, ancla }) {
  const ancho = 0.6 * h * valor.length;
  const izq = x - (ancla === 'middle' ? ancho / 2 : ancla === 'end' ? ancho : 0);
  return [izq, izq + ancho, y, y + h];
}

// Intersección paramétrica de un segmento con la caja del texto.
function cruza([a, b], [izq, der, abajo, arriba]) {
  let inicio = 0, fin = 1;
  for (const [i, min, max] of [[0, izq, der], [1, abajo, arriba]]) {
    const delta = b[i] - a[i];
    if (!delta) {
      if (a[i] < min || a[i] > max) return false;
      continue;
    }
    const limites = [(min - a[i]) / delta, (max - a[i]) / delta];
    inicio = Math.max(inicio, Math.min(...limites));
    fin = Math.min(fin, Math.max(...limites));
  }
  return inicio <= fin;
}

const r = calcularRed(casosRed.cerrada);
const { escala, grupos: [grupo] } = datosPlantaRed(r);
const tuberias = grupo.trazos.filter((t) => t.puntos.length === 2).slice(0, r.tramos.length);

test('rótulos de diámetro verticales quedan fuera del tubo y conservan ancla', () => {
  const rotulos = grupo.rotulos.filter(({ valor }) => valor.startsWith('Ø'));
  let verticales = 0;
  for (const [i, { puntos }] of tuberias.entries()) {
    const [a, b] = puntos;
    if (Math.abs(a[1] - b[1]) <= Math.abs(a[0] - b[0])) continue;
    verticales++;
    const rotulo = rotulos[i];
    assert.notEqual(rotulo.ancla, 'middle');
    assert.equal(rotulo.alineacion, rotulo.ancla === 'start' ? 0 : 2);
    assert.ok(!cruza(puntos, caja(rotulo)), rotulo.valor);
    assert.ok(Math.abs(rotulo.p[0] - (a[0] + b[0]) / 2) >= 2);
  }
  assert.ok(verticales > 0);
  assert.match(vistaPlantaRed(r), /text-anchor="(?:start|end)">Ø/);
  assert.match(dxfRed(r), /\n 72\n[02]\n/);
});

test('barra de 50 m en dos segmentos alternados a escala 1:1250', () => {
  assert.equal(escala, 1250);
  const cero = grupo.rotulos.find(({ valor }) => valor === '0');
  const fin = grupo.rotulos.find(({ valor }) => valor === '50 m');
  const largo = fin.p[0] - cero.p[0];
  assert.ok(largo >= 25 && largo <= 60);
  const [lleno, ...bordes] = grupo.trazos.slice(-3);
  assert.ok(lleno.relleno);
  assert.ok(bordes.every(({ relleno }) => !relleno));
  assert.equal(bordes[0].puntos[1][0], bordes[1].puntos[0][0]);
});

test('rótulos de nudo quedan fuera de todas las tuberías en la malla cuadrada', () => {
  const rotulos = grupo.rotulos.filter(({ valor }) => valor.includes(' · '));
  assert.equal(rotulos.length, r.nudos.length);
  for (const rotulo of rotulos) {
    assert.ok(tuberias.every(({ puntos }) => !cruza(puntos, caja(rotulo))), rotulo.valor);
  }
});

test('la tabla de tramos mantiene el paso de 6.2 mm del cuadro de datos', () => {
  const { complemento: { textos } } = datosPlantaRed(r);
  const filas = ['Tramo', ...r.tramos.map(t => t.id)].map(id => textos.find(t => t.valor === id).p[1]);
  filas.slice(1).forEach((y, i) => assert.ok(Math.abs(y - filas[i] - 6.2) < 1e-8));
});
