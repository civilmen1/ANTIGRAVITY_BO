const { test } = require('node:test');
const assert = require('node:assert/strict');
const { svgGrupo } = require('../../frava-canal/src/draw/vista3d');

test('El grupo común reproduce las vistas de las cámaras de purga de Agua', () => {
  const { casosPurga } = require('../tools/casos_agua');
  const { datosPlanoAgua, vistaOrtogonalAgua, render } = require('../src/draw/planosAgua');
  for (const [, motor, datos] of casosPurga) {
    const r = motor(datos), { grupos } = datosPlanoAgua(r);
    assert.equal(svgGrupo(grupos[0], render), vistaOrtogonalAgua(r, 'planta'));
    assert.equal(svgGrupo(grupos[2], render), vistaOrtogonalAgua(r, 'corte'));
  }
});
