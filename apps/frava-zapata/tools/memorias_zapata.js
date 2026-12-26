const { BASE, estratosCsv } = require('../src/ui/datosPilote');
const { calcularPilote } = require('../src/calc/pilote');
const { memoriaPiloteHtml } = require('../src/draw/memoriaPilote');
const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { calcular, inicial } = require('../src/ui/datos');
const { memoriaZapataHtml } = require('../src/draw/memoriaZapata');

const { memoriaCombinadaHtml } = require('../src/draw/memoriaCombinada');
const { memoriaCabezalHtml } = require('../src/draw/memoriaCabezal');

const memorias = { pilote: memoriaPiloteHtml, zapata: memoriaZapataHtml, dimensionar: memoriaZapataHtml,
  combinada: memoriaCombinadaHtml, cabezal: memoriaCabezalHtml };

const casos = {
  'pilote-excavado': BASE,
  'pilote-hincado': { ...BASE, instalacion: 'hincado', seccion: 'cuadrada', d: .35, L: 10, N: 350 },
  'pilote-grupo': { ...BASE, N: 1700, grupo: { nx: 2, ny: 2, s: 1.8 } },
  'pilote-grupo-arcilla': { ...BASE, N: 1400, grupo: { nx: 3, ny: 2, s: 1.8 }, estratos: [BASE.estratos[0],
    { nombre: 'Arcilla firme', tipo: 'cohesivo', espesor: 14, gamma: 19, gammaSat: 20, cu: 90 }] },
  'pilote-friccion-negativa': { ...BASE, N: 350, L: 14, estratos: [
    { nombre: 'Relleno blando', tipo: 'cohesivo', espesor: 4, gamma: 16, gammaSat: 17, cu: 15, negativa: true }, ...BASE.estratos] },
  'pilote-no-cumple': { ...BASE, N: 2500 },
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
    const tipo = id === 'zapata-dimensionada' ? 'dimensionar' : id.split('-')[0];
    const { ok, errores, entrada, resultado } = tipo === 'pilote' ? { entrada: datos, ...calcularPilote(datos) } : calcular(tipo === 'zapata' ? 'verificar' : tipo, datos);
    if (!ok) throw new Error(id + ' · ' + errores.join(' '));
    if (tipo === 'pilote') writeFileSync(join(carpeta, id + '-estratos.csv'), estratosCsv(entrada.estratos));
    writeFileSync(join(carpeta, id + '.html'), memorias[tipo](entrada, resultado));
    writeFileSync(join(carpeta, id + '.json'), JSON.stringify({ tipo, entrada, resultado }, null, 2) + '\n');
  }
}

module.exports = { casos };
