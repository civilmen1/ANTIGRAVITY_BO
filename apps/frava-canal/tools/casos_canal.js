const fs = require('node:fs');
const { calcularCanal } = require('../src/calc/canal');
const { calcularCostos, disenoCostos } = require('../src/ui/datosCostos');

const calculos = new Map([['canal', calcularCanal], ['costos', calcularCostos], ['costos-diseno', disenoCostos]]);
function ejecutarCaso(caso) {
  const { id = null, tipo, datos } = caso ?? {};
  const calcular = calculos.get(tipo);
  if (!calcular) return { id, ok: false, errores: ['Tipo de caso desconocido.'], resultado: null };
  const salida = calcular(datos ?? {});
  const { ok, errores = [] } = salida;
  return { id, ok, errores, resultado: ok ? (tipo === 'canal' ? salida : salida.resultado) : null };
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
