const { mkdirSync, readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { calcular } = require('../src/ui/datos');
const { armadoLosa, armadoTramo, modeloMaterialesVigueta, errorTramo, acerosLosaCsv } = require('../src/draw/acerosLosa');
const { materialesViguetaCsv } = require('../src/draw/planoVigueta');
const { planoLosaDxf } = require('../src/draw/planosLosa');

try {
  const [archivo, carpeta] = process.argv.slice(2);
  if (!archivo || !carpeta) throw new Error('Uso: node tools/planos_losa.js entrada.json carpeta');
  const casos = JSON.parse(readFileSync(archivo, 'utf8'));
  if (!Array.isArray(casos)) throw new Error('Se esperaba una lista de losas.');
  mkdirSync(carpeta, { recursive: true });
  for (const { id, proyecto, panel, tipo, datos, ancho, extensionSuperior } of casos) {
    if (!id || /[/\\]/.test(id)) throw new Error('Identificador de losa inválido.');
    if (tipo && !['panel', 'unaDireccion', 'nervada', 'vigueta'].includes(tipo)) throw new Error('Tipo de losa inválido.');
    const calculo = calcular(tipo || 'panel', (!tipo || tipo === 'panel' ? panel : datos) ?? {});
    if (tipo === 'vigueta') {
      const materiales = modeloMaterialesVigueta(calculo, ancho);
      writeFileSync(join(carpeta, id + '-materiales.csv'), materialesViguetaCsv(materiales));
      if (!materiales.r.serie) {
        console.warn(id + ' · ' + errorTramo(calculo, ancho));
        continue;
      }
    }
    const modelo = !tipo || tipo === 'panel'
      ? armadoLosa(calculo, extensionSuperior)
      : armadoTramo(calculo, ancho, extensionSuperior);
    writeFileSync(join(carpeta, id + '-losa.dxf'), planoLosaDxf(modelo, { proyecto }));
    if (tipo !== 'vigueta') writeFileSync(join(carpeta, id + '-aceros.csv'), acerosLosaCsv(modelo));
  }
} catch (error) {
  console.error('No se pudo generar la lámina: ' + error.message);
  process.exitCode = 1;
}
