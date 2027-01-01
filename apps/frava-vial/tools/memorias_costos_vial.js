const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { TESA, DG14 } = require('../src/ui/datos');
const { calcularPlanos } = require('../src/draw/planosVial');
const { alternativaVial, calcular, fhwa, baseCostos } = require('../src/ui/datosCostos');
const { memoriaCostosHtml } = require('../src/draw/memoriaCostos');
const { csvCostos } = require('../../frava-canal/src/costos/tablaCostos');

const precios = { hormigon: 900, acero: 10, encofrado: 85 };
const disenos = {
  periodo: 25, tasa: 5, fuenteTasa: 'Caso de prueba · 2026',
  precios: { moneda: 'unidades', fecha: '2026', fuente: 'Precios ficticios para probar el cálculo' },
  alternativas: [1, 2].map(celdas => {
    const hidraulica = { ...DG14, Q: 5, B: TESA.luz, D: TESA.altura, nCeldas: celdas };
    const a = alternativaVial(calcularPlanos({ tipo: 'cajon', hidraulica, estructura: { ...TESA, celdas } }));
    return { ...a, partidas: a.partidas.map(p => ({ ...p, precio: precios[p.clave] })) };
  }),
};

const carpeta = join(__dirname, 'salida', 'memorias_costos_vial');
mkdirSync(carpeta, { recursive: true });
for (const [id, datos] of Object.entries({ 'costos-fhwa': fhwa, 'costos-disenos': disenos })) {
  const { ok, errores, entrada, resultado } = calcular(datos);
  if (!ok) throw new Error(errores.join(' '));
  const ruta = join(carpeta, id);
  writeFileSync(ruta + '.html', memoriaCostosHtml(entrada, resultado));
  writeFileSync(ruta + '.csv', csvCostos(entrada, resultado, baseCostos));
  writeFileSync(ruta + '.json', JSON.stringify({ tipo: 'costos', entrada, resultado }, null, 2));
}
