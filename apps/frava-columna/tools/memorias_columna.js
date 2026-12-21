const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { calcular, inicial } = require('../src/ui/datos');
const { memoriaDiagramaHtml } = require('../src/draw/memoriaDiagrama');
const { memoriaVerificarHtml } = require('../src/draw/memoriaVerificar');
const { memoriaEsbeltezHtml } = require('../src/draw/memoriaEsbeltez');

const { memoriaTransversalHtml } = require('../src/draw/memoriaTransversal');

const memorias = { transversal: memoriaTransversalHtml, diagrama: memoriaDiagramaHtml, verificar: memoriaVerificarHtml, esbeltez: memoriaEsbeltezHtml };
const circular = { ...inicial.diagrama, seccion: 'circular', refuerzoTransversal: 'espiral' };
const espiral = { ...inicial.transversal, seccion: 'circular', refuerzoTransversal: 'espiral', separacion: 50 };
const casos = {
  'columna-diagrama': ['diagrama', inicial.diagrama],
  'columna-uniaxial': ['verificar', inicial.verificar],
  'columna-biaxial': ['verificar', { ...inicial.verificar, Pu: 1200, Mux: 80, Muy: 60 }],
  'columna-esbelta': ['esbeltez', inicial.esbeltez],
  'circular-espiral': ['diagrama', circular],
  'circular-estribos': ['diagrama', { ...circular, refuerzoTransversal: 'estribos' }],
  'circular-dos-momentos': ['verificar', { ...circular, Pu: 1500, Mux: 120, Muy: 160 }],
  'circular-no-cumple': ['verificar', { ...circular, Pu: 3500, Mux: 300, Muy: 0 }],
  'circular-esbelta': ['esbeltez', { ...inicial.esbeltez, seccion: 'circular' }],
  'transversal-estribos': ['transversal', inicial.transversal],
  'transversal-estribo-delgado': ['transversal', { ...inicial.transversal, diametroLongitudinal: 36, separacion: 400 }],
  'transversal-espiral': ['transversal', espiral],
  'transversal-espiral-abierta': ['transversal', { ...espiral, separacion: 100 }],
};

if (require.main === module) {
  const carpeta = join(__dirname, 'salida', 'memorias_columna');
  mkdirSync(carpeta, { recursive: true });
  for (const [id, [tipo, datos]] of Object.entries(casos)) {
    const { ok, errores, entrada, resultado } = calcular(tipo, datos);
    if (!ok) throw new Error(id + ' · ' + errores.join(' '));
    writeFileSync(join(carpeta, id + '.html'), memorias[tipo](entrada, resultado));
    writeFileSync(join(carpeta, id + '.json'), JSON.stringify({ tipo, entrada, resultado }, null, 2) + '\n');
  }
}

module.exports = { casos, memorias };
