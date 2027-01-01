const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { calcular: calcularDatos, inicial } = require('../src/ui/datos');
const { memoriaVoladizoHtml } = require('../src/draw/memoriaVoladizo');
const { memoriaGravedadHtml } = require('../src/draw/memoriaGravedad');
const { memoriaGavionHtml } = require('../src/draw/memoriaGavion');
const { memoriaTaludHtml } = require('../src/draw/memoriaTalud');

const { memoriaArmadoHtml } = require('../src/draw/memoriaArmado');
const { calcularArmado } = require('../src/calc/armado');
const calcular = (tipo, datos) => calcularDatos(tipo, datos, tipo === 'armado' ? calcularArmado : undefined);

const alto = { ...inicial.armado, H: 7.5, B: 5.2, puntera: 1.2 };
const { fhwa, origenes, disenoMuro } = require('../src/ui/datosCostos');
const { memoriaCostosHtml } = require('../src/draw/memoriaCostos');
const { csvCostos } = require('../../frava-canal/src/costos/tablaCostos');
const memorias = { costos: memoriaCostosHtml, armado: memoriaArmadoHtml, voladizo: memoriaVoladizoHtml, gravedad: memoriaGravedadHtml, gavion: memoriaGavionHtml, talud: memoriaTaludHtml };
const agua = { nivelAgua: 2, gammaSat: 20 };
const dentellon = { dentellonProfundidad: .6, dentellonAncho: .4 };
const casosVoladizo = {
  'voladizo-agua': { ...inicial.voladizo, ...agua },
  'voladizo-dentellon': { ...inicial.voladizo, ...dentellon },
  'voladizo-agua-dentellon': { ...inicial.voladizo, ...agua, ...dentellon, kh: 0, coberturaFrente: 1 },
};
const casosArmado = {
  'armado-agua': { ...inicial.armado, ...agua },
  'armado-dentellon': { ...inicial.armado, ...dentellon, coberturaFrente: 1, fisuracionZapata: true },
};
const casos = {
  ...casosArmado,
  ...casosVoladizo,
  'costos-fhwa': fhwa,
  'costos-disenos': {
    periodo: 30, tasa: 5, fuenteTasa: 'Caso de prueba · 2026',
    precios: { moneda: 'unidades', fecha: '2026', fuente: 'Precios ficticios para probar el cálculo' },
    alternativas: Object.keys(origenes).map(origen => {
      const { resultado: a } = disenoMuro({ origen, datos: inicial[origen] });
      const precios = { hormigon: 500, acero: 8, encofrado: 50, muro: 300, gaviones: 250 };
      return { ...a, partidas: a.partidas.map(p => ({ ...p, precio: precios[p.clave] })) };
    }),
  },
  'armado-base': inicial.armado,
  'armado-sin-sismo': { ...inicial.armado, kh: 0 },
  'armado-gancho': { ...inicial.armado, kh: 0, B: 2.6, puntera: 0.3 },
  'armado-inclinado': { ...inicial.armado, i: 15, B: 4.2 },
  'armado-una-capa': { ...inicial.armado, espesorBase: 0.25, H: 3, B: 2.2, puntera: 0.5, espesorZapata: 0.35 },
  'armado-pantalla-delgada': { ...alto, espesorBase: 0.3, espesorZapata: 0.7 },
  'armado-zapata-delgada': { ...alto, espesorBase: 0.7, espesorZapata: 0.3 },
  'armado-fy280': { ...inicial.armado, fy: 280 },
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
    if (tipo === 'costos') writeFileSync(join(carpeta, id + '.csv'), csvCostos(entrada, resultado));
    writeFileSync(join(carpeta, id + '.html'), memorias[tipo](entrada, resultado));
    writeFileSync(join(carpeta, id + '.json'), JSON.stringify({ tipo, entrada, resultado }, null, 2) + '\n');
  }
}

module.exports = { casosArmado, casosVoladizo, casos, memorias, calcular };
