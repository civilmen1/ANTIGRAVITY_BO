const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { calcular, inicial } = require('../src/ui/datos');
const { memoriaZapataHtml } = require('../src/draw/memoriaZapata');

const casos = {
  'zapata-centrada': inicial.verificar,
  'zapata-momento': { ...inicial.verificar, B: 2.4, MxD: 40, MxL: 25 },
  'zapata-despegue': { ...inicial.verificar, B: 2.2, PD: 150, PL: 50, MxD: 110, MxL: 40 },
  'zapata-dimensionada': inicial.dimensionar,
};

if (require.main === module) {
  const carpeta = join(__dirname, 'salida', 'memorias_zapata');
  mkdirSync(carpeta, { recursive: true });
  for (const [id, datos] of Object.entries(casos)) {
    const tipo = id === 'zapata-dimensionada' ? 'dimensionar' : 'zapata';
    const { ok, errores, entrada, resultado } = calcular(tipo === 'zapata' ? 'verificar' : tipo, datos);
    if (!ok) throw new Error(id + ' · ' + errores.join(' '));
    writeFileSync(join(carpeta, id + '.html'), memoriaZapataHtml(entrada, resultado));
    writeFileSync(join(carpeta, id + '.json'), JSON.stringify({ tipo, entrada, resultado }, null, 2) + '\n');
  }
}

module.exports = { casos };
