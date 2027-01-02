const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { casosAduccionTabla } = require('./casos_agua');
const { disenoCostos } = require('./casos_costos_agua');
const { calcular, fhwa, baseCostos } = require('../src/ui/datosCostos');
const { memoriaCostosHtml } = require('../src/draw/memoriaCostos');
const { csvCostos } = require('../../frava-canal/src/costos/tablaCostos');

const { perfil, Q } = casosAduccionTabla.largo;
const disenos = {
  periodo: 25, tasa: 5, fuenteTasa: 'Caso de prueba · 2026',
  precios: { moneda: 'unidades', fecha: '2026', fuente: 'Precios ficticios para probar el cálculo' },
  alternativas: [['pvc', 40], ['aceroGalv', 60], ['hfDuctil', 75]].map(([material, precio]) => {
    const { resultado, errores } = disenoCostos({ tipo: 'aduccion', datos: { perfil, Q, material }, anchoZanja: 0.6 });
    if (!resultado) throw new Error(errores.join(' '));
    const precios = { excavacion: 20, rompe: 1500, ventosa: 250, purga: 300 };
    return { ...resultado, partidas: resultado.partidas.map(p => ({ ...p, precio: precios[p.clave] ?? precio })) };
  }),
};

const carpeta = join(__dirname, 'salida', 'memorias_costos_agua');
mkdirSync(carpeta, { recursive: true });
for (const [id, datos] of Object.entries({ 'costos-fhwa': fhwa, 'costos-disenos': disenos })) {
  const { ok, errores, entrada, resultado } = calcular(datos);
  if (!ok) throw new Error(errores.join(' '));
  const ruta = join(carpeta, id);
  writeFileSync(ruta + '.html', memoriaCostosHtml(entrada, resultado));
  writeFileSync(ruta + '.csv', csvCostos(entrada, resultado, baseCostos));
  writeFileSync(ruta + '.json', JSON.stringify({ tipo: 'costos', entrada, resultado }, null, 2));
}
