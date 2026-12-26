const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { revisarDesarrollo } = require('../../../web/desarrollo');

// Los programas casos_*.js reciben el JSON que generan estos validadores.
function casos(app, archivo = app) {
  return JSON.parse(execFileSync('python3', ['-B', '-c',
    `import json, sys; sys.path.insert(0, 'tools'); from validar_${archivo} import casos; print(json.dumps(casos()))`],
  { cwd: __dirname + '/../../frava-' + app, encoding: 'utf8' }));
}

function revisar(id, html, { sinControles = false } = {}) {
  const pasos = Array.from(html.matchAll(/<tr data-paso>([\s\S]*?)<\/tr>/g), ([, fila]) =>
    Array.from(fila.matchAll(/class="(?:concepto|formula|sustitucion|valor|unidad)">([^<]*)</g), m => m[1]));
  const tabla = html.match(/<table class="controles">([\s\S]*?)<\/table>/)?.[1] ?? '';
  const calculados = Array.from(tabla.matchAll(/<tr><td>([^<]*)<\/td><td>([^<]*)<\/td>/g), m => m.slice(1));
  assert.ok(pasos.length && (calculados.length || (sinControles && html.includes('<p>Sin límites que verificar</p>'))));
  assert.ok(pasos.every(p => p.length === 5));
  assert.match(html, /Método y ecuaciones[\s\S]*Desarrollo numérico[\s\S]*Resultados/);
  const entradas = Array.from(html.split('Método y ecuaciones')[0].matchAll(/<td[^>]*>([-−]?\d+(?:\.\d+)?)<\/td>/g),
    m => Number(m[1].replace('−', '-')));
  assert.deepEqual(revisarDesarrollo(id, pasos, calculados, entradas), []);
  return pasos;
}

module.exports = { casos, revisar };
