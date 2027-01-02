const { mkdirSync, readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { calcularZapata } = require('../src/calc/zapata');
const { dimensionarZapata } = require('../src/calc/dimensionar');
const { acerosZapataCsv } = require('../src/draw/acerosZapata');
const { planoZapataDxf } = require('../src/draw/planosZapata');
const { materialesPiloteCsv } = require('../src/draw/planoPilote');

const motores = new Map([
  ['zapata', calcularZapata], ['dimensionar', dimensionarZapata],
  ['losaCimentacion', require('../src/calc/losaCimentacion').calcularLosaCimentacion],
  ['corrida', require('../src/calc/corrida').calcularCorrida],
  ['medianera', require('../src/calc/medianera').calcularMedianera],
  ['combinada', require('../src/calc/combinada').calcularCombinada],
  ['cabezal', require('../src/calc/cabezal').calcularCabezal],
  ['pilote', require('../src/calc/pilote').calcularPilote],
]);

const [, , archivo, carpeta] = process.argv;
try {
  const casos = JSON.parse(readFileSync(archivo, 'utf8'));
  if (!Array.isArray(casos)) throw new Error('Se esperaba una lista de casos.');
  mkdirSync(carpeta, { recursive: true });
  for (const { id, tipo, proyecto, datos } of casos) {
    if (!id || /[/\\]/.test(id)) throw new Error('Identificador de caso inválido.');
    const motor = motores.get(tipo);
    if (!motor) throw new Error(id + ' · Tipo de caso desconocido.');
    const caso = { entrada: datos, ...motor(datos) };
    if (!caso.ok) throw new Error(id + ' · ' + caso.errores.join(' '));
    if (tipo === 'pilote') {
      writeFileSync(join(carpeta, id + '-pilote.dxf'), planoZapataDxf(caso, { proyecto }));
      writeFileSync(join(carpeta, id + '-materiales.csv'), materialesPiloteCsv(caso));
      continue;
    }
    writeFileSync(join(carpeta, id + '-zapata.dxf'), planoZapataDxf(caso, { proyecto }));
    if (!caso.resultado.sinAcero) writeFileSync(join(carpeta, id + '-aceros.csv'), acerosZapataCsv(caso));
  }
} catch (error) {
  console.error('No se pudieron generar los entregables.', error.message);
  process.exitCode = 1;
}
