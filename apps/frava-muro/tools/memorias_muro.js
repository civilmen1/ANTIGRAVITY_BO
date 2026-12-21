const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { calcular, inicial } = require('../src/ui/datos');
const { memoriaVoladizoHtml } = require('../src/draw/memoriaVoladizo');
const { memoriaGravedadHtml } = require('../src/draw/memoriaGravedad');
const { memoriaGavionHtml } = require('../src/draw/memoriaGavion');
const { memoriaTaludHtml } = require('../src/draw/memoriaTalud');

const memorias = { voladizo: memoriaVoladizoHtml, gravedad: memoriaGravedadHtml, gavion: memoriaGavionHtml, talud: memoriaTaludHtml };
const casos = {
  'voladizo-sismo': inicial.voladizo,
  'gravedad-ciclopeo': inicial.gravedad,
  'gavion-man4': inicial.gavion,
  'gavion-sismo': { ...inicial.gavion, kh: 0.1, kv: 0.05, q: 0 },
  'talud-estatico': inicial.talud,
  'talud-sismo': { ...inicial.talud, kh: 0.1, ru: 0.2 },
};

if (require.main === module) {
  const carpeta = join(__dirname, 'salida', 'memorias_muro');
  mkdirSync(carpeta, { recursive: true });
  for (const [id, datos] of Object.entries(casos)) {
    const tipo = id.split('-')[0];
    const { ok, errores, entrada, resultado } = calcular(tipo, datos);
    if (!ok) throw new Error(id + ' · ' + errores.join(' '));
    writeFileSync(join(carpeta, id + '.html'), memorias[tipo](entrada, resultado));
    writeFileSync(join(carpeta, id + '.json'), JSON.stringify({ tipo, entrada, resultado }, null, 2) + '\n');
  }
}

module.exports = { casos, memorias };
