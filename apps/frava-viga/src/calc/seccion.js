// ACI 318-08, según el texto de NSR-10 Título C. Unidades de sección en mm y MPa.
const { positivo, enRango } = require('../../../frava-agua/src/calc/tanque');
const { exigir } = require('../../../frava-muro/src/calc/empujes');

const Es = 200000; // NSR-10 C.8.5.2
const areaBarra = diametro => Math.PI * diametro ** 2 / 4;

function seccionViga({ b, h, fc = 21, fy = 420, recubrimiento = 40, estribo = 10, diametro = 16 }) {
  exigir([b, h, recubrimiento, estribo].every(positivo),
    'El ancho, la altura, el recubrimiento y el diámetro del estribo deben ser positivos.');
  exigir(enRango(fc, 17, 70), 'La resistencia del hormigón debe estar entre 17 y 70 MPa.');
  exigir(enRango(fy, 280, 550), 'La fluencia del acero debe estar entre 280 y 550 MPa.');
  exigir(enRango(diametro, 10, 32), 'El diámetro de las barras debe estar entre 10 y 32 mm.');

  // Ficha §10.3 y §10.6, una capa de barras.
  const cc = recubrimiento + estribo;
  const d = h - cc - diametro / 2;
  const anchoUtil = b - 2 * cc - diametro;
  exigir(d > 0 && anchoUtil > 0, 'La sección no alcanza para el recubrimiento y las barras.');
  // C.7.6.1 y C.10-4, comunes a la sección rectangular y al alma.
  const separacionMinima = Math.max(25, diametro);
  const nMaxCapa = 1 + Math.floor(anchoUtil / (diametro + separacionMinima) + 1e-9);
  const fs = 2 * fy / 3;
  const sMaxFisuracion = Math.min(380 * 280 / fs - 2.5 * cc, 300 * 280 / fs);
  return { nMaxCapa, separacionMinima, sMaxFisuracion, b, h, fc, fy, cc, estribo, diametro, d, anchoUtil };
}

module.exports = { Es, areaBarra, seccionViga };
