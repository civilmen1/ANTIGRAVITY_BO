const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { ejemplo, calcularObra } = require('../src/ui/datos');
const { alternativaHormigon, calcular, fhwa, baseCostos } = require('../src/ui/datosCostos');
const { memoriaCostosHtml } = require('../src/draw/memoriaCostos');
const { csvCostos } = require('../../frava-canal/src/costos/tablaCostos');

const disenos = {
  periodo: 20, tasa: 5, fuenteTasa: 'Caso de prueba · 2026',
  precios: { moneda: 'unidades', fecha: '2026', fuente: 'Precios ficticios para probar el cálculo' },
  alternativas: [{}, { tmn: 37.5 }, { reduccionAgua: 10 }].map(cambios => {
    const [caso] = calcularObra('diseno', { ...ejemplo, ...cambios }).casos;
    const a = alternativaHormigon(caso.entrada, caso.resultado);
    const precios = [50, 110, 130, 8];
    return { ...a, partidas: a.partidas.map((p, i) => ({ ...p, precio: precios[i] })) };
  }),
};

const carpeta = join(__dirname, 'salida', 'memorias_costos_mezclas');
mkdirSync(carpeta, { recursive: true });
for (const [id, datos] of Object.entries({ 'costos-fhwa': fhwa, 'costos-disenos': disenos })) {
  const { ok, errores, entrada, resultado } = calcular(datos);
  if (!ok) throw new Error(errores.join(' '));
  const ruta = join(carpeta, id);
  writeFileSync(ruta + '.html', memoriaCostosHtml(entrada, resultado));
  writeFileSync(ruta + '.csv', csvCostos(entrada, resultado, baseCostos));
  writeFileSync(ruta + '.json', JSON.stringify({ tipo: 'costos', entrada, resultado }, null, 2));
}
