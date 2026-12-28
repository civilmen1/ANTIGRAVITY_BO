const { test } = require('node:test');
const assert = require('node:assert/strict');
const { svgGrupo } = require('../../frava-canal/src/draw/vista3d');

test('El grupo común dibuja la vista previa de las cámaras de purga de Agua', () => {
  const { casosPurga } = require('../tools/casos_agua');
  const { vistaOrtogonalAgua, render } = require('../src/draw/planosAgua');
  const { planoPurga } = require('../src/draw/planoPurga');
  for (const [, motor, datos] of casosPurga) {
    const r = motor(datos);
    for (const vista of ['planta', 'corte']) {
      assert.equal(svgGrupo(planoPurga(r, {}, vista), render), vistaOrtogonalAgua(r, vista));
    }
  }
});
