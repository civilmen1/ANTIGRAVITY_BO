const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { calcular, inicial } = require('../src/ui/datos');
const { memoriaDiagramaHtml } = require('../src/draw/memoriaDiagrama');
const { memoriaVerificarHtml } = require('../src/draw/memoriaVerificar');
const { memoriaEsbeltezHtml } = require('../src/draw/memoriaEsbeltez');

const { memoriaTransversalHtml } = require('../src/draw/memoriaTransversal');

const { ejemplos } = require('../src/ui/datosAxiales');
const { memoriaAxialHtml } = require('../src/draw/memoriaAxial');
const { fhwa, disenoColumna } = require('../src/ui/datosCostos');
const { memoriaCostosHtml } = require('../src/draw/memoriaCostos');
const { csvCostos } = require('../../frava-canal/src/costos/tablaCostos');
const { memoriaNudoHtml } = require('../src/draw/memoriaNudo');
const memorias = { nudo: memoriaNudoHtml, costos: memoriaCostosHtml, 'acero-armada': memoriaAxialHtml, madera: memoriaAxialHtml, transversal: memoriaTransversalHtml, diagrama: memoriaDiagramaHtml, verificar: memoriaVerificarHtml, esbeltez: memoriaEsbeltezHtml };
const circular = { ...inicial.diagrama, seccion: 'circular', refuerzoTransversal: 'espiral' };
const espiral = { ...inicial.transversal, seccion: 'circular', refuerzoTransversal: 'espiral', separacion: 50 };
const casos = {
  'nudo-interior': ['nudo', inicial.nudo],
  'nudo-extremo': ['nudo', { ...inicial.nudo, disipacion: 'moderada', nVigas: 1, nTrans: 1, columnaSuperior: false }],
  'costos-fhwa': ['costos', fhwa],
  'costos-disenos': ['costos', {
    periodo: 30, tasa: 5, fuenteTasa: 'Caso de prueba · 2026',
    precios: { moneda: 'unidades', fecha: '2026', fuente: 'Precios ficticios para probar el cálculo' },
    alternativas: [
      ['verificar', { ...inicial.verificar, Mux: 0, Pu: 120 }, [650, 8, 70]],
      ['acero-armada', { ...ejemplos.cajon, L: 3000, Pu: 120 }, [9]],
      ['madera', inicial.madera, [4500]],
    ].map(([tipo, datos, precios]) => {
      const { resultado } = disenoColumna({ tipo, datos, altura: 3, separacionEstribos: 150 });
      return { ...resultado, partidas: resultado.partidas.map((p, i) => ({ ...p, precio: precios[i] })) };
    }),
  }],
  'armada-angulares': ['acero-armada', inicial['acero-armada']],
  'armada-canales': ['acero-armada', ejemplos['dos-canales']],
  'armada-cajon': ['acero-armada', ejemplos.cajon],
  'armada-i': ['acero-armada', ejemplos['i-soldada']],
  'armada-no-cumple': ['acero-armada', { ...inicial['acero-armada'], L: 12000, Pu: 2500 }],
  'armada-esbelta': ['acero-armada', { ...ejemplos.cajon, espesor: 4 }],
  'madera-rectangular': ['madera', inicial.madera],
  'madera-circular': ['madera', { seccion: 'circular', diametro: 200, grupo: 'A', N: 120, Lx: 3500, Ly: 3500 }],
  'madera-no-cumple': ['madera', { ...inicial.madera, Lx: 5500, Ly: 5500, grupo: 'C' }],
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
    if (tipo === 'costos') writeFileSync(join(carpeta, id + '.csv'), csvCostos(entrada, resultado));
    writeFileSync(join(carpeta, id + '.html'), memorias[tipo](entrada, resultado));
    writeFileSync(join(carpeta, id + '.json'), JSON.stringify({ tipo, entrada, resultado }, null, 2) + '\n');
  }
}

module.exports = { casos, memorias };
