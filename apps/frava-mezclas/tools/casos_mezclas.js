const fs = require('node:fs');
const { calcularMezcla } = require('../src/calc/mezcla');
const [, , entrada, salida] = process.argv;
const casos = JSON.parse(fs.readFileSync(entrada, 'utf8'));
fs.writeFileSync(salida, JSON.stringify(casos.map(({ id, tipo, datos }) => {
  const { ok, errores, resultado } = calcularMezcla(tipo === 'mezcla' ? datos : null);
  return { id, ok, errores, resultado };
})));
