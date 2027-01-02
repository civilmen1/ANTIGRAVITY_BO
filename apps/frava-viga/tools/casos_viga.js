const fs = require('node:fs');
const { calcularFlexion } = require('../src/calc/flexion');
const { calcularCortante } = require('../src/calc/cortante');
const { calcularFlecha } = require('../src/calc/flecha');
const { calcularFlexionT } = require('../src/calc/flexionT');
const { calcularFlechaT } = require('../src/calc/flechaT');
const { calcularAlternativas } = require('../src/calc/alternativas');

const { calcularCostos, disenoViga } = require('../src/ui/datosCostos');
const calculos = new Map([
  ['costos', calcularCostos], ['costos-diseno', disenoViga],
  ['flexionT', calcularFlexionT], ['flechaT', calcularFlechaT], ['alternativas', calcularAlternativas],
  ['flexion', calcularFlexion], ['cortante', calcularCortante], ['flecha', calcularFlecha],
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
