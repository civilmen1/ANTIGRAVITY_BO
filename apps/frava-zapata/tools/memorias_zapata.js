const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { calcular, inicial } = require('../src/ui/datos');
const { memoriaZapataHtml } = require('../src/draw/memoriaZapata');

const { memoriaCombinadaHtml } = require('../src/draw/memoriaCombinada');
const { memoriaCabezalHtml } = require('../src/draw/memoriaCabezal');

const memorias = { zapata: memoriaZapataHtml, dimensionar: memoriaZapataHtml,
  combinada: memoriaCombinadaHtml, cabezal: memoriaCabezalHtml };

const casos = {
  'combinada-lindero': inicial.combinada,
  'combinada-interior': { ...inicial.combinada, L: 7, a1: 1.2 },
  'combinada-delgada': { ...inicial.combinada, h: 0.4 },
  'cabezal-4': inicial.cabezal,
  'cabezal-6-momento': { ...inicial.cabezal, nx: 3, PD: 1800, PL: 1000, h: 1.1, MxD: 150, MxL: 80 },
  'cabezal-2': { ...inicial.cabezal, ny: 1, PD: 600, PL: 350 },
  'cabezal-capacidad': { ...inicial.cabezal, Radm: 400 },
  'zapata-centrada': inicial.verificar,
  'zapata-momento': { ...inicial.verificar, B: 2.4, MxD: 40, MxL: 25 },
  'zapata-despegue': { ...inicial.verificar, B: 2.2, PD: 150, PL: 50, MxD: 110, MxL: 40 },
  'zapata-dimensionada': inicial.dimensionar,
};

if (require.main === module) {
  const carpeta = join(__dirname, 'salida', 'memorias_zapata');
  mkdirSync(carpeta, { recursive: true });
  for (const [id, datos] of Object.entries(casos)) {
    const tipo = id === 'zapata-dimensionada' ? 'dimensionar' : id.split('-')[0];
    const { ok, errores, entrada, resultado } = calcular(tipo === 'zapata' ? 'verificar' : tipo, datos);
    if (!ok) throw new Error(id + ' · ' + errores.join(' '));
    writeFileSync(join(carpeta, id + '.html'), memorias[tipo](entrada, resultado));
    writeFileSync(join(carpeta, id + '.json'), JSON.stringify({ tipo, entrada, resultado }, null, 2) + '\n');
  }
}

module.exports = { casos };
