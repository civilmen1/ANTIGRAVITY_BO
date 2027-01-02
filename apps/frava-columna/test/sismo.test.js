const test = require('node:test');
const assert = require('node:assert/strict');
const { revisar } = require('../../frava-canal/test/desarrollo');
const { inicial, calcular } = require('../src/ui/datos');
const { memoriaVerificarHtml } = require('../src/draw/memoriaVerificar');
const { planoColumnaHtml, planoColumnaDxf } = require('../src/draw/planosColumna');
const { despiece, avisoSeparacion, acerosCsv } = require('../src/draw/acerosColumna');

const caso = cambios => calcular('verificar', { ...inicial.verificar, h: 500, barrasY: 4, Mux: 60, disipacion: 'especial', ...cambios });
const medidas = { altura: 3, separacionEstribos: 120 };

test('La luz libre solo se valida con DMO o DES', () => {
  const dmi = caso({ disipacion: 'minima', lu: '' });
  assert.deepEqual(dmi, caso({ disipacion: undefined }));
  assert.equal(dmi.resultado.sismo, undefined);
  assert.equal(caso({ lu: '' }).ok, false);
  assert.equal(caso({ disipacion: 'moderada', lu: 0 }).ok, false);
  assert.equal(caso({ fyt: 0 }).ok, false);
});

test('En DES se omite Vc solo por debajo del umbral y en los extremos', () => {
  const { resultado, avisos } = caso({ Pu: 249, Vux: 200 });
  assert.equal(resultado.sismo.corteLo.x.Vc, 0);
  assert.ok(resultado.cortante.x.Vc > 0);
  assert.equal(caso({ Pu: 250, Vux: 200 }).resultado.sismo.corteLo, null);
  assert.match(avisos.join(' '), /como viga/);
  assert.equal(resultado.detalle.empalme.traccion, true);
  assert.equal(resultado.sismo.cumple, true);
  assert.equal(avisoSeparacion(null, 120, resultado.sismo), undefined);
  assert.match(avisoSeparacion(null, 130, resultado.sismo), /12 cm/);
});

test('Niveles simétricos, grapas por nivel, extremos superpuestos y paso de obra menor', () => {
  const { entrada: datos } = caso();
  const plano = { tipo: 'verificar', datos, ...medidas };
  const { nivel, piezas, sc } = despiece(plano);
  assert.deepEqual([sc, piezas, nivel(10), nivel(piezas - 11)], [50, 38, 500, 2500]);
  for (let i = 1; i < piezas; i++) assert.ok(nivel(i) - nivel(i - 1) <= 120);
  assert.match(acerosCsv(plano), /Grapa Y,10,38,/);
  assert.equal(despiece({ ...plano, altura: 0.92 }).piezas, 19);
  assert.equal(despiece({ ...plano, separacionEstribos: 40 }).piezas, 76);
  for (const generar of [planoColumnaHtml, planoColumnaDxf]) {
    const texto = generar(plano);
    assert.match(texto, /c\/5 cm en Lo · c\/12 cm en el centro/);
    assert.match(texto, /Lo = 500 mm/);
    assert.match(texto, /mitad central.*10 cm/);
  }
});

test('La memoria desarrolla los límites sísmicos y controla el paso elegido', () => {
  for (const disipacion of ['moderada', 'especial']) {
    for (const d of [{}, { Pu: 190, Vux: 200, Vuy: 80 }, { seccion: 'circular' },
      { seccion: 'circular', refuerzoTransversal: 'espiral', Vux: 250 }, { estribo: 8, fc: 20 }]) {
      const { entrada, resultado } = caso({ ...d, disipacion });
      const html = memoriaVerificarHtml(entrada, resultado, { medidas });
      revisar('columna-verificar-0', html);
      assert.match(html, /Separación de obra · C.21/);
      assert.doesNotMatch(html, /NaN|Infinity|undefined|No se incluyen los requisitos sísmicos/);
    }
  }
});

test('Una separación confinada nula no produce niveles infinitos ni una resistencia ficticia', () => {
  const { entrada, resultado, avisos } = caso({ Pu: 180, Vux: 6000 });
  assert.equal(resultado.sismo.separacionConfinada, 0);
  assert.equal(resultado.cumple, false);
  assert.match(avisos.join(' '), /No hay separación confinada positiva/);
  const html = memoriaVerificarHtml(entrada, resultado, { medidas });
  revisar('columna-verificar-0', html);
  assert.doesNotMatch(html, /Infinity|NaN|undefined/);
  assert.match(planoColumnaHtml({ tipo: 'verificar', datos: entrada, ...medidas }), /Sin separación admisible en Lo/);
});

test('La espiral conserva un solo paso y controla el mínimo libre de obra', () => {
  const { entrada, resultado } = caso({ seccion: 'circular', refuerzoTransversal: 'espiral' });
  const z = resultado.sismo;
  assert.equal(z.separacionConfinada, z.separacionCentral);
  assert.equal(z.separacionEmpalme, null);
  assert.match(avisoSeparacion(null, 30, z), /2.5 cm/);
  assert.equal(avisoSeparacion(null, 35, z), undefined);
  assert.equal(despiece({ datos: entrada, ...medidas }).piezas, 1);
});
