const { calcularCajonEstructura } = require('../src/calc/cajonEstructura');
const fs = require('node:fs');
const { calcularCajonHidraulica } = require('../src/calc/cajonHidraulica');
const { calcularCuneta } = require('../src/calc/cuneta');

function ejecutarCaso(caso) {
  const { id = null, tipo, datos } = caso ?? {};
  const calcular = tipo === 'cajon' ? calcularCajonHidraulica : tipo === 'cuneta' ? calcularCuneta :
    tipo === 'estructura' ? calcularCajonEstructura : null;
  if (!calcular) return { id, ok: false, errores: ['Tipo de caso desconocido.'], resultado: null };
  const { ok, errores, resultado = null } = calcular(datos);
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
