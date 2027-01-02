const { calcularPilote } = require('../src/calc/pilote');
const fs = require('node:fs');
const { calcularZapata } = require('../src/calc/zapata');
const { dimensionarZapata } = require('../src/calc/dimensionar');
const { calcularCombinada } = require('../src/calc/combinada');
const { calcularCabezal } = require('../src/calc/cabezal');

const { calcularCostos, disenoZapata } = require('../src/ui/datosCostos');
const calculos = new Map([
  ['costos', calcularCostos], ['costos-diseno', disenoZapata],
  ['pilote', calcularPilote],
  ['zapata', calcularZapata], ['dimensionar', dimensionarZapata],
  ['losaCimentacion', require('../src/calc/losaCimentacion').calcularLosaCimentacion],
  ['corrida', require('../src/calc/corrida').calcularCorrida],
  ['medianera', require('../src/calc/medianera').calcularMedianera],
  ['combinada', calcularCombinada], ['cabezal', calcularCabezal],
]);
function ejecutarCaso(caso) {
  const { id = null, tipo, datos } = caso ?? {};
  const calcular = calculos.get(tipo);
  if (!calcular) return { id, ok: false, errores: ['Tipo de caso desconocido.'], resultado: null };
  const { ok, errores, resultado } = calcular(datos);
  return { id, ok, errores, resultado };
}

const [, , entrada, salida] = process.argv;
try {
  const casos = JSON.parse(fs.readFileSync(entrada, 'utf8'));
  if (!Array.isArray(casos)) throw new Error('Se esperaba una lista de casos.');
  fs.writeFileSync(salida, JSON.stringify(casos.map(ejecutarCaso)));
} catch (error) {
  console.error('No se pudo procesar el archivo de casos.', error.message);
  process.exitCode = 1;
}
