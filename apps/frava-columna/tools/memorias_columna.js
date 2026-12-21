const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { calcular, inicial } = require('../src/ui/datos');
const { memoriaDiagramaHtml } = require('../src/draw/memoriaDiagrama');
const { memoriaVerificarHtml } = require('../src/draw/memoriaVerificar');
const { memoriaEsbeltezHtml } = require('../src/draw/memoriaEsbeltez');

const memorias = { diagrama: memoriaDiagramaHtml, verificar: memoriaVerificarHtml, esbeltez: memoriaEsbeltezHtml };
const casos = {
  'columna-diagrama': ['diagrama', inicial.diagrama],
  'columna-uniaxial': ['verificar', inicial.verificar],
  'columna-biaxial': ['verificar', { ...inicial.verificar, Pu: 1200, Mux: 80, Muy: 60 }],
  'columna-esbelta': ['esbeltez', inicial.esbeltez],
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
