const test = require('node:test');
const assert = require('node:assert/strict');
const { revisar } = require('../../frava-canal/test/desarrollo');
const { inicial, calcular } = require('../src/ui/datos');
const { verificarColumna } = require('../src/calc/verificar');
const { memoriaVerificarHtml } = require('../src/draw/memoriaVerificar');
const { planoColumnaHtml, planoColumnaDxf } = require('../src/draw/planosColumna');
const { acerosCsv, avisoSeparacion } = require('../src/draw/acerosColumna');

const base = { ...inicial.verificar, h: 500, barrasY: 4, Mux: 60 };
const obra = { altura: 3, separacionEstribos: 250 };
const caso = calcular('verificar', { ...base, Vux: '-300', Vuy: '260' });

test('Sin cortante se conserva la verificación anterior y se validan los nuevos campos', () => {
  const { entrada, resultado } = calcular('verificar', base);
  const { Vux, Vuy, fyt, ...anterior } = entrada;
  assert.deepEqual([Vux, Vuy, fyt], [0, 0, 420]);
  assert.equal(resultado.cortante, undefined);
  assert.deepEqual(verificarColumna(entrada), verificarColumna(anterior));
  for (const datos of [{ Vux: '' }, { Vuy: NaN }, { Vux: 100, fyt: 0 }, { Vuy: 50, estribo: 0 }]) {
    assert.equal(calcular('verificar', { ...base, ...datos }).ok, false);
  }
});

test('Los ejes usan sus propias grapas y rige la menor separación', () => {
  const { x, y, separacionMaxima } = caso.resultado.cortante;
  assert.deepEqual([x.Vu, y.Vu, x.d, y.d], [300, 260, 440, 340]);
  assert.deepEqual([x.Av, y.Av], [50 * Math.PI, 75 * Math.PI]);
  assert.deepEqual([x.s, y.s, separacionMaxima], [140, 170, 140]);
  assert.match(caso.notas.join(' '), /por separado/);
  assert.equal(avisoSeparacion(caso.resultado.cortante, 140), undefined);
  const extremo = verificarColumna({ ...caso.entrada, Vux: 5000 });
  assert.equal(extremo.resultado.cumple, false);
  assert.match(extremo.avisos.join(' '), /C\.11\.4\.7\.9/);
});

test('La memoria comprueba la resistencia con la separación ingresada', () => {
  for (const [s, resistencia, estado] of [[250, '235.35', 'No cumple'], [140, '303.77', 'Cumple']]) {
    const html = memoriaVerificarHtml(caso.entrada, caso.resultado, { medidas: { ...obra, separacionEstribos: s } });
    revisar('columna-verificar-0', html);
    assert.ok(html.includes('Cortante X · Vu ≤ φVn</td><td>300.00 kN</td><td>≤ ' + resistencia + ' kN'));
    assert.match(html, /Cortante Y · Vu ≤ φVn/);
    assert.ok(html.split('Separación de obra · C.11').at(-1).split('</tr>')[0].includes('>' + estado + '<'));
    assert.doesNotMatch(html, /NaN|undefined|Infinity/);
  }
});

test('Lámina y planilla mantienen los 250 mm aunque se requieran 140 mm', () => {
  const plano = { ...obra, tipo: 'verificar', datos: caso.entrada };
  for (const generar of [planoColumnaHtml, planoColumnaDxf]) {
    const texto = generar(plano);
    assert.match(texto, /Vux \/ Vuy/);
    assert.match(texto, /-300 \/ 260 kN/);
    assert.match(texto, /250 mm excesiva.*140 mm/);
  }
  assert.match(acerosCsv(plano), /Estribo,10,13,/);
});

test('La espiral usa la resultante y el cortante bajo no impone paso', () => {
  const datos = { ...base, seccion: 'circular', refuerzoTransversal: 'espiral', Vux: -150, Vuy: 200 };
  const { x, y } = calcular('verificar', datos).resultado.cortante;
  assert.deepEqual([x.Vu, x.d, y], [250, 400, null]);
  const bajo = calcular('verificar', { ...datos, Vux: 0, Vuy: -5 });
  assert.equal(bajo.resultado.cortante.separacionMaxima, null);
  const html = memoriaVerificarHtml(bajo.entrada, bajo.resultado, { medidas: { ...obra, separacionEstribos: 60 } });
  revisar('columna-verificar-0', html);
  assert.match(html, /Cortante resultante · Vu ≤ φVn/);
  assert.doesNotMatch(html, /NaN|undefined|Infinity|Separación de obra · C.11/);
});
