const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { calcular, inicial, alabeo, fatiga } = require('../src/ui/datos');
const { memoriaFlexibleHtml } = require('../src/draw/memoriaFlexible');
const { memoriaRigidoHtml } = require('../src/draw/memoriaRigido');
const { memoriaTransitoHtml } = require('../src/draw/memoriaTransito');
const { memoriaLosaHtml } = require('../src/draw/memoriaLosa');
const { memoriaJuntasHtml } = require('../src/draw/memoriaJuntas');
const { memoriaPasadoresHtml } = require('../src/draw/memoriaPasadores');
const { memoriaAmarreHtml } = require('../src/draw/memoriaAmarre');

const memorias = {
  amarre: memoriaAmarreHtml,
  pasadores: memoriaPasadoresHtml,
  juntas: memoriaJuntasHtml,
  losa: memoriaLosaHtml,
  flexible: memoriaFlexibleHtml, rigido: memoriaRigidoHtml, transito: memoriaTransitoHtml,
};
const { Mr, ...flexible } = inicial.flexible;
const casos = {
  'losa-westergaard': inicial.losa,
  'losa-alabeo': { ...inicial.losa, ...alabeo, h: 0.20, E: 27, k: 100, P: 40 },
  'losa-fatiga': { ...inicial.losa, ...fatiga },
  'losa-fatiga-ilimitada': { ...inicial.losa, Sc: 4.5 },
  'juntas-larga': { ...inicial.juntas, L: 4.5 },
  'juntas-corta': inicial.juntas,
  'pasadores-borde': inicial.pasadores,
  'pasadores-delgado': { ...inicial.pasadores, diametro: 19.1, P: 65 },
  'amarre-fhwa': inicial.amarre,
  'amarre-sin-tabla': { ...inicial.amarre, diametro: 12, fy: 420, factorFr: 0.67 },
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
