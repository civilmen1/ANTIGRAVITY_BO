// Propiedades hidráulicas en unidades SI.
function propiedades(tipo, dims, y) {
  let A, P, T;
  if (tipo === 'circular') {
    const { D } = dims;
    const theta = 2 * Math.acos(1 - 2 * y / D);
    A = (D * D / 8) * (theta - Math.sin(theta));
    P = theta * D / 2;
    T = y === D ? 0 : D * Math.sin(theta / 2);
  } else {
    let { b, z } = dims;
    if (tipo === 'rectangular') z = 0;
    else if (tipo === 'triangular') b = 0;
    else if (tipo !== 'trapezoidal') throw new RangeError(`Sección desconocida: ${tipo}`);

    A = y * (b + z * y);
    P = b + 2 * y * Math.sqrt(1 + z * z);
    T = b + 2 * z * y;
  }
  return { A, P, T, R: A / P, D: A / T };
}

// Ancho de fondo de máxima eficiencia hidráulica para un tirante y talud dados.
const bMaxEficiencia = (y, z) => 2 * y * (Math.sqrt(1 + z * z) - z);

// SELECCIONADO: Villón Béjar, Hidráulica de canales, «Sección de mínima infiltración».
// Criterio de bibliografía de enseñanza, sin carácter de norma boliviana.
const bMinInfiltracion = (y, z) => 2 * bMaxEficiencia(y, z);

module.exports = { propiedades, bMaxEficiencia, bMinInfiltracion };
