const assert = require('node:assert/strict');
const test = require('node:test');
const { expo } = require('../app.json');
const { casos, casosObras, casosRed, casosColector } = require('../tools/casos_agua');
const { calcularPoblacion } = require('../src/calc/poblacion');
const { calcularAduccion } = require('../src/calc/aduccion');
const { calcularRed } = require('../src/calc/red');
const { calcularSanitario } = require('../src/calc/sanitario');
const { memoriaPoblacionHtml } = require('../src/draw/memoriaPoblacion');
const { memoriaAduccionHtml } = require('../src/draw/memoriaAduccion');
const { memoriaTanqueHtml } = require('../src/draw/memoriaTanque');
const { memoriaRompePresionHtml } = require('../src/draw/memoriaRompePresion');
const { memoriaRedHtml } = require('../src/draw/memoriaRed');
const { memoriaSanitarioHtml } = require('../src/draw/memoriaSanitario');
const { observaciones } = require('../src/draw/documentoAgua');

const [, tanque, entradaTanque] = casosObras[0];
const [, crp, entradaCrp] = casosObras[2];
const poblacion = calcularPoblacion({
  Po: 5000, anioBase: 2026, t: 20, i: 2.5, metodo: 'geometrico',
  zona: 'altiplano', Do: 100, d: 1, k1: 1.2, k2: 1.8, incendio: 'auto',
});

for (const [nombre, generar, resultado] of [
  ['población', memoriaPoblacionHtml, poblacion],
  ['aducción', memoriaAduccionHtml, calcularAduccion(casos.corto)],
  ['tanque', memoriaTanqueHtml, tanque(entradaTanque)],
  ['CRP', memoriaRompePresionHtml, crp(entradaCrp)],
  ['red', memoriaRedHtml, calcularRed(casosRed.cerrada)],
  ['sanitario', memoriaSanitarioHtml, calcularSanitario(casosColector.colector_caidas)],
]) {
  test(`encabezado y numeración de la memoria de ${nombre}`, () => {
    assert.ok(resultado.ok, resultado.errores?.join('\n'));
    const html = generar(resultado, {});
    assert.doesNotMatch(html, /Canal de riego|s\/v|FRAVA Canal/);
    assert.ok(html.includes(`FRAVA Agua v${expo.version}`));
    assert.ok(html.includes(nombre === 'sanitario' ? 'Sistema de alcantarillado sanitario' : 'Sistema de agua potable'));
    const titulos = [...html.matchAll(/<h2>(.*?)<\/h2>/g)];
    assert.ok(titulos.length > 1);
    titulos.forEach(([, titulo], i) => assert.ok(titulo.startsWith(`${i + 1}. `), titulo));
    assert.doesNotMatch(html, /<\/h2>\s*<h2>/);
    assert.doesNotMatch(html, /Observaciones<\/h2>\s*<ul>\s*<\/ul>/);
  });
}

test('las observaciones vacías tienen texto', () => {
  assert.match(observaciones([]), /Sin observaciones\./);
});
