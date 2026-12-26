const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { codigoDocumento, esc, num } = require('../src/draw/controlDocumento');
const { calcularCanal } = require('../src/calc/canal');
const { calcularResalto } = require('../src/calc/resalto');
const { metodoTramosFijos } = require('../src/calc/remanso');
const { calcularAforo } = require('../src/calc/aforos');
const { memoriaHtml } = require('../src/draw/memoria');
const { memoriaResaltoHtml } = require('../src/draw/memoriaResalto');
const { memoriaRemansoHtml } = require('../src/draw/perfilRemanso');
const { memoriaAforoHtml } = require('../src/draw/memoriaAforo');
const { A } = require('./casosDxf');

test('código FNV-1a determinístico e independiente del orden de las claves', () => {
  const entrada = { Q: 1, dims: { z: 2, b: 3 } };
  const codigo = codigoDocumento('CAN', entrada);
  assert.equal(codigo, codigoDocumento('CAN', entrada));
  assert.equal(codigo, codigoDocumento('CAN', { dims: { b: 3, z: 2 }, Q: 1 }));
  assert.notEqual(codigo, codigoDocumento('CAN', { ...entrada, Q: 2 }));
  assert.equal(codigoDocumento('CAN', {}), 'FC-CAN-65B825');
  for (const tipo of ['CAN', 'RES', 'REM', 'AFO']) {
    assert.match(codigoDocumento(tipo, entrada), /^FC-(CAN|RES|REM|AFO)-[0-9A-F]{6}$/);
  }
});

test('utilidades de escape HTML y formato numérico', () => {
  assert.equal(esc('<&>"'), '&lt;&amp;&gt;&quot;');
  for (const valor of [null, undefined, NaN]) assert.equal(num(valor), '—');
});

const memorias = [
  ['CAN', 'memoria', memoriaHtml, () => calcularCanal(A)],
  ['RES', 'memoriaResalto', memoriaResaltoHtml, () => calcularResalto({
    seccion: 'trapezoidal', dims: { b: 2, z: 0.625 }, Q: 5, y1: 0.4,
  })],
  ['REM', 'perfilRemanso', memoriaRemansoHtml, () => metodoTramosFijos({
    seccion: 'rectangular', dims: { b: 3 }, Q: 1, n: 0.025, S0: 0,
    y1: 1, dx: -10, tramos: 2,
  })],
  ['AFO', 'memoriaAforo', memoriaAforoHtml, () => calcularAforo({
    tipo: 'orificio', diametro: 0.2, h: 0.3,
  })],
];
const secciones = [
  'Datos', 'Método y ecuaciones', 'Desarrollo numérico', 'Resultados', 'Verificaciones', 'Observaciones',
  'Trazabilidad de datos y criterios', 'Validación del método',
  'Alcance y limitaciones', 'Control del documento',
];

for (const [tipo, , generar, calcular] of memorias) {
  test(`control documental de la memoria ${tipo}`, () => {
    const resultado = calcular();
    if (tipo !== 'REM') assert.equal(resultado.ok, true);
    const html = generar(resultado, { version: '1.2.3', fecha: '04/12/2026' });
    for (const texto of [
      'Rev. 0', 'Elaboró', 'Revisó', 'Aprobó', 'Registro profesional (SIB)', 'Firma',
      'Cálculo: FRAVA Canal v1.2.3', '04/12/2026',
      'Página generada automáticamente',
    ]) {
      assert.ok(html.includes(texto), texto);
    }
    assert.match(html, new RegExp(`FC-${tipo}-[0-9A-F]{6}\\b`));
    const titulos = Array.from(html.matchAll(/<h2>([^<]+)<\/h2>/g), ([, titulo]) => titulo);
    assert.equal(titulos.length, secciones.length);
    secciones.forEach((nombre, i) => assert.ok(titulos[i].startsWith(`${i + 1}. ${nombre}`), titulos[i]));
    assert.doesNotMatch(html, /undefined|NaN|null/);
    assert.doesNotMatch(html, /PRELIMINAR/);

    const personalizada = generar(resultado, { codigo: 'OBRA<&>', revision: 2, usuario: '<Autor>' });
    assert.match(personalizada, /<td>OBRA&lt;&amp;&gt;<\/td>/);
    assert.match(personalizada, /@bottom-left\{content:"OBRA\\3c &> · Rev\. 2"/);
    assert.equal(personalizada.match(/Rev\. 2/g)?.length, 2);
    assert.match(personalizada, /Cálculo: FRAVA Canal vs\/v<br>&lt;Autor&gt;/);
  });
}

test('las memorias comparten la única implementación de escape', () => {
  for (const [, archivo] of memorias) {
    const fuente = readFileSync(join(__dirname, '../src/draw', `${archivo}.js`), 'utf8');
    assert.doesNotMatch(fuente, /\b(?:const|function)\s+esc\b/, archivo);
  }
});

test('la memoria conserva el historial completo en orden cronológico', () => {
  const revisiones = ['Primera emisión', 'Ajuste <intermedio>', 'M'.repeat(61)]
    .map((motivo, rev) => ({ rev, fecha: `0${rev + 1}/12/2026`, motivo }));
  const html = memoriaHtml(calcularCanal(A), { revision: 2, revisiones });
  assert.match(html, /class="firmas"[\s\S]*Historial de revisiones/);
  assert.match(html, /Historial de revisiones[\s\S]*0<\/td><td>01\/12\/2026<\/td><td>Primera emisión[\s\S]*Ajuste &lt;intermedio&gt;[\s\S]*M{61}/);
  assert.equal([...html.matchAll(/Rev\. 2/g)].length, 2);

  const inicial = memoriaHtml(calcularCanal(A), { revision: -1, fecha: '04/12/2026' });
  assert.equal([...inicial.matchAll(/Rev\. 0/g)].length, 2);
  assert.match(inicial, /<td>0<\/td><td>04\/12\/2026<\/td><td>Emisión inicial/);
});

test('El desarrollo conserva cinco cifras y el signo menos matemático para cualquier fuerza', () => {
  const { desarrolloHtml } = require('../src/draw/controlDocumento');
  const html = desarrolloHtml([-382.056, -0.057458, 0.057458].map(valor => ({
    grupo: 'Cortante', concepto: 'Fuerza', formula: 'V = P/2', sustitucion: `${2 * valor}/2`, valor, unidad: 'kN',
  })));
  assert.match(html, /class="valor">−382.06</);
  assert.match(html, /class="sustitucion">−0.114916\/2</);
  assert.match(html, /class="valor">−0.057458</);
  assert.match(html, /class="valor">0.057458</);
});
