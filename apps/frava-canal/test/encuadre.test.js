const test = require('node:test');
const assert = require('node:assert/strict');
const { encuadrar } = require('../src/draw/encuadre');

const svg = "<svg viewBox='-20,10,360,220' width='100%'><svg viewBox='0 0 10 10'/></svg>";

test('zoom 1 conserva el XML original aun con desplazamiento', () => {
  assert.equal(encuadrar(svg, { zoom: 1, dx: 300, dy: -300 }), svg);
});

test('zoom 2 encuadra en el centro y solo modifica el viewBox raíz', () => {
  assert.equal(encuadrar(svg, { zoom: 2 }), svg.replace('-20,10,360,220', '70 65 180 110'));
});

test('el desplazamiento se limita a los bordes del SVG', () => {
  assert.equal(encuadrar(svg, { zoom: 2, dx: 1e6, dy: -1e6 }), svg.replace('-20,10,360,220', '160 10 180 110'));
});
