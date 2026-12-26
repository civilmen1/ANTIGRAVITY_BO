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
  const metodo = `<p>HEC-22, 4.ª ed., FHWA-HIF-24-006 (2024). Se usa la pendiente equivalente
    de la sección triangular (Ec. 5.9) y la ecuación de Izzard en SI (Ec. 5.2). Para Froude, la profundidad hidráulica es y/2.</p>
    <p>${r.Lmax == null ? 'Caudal directo.' : 'Método racional sin reducción de área. La longitud máxima corresponde al caudal a sección llena.'}</p>`;
  const motivo = r.cumple ? 'El tirante no supera la profundidad disponible.' : 'El tirante supera la profundidad disponible y la cuneta desborda.';
  return documentoVial({ titulo: TITULO_CUNETA, tipo: 'CUN', entrada: d, resultado: r,
    metodo, filas: filasCuneta(r), motivo }, meta);
}

module.exports = { TITULO_CUNETA, filasCuneta, memoriaCunetaHtml };
