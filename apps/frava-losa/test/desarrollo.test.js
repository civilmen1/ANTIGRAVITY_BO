const test = require('node:test');
const assert = require('node:assert/strict');
const { casos, revisar } = require('../../frava-canal/test/desarrollo');
const { calcular, inicial } = require('../src/ui/datos');

for (const { id, tipo, datos } of [...casos('losa'), ...casos('losa', 'losa_v2'), ...casos('losa', 'losa_vigueta')]) {
  test('Desarrollo · ' + id, () => {
    const nombre = 'memoria' + tipo[0].toUpperCase() + tipo.slice(1);
    const memoria = require('../src/draw/' + nombre)[nombre + 'Html'];
    const d = { ...inicial[tipo], ...datos };
    if (tipo === 'directo') d.vano = datos.vano ?? 'interior';
    if (tipo === 'vigueta') {
      d.cargaMuerta = datos.cargaMuerta ?? 0;
      d.apoyo = datos.apoyo;
    }
    const { ok, entrada, resultado } = calcular(tipo, d);
    if (!ok) return assert.match(id, /mal|pan-una-direccion|pan-luces-cambiadas|dir-relacion/);
    revisar('losa-' + tipo + '-0', memoria(entrada, resultado));
  });
}

test('Memorias de ejemplo de tools, incluidas alternativas sin serie y geometría insuficiente', () => {
  const { execFileSync } = require('node:child_process');
  const { readFileSync, readdirSync } = require('node:fs');
  const { join } = require('node:path');
  execFileSync(process.execPath, [require.resolve('../tools/memorias_losa')]);
  const carpeta = join(__dirname, '../tools/salida/memorias_losa');
  for (const archivo of readdirSync(carpeta).filter(n => n.endsWith('.json'))) {
    const { tipo } = JSON.parse(readFileSync(join(carpeta, archivo), 'utf8'));
    revisar('losa-' + tipo + '-0', readFileSync(join(carpeta, archivo.replace('.json', '.html')), 'utf8'));
  }
});
