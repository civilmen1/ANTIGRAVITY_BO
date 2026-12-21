const { positivo, enRango } = require('../../../frava-agua/src/calc/tanque');
const { RAD, exigir, resolverCaso, validarMuro, estabilidad } = require('./empujes');
const { equilibrioBloque } = require('./gravedad');
const KN_POR_T = 9.80665;

function calcularGavion(datos) {
  return resolverCaso(datos, d => {
    validarMuro(d);
    const { hiladas, alfa = 6, gammaPiedra, porosidad = 0.3, Pu = 8.6 } = d;
    exigir(Array.isArray(hiladas) && hiladas.length && enRango(alfa, 0, 10),
      'Se necesita al menos una hilada y una inclinación de 0 a 10°.');
    for (const fila of hiladas) {
      exigir(positivo(fila?.ancho) && positivo(fila?.alto) && (fila.desfase === undefined
        || enRango(fila.desfase, 0, Number.MAX_VALUE)), 'Revisa el ancho, alto y desfase de cada hilada.');
    }
    exigir(!hiladas[0].desfase, 'La primera hilada debe tener desfase cero.');
    // MAN-4 p5, ec. 5.8, y p7–10. Las expresiones empíricas usan toneladas.
    if (d.gammaGavion === undefined) {
      exigir(positivo(gammaPiedra) && enRango(porosidad, 0, 1), 'Revisa el peso de la piedra y la porosidad.');
    }
    const { gammaGavion = gammaPiedra * (1 - porosidad) } = d;
    exigir(positivo(gammaGavion) && positivo(Pu), 'El peso unitario del gavión y Pu deben ser positivos.');
    const gt = gammaGavion / KN_POR_T;
    const sigmaAdm = (50 * gt - 30) * KN_POR_T;
    const friccion = Math.tan((25 * gt - 10) * RAD);
    const Cg = 10 * (0.03 * Pu - 0.05) * KN_POR_T;

    // Acumular desde arriba. En cada junta el origen pasa al frente de la hilada superior.
    const juntas = [], sinSismo = { ...d, kh: 0 };
    const ultima = hiladas[hiladas.length - 1];
    const borde = (ultima.desfase ?? 0) + ultima.ancho;
    let A = 0, Sx = 0, Sy = 0, h = 0, exterior;
    for (let j = hiladas.length - 1; j >= 0; j--) {
      const { ancho: B, alto, desfase = 0 } = hiladas[j];
      const area = B * alto;
      Sx += area * (desfase + B / 2);
      Sy += A * alto + area * alto / 2;
      A += area;
      h += alto;
      const bloque = { B, h, xTop: borde - desfase, W: gammaGavion * A, Xg: Sx / A - desfase, Yg: Sy / A };
      if (j === 0) {
        exterior = estabilidad(d, equilibrioBloque(d, bloque, alfa), B, true);
        break;
      }
      const { N, T, e } = equilibrioBloque(sinSismo, bloque, alfa).estatico;
      // MAN-4 p24, paréntesis corregidos según §6.2 y §8.8.
      const X = (0.5 * B - e) / 0.4;
      exigir(positivo(X), 'La resultante cae fuera de una junta.');
      const sigmaMax = N / (0.8 * X), tauMax = T / B, tauAdm = N / B * friccion + Cg;
      juntas.push({ hilada: j + 1, N, T, e, sigmaMax, sigmaAdm, tauMax, tauAdm,
        cumple: sigmaMax <= sigmaAdm && tauMax <= tauAdm });
    }
    return { ...exterior, gammaGavion, juntas: juntas.reverse(), cumple: exterior.cumple && juntas.every(j => j.cumple) };
  }, 'muro');
}

module.exports = { calcularGavion };
