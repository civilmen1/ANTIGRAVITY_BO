const { num } = require('../../../frava-canal/src/draw/controlDocumento');
const { documentoVial } = require('./documentoVial');

const TITULO_CUNETA = 'Memoria · Cuneta de carretera';

function filasCuneta(r) {
  const filas = [
    ['Caudal de diseño Qd', num(r.Qd), 'm³/s'], ['Ancho de inundación T', num(r.T), 'm'],
    ['Tirante y', num(r.y), 'm'], ['Velocidad V', num(r.V, 2), 'm/s'],
    ['Capacidad llena Qmax', num(r.Qmax), 'm³/s'], ['Froude', num(r.Fr, 2)],
  ];
  if (r.Lmax != null) filas.push(['Longitud máxima Lmax', num(r.Lmax, 1), 'm']);
  return filas;
}

function memoriaCunetaHtml(d, r, meta) {
  const metodo = `<p>HEC-22, 4.ª ed., FHWA-HIF-24-006 (2024). Ec. 5.9, Sx = 1/(z₁ + z₂).
    Ec. 5.2, Izzard, Qd = (0.376/n) Sx^(5/3) √SL T^(8/3).
    y = T Sx, V = 2Qd/(Ty). Para Qmax se usa Tmax = h/Sx.</p>
    <p>${r.Lmax == null ? 'Caudal directo.' : 'Método racional, Q = C i anchoTributario longitud / 3 600 000. Lmax = longitud · Qmax/Qd.'}
    Qd = Q · fClima.</p>`;
  const motivo = r.cumple ? 'El tirante no supera la profundidad disponible.' : 'El tirante supera la profundidad disponible y la cuneta desborda.';
  return documentoVial({ titulo: TITULO_CUNETA, tipo: 'CUN', entrada: d, resultado: r,
    metodo, filas: filasCuneta(r), motivo }, meta);
}

module.exports = { TITULO_CUNETA, filasCuneta, memoriaCunetaHtml };
