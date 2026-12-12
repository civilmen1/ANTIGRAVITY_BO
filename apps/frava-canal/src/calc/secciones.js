// Propiedades hidráulicas en unidades SI.
function propiedades(tipo, dims, y) {
  let A, P, T;
  if (tipo === 'circular') {
    const { D } = dims;
    const theta = 2 * Math.acos(1 - 2 * y / D);
    A = (D * D / 8) * (theta - Math.sin(theta));
    P = theta * D / 2;
    T = y === D ? 0 : D * Math.sin(theta / 2);
  } else if (tipo === 'parabolica') {
    const { p } = dims;
    const X = Math.sqrt(2 * p * y);
    T = 2 * X;
    A = (2 / 3) * T * y;
    P = X * Math.hypot(1, X / p) + p * Math.asinh(X / p);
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

// Profundidad del centroide medida desde la superficie libre hacia abajo.
function centroide(tipo, dims, y) {
  if (tipo === 'rectangular') return y / 2;
  if (tipo === 'triangular') return y / 3;
  if (tipo === 'parabolica') return 2 * y / 5;
  if (tipo === 'trapezoidal') {
    const { b, z } = dims;
    return y * (3 * b + 2 * z * y) / (6 * (b + z * y));
  }
  if (tipo === 'circular') {
    if (y === 0) return 0;
    const { D } = dims;
    if (y / D < 1e-4) {
      // Expansión del segmento somero para evitar restar dos términos del orden de D.
      return y * (2 / 5 + (6 / 175) * (y / D));
    }
    const { A, T } = propiedades(tipo, dims, y);
    return y - D / 2 + T ** 3 / (12 * A);
  }
  throw new RangeError(`Sección desconocida: ${tipo}`);
}

// Ancho de fondo de máxima eficiencia hidráulica para un tirante y talud dados.
const bMaxEficiencia = (y, z) => 2 * y * (Math.sqrt(1 + z * z) - z);

// SELECCIONADO: Villón Béjar, Hidráulica de canales, «Sección de mínima infiltración».
// Criterio de bibliografía de enseñanza, sin carácter de norma boliviana.
const bMinInfiltracion = (y, z) => 2 * bMaxEficiencia(y, z);

module.exports = { propiedades, centroide, bMaxEficiencia, bMinInfiltracion };
