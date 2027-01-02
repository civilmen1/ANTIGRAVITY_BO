const { control, deDetalle } = require('./controlDocumento');
const { factorBeta1 } = require('../../../frava-viga/src/calc/flexion');

// C.10.3.5. Para εt = 0.004, c/dt = 0.003/(0.003 + 0.004).
// b es el ancho del alma. Solo se cuenta el ala si está comprimida.
function aceroMaximo({ fc, fy, b, d, dt = d, bf = b, hf = 0 }) {
  const a = factorBeta1(fc) * 3 * dt / 7;
  return 0.85 * fc * (b * a + (bf - b) * Math.min(a, hf)) / fy;
}

// Valores y límites en porcentaje. El llamador compara antes de redondear.
function controlCuantia(nombre, cita, minima, valor, limite, cumple) {
  const titulo = 'Cuantía ' + (minima ? 'mínima' : 'máxima') + ' · ' + nombre + ' · ' + cita;
  return deDetalle(control(titulo, valor, limite, '%', cumple, minima));
}

function controlesCuantia(nombre, { As, AsMin, areaMin, cita, seccion, solicitado, AsMax, cumpleMax }) {
  if (!As) return [];
  const fila = (minima, limite, area, articulo) => {
    const cumple = minima ? As >= limite - 1e-6 : (cumpleMax ?? As <= limite);
    const f = controlCuantia(nombre, articulo, minima, 100 * As / area, 100 * limite / area, cumple);
    if (solicitado) f[1] += ' (acero solicitado)';
    if (!minima && seccion) f[2] += ' (εt = 0.004)';
    return f;
  };
  const filas = [fila(true, AsMin, areaMin, cita)];
  if (seccion) filas.push(fila(false, aceroMaximo(seccion), seccion.b * seccion.d, 'C.10.3.5'));
  else if (AsMax != null) filas.push(fila(false, AsMax, areaMin, cita));
  return filas;
}

module.exports = { aceroMaximo, controlCuantia, controlesCuantia };
