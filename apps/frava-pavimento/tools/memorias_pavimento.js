const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { calcular, inicial } = require('../src/ui/datos');
const { memoriaFlexibleHtml } = require('../src/draw/memoriaFlexible');
const { memoriaRigidoHtml } = require('../src/draw/memoriaRigido');
const { memoriaTransitoHtml } = require('../src/draw/memoriaTransito');

const memorias = { flexible: memoriaFlexibleHtml, rigido: memoriaRigidoHtml, transito: memoriaTransitoHtml };
const { Mr, ...flexible } = inicial.flexible;
const casos = {
  'flexible-guayara': inicial.flexible,
  'flexible-cbr': { ...flexible, CBR: 5, carpeta: { E: 2760 }, base: { CBR: 80, m: 1 }, subbase: { CBR: 30, m: 1 } },
  'rigido-dap04': inicial.rigido,
  'transito-flota': inicial.transito,
};

if (require.main === module) {
  const carpeta = join(__dirname, 'salida', 'memorias_pavimento');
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
