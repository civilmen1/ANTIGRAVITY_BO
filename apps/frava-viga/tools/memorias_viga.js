const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { calcular, inicial, inicialV2, hormigon } = require('../src/ui/datos');
const { memoriaFlexionHtml } = require('../src/draw/memoriaFlexion');
const { memoriaCortanteHtml } = require('../src/draw/memoriaCortante');
const { memoriaFlechaHtml } = require('../src/draw/memoriaFlecha');

const { memoriaFlexionTHtml } = require('../src/draw/memoriaFlexionT');
const { memoriaFlechaTHtml } = require('../src/draw/memoriaFlechaT');
const { memoriaAlternativasHtml } = require('../src/draw/memoriaAlternativas');

const { memoriaSismicaHtml } = require('../src/draw/memoriaSismica');
const { fhwa, alternativaFila, alternativaPlano } = require('../src/ui/datosCostos');
const { calcularPlano } = require('../src/ui/plano');
const { memoriaCostosHtml } = require('../src/draw/memoriaCostos');
const { csvCostos } = require('../../frava-canal/src/costos/tablaCostos');
const { memoriaTorsionHtml } = require('../src/draw/memoriaTorsion');
const memorias = { torsion: memoriaTorsionHtml, costos: memoriaCostosHtml, sismica: memoriaSismicaHtml, flexionT: memoriaFlexionTHtml, flechaT: memoriaFlechaTHtml, alternativas: memoriaAlternativasHtml,
  flexion: memoriaFlexionHtml, cortante: memoriaCortanteHtml, flecha: memoriaFlechaHtml };
const casos = {
  'viga-flexion': inicial.flexion,
  'viga-cortante': inicial.cortante,
  'viga-flecha': inicial.flecha,
  'viga-flecha-diferida': { ...inicial.flecha, L: 7, wD: 18, wL: 12, diametro: 25,
    fraccionSostenida: 0.3, AsCompresion: 402, limiteTotal: 480 },
};

const rect = { forma: 'rectangular', b: 400, h: 900, fc: 25, fy: 420, recubrimiento: 40, estribo: 10, diametro: 25 };
const ala = { bw: 300, hf: 120, alaLibre: 3000 };
const casosV2 = {
  'viga-torsion': ['torsion', inicialV2.torsion],
  'viga-t': ['flexionT', inicialV2.flexionT],
  'viga-dos-capas': ['flexionT', { ...rect, Mu: 1100 }],
  'viga-t-flecha': ['flechaT', inicialV2.flechaT],
  'viga-voladizo-flecha': ['flechaT', { ...rect, L: 3.5, apoyo: 'voladizo', barras: [5, 0], wD: 20, wL: 10, limiteTotal: 180 }],
  'viga-alternativas': ['alternativas', { ...inicialV2.alternativas,
    hormigones: [10, 15, 21, 25, 30, 35].map(hormigon),
    secciones: [...inicialV2.alternativas.secciones, { forma: 'T', ...ala }, { forma: 'L', ...ala },
      { forma: 'aislada', bw: 350, hf: 180, bf: 900 }] }],
};

if (require.main === module) {
  const { entrada: d, resultado: r } = calcular('alternativas', { ...inicialV2.alternativas, L: 8, hormigones: [hormigon(21)] });
  const plano = calcularPlano({ ...inicialV2.flexionT, Vu: r.filas[0].Vu, Mu: r.filas[0].Mu, ramas: 2, fyt: d.fy });
  const precios = [650, 8, 70];
  const disenos = {
    periodo: 30, tasa: 5, fuenteTasa: 'Caso de prueba · 2026',
    precios: { moneda: 'unidades', fecha: '2026', fuente: 'Precios ficticios para probar el cálculo' },
    alternativas: [...r.filas.map(f => alternativaFila(d, f)), alternativaPlano(plano)].map(a =>
      ({ ...a, partidas: a.partidas.map((p, i) => ({ ...p, precio: precios[i] })) })),
  };
  const costos = { 'costos-fhwa': ['costos', fhwa], 'costos-disenos': ['costos', disenos] };
  const carpeta = join(__dirname, 'salida', 'memorias_viga');
  mkdirSync(carpeta, { recursive: true });
  const ejemplos = Object.entries(casos).map(([id, datos]) => [id, [id.split('-')[1], datos]]);
  for (const [id, [tipo, datos]] of [...ejemplos, ...Object.entries(casosV2), ...Object.entries(costos)]) {
    const { ok, errores, entrada, resultado } = calcular(tipo, datos);
    if (!ok) throw new Error(id + ' · ' + errores.join(' '));
    if (tipo === 'costos') writeFileSync(join(carpeta, id + '.csv'), csvCostos(entrada, resultado));
    writeFileSync(join(carpeta, id + '.html'), memorias[tipo](entrada, resultado));
    writeFileSync(join(carpeta, id + '.json'), JSON.stringify({ tipo, entrada, resultado }, null, 2) + '\n');
  }
}

module.exports = { casos, casosV2, memorias };
