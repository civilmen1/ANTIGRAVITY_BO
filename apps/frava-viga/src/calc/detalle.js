const { exigir } = require('../../../frava-muro/src/calc/empujes');
const { positivo } = require('../../../frava-agua/src/calc/tanque');

const diametroPielInicial = 10;

// C.12.1.2 y tabla C.12.2.2. Sin armado se conserva la hipótesis favorable.
function desarrolloBase({ fc, fy, diametro: db }, libre = db) {
  const K = libre >= db - 1e-9 ? (db <= 20 ? 2.1 : 1.7) : (db <= 20 ? 1.4 : 1.1);
  const raiz = Math.min(Math.sqrt(fc), 8.3);
  const l0 = fy * db / (K * raiz);
  return { K, raiz, l0, ld: Math.max(300, l0) };
}

function detalleFlexion(s, separacion, diametroPiel = diametroPielInicial) {
  const { h, d: d1, diametro: db, fy, sMaxFisuracion } = s;
  const { raiz, l0, ld } = desarrolloBase(s, separacion - db);
  let piel = null;
  if (h > 900) {
    const zona = h / 2 - (h - d1);
    exigir(positivo(diametroPiel), 'El diámetro de piel debe ser positivo.');
    exigir(zona > 0 && sMaxFisuracion > 0, 'Revise el recubrimiento y la zona disponible para el acero de piel.');
    const n = Math.max(1, Math.ceil(zona / sMaxFisuracion - 1e-9));
    piel = { zona, n, separacion: zona / n };
  }
  // C.12.2.4, C.12.5.1–2 y C.12.15.1. El mínimo se aplica después de los factores.
  return { ld, ldSuperior: Math.max(300, 1.3 * l0),
    ldh: Math.max(0.24 * fy * db / raiz, 8 * db, 150),
    empalme: Math.max(300, 1.3 * l0), empalmeSuperior: Math.max(300, 1.3 * 1.3 * l0), piel };
}

module.exports = { diametroPielInicial, desarrolloBase, detalleFlexion };
