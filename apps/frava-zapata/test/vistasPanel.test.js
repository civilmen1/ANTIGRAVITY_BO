const test = require('node:test');
const assert = require('node:assert/strict');

test('Zapata recorta planta y perfil y conserva cotas legibles en un panel de 300 px', () => {
  const { calcular, inicial } = require('../src/ui/datos');
  const { vistaZapata } = require('../src/draw/planosZapata');
  const { cajaSvg } = require('../../frava-canal/src/draw/encuadre');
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
  const { BASE } = require('../src/ui/datosPilote');
  const { calcularPilote } = require('../src/calc/pilote');
  const { vistaZapata } = require('../src/draw/planosZapata');
  const { cajaSvg } = require('../../frava-canal/src/draw/encuadre');
  const svg = vistaZapata({ entrada: BASE, ...calcularPilote(BASE) }, 'planta');
  const [x, y, w, h] = cajaSvg(svg);
  const [, cx, cy, radio] = svg.match(/<circle cx="([^"]+)" cy="([^"]+)" r="([^"]+)"/).map(Number);
  assert.ok(cx - radio > x && cx + radio < x + w && cy - radio > y && cy + radio < y + h);
});
