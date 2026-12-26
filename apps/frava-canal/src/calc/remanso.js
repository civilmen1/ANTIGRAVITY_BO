// Flujo gradualmente variado en canales prismáticos. Unidades SI.
const { avisoAnchoMinimo } = require('./criterios');
const { G, tiranteNormal, tiranteCritico, alturaMuro, DATOS_MURO_USBR } = require('./canal');
const { propiedades } = require('./secciones');
const { SECCIONES } = require('./revestimientos');

const LLENADO_MAXIMO = 0.938;
const TOL_PERFIL_CRITICO = 1e-3;

function clasificarPerfil({ S0, yn, yc, y }) {
  if (S0 <= 0) return { tipo: S0 === 0 ? 'H' : 'A', zona: y >= yc ? 2 : 3 };
  const superior = Math.max(yn, yc);
  const inferior = Math.min(yn, yc);
  if (superior - inferior <= TOL_PERFIL_CRITICO) {
    return { tipo: 'C', zona: y >= yc ? 1 : 3 };
  }
  return { tipo: yn > yc ? 'M' : 'S', zona: y >= superior ? 1 : y >= inferior ? 2 : 3 };
}

// canal.js mantiene su bisección privada. Aquí se conserva el intervalo
// hasta cumplir la tolerancia de residuo o agotar la precisión de máquina.
function biseccion(f, a, b, fa) {
  for (let i = 0; i < 200; i++) {
    const medio = a + (b - a) / 2;
    const fm = f(medio);
    if (Math.abs(fm) < 1e-10 || medio === a || medio === b) return medio;
    if (Math.sign(fm) === Math.sign(fa)) a = medio;
    else b = medio;
  }
  return a + (b - a) / 2;
}

function positivo(valor, nombre) {
  if (!Number.isFinite(valor) || valor <= 0) {
    throw new RangeError(`${nombre} debe ser mayor que cero y finito.`);
  }
}

function preparar({ seccion, dims = {}, Q, n, S0, y1, tramos }) {
  positivo(Q, 'El caudal Q');
  positivo(n, 'La rugosidad n');
  if (!Number.isFinite(S0)) throw new RangeError('La pendiente S0 debe ser finita.');
  if (!Number.isSafeInteger(tramos) || tramos < 1) {
    throw new RangeError('El número de tramos debe ser un entero positivo.');
  }
  if (!SECCIONES.includes(seccion)) throw new RangeError('Sección desconocida.');
  const { b, z, D } = dims;
  const circular = seccion === 'circular';
  if (circular) positivo(D, 'El diámetro D');
  if (seccion === 'rectangular' || seccion === 'trapezoidal') positivo(b, 'El ancho b');
  if (seccion === 'triangular') positivo(z, 'El talud z');
  if (seccion === 'trapezoidal' && (!Number.isFinite(z) || z < 0)) {
    throw new RangeError('El talud z debe ser finito y no negativo.');
  }
  const limite = circular ? LLENADO_MAXIMO * D : Infinity;
  function validarTirante(y, nombre) {
    positivo(y, nombre);
    if (y >= limite) throw new RangeError(`${nombre} debe ser menor que 0.938·D.`);
  }
  validarTirante(y1, 'El tirante inicial y1');
  const parametros = { seccion, b, z, diametro: D, Q, n, S: S0, modo: 'fijo' };
  function estado(y) {
    const { A, P, R } = propiedades(seccion, dims, y);
    const V = Q / A;
    return { y, A, P, R, V, E: y + V ** 2 / (2 * G), Sf: (V * n) ** 2 / R ** (4 / 3) };
  }
  const residuoCritico = (y) => {
    const { A, T } = propiedades(seccion, dims, y);
    return Q ** 2 * T / (G * A ** 3) - 1;
  };

  function referencia(estimado, residuo) {
    if (circular) return estimado;
    // Los métodos de canal.js acotan los tirantes abiertos en [1e-4, 50] m.
    // Ampliar el intervalo cuando el tirante queda fuera de ese rango.
    let bajo = 1e-4;
    let alto = 50;
    while (residuo(bajo) < 0) bajo /= 2;
    while (residuo(alto) > 0 && Number.isFinite(alto * 2)) alto *= 2;
    if (Math.abs(residuo(estimado)) < 1e-9) return estimado;
    return biseccion(residuo, bajo, alto, residuo(bajo));
  }

  const yn = S0 > 0 ? referencia(tiranteNormal(parametros), (y) => estado(y).Sf / S0 - 1) : null;
  const yc = referencia(tiranteCritico(parametros), residuoCritico);
  if (yc === null || (S0 > 0 && yn === null)) {
    throw new RangeError('No se pudo determinar el tirante normal o crítico dentro del intervalo circular permitido.');
  }
  const enNormal = (y) => yn !== null && Math.abs(y - yn) <= Math.max(1e-8 * yn, Math.min(1e-7, 1e-5 * yn));
  if (enNormal(y1)) throw new RangeError('El tirante inicial y1 debe ser distinto del tirante normal yn.');
  const perfil = clasificarPerfil({ S0, yn, yc, y: y1 });
  const entrada = { seccion, dims: { ...dims }, Q, n, S0, y1, tramos };
  return { entrada, yn, yc, perfil, limite, estado, validarTirante, enNormal };
}

