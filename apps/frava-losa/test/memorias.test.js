const test = require('node:test');
const assert = require('node:assert/strict');
const { calcular, inicial } = require('../src/ui/datos');
const { esquemaBordes, memoriaPanelHtml, resumenPanel } = require('../src/draw/memoriaPanel');
const { memoriaDirectoHtml } = require('../src/draw/memoriaDirecto');

test('Los nueve esquemas coinciden con los bordes largos y cortos continuos de la ficha', () => {
  const casos = [[0, 0], [2, 2], [0, 2], [1, 1], [2, 0], [1, 0], [0, 1], [1, 2], [2, 1]];
  casos.forEach(([largos, cortos], i) => {
    const svg = esquemaBordes(i + 1);
    assert.equal((svg.match(/H\d+" stroke-width="6"/g) || []).length, largos);
    assert.equal((svg.match(/V\d+" stroke-width="6"/g) || []).length, cortos);
  });
});

test('Campos vacíos no reactivan valores por defecto y las notas persisten', () => {
  for (const [tipo, clave] of [['panel', 'fy'], ['directo', 'betaT']]) {
    const r = calcular(tipo, { ...inicial[tipo], [clave]: '' });
    assert.equal(r.ok, false);
    assert.ok(r.errores.length && r.notas.length);
  }
});

test('Luz mínima aplicada, aviso y veredicto de la luz ingresada', () => {
  const { entrada, resultado } = calcular('directo', { ...inicial.directo, ln: '3,1', vano: 'interior' });
  assert.equal(entrada.ln, 3.1);
  assert.equal(resultado.avisos.length, 1);
  const html = memoriaDirectoHtml(entrada, resultado);
  assert.ok(html.includes(resultado.avisos[0].replace(/(\d),(?=\d)/g, '$1.')));
  assert.match(html, /Veredicto global · No cumple/);
  assert.match(html, /Momento total: negativo exterior<\/td><td>—/);
});

test('Sobrecarga extrema identifica cortante, espesor y cada franja sin solución', () => {
  const { entrada, resultado: r } = calcular('panel', { ...inicial.panel, caso: 4, cargaViva: 5000, h: 70 });
  assert.equal(r.avisos.length, 12);
  assert.equal(r.avisos.filter(t => t.startsWith('Esquina')).length, 4);
  assert.equal(resumenPanel(entrada, r).controles.some(([, , ok]) => ok), false);
  const html = memoriaPanelHtml(entrada, r, { proyecto: '<obra>', revision: 1,
    revisiones: [{ rev: 0, motivo: 'Inicial' }, { rev: 1, motivo: 'Ajuste de carga' }] });
  assert.match(html, /&lt;obra&gt;/);
  assert.match(html, /Inicial.*Ajuste de carga/s);
  assert.doesNotMatch(html, /undefined|NaN|FRAVA Canal/);
  for (const texto of r.avisos) assert.ok(html.includes(texto));
});
