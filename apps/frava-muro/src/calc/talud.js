const { positivo, enRango } = require('../../../frava-agua/src/calc/tanque');
const { RAD, exigir, resolverCaso } = require('./empujes');

function prepararTalud({ H, beta, gamma, c, phi, ru = 0, kh = 0, dovelas = 30, profundidadMax = H,
  fsMinimo = kh > 0 ? 1.1 : 1.5 }) {
  exigir(positivo(H) && enRango(beta, 5, 90) && beta < 90, 'Revisa la altura y el ángulo del talud (5° ≤ β < 90°).');
  exigir(positivo(gamma) && Number.isFinite(c) && c >= 0 && enRango(phi, 0, 50) && phi < 50 && (c > 0 || phi > 0),
    'El suelo requiere peso unitario positivo, cohesión o fricción y 0° ≤ φ < 50°.');
  exigir(enRango(ru, 0, 1) && ru < 1 && enRango(kh, 0, 0.5) && kh < 0.5,
    'Se requiere 0 ≤ ru < 1 y 0 ≤ kh < 0,5.');
  exigir(Number.isFinite(profundidadMax) && profundidadMax >= 0 && positivo(fsMinimo),
    'Revisa la profundidad máxima y el factor de seguridad mínimo.');
  exigir(Number.isInteger(dovelas) && enRango(dovelas, 10, 200), 'Indica entre 10 y 200 dovelas enteras.');
  // Reutilizar el espacio de las dovelas en toda la búsqueda. COR-024 p8 y p11.
  return { H, L: H / Math.tan(beta * RAD), gamma, c, tf: Math.tan(phi * RAD), ru, kh,
    dovelas, profundidadMax, fsMinimo, tabla: new Float64Array(3 * dovelas) };
}

// Intersecciones con las dos horizontales y la recta entre el pie y la corona.
function cortes(xc, yc, R, H, L) {
  let izq = Infinity, der = -Infinity;
  const pie = R ** 2 - yc ** 2, corona = R ** 2 - (yc - H) ** 2;
  if (pie > 0) {
    const dx = Math.sqrt(pie);
    if (xc - dx <= 0) izq = der = xc - dx;
    if (xc + dx <= 0) der = xc + dx;
  }
  if (corona > 0) {
    const dx = Math.sqrt(corona);
    if (xc + dx >= L) {
      der = xc + dx;
      izq = Math.min(izq, xc - dx >= L ? xc - dx : der);
    }
  }
  const m = H / L, A = 1 + m * m, P = xc + m * yc;
  const discr = P * P - A * (xc * xc + yc * yc - R * R);
  if (discr > 0) {
    const raiz = Math.sqrt(discr);
    for (const x of [(P - raiz) / A, (P + raiz) / A]) {
      if (x > 0 && x < L) {
        izq = Math.min(izq, x);
        der = Math.max(der, x);
      }
    }
  }
  return der - izq > 1e-6 ? [izq, der] : null;
}

