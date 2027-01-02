const { positivo, enRango } = require('../../../frava-agua/src/calc/tanque');
const { CM_IN } = require('./aashto93');

// DAP-03 pp. 63 y 65. k1 y θ en psi.
function intervalosK(tipo, humedad) {
  const base = tipo === 'base';
  const k1 = { seca: [6000, 10000], humeda: [4000, 6000], saturada: [base ? 2000 : 1500, 4000] };
  if (!Object.hasOwn(k1, humedad)) return null;
  return { k1: k1[humedad], k2: base ? [0.5, 0.7] : [0.4, 0.6] };
}

function validarK(capa, tipo, { errores, avisos }) {
  if (!['k1', 'k2', 'humedad'].some(k => Object.hasOwn(capa ?? {}, k))) return false;
  if (!['base', 'subbase'].includes(tipo)) errores.push('El modelo k-θ solo se admite en capas granulares.');
  if (capa.E != null || capa.CBR != null) errores.push('No combines k-θ con E o CBR en la ' + tipo + '.');
  const rangos = intervalosK(tipo, capa.humedad);
  if (!rangos) errores.push('Selecciona la humedad de la ' + tipo + '.');
  for (const k of ['k1', 'k2']) {
    if (!positivo(capa[k])) errores.push('Ingresa ' + k + ' positivo para la ' + tipo + '.');
    else if (rangos && !enRango(capa[k], ...rangos[k]))
      avisos.push(`El valor de ${k} de la ${tipo} está fuera de ${rangos[k].join('–')} para la humedad elegida.`);
  }
  return true;
}

function filaCarpeta(cm) {
  const pulgadas = cm / CM_IN;
  return pulgadas < 2 ? 0 : pulgadas <= 4 + 1e-9 ? 1 : pulgadas <= 6 + 1e-9 ? 2 : 3;
}

// Recta de mínimos cuadrados deducida del ejemplo 2, DAP-03 p. 79.
const medias = [25, 15, 10];
const moduloK = ({ k1, k2 }, theta) => k1 * theta ** k2;
function estadoK({ k1, k2, humedad }, fila, mr) {
  const theta = mr == null ? [10, 7.5, 5, 5][fila] : fila === 3 ? 5 :
    medias[fila] + 60000 / 73500000 * (Math.min(mr, 15000) - 8500);
  return { k1, k2, humedad, fila, theta, psi: moduloK({ k1, k2 }, theta) };
}

module.exports = { intervalosK, validarK, filaCarpeta, estadoK, moduloK, medias };
