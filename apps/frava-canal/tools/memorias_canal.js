const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { INICIAL } = require('../src/ui/formulario');
const { calcular, fhwa, disenoCostos, baseCostos } = require('../src/ui/datosCostos');
const { memoriaCostosHtml } = require('../src/draw/memoriaCostos');
const { csvCostos } = require('../src/costos/tablaCostos');

const disenos = {
  periodo: 30, tasa: 5, fuenteTasa: 'Caso de prueba · 2026',
  precios: { moneda: 'unidades', fecha: '2026', fuente: 'Precios ficticios para probar el cálculo' },
  alternativas: [
    ['concreto', 650], ['mamposteria', 380], ['geomembrana', 35], ['tierra', null],
  ].map(([revestimiento, precio]) => {
    const { resultado: a } = disenoCostos({ ...INICIAL, revestimiento, z: '1.5', suelo: 'arcilla_firme',
      espesor: revestimiento === 'mamposteria' ? '25' : INICIAL.espesor });
    return { ...a, partidas: a.partidas.map(p => ({ ...p, precio: p.clave === 'excavacion' ? 20 : precio })) };
  }),
};

const carpeta = join(__dirname, 'salida', 'memorias_canal');
mkdirSync(carpeta, { recursive: true });
for (const [id, datos] of Object.entries({ 'costos-fhwa': fhwa, 'costos-disenos': disenos })) {
  const { ok, errores, entrada, resultado } = calcular(datos);
  if (!ok) throw new Error(id + ' · ' + errores.join(' '));
  writeFileSync(join(carpeta, id + '.csv'), csvCostos(entrada, resultado, baseCostos));
  writeFileSync(join(carpeta, id + '.html'), memoriaCostosHtml(entrada, resultado));
  writeFileSync(join(carpeta, id + '.json'), JSON.stringify({ tipo: 'costos', entrada, resultado }, null, 2) + '\n');
}
