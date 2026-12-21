const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { calcular, inicial } = require('../src/ui/datos');
const { memoriaFlexionHtml } = require('../src/draw/memoriaFlexion');
const { memoriaCortanteHtml } = require('../src/draw/memoriaCortante');
const { memoriaFlechaHtml } = require('../src/draw/memoriaFlecha');

const memorias = { flexion: memoriaFlexionHtml, cortante: memoriaCortanteHtml, flecha: memoriaFlechaHtml };
const casos = {
  'viga-flexion': inicial.flexion,
  'viga-cortante': inicial.cortante,
  'viga-flecha': inicial.flecha,
  'viga-flecha-diferida': { ...inicial.flecha, L: 7, wD: 18, wL: 12, diametro: 25,
    fraccionSostenida: 0.3, AsCompresion: 402, limiteTotal: 480 },
};

if (require.main === module) {
  const carpeta = join(__dirname, 'salida', 'memorias_viga');
  mkdirSync(carpeta, { recursive: true });
  for (const [id, datos] of Object.entries(casos)) {
    const tipo = id.split('-')[1];
    const { ok, errores, entrada, resultado } = calcular(tipo, datos);
    if (!ok) throw new Error(id + ' · ' + errores.join(' '));
    writeFileSync(join(carpeta, id + '.html'), memorias[tipo](entrada, resultado));
    writeFileSync(join(carpeta, id + '.json'), JSON.stringify({ tipo, entrada, resultado }, null, 2) + '\n');
  }
}

module.exports = { casos, memorias };
