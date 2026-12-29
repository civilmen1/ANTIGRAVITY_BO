// ACI 318-08, según el texto de NSR-10 Título C. Losa sin vigas interiores.
const { positivo, enRango } = require('../../../frava-agua/src/calc/tanque');
const { exigir, resolverCaso } = require('../../../frava-muro/src/calc/empujes');

// NSR-10 C.13.6.3.3. Negativo interior, positivo y negativo exterior.
const extremos = new Map([
  ['noRestringido', [0.75, 0.63, 0]],
  ['sinVigaDeBorde', [0.70, 0.52, 0.26]],
  ['conVigaDeBorde', [0.70, 0.50, 0.30]],
  ['restringido', [0.65, 0.35, 0.65]],
]);

function repartirMomentos({ qu, l1, l2, ln, vano = 'interior', bordeExterior = 'sinVigaDeBorde', betaT = 0 }, validarRelacion = true) {
  exigir([qu, l1, l2, ln].every(positivo), 'La carga y las luces deben ser positivas.');
  exigir(ln <= l1, 'La luz libre no puede superar la luz entre ejes.');
  if (validarRelacion) exigir(enRango(l2 / l1, 0.5, 2), 'La relación entre luces debe estar entre 0,5 y 2.');
  exigir(vano === 'interior' || vano === 'extremo', 'El vano debe ser interior o extremo.');
  exigir(extremos.has(bordeExterior), 'El borde exterior no es válido.');
  exigir(enRango(betaT, 0, Infinity), 'El parámetro βt debe ser mayor o igual a cero.');

  // NSR-10 C.13.6.2 (C.13-4) y C.13.6.3, momentos en kN·m.
  const lnEfectiva = Math.max(ln, 0.65 * l1);
  const Mo = qu * l2 * lnEfectiva ** 2 / 8;
  const [ni, pos, ne] = vano === 'interior' ? [0.65, 0.35, null] : extremos.get(bordeExterior);
  const momentos = { negInterior: ni * Mo, positivo: pos * Mo, negExterior: ne === null ? null : ne * Mo };

  // NSR-10 C.13.2.1 y C.13.6.4, αf1 = 0.
  const anchoFranjaColumna = 0.5 * Math.min(l1, l2);
  const fracciones = { negInterior: 0.75, positivo: 0.60, negExterior: 1 - 0.25 * Math.min(betaT, 2.5) / 2.5 };
  const franjaColumna = {}, franjaCentral = {};
  for (const [clave, M] of Object.entries(momentos)) {
    franjaColumna[clave] = M === null ? null : M * fracciones[clave];
    franjaCentral[clave] = M === null ? null : M - franjaColumna[clave];
  }
  return { lnEfectiva, Mo, momentos, anchoFranjaColumna, anchoFranjaCentral: l2 - anchoFranjaColumna,
    franjaColumna, franjaCentral };
}

const { norma } = require('./notas');

function calcularDirecto(datos) {
  const salida = resolverCaso(datos, repartirMomentos);
  salida.notas.push('Norma: ' + norma + '.',
    'Método directo para losa sin vigas interiores; no se arma ni se revisa el punzonamiento.');
  if (salida.ok && datos.ln < salida.resultado.lnEfectiva) {
    salida.avisos.push('La luz libre es menor que 0,65·l1 y se usó ese mínimo.');
  }
  return salida;
}

module.exports = { calcularDirecto, repartirMomentos };
