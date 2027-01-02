const VILLON = 'Villón (HCanales 3.0), Consideraciones prácticas';

// Criterio del proyectista (FRAVA): ancho mínimo para limpieza y mantenimiento.
const ANCHO_MINIMO_MANTENIMIENTO = 0.30;

function avisoAnchoMinimo(b, nombre = 'b') {
  if (Number.isFinite(b) && b < ANCHO_MINIMO_MANTENIMIENTO) {
    return `Ancho ${nombre} = ${b} m menor que ${ANCHO_MINIMO_MANTENIMIENTO.toFixed(2)} m: muy angosto para limpieza y mantenimiento (criterio del proyectista).`;
  }
  return null;
}

function anchoSoleraSugerido(Q) {
  if (!Number.isFinite(Q) || Q <= 0) return null;
  let b = 1.00;
  if (Q < 0.1) b = 0.30;
  else if (Q < 0.2) b = 0.50;
  else if (Q <= 0.4) b = 0.75;
  return { b, fuente: VILLON };
}

module.exports = { anchoSoleraSugerido, VILLON, ANCHO_MINIMO_MANTENIMIENTO, avisoAnchoMinimo };
