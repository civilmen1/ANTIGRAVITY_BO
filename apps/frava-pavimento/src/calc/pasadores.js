const { positivo, enRango } = require('../../../frava-agua/src/calc/tanque');
const { salidaLosa, radioRigidez, redondearPar } = require('./losa');

// PCA 1975, MAR p. 66. Espesor máximo (m), diámetro (mm) y longitud (m).
const PCA = [
  [0.13, 15.9, 0.31], [0.15, 19.1, 0.36], [0.18, 22.2, 0.36], [0.20, 25.4, 0.36],
  [0.23, 28.6, 0.41], [0.25, 31.8, 0.46], [0.28, 34.9, 0.46], [0.31, 38.1, 0.51],
];

function calcularPasadores(datos) {
  const { h, P, separacion = 0.30, ancho = 3.6, Kc = 409, abertura = 2.5, Ed = 200000,
    fc = 28, posicion = 'borde' } = datos ?? {};
  const salida = salidaLosa(h);
  const { errores, avisos, notas } = salida;
  notas.push('Kc por omisión es el valor superior del intervalo de la fuente (409 GPa/m), que da el mayor esfuerzo; la abertura de 2,5 mm es la del ejemplo. Ambos son editables.',
    'La fuente no dice cuándo son obligatorios los pasadores.');
  const l = radioRigidez(datos ?? {}, errores);
  if (!enRango(h, 0.13 - 1e-9, 0.31 + 1e-9)) errores.push('La tabla PCA cubre espesores de 13 a 31 cm.');
  if (!['borde', 'interior'].includes(posicion)) errores.push('La posición debe ser borde o interior.');
  if (!positivo(P)) errores.push('La carga P debe ser positiva en kN.');
  if (!enRango(separacion, 0.2, 0.6)) errores.push('La separación debe estar entre 0,2 y 0,6 m.');
  if (!enRango(ancho, 2.5, 8)) errores.push('El ancho debe estar entre 2,5 y 8 m.');
  if (!enRango(Kc, 81.5, 409)) errores.push('Kc debe estar entre 81,5 y 409 GPa/m.');
  if (!enRango(abertura, 0, 25)) errores.push('La abertura debe estar entre 0 y 25 mm.');
  if (!positivo(Ed)) errores.push('Ed debe ser positivo en MPa.');
  if (!enRango(fc, 17, 60)) errores.push('fc debe estar entre 17 y 60 MPa.');
  if (errores.length) return salida;
  const [, diametroTabla, longitudTabla] = PCA.find(([max]) => h <= max + 1e-9);
  const { diametro = diametroTabla } = datos;
  if (!enRango(diametro, 10, 45)) {
    errores.push('El diámetro debe estar entre 10 y 45 mm.');
    return salida;
  }

  // MAR p. 64. En empates exactos se redondea al entero par.
  const pasadores = redondearPar(ancho / separacion);
  const indice = posicion === 'borde' ? 0 : Math.floor(pasadores / 2);
  const alcance = 1.8 * l;
  let sumaFactores = 0;
  for (let i = 0; i < pasadores; i++) {
    sumaFactores += Math.max(0, 1 - Math.abs(i - indice) * separacion / alcance);
  }
  const Pt = 0.5 * P / sumaFactores;

  // Friberg, MAR pp. 62–63. El ejemplo confirma β³ en y0. El ACI usa d en pulgadas.
  const d = diametro / 1000;
  const EI = Ed * 1000 * Math.PI * d ** 4 / 64;
  const beta = (Kc * 1e6 * d / (4 * EI)) ** 0.25;
  const y0 = Pt * (2 + beta * abertura / 1000) / (4 * beta ** 3 * EI) * 1000; // mm
  const esfuerzo = Kc * y0; // GPa/m × mm → MPa
  const admisible = (4 - diametro / 25.4) / 3 * fc;
  const cumple = esfuerzo <= admisible;
  if (!cumple) avisos.push('El esfuerzo portante del pasador supera el admisible ACI.');
  return { ...salida, ok: true, resultado: { l, diametroTabla, longitudTabla, pasadores, alcance,
    sumaFactores, Pt, beta, y0, esfuerzo, admisible, cumple } };
}

module.exports = { calcularPasadores };