function resultado(contexto, metodo, filas, aviso = null) {
  const { entrada, yn, yc, perfil } = contexto;
  const filasConMuro = filas.map((fila) => ({ ...fila, muro: alturaMuro(entrada.Q, fila.y) }));
  const maxima = filasConMuro.reduce((mayor, fila) => fila.y > mayor.y ? fila : mayor);
  const muros = [{ nombre: 'Muro máximo del tramo', x: maxima.x, ...maxima.muro, ...DATOS_MURO_USBR }];
  const { seccion, dims } = entrada;
  const avisoAncho = (seccion === 'rectangular' || seccion === 'trapezoidal') && avisoAnchoMinimo(dims.b);
  const avisos = [aviso, avisoAncho].filter(Boolean);
  // La pantalla y la memoria existentes también consumen el aviso en singular.
  aviso = avisos.join('\n') || null;
  return { entrada, metodo, avisos, filas: filasConMuro, yn, yc, perfil, L: Math.abs(filas.at(-1).x), aviso, muros };
}

function metodoDirecto({ y2, tramos = 20, ...entrada }) {
  const contexto = preparar({ ...entrada, tramos });
  const { estado, validarTirante, enNormal, yn, yc } = contexto;
  const { y1, S0 } = entrada;
  validarTirante(y2, 'El tirante final y2');
  if (enNormal(y2) || (yn !== null && (y1 - yn) * (y2 - yn) < 0)) {
    throw new RangeError('El perfil se aproxima al tirante normal yn de forma asintótica. No puede alcanzarlo ni cruzarlo.');
  }
  if ((y1 - yc) * (y2 - yc) < 0) {
    throw new RangeError('El perfil no puede cruzar el tirante crítico yc dentro de un tramo.');
  }

  const filas = [{ ...estado(y1), dx: 0, x: 0 }];
  for (let i = 1; i <= tramos; i++) {
    const anterior = filas[i - 1];
    const actual = estado(i === tramos ? y2 : y1 + (y2 - y1) * (i / tramos));
    const dx = (actual.E - anterior.E) / (S0 - (anterior.Sf + actual.Sf) / 2);
    const x = anterior.x + dx;
    if (!Number.isFinite(x)) throw new RangeError('No se pudo calcular una longitud finita para el tramo.');
    filas.push({ ...actual, dx, x });
  }
  contexto.entrada.y2 = y2;
  return resultado(contexto, 'directo', filas);
}

function pasoFijo({ estado, yn, yc, limite, entrada }, anterior, dx) {
  const rama = Math.sign(anterior.y - yc);
  const sentido = Math.sign(dx * (entrada.S0 - anterior.Sf)) * rama;
  const orientacion = sentido * rama;
  if (sentido === 0) return anterior;
  const residuo = (y) => {
    const actual = estado(y);
    return orientacion * (actual.E - anterior.E + dx * ((actual.Sf + anterior.Sf) / 2 - entrada.S0));
  };
  let extremo = sentido < 0 ? (rama > 0 ? yc : 0) : (rama < 0 ? yc : limite);
  if (yn !== null && Math.sign(yn - anterior.y) === sentido
    && Math.abs(yn - anterior.y) < Math.abs(extremo - anterior.y)) extremo = yn;

  const fInicial = residuo(anterior.y);
  if (Math.abs(fInicial) < 1e-10) return anterior;

  let fin = extremo;
  if (extremo === Infinity) {
    fin = anterior.y * 2;
    while (Number.isFinite(fin * 2) && residuo(fin) < 0) fin *= 2;
  } else if (extremo === 0) {
    fin = anterior.y / 2;
    while (fin > anterior.y * Number.EPSILON && residuo(fin) < 0) fin /= 2;
  }

  // Cerca de yc, la fricción implícita puede desplazar el extremo de la
  // función de energía. Buscar el máximo orientado antes de bisecar.
  if (fin === yc && residuo(fin) < 0) {
    let a = anterior.y;
    let b = fin;
    for (let i = 0; i < 80; i++) {
      const m1 = a + (b - a) / 3;
      const m2 = b - (b - a) / 3;
      if (residuo(m1) < residuo(m2)) a = m1;
      else b = m2;
    }
    fin = a + (b - a) / 2;
  }
  if (!(residuo(fin) >= 0)) return null;
  const y = biseccion(residuo, anterior.y, fin, fInicial);
  if (y >= limite || y === yc || Math.abs(residuo(y)) >= 1e-6) return null;
  return estado(y);
}

function metodoTramosFijos({ dx, ...entrada }) {
  const contexto = preparar(entrada);
  if (!Number.isFinite(dx) || dx === 0 || !Number.isFinite(dx * entrada.tramos)) {
    throw new RangeError('El paso Δx debe ser finito, distinto de cero y dar una longitud finita.');
  }
  if (Math.abs(entrada.y1 - contexto.yc) <= 1e-8 * contexto.yc) {
    throw new RangeError('El tirante inicial coincide con el crítico yc y no define una rama de cálculo.');
  }
  contexto.entrada.dx = dx;
  const filas = [{ ...contexto.estado(entrada.y1), dx: 0, x: 0 }];
  for (let i = 1; i <= entrada.tramos; i++) {
    const actual = pasoFijo(contexto, filas[i - 1], dx);
    if (!actual) {
      const aviso = `Tramo ${i} sin solución en la misma rama entre los tirantes límite. Revise el paso Δx y el tirante crítico yc.`;
      return resultado(contexto, 'tramosFijos', filas, aviso);
    }
    filas.push({ ...actual, dx, x: i * dx });
  }
  return resultado(contexto, 'tramosFijos', filas);
}

module.exports = { clasificarPerfil, metodoDirecto, metodoTramosFijos };
