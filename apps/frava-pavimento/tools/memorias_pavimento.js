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

const { memoriaPcaHtml } = require('../src/draw/memoriaPca');
const { csvEjes } = require('../src/draw/ejesPca');
const { KIP } = require('../src/calc/pca');

const memorias = {
  pca: memoriaPcaHtml,
  amarre: memoriaAmarreHtml,
  pasadores: memoriaPasadoresHtml,
  juntas: memoriaJuntasHtml,
  losa: memoriaLosaHtml,
  flexible: memoriaFlexibleHtml, rigido: memoriaRigidoHtml, transito: memoriaTransitoHtml,
};
const { Mr, ...flexible } = inicial.flexible;
// DAP-05, Diseño 1A. Frecuencias por cada mil de los 10,88 millones de camiones.
const espectro = (tipo, kip, cantidades) => cantidades.map((n, i) => ({
  tipo, carga: +((kip - i * (tipo === 'simple' ? 2 : 4)) * KIP).toFixed(3), por1000: +(n / 10880).toFixed(5),
}));
const autopista = {
  h: 241.3, k: 35.269, MR: 4.48159, LSF: 1.2, juntas: 'pasadores', berma: false, transito: { camiones: 10880000 },
  ejes: [...espectro('simple', 30, [6310, 14690, 30140, 64410, 106900, 235800, 307200, 422500]),
    ...espectro('tandem', 52, [21320, 42890, 124900, 372900, 885800, 930700, 1656000])],
};
const casos = {
  'pca-autopista': autopista,
  'pca-calle': inicial.pca,
  'pca-subbase': { ...inicial.pca, k: 27.13, subbase: { tipo: 'granular', espesor: 150 }, juntas: 'pasadores', berma: false },
  'pca-no-cumple': { ...autopista, h: 200 },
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
    if (tipo === 'pca') writeFileSync(join(carpeta, id + '-ejes.csv'), csvEjes(entrada.ejes));
    writeFileSync(join(carpeta, id + '.html'), memorias[tipo](entrada, resultado));
    writeFileSync(join(carpeta, id + '.json'), JSON.stringify({ tipo, entrada, resultado }, null, 2) + '\n');
  }
}

module.exports = { casos, memorias };
