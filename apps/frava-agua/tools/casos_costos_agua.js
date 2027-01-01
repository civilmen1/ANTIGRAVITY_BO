const fs = require('node:fs');
const { alternativaAgua, calcularCostos, leerAncho } = require('../src/ui/datosCostos');
const motores = new Map([
  ['aduccion', require('../src/calc/aduccion').calcularAduccion],
  ['red', require('../src/calc/red').calcularRed],
  ['sanitario', require('../src/calc/sanitario').calcularSanitario],
  ['pluvial', require('../src/calc/pluvial').calcularPluvial],
]);

function disenoCostos({ tipo, datos = {}, anchoZanja }) {
  const motor = motores.get(tipo);
  if (!motor) return { ok: false, errores: ['Obra desconocida.'], resultado: null };
  const { ancho, error } = leerAncho(tipo === 'red' ? null : anchoZanja);
  if (error) return { ok: false, errores: [error], resultado: null };
  const r = motor(datos);
  return { ok: r.ok, errores: r.errores, resultado: r.ok ? alternativaAgua(tipo, datos, r, ancho) : null };
}

function ejecutarCaso({ id = null, tipo, datos = {} }) {
  if (tipo === 'costos-diseno') return { id, ...disenoCostos(datos) };
  if (tipo !== 'costos') return { id, ok: false, errores: ['Tipo de caso desconocido.'], resultado: null };
  const { ok, errores, resultado } = calcularCostos(datos);
  return { id, ok, errores, resultado };
}

if (require.main === module) {
  const [, , entrada, salida] = process.argv;
  const casos = JSON.parse(fs.readFileSync(entrada, 'utf8'));
  fs.writeFileSync(salida, JSON.stringify(casos.map(ejecutarCaso)));
}
module.exports = { disenoCostos };
