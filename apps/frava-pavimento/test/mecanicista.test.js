const test = require('node:test');
const assert = require('node:assert/strict');
const { respuestasMulticapa } = require('../src/calc/multicapa');
const { calcularMecanicista, carpetaMinima } = require('../src/calc/mecanicista');
const { mapasPavimento } = require('../src/draw/mapasPavimento');
const { memoriaMecanicistaHtml } = require('../src/draw/memoriaMecanicista');
const { planoPavimentoDxf, planoPavimentoHtml } = require('../src/draw/planosPavimento');
const { revisar } = require('../../frava-canal/test/desarrollo');
const { ejemplos } = require('../tools/ejemplos_mecanicista');
const { calcular } = require('../src/ui/datos');

test('Cinco capas adheridas · continuidad fuera del eje y presión en la superficie', () => {
  const capas = [.12, .20, .30, .40, null].map((h, i) =>
    ({ E: 2e6 / (i + 1), nu: .3 + i * .05, ...(h && { h }) }));
  const puntos = [0, .1, .2].map(r => ({ z: 0, r, capa: 0 }));
  let z = 0;
  for (let i = 0; i < 4; i++) {
    z += capas[i].h;
    for (const capa of [i, i + 1]) puntos.push({ z, r: .08, capa });
  }
  const s = respuestasMulticapa(capas, { q: 500, a: .1 }, puntos);
  for (const [i, q] of [500, 250, 0].entries()) assert.ok(Math.abs(s[i].sz - q) < 1e-8);
  for (let i = 3; i < s.length; i += 2) {
    for (const k of ['sz', 'tau', 'uz', 'er', 'et']) assert.ok(Math.abs(s[i][k] - s[i + 1][k]) < 1e-9);
  }
});

test('Rueda doble · simetría y valores de diseño en los dos mapas', () => {
  const caso = calcular('mecanicista', ejemplos['dap06-1']);
  const [dano, bulbo] = mapasPavimento('mecanicista', caso);
  const centro = m => m.valores[m.ys.indexOf(m.punto.y)][m.xs.indexOf(m.punto.x)];
  assert.equal(centro(dano), caso.resultado.subrasante.dano);
  assert.ok(Math.abs(centro(bulbo) - caso.resultado.subrasante.sz) < .001);
  for (const fila of bulbo.valores) assert.deepEqual(fila, [...fila].reverse());
  assert.equal(carpetaMinima(caso.entrada).h, 29);
});

for (const [id, d] of Object.entries(ejemplos)) {
  test('Memoria y plano mecanicista · ' + id, () => {
    const caso = calcular('mecanicista', d);
    assert.equal(caso.resultado.cumple, id !== 'dap06-1');
    const html = memoriaMecanicistaHtml(d, caso.resultado);
    revisar('pavimento-mecanicista-1', html);
    assert.doesNotMatch(html, /NaN|Infinity|undefined/);
    const via = { carriles: 2, anchoCarril: 3.5, berma: 1, bombeo: 2 };
    for (const generar of [planoPavimentoHtml, planoPavimentoDxf]) {
      const plano = generar({ ...caso, tipo: 'mecanicista', via });
      assert.doesNotMatch(plano, /NaN|Infinity|undefined/);
      assert.match(plano, /HUELLAS Y CONTROL DE CAPAS/);
      assert.match(plano, /Subrasante/);
      assert.equal(plano.includes('Subbase granular'), !!d.subbase);
    }
  });
}

test('La ley de cemento cambia por encima de 10000 MPa', () => {
  const d = ejemplos.cemento;
  const r = calcularMecanicista({ ...d, base: { ...d.base, E: 11000 }, R: 50, So: 0, Sw: 0 }).resultado;
  assert.equal(r.FS, 1);
  assert.equal(r.base.Nadm, (150 / r.base.epsilon) ** 18);
  assert.equal(r.carpeta.Nadm, Infinity);
  assert.equal(r.carpeta.dano, 0);
});
