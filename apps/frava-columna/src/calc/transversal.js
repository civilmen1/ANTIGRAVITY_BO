const { positivo, enRango } = require('../../../frava-agua/src/calc/tanque');
const { exigir, resolverCaso } = require('../../../frava-muro/src/calc/empujes');
const { dimensionesColumna } = require('./seccion');
const { areaCircular } = require('./circular');
const { norma } = require('./observaciones');

const limiteEstribos = (dl, db, b, h) => Math.min(16 * dl, 48 * db, b, h);
const productoCuantiaPaso = (nucleo, db) => 4 * areaCircular(db) * (nucleo - db) / nucleo ** 2;

function calcularTransversal(datos) {
  const caso = resolverCaso(datos, d => {
    const { circular, b, h } = dimensionesColumna(d);
    const { diametroLongitudinal: dl, diametroTransversal: db, separacion,
      refuerzoTransversal = 'estribos' } = d;
    exigir([dl, db, separacion].every(positivo), 'Los diámetros y la separación deben ser positivos.');
    if (refuerzoTransversal === 'estribos') {
      // C.7.10.5.1 y C.7.10.5.2, dimensiones en mm.
      const diametroMinimo = dl <= 32 ? 10 : 12;
      const separacionMaxima = limiteEstribos(dl, db, b, h);
      const cumpleDiametro = db >= diametroMinimo, cumpleSeparacion = separacion <= separacionMaxima;
      return { diametroMinimo, separacionMaxima, cumpleDiametro, cumpleSeparacion,
        cumple: cumpleDiametro && cumpleSeparacion };
    }

    exigir(refuerzoTransversal === 'espiral', 'Refuerzo transversal no válido.');
    exigir(circular, 'La espiral sólo se revisa en sección circular.');
    const { D, fc = 21, fyt = 420, recubrimiento = 40 } = d;
    exigir(enRango(fc, 17, 70) && positivo(fyt) && positivo(recubrimiento),
      'Se requiere f’c entre 17 y 70 MPa, fyt y recubrimiento positivos.');
    const nucleo = D - 2 * recubrimiento; // Diámetro al exterior de la espiral.
    exigir(nucleo > db && separacion > db, 'La espiral no cabe en el núcleo o el paso libre no es positivo.');
    // C.10.9.3. El producto de la cuantía volumétrica por el paso depende sólo de la geometría.
    const cuantiaMinima = 0.45 * (areaCircular(D) / areaCircular(nucleo) - 1) * fc / Math.min(fyt, 700);
    const producto = productoCuantiaPaso(nucleo, db);
    const cuantia = producto / separacion, pasoMaximoPorCuantia = producto / cuantiaMinima;
    const pasoLibre = separacion - db;
    const cumpleDiametro = db >= 10, cumplePaso = enRango(pasoLibre, 25, 75);
    const cumpleCuantia = cuantia >= cuantiaMinima;
    return { diametroMinimo: 10, nucleo, cuantiaMinima, cuantia, pasoMaximoPorCuantia, pasoLibre,
      cumpleDiametro, cumplePaso, cumpleCuantia, cumple: cumpleDiametro && cumplePaso && cumpleCuantia };
  });

  const { resultado: r, notas, avisos } = caso;
  notas.push('Norma: ' + norma + '.',
    'Requisitos generales de C.7.10; no incluye los de disipación de energía del Capítulo C.21 (sismo).');
  if (r) {
    if (!r.cumpleDiametro) avisos.push('El diámetro transversal es menor que el mínimo de ' + r.diametroMinimo + ' mm.');
    if (r.cumpleSeparacion !== undefined) {
      notas.push('Consulte «Verificar» para el apoyo lateral con grapas (C.7.10.5.3). Los ganchos se detallan aparte.');
      if (!r.cumpleSeparacion) avisos.push('La separación de los estribos supera la máxima permitida (C.7.10.5.2).');
    } else {
      if (!r.cumplePaso) avisos.push('El paso libre de la espiral debe estar entre 25 y 75 mm (C.7.10.4.3).');
      if (!r.cumpleCuantia) avisos.push('La cuantía de la espiral es inferior a la mínima (C.10.9.3).');
    }
  }
  return caso;
}

module.exports = { calcularTransversal, limiteEstribos, productoCuantiaPaso };
