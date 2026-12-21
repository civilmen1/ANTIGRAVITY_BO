const fs = require('node:fs');
const { calcularPanel } = require('../src/calc/panel');
const { calcularDirecto } = require('../src/calc/directo');
const { calcularUnaDireccion } = require('../src/calc/unaDireccion');
const { calcularNervada } = require('../src/calc/nervada');

const calculos = new Map([
  ['panel', calcularPanel], ['directo', calcularDirecto],
  ['unaDireccion', calcularUnaDireccion], ['nervada', calcularNervada],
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
