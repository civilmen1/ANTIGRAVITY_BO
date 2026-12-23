const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { calcular, inicial } = require('../src/ui/datos');
const { memoriaPanelHtml } = require('../src/draw/memoriaPanel');
const { memoriaDirectoHtml } = require('../src/draw/memoriaDirecto');
const { memoriaUnaDireccionHtml } = require('../src/draw/memoriaUnaDireccion');
const { memoriaNervadaHtml } = require('../src/draw/memoriaNervada');

const { memoriaViguetaHtml } = require('../src/draw/memoriaVigueta');

const memorias = { vigueta: memoriaViguetaHtml, panel: memoriaPanelHtml, directo: memoriaDirectoHtml,
  unaDireccion: memoriaUnaDireccionHtml, nervada: memoriaNervadaHtml };

const casos = {
  'losa-vigueta': ['vigueta', inicial.vigueta],
  'losa-vigueta-doble': ['vigueta', { ...inicial.vigueta, paso: 610, h: 250, ln: 6, cargaViva: 3 }],
  'losa-vigueta-corta': ['vigueta', { ...inicial.vigueta, serie: 'VT10', ln: 5.5 }],
  'losa-vigueta-sin-serie': ['vigueta', { ...inicial.vigueta, ln: 7.5, h: 150, cargaViva: 5 }],
  'losa-interior': ['panel', inicial.panel],
  'losa-esquina': ['panel', { ...inicial.panel, la: 3, lb: 6, caso: 4 }],
  'losa-delgada': ['panel', { ...inicial.panel, h: 100 }],
  'losa-directo': ['directo', inicial.directo],
  'losa-maciza': ['unaDireccion', inicial.unaDireccion],
  'losa-continua': ['unaDireccion', { ...inicial.unaDireccion, tramo: 'extremo', vanos: 2, ln: 3, h: 130 }],
  'losa-voladizo': ['unaDireccion', { ...inicial.unaDireccion, tramo: 'voladizo', ln: 1.5 }],
  'losa-maciza-delgada': ['unaDireccion', { ...inicial.unaDireccion, h: 120 }],
  'losa-nervada': ['nervada', inicial.nervada],
  'losa-nervada-continua': ['nervada', { ...inicial.nervada, tramo: 'extremo', ln: 5.5, h: 300, bw: 120 }],
  'losa-nervada-geometria': ['nervada', { ...inicial.nervada, aligeramiento: 'removible', pesoAligeramiento: 0, s: 700 }],
};

const carpeta = join(__dirname, 'salida', 'memorias_losa');
mkdirSync(carpeta, { recursive: true });
for (const [id, [tipo, datos]] of Object.entries(casos)) {
  const { ok, errores, entrada, resultado } = calcular(tipo, datos);
  if (!ok) throw new Error(id + ' · ' + errores.join(' '));
  const memoria = memorias[tipo];
  writeFileSync(join(carpeta, id + '.html'), memoria(entrada, resultado));
  writeFileSync(join(carpeta, id + '.json'), JSON.stringify({ tipo, entrada, resultado }, null, 2) + '\n');
}
