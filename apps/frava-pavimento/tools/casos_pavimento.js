const fs = require('node:fs');
const { factorEquivalencia } = require('../src/calc/aashto93');
const { calcularTransito } = require('../src/calc/transito');
const { calcularFlexible } = require('../src/calc/flexible');
const { calcularRigido } = require('../src/calc/rigido');
const { calcularLosa } = require('../src/calc/losa');
const { calcularJuntas } = require('../src/calc/juntas');
const { calcularPasadores } = require('../src/calc/pasadores');
const { calcularAmarre } = require('../src/calc/amarre');

const calculos = new Map([
  ['costos', require('../src/ui/datosCostos').calcularCostos],
  ['drenaje', require('../src/calc/drenaje').calcularDrenaje],
  ['piso', require('../src/calc/piso').calcularPiso],
  ['pca', require('../src/calc/pca').calcularPca],
  ['lef', factorEquivalencia], ['transito', calcularTransito],
  ['flexible', calcularFlexible], ['rigido', calcularRigido],
  ['losa', calcularLosa], ['juntas', calcularJuntas],
  ['pasadores', calcularPasadores], ['amarre', calcularAmarre],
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
