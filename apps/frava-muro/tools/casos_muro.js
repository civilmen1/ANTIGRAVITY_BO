const { calcularCostos, disenoMuro } = require('../src/ui/datosCostos');
const fs = require('node:fs');
const { calcularEmpuje } = require('../src/calc/empujes');
const { calcularVoladizo } = require('../src/calc/voladizo');
const { calcularArmado } = require('../src/calc/armado');
const { calcularGravedad } = require('../src/calc/gravedad');
const { calcularGavion } = require('../src/calc/gavion');
const { calcularCirculo, calcularTalud } = require('../src/calc/talud');

const calculos = new Map([
  ['costos', calcularCostos], ['costos-diseno', disenoMuro],
  ['armado', calcularArmado],
  ['empuje', calcularEmpuje], ['voladizo', calcularVoladizo],
  ['gravedad', calcularGravedad], ['gavion', calcularGavion],
  ['circulo', calcularCirculo], ['talud', calcularTalud],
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
