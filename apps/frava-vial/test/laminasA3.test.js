const test = require('node:test');
const assert = require('node:assert/strict');
const { DG14, TESA, EJ53 } = require('../src/ui/datos');
const { calcularPlanos, planoVialHtml, planoVialDxf } = require('../src/draw/planosVial');

test('El cajón identifica el acero del corte y muestra el conducto completo en la segunda hoja', () => {
  const caso = calcularPlanos({ tipo: 'cajon', hidraulica: { ...DG14, nCeldas: 3 },
    estructura: { ...TESA, luz: DG14.B, altura: DG14.D, celdas: 3 } });
  for (const generar of [planoVialHtml, planoVialDxf]) {
    const corte = generar(caso, 'seccion');
    assert.doesNotMatch(corte, /vSalida/);
    assert.doesNotMatch(corte, /cm = c\//);
    assert.match(corte, /Velocidad de salida/);
    for (const posicion of ['P1', 'P2', 'P3', 'P4']) {
      assert.ok(corte.includes(posicion + ' · '));
      assert.ok(corte.includes('>' + posicion + '<') || corte.includes('\n' + posicion + '\n'));
    }
    const perfil = generar(caso, 'perfil');
    for (const texto of ['Rasante · Hf', 'Solera · S', 'PLANTA DEL TRAMO', 'VISTA ISOMÉTRICA']) {
      assert.ok(perfil.includes(texto), texto);
    }
  }
});

test('La cuneta acota el borde libre solo cuando queda altura disponible', () => {
  for (const h of [EJ53.h, .01]) {
    const caso = calcularPlanos({ tipo: 'cuneta', datos: { ...EJ53, h } });
    for (const generar of [planoVialHtml, planoVialDxf]) {
      const plano = generar(caso, 'seccion');
      assert.ok(plano.includes('z1 = ' + EJ53.z1 + ' (H/V)'));
      assert.ok(plano.includes('z2 = ' + EJ53.z2 + ' (H/V)'));
      assert.equal(plano.includes('Borde libre'), h > caso.agua.y);
      assert.ok(plano.includes('T = ' + caso.agua.T.toFixed(2) + ' m'));
      assert.ok(plano.includes('Flujo · S = ' + (EJ53.SL * 100).toFixed(2) + ' %'));
    }
  }
});