function evaluarCirculo(t, xc, yc, R, detalle) {
  const { H, L, profundidadMax, gamma, c, tf, ru, kh, dovelas, tabla } = t;
  if (yc <= H || yc - R < -profundidadMax - 1e-9 || !positivo(R)) return null;
  const extremos = cortes(xc, yc, R, H, L);
  if (!extremos) return null;
  const b = (extremos[1] - extremos[0]) / dovelas;
  let motor = 0, resistente = 0;
  for (let k = 0; k < dovelas; k++) {
    const x = extremos[0] + (k + 0.5) * b;
    const base = yc - Math.sqrt(Math.max(0, R * R - (x - xc) ** 2));
    const h = (x <= 0 ? 0 : x >= L ? H : x * H / L) - base;
    if (h <= 0) return null;
    const sa = (x - xc) / R, ca = Math.sqrt(1 - sa * sa);
    const W = gamma * b * h, u = ru * gamma * h, yg = base + h / 2;
    // GEO5-Y p41, Fellenius. COR-024 p11, término sísmico de Bishop.
    const termino = W * sa + kh * W * (yc - yg) / R;
    motor += termino;
    if (detalle) detalle.push({ numero: k + 1, x, b, h, W, alfa: Math.asin(sa) / RAD, u, yg, motor: termino });
    resistente += c * b / ca + (W * ca - u * b / ca) * tf;
    tabla[3 * k] = ca;
    tabla[3 * k + 1] = sa * tf;
    tabla[3 * k + 2] = c * b + (W - u * b) * tf;
  }
  if (!positivo(motor)) return null;
  const fel = resistente / motor;
  let FS = fel > 0.05 ? fel : 1;
  // GEO5-Y p42. Tolerancia y descarte de dovelas según §8.9 y tarea 096.
  for (let iter = 0; iter < 200; iter++) {
    let suma = 0;
    for (let j = 0; j < tabla.length; j += 3) {
      const ma = tabla[j] + tabla[j + 1] / FS;
      if (ma < 0.2) return null;
      suma += tabla[j + 2] / ma;
    }
    const nuevo = suma / motor;
    if (Math.abs(nuevo - FS) < 1e-6) {
      if (detalle) {
        for (const [k, fila] of detalle.entries()) {
          fila.ma = tabla[3 * k] + tabla[3 * k + 1] / FS;
          fila.resistente = tabla[3 * k + 2] / fila.ma;
        }
        return { dovelas: detalle, motor, resistente: suma, resistenteFellenius: resistente, FSprevio: FS };
      }
      return { FS: nuevo, FSfellenius: kh > 0 ? null : fel, cumple: nuevo >= t.fsMinimo };
    }
    FS = nuevo;
  }
  return null;
}

function calcularCirculo(datos) {
  return resolverCaso(datos, d => {
    const t = prepararTalud(d);
    exigir([d.xc, d.yc].every(Number.isFinite) && positivo(d.R), 'Revisa el centro y el radio del círculo.');
    const r = evaluarCirculo(t, d.xc, d.yc, d.R);
    exigir(r, 'El círculo no es válido o Bishop no converge.');
    return r;
  }, 'talud');
}

function calcularTalud(datos) {
  return resolverCaso(datos, d => {
    const t = prepararTalud(d);
    const { H, L, profundidadMax } = t;
    let mejor;
    function probar(xc, yc, R) {
      const r = evaluarCirculo(t, xc, yc, R);
      if (r && (!mejor || r.FS < mejor.FS)) mejor = { ...r, xc, yc, R };
    }
    // Muestrear también radios limitados por el pie para cubrir roturas superficiales.
    const profundidades = profundidadMax > 0 ? [0, profundidadMax] : [0];
    let dx = (L + 2.5 * H) / 20, dy = (5 * H - 1.05 * H) / 15;
    for (let ix = 0; ix <= 20; ix++) {
      const xc = -1.5 * H + ix * dx;
      for (let iy = 0; iy <= 15; iy++) {
        const yc = 1.05 * H + iy * dy;
        for (const D of profundidades) {
          for (let k = 1; k <= 24; k++) probar(xc, yc, (yc + D) * (0.30 + 0.70 * k / 24));
        }
      }
    }
    exigir(mejor, 'No se encontró un círculo válido en la malla del talud.');
    // Refinar la posición del centro y la cota del fondo de forma independiente.
    let dz = (mejor.yc + profundidadMax) * 0.7 / 24;
    for (let paso = 0; paso < 6; paso++) {
      const { xc, yc, R } = mejor;
      dx /= 2;
      dy /= 2;
      dz /= 2;
      for (let i = -2; i <= 2; i++) {
        for (let j = -2; j <= 2; j++) {
          for (let k = -2; k <= 2; k++) probar(xc + i * dx, yc + j * dy, R + j * dy + k * dz);
        }
      }
    }
    return mejor;
  }, 'talud');
}

function detalleDovelas(datos, { xc, yc, R }) {
  return evaluarCirculo(prepararTalud(datos), xc, yc, R, []);
}

module.exports = { detalleDovelas, calcularCirculo, calcularTalud };
