const { mkdirSync, readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { planoColumnaDxf } = require('../src/draw/planosColumna');
const { acerosCsv } = require('../src/draw/acerosColumna');
const { esAxial, materialesCsv } = require('../src/draw/materialesAxial');

try {
  const [entrada, carpeta] = process.argv.slice(2);
  const casos = JSON.parse(readFileSync(entrada, 'utf8'));
  mkdirSync(carpeta, { recursive: true });
  for (const caso of casos) {
    if (!caso.id || /[/\\]/.test(caso.id)) throw new Error('Identificador de caso no válido.');
    const dxf = planoColumnaDxf(caso);
    writeFileSync(join(carpeta, caso.id + '-columna.dxf'), dxf);
    if (esAxial(caso.tipo)) writeFileSync(join(carpeta, caso.id + '-materiales.csv'), materialesCsv(caso));
    else writeFileSync(join(carpeta, caso.id + '-aceros.csv'), acerosCsv(caso));
  }
} catch (error) {
  console.error('No se pudo generar la entrega de columna. ' + error.message);
  process.exitCode = 1;
}
