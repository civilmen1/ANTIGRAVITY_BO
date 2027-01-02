const { calcularAcero } = require('../src/calc/compresionAcero');
const { calcularMadera } = require('../src/calc/madera');
const fs = require('node:fs');
const { calcularDiagrama } = require('../src/calc/diagrama');
const { verificarColumna } = require('../src/calc/verificar');
const { calcularEsbeltez } = require('../src/calc/esbeltez');

const { calcularTransversal } = require('../src/calc/transversal');

const { calcularCostos, disenoColumna } = require('../src/ui/datosCostos');
const calculos = new Map([
  ['costos', calcularCostos], ['costos-diseno', disenoColumna],
  ['acero-armada', calcularAcero], ['madera', calcularMadera],
  ['transversal', calcularTransversal],
  ['diagrama', calcularDiagrama], ['verificar', verificarColumna], ['esbeltez', calcularEsbeltez],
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
