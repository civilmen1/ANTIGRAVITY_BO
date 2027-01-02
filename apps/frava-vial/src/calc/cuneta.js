const { G, REVESTIMIENTOS } = require('../../../frava-canal/src/calc/canal');
const { positivo } = require('../../../frava-agua/src/calc/tanque');
const { notasClima } = require('./cajonHidraulica');

function calcularCuneta(datos) {
  const { Q, C, i, anchoTributario, longitud, z1, z2, h, SL, revestimiento,
    n, fClima = 1 } = datos ?? {};
  const errores = [], avisos = [];
  const racional = Q === undefined;
  if (racional) {
    if (![C, i, anchoTributario, longitud].every(positivo) || C > 1) {
      errores.push('El método racional requiere 0 < C ≤ 1, intensidad, ancho y longitud positivos.');
    }
  } else if (!positivo(Q)) errores.push('El caudal Q debe ser positivo y finito.');
  if (!Number.isFinite(fClima) || fClima < 1) errores.push('fClima debe ser finito y ≥ 1.');
  if (![z1, z2, h, SL].every(positivo)) errores.push('Los taludes, la profundidad y SL deben ser positivos.');
  const material = typeof revestimiento === 'string' && Object.hasOwn(REVESTIMIENTOS, revestimiento)
    ? REVESTIMIENTOS[revestimiento] : null;
  if (revestimiento != null && !material) errores.push('Revestimiento desconocido.');
  const rugosidad = n === undefined ? material?.n : n;
  if (!positivo(rugosidad)) errores.push('Indique n de Manning positivo o un revestimiento válido.');
  if (errores.length) return { ok: false, errores };

  const notas = notasClima(fClima);
  // Método racional sin reducción de área. m² a ha y mm/h·ha a m³/s.
  const Qd = (racional ? C * i * (anchoTributario * longitud / 1e4) / 360 : Q) * fClima;
  const Sx = 1 / (z1 + z2); // HEC-22, 4.ª ed., Ec. 5.9 simplificada.
  // Izzard, HEC-22 Ec. 5.2 en SI, Q = factor · T^(8/3).
  const factor = 0.376 * Sx ** (5 / 3) * Math.sqrt(SL) / rugosidad;
  const T = (Qd / factor) ** (3 / 8);
  const y = T * Sx;
  const A = T * y / 2;
  const V = Qd / A;
  const Fr = V / Math.sqrt(G * y / 2); // Profundidad hidráulica A/T.
  const Tmax = h * (z1 + z2);
  const Qmax = factor * Tmax ** (8 / 3);
  const Lmax = racional ? longitud * Qmax / Qd : null;
  if (![Qd, Sx, T, y, A, V, Fr, Tmax, Qmax].every(positivo) || (racional && !positivo(Lmax))) {
    return { ok: false, errores: ['Cálculo fuera del rango numérico.'] };
  }
  if (material && V > material.vMax) {
    avisos.push(`La velocidad supera el límite de ${material.vMax} m/s para ${material.nombre}.`);
    notas.push(material.fuenteVMax ?? material.fuente);
  }
  if (Fr > 1) avisos.push('Flujo supercrítico. Cuide las curvas y las salidas.');
  const resultado = { Qd, Sx, T, y, A, V, Fr, Qmax, Tmax, cumple: y <= h, Lmax, avisos, notas };
  return { ok: true, errores, avisos, notas, resultado };
}

module.exports = { calcularCuneta };
