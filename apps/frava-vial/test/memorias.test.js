const test = require('node:test');
const assert = require('node:assert/strict');
const { inicialCajon, inicialCuneta, formularioCajon, formularioCuneta } = require('../src/ui/datos');
const { calcularCuneta } = require('../src/calc/cuneta');
const { memoriaCunetaHtml } = require('../src/draw/memoriaCuneta');
const { memoriaCajonHtml } = require('../src/draw/memoriaCajon');
const { casos } = require('../tools/memorias_vial');

test('los formularios abren los ejemplos publicados y omiten campos inactivos', () => {
  const cajon = formularioCajon(inicialCajon);
  assert.equal(cajon.resultado.control, 'entrada');
  assert.equal(cajon.entrada.longitudCorona, undefined);
  assert.equal(formularioCuneta(inicialCuneta).resultado.Lmax, null);
  const racional = formularioCuneta({ ...inicialCuneta, metodo: 'racional', Q: 'inactivo', fClima: '1,2' });
  assert.equal(racional.entrada.Q, undefined);
  assert.equal(racional.resultado.Qd, casos['cuneta-racional'].fClima * 0.1);
});

test('la cuneta racional cumple e imprime la longitud que agota su capacidad', () => {
  const d = casos['cuneta-racional'];
  const r = calcularCuneta(d).resultado;
  assert.ok(r.cumple && r.Lmax > d.longitud);
  const limite = calcularCuneta({ ...d, longitud: r.Lmax }).resultado;
  assert.ok(Math.abs(limite.y - d.h) < 1e-12);
  const html = memoriaCunetaHtml(d, r);
  assert.ok(html.includes(`<td>Longitud máxima Lmax</td><td>${r.Lmax.toFixed(1)}</td>`));
  assert.ok(html.includes('Cálculo: FRAVA Vial v1.0.0'));
});

test('la memoria sin corona omite el reparto y escapa el proyecto', () => {
  const { entrada, resultado } = formularioCajon(inicialCajon);
  const html = memoriaCajonHtml(entrada, resultado, { proyecto: '<obra>' });
  assert.match(html, /&lt;obra&gt;/);
  assert.match(html, /FV-CAJ-/);
  assert.doesNotMatch(html, /corona/i);
});

test('borrar un dato obligatorio no activa valores implícitos ni cambia de método', () => {
  for (const campo of ['n', 'fClima', 'nCeldas']) {
    assert.equal(formularioCajon({ ...inicialCajon, [campo]: '' }).ok, false);
  }
  assert.match(formularioCuneta({ ...inicialCuneta, Q: '' }).errores[0], /caudal Q/);
});

test('estructura TESA presenta fuentes, recubrimientos, armadura y falla por cortante', () => {
  const { calcularCajonEstructura } = require('../src/calc/cajonEstructura');
  const { memoriaEstructuraHtml } = require('../src/draw/memoriaEstructura');
  const d = casos['estructura-tesa'];
  const r = calcularCajonEstructura(d).resultado;
  const html = memoriaEstructuraHtml(d, r);
  assert.deepEqual([...html.matchAll(/<h2>\d+\. (.*?)<\/h2>/g)].map(m => m[1]), [
    'Datos de entrada', 'Método y ecuaciones', 'Desarrollo numérico', 'Resultados · Cargas', 'Solicitaciones', 'Armadura',
    'Verificaciones', 'Observaciones', 'Control del documento',
  ]);
  for (const cita of ['FV-EST-', 'AASHTO LRFD', 'Rodríguez', 'CulvertCalc', 'LTRC', 'TESA',
    'Recubrimiento exterior de losa inferior', 'Ø16 c/12.5 cm', 'FRAVA Vial v']) assert.ok(html.includes(cita), cita);
  assert.match(html.split('Verificaciones')[1].split('Observaciones')[0], /No cumple.*cortante/);
  assert.doesNotMatch(html, /preliminar|NaN|Infinity|undefined/i);
});
