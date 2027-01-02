const { BASE, estratosCsv } = require('../src/ui/datosPilote');
const { calcularPilote } = require('../src/calc/pilote');
const { memoriaPiloteHtml } = require('../src/draw/memoriaPilote');
const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { calcular, inicial, baseCorrida, baseMedianera } = require('../src/ui/datos');
const { memoriaZapataHtml } = require('../src/draw/memoriaZapata');

const { memoriaCombinadaHtml } = require('../src/draw/memoriaCombinada');
const { memoriaCabezalHtml } = require('../src/draw/memoriaCabezal');

const { fhwa, disenoZapata } = require('../src/ui/datosCostos');
const { memoriaCostosHtml } = require('../src/draw/memoriaCostos');
const { csvCostos } = require('../../frava-canal/src/costos/tablaCostos');
const memorias = { corrida: require('../src/draw/memoriaCorrida').memoriaCorridaHtml, medianera: require('../src/draw/memoriaMedianera').memoriaMedianeraHtml, costos: memoriaCostosHtml, pilote: memoriaPiloteHtml, zapata: memoriaZapataHtml, dimensionar: memoriaZapataHtml,
  combinada: memoriaCombinadaHtml, cabezal: memoriaCabezalHtml };

const { baseLosa } = require('../src/ui/datosLosa');
const { sensibilidadBalasto } = require('../src/calc/losaCimentacion');
memorias.losaCimentacion = require('../src/draw/memoriaLosa').memoriaLosaHtml;
const casos = {
  'zapata-union': { ...inicial.verificar, B: 3, L: 3, h: .6, PD: 400, PL: 150, MxD: 50, MxL: 20, MyD: 40, MyL: 20 },
  'zapata-union-no-cumple': { ...inicial.verificar, B: 3, L: 2.6, h: .6, cx: .25, cy: .25, PD: 250, PL: 100, MxD: 90, MxL: 40 },
  'cabezal-union': { ...inicial.cabezal, PD: 700, PL: 350, MxD: 150, MxL: 100, diametroPasador: 25 },
  'losa-base': baseLosa,
  'losa-cuatro': { ...baseLosa, sx: [4.5], sy: [4], vx: .7, vy: .7, PD: [[250,300],[250,300]], PL: [[80,120],[80,120]] },
  'losa-no-cumple': { ...baseLosa, qadm: 60 },
  'costos-fhwa': fhwa,
  'costos-disenos': {
    periodo: 30, tasa: 5, fuenteTasa: 'Caso de prueba · 2026',
    precios: { moneda: 'unidades', fecha: '2026', fuente: 'Precios ficticios para probar el cálculo' },
    alternativas: ['verificar', 'cabezal'].map(origen => {
      const { PD, PL } = inicial.verificar;
      const { resultado: a } = disenoZapata({ origen, datos: { ...inicial[origen], PD, PL } });
      const precios = { hormigon: 500, acero: 8, encofrado: 50, excavacion: 25, pilotes: 1200 };
      return { ...a, partidas: a.partidas.map(p => ({ ...p, cantidad: p.clave === 'excavacion' && origen === 'cabezal'
        ? 6 : p.cantidad, precio: precios[p.clave] })) };
    }),
  },
  'pilote-excavado': BASE,
  'pilote-hincado': { ...BASE, instalacion: 'hincado', seccion: 'cuadrada', d: .35, L: 10, N: 350 },
  'pilote-grupo': { ...BASE, N: 1700, grupo: { nx: 2, ny: 2, s: 1.8 } },
  'pilote-grupo-arcilla': { ...BASE, N: 1400, grupo: { nx: 3, ny: 2, s: 1.8 }, estratos: [BASE.estratos[0],
    { nombre: 'Arcilla firme', tipo: 'cohesivo', espesor: 14, gamma: 19, gammaSat: 20, cu: 90 }] },
  'pilote-friccion-negativa': { ...BASE, N: 350, L: 14, estratos: [
    { nombre: 'Relleno blando', tipo: 'cohesivo', espesor: 4, gamma: 16, gammaSat: 17, cu: 15, negativa: true }, ...BASE.estratos] },
  'pilote-no-cumple': { ...BASE, N: 2500 },
  'corrida-base': baseCorrida,
  'corrida-albanileria': { ...baseCorrida, muro: 'albanileria' },
  'corrida-simple': { ...baseCorrida, tipo: 'simple', h: .5 },
  'corrida-no-cumple': { ...baseCorrida, qadm: 120 },
  'medianera-base': baseMedianera,
  'medianera-dmi': { ...baseMedianera, hv: .6, s: 8, disipacion: 'DMI' },
  'medianera-no-cumple': { ...baseMedianera, qadm: 150 },
  'combinada-lindero': inicial.combinada,
  'combinada-interior': { ...inicial.combinada, L: 7, a1: 1.2 },
  'combinada-delgada': { ...inicial.combinada, h: 0.4 },
  'cabezal-4': inicial.cabezal,
  'cabezal-6-momento': { ...inicial.cabezal, nx: 3, PD: 1800, PL: 1000, h: 1.1, MxD: 150, MxL: 80 },
  'cabezal-2': { ...inicial.cabezal, ny: 1, PD: 600, PL: 350 },
  'cabezal-capacidad': { ...inicial.cabezal, Radm: 400 },
  'zapata-centrada': inicial.verificar,
  'zapata-momento': { ...inicial.verificar, B: 2.4, MxD: 40, MxL: 25 },
  'zapata-despegue': { ...inicial.verificar, B: 2.2, PD: 150, PL: 50, MxD: 110, MxL: 40 },
  'zapata-dimensionada': inicial.dimensionar,
};

if (require.main === module) {
  const carpeta = join(__dirname, 'salida', 'memorias_zapata');
  mkdirSync(carpeta, { recursive: true });
  for (const [id, datos] of Object.entries(casos)) {
    const tipo = id.startsWith('losa-') ? 'losaCimentacion' : id === 'zapata-dimensionada' ? 'dimensionar' : id.split('-')[0];
    const { ok, errores, entrada, resultado } = tipo === 'pilote' ? { entrada: datos, ...calcularPilote(datos) } : calcular(tipo === 'zapata' ? 'verificar' : tipo, datos);
    if (!ok) throw new Error(id + ' · ' + errores.join(' '));
    if (tipo === 'costos') writeFileSync(join(carpeta, id + '.csv'), csvCostos(entrada, resultado));
    if (tipo === 'pilote') writeFileSync(join(carpeta, id + '-estratos.csv'), estratosCsv(entrada.estratos));
    const sensibilidad = tipo === 'losaCimentacion' ? sensibilidadBalasto(entrada, resultado) : undefined;
    writeFileSync(join(carpeta, id + '.html'), memorias[tipo](entrada, resultado, undefined, sensibilidad));
    writeFileSync(join(carpeta, id + '.json'), JSON.stringify({ tipo, entrada, resultado, sensibilidad }, null, 2) + '\n');
  }
}

module.exports = { casos };
