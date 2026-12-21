const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { calcular, inicial } = require('../src/ui/datos');
const { memoriaPanelHtml } = require('../src/draw/memoriaPanel');
const { memoriaDirectoHtml } = require('../src/draw/memoriaDirecto');

const casos = {
  'losa-interior': ['panel', inicial.panel],
  'losa-esquina': ['panel', { ...inicial.panel, la: 3, lb: 6, caso: 4 }],
  'losa-delgada': ['panel', { ...inicial.panel, h: 100 }],
  'losa-directo': ['directo', inicial.directo],
};

const carpeta = join(__dirname, 'salida', 'memorias_losa');
mkdirSync(carpeta, { recursive: true });
for (const [id, [tipo, datos]] of Object.entries(casos)) {
  const { ok, errores, entrada, resultado } = calcular(tipo, datos);
  if (!ok) throw new Error(id + ' · ' + errores.join(' '));
  const memoria = tipo === 'panel' ? memoriaPanelHtml : memoriaDirectoHtml;
  writeFileSync(join(carpeta, id + '.html'), memoria(entrada, resultado));
  writeFileSync(join(carpeta, id + '.json'), JSON.stringify({ tipo, entrada, resultado }, null, 2) + '\n');
}
