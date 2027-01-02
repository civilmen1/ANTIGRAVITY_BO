const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { EXTRAS } = require('../src/calc/tablaPuntos');
const { plantillaCsv, plantillaXlsx } = require('../src/calc/plantillas');

const salida = join(__dirname, 'salida', 'plantillas');
mkdirSync(salida, { recursive: true });
for (const tipo of Object.keys(EXTRAS)) {
  writeFileSync(join(salida, `plantilla-${tipo}.xlsx`), plantillaXlsx(tipo));
  writeFileSync(join(salida, `plantilla-${tipo}.csv`), plantillaCsv(tipo));
}
