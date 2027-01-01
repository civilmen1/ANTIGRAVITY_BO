const { positivo, enRango } = require('../../../frava-agua/src/calc/tanque');
const RAD = Math.PI / 180;

function exigir(condicion, mensaje) {
  if (!condicion) throw new RangeError(mensaje);
}

function resolverCaso(datos, calcular, tipo) {
  const avisos = [], notas = [];
  if (tipo === 'muro') notas.push(
    'qadm es dato del estudio geotécnico; la app no calcula la capacidad portante.',
    'No se cuenta el empuje pasivo ni el suelo sobre la puntera.');
  if (tipo === 'talud') notas.push('Talud homogéneo y superficie circular; no hay ejemplo publicado para contrastar.');
  if (tipo) notas.push('Los factores de seguridad mínimos son criterio de proyecto, no de norma.');
  try {
    exigir(datos && typeof datos === 'object' && !Array.isArray(datos), 'Faltan los datos del cálculo.');
    const resultado = calcular(datos);
    if (tipo === 'talud') {
      if (datos.c === 0) avisos.push('Talud sin cohesión (c = 0). Revise también la estabilidad superficial.');
      if (!resultado.cumple) avisos.push('El factor de seguridad de Bishop no alcanza el mínimo.');
    }
    if (tipo === 'muro') {
      if (resultado.dentellon) notas[1] = 'El pasivo requiere mucho más desplazamiento que el activo (NHI-06-089 p. 10-10). Nunca debe retirarse el suelo de delante.';
      const B = datos.hiladas?.[0]?.ancho ?? datos.B;
      for (const [nombre, caso] of [['Estático', resultado.estatico], ['Drenado', resultado.drenado], ['Sismo', resultado.sismo]]) {
        if (!caso) continue;
        if (!caso.cumpleVuelco) avisos.push(nombre + ' · No cumple el factor de seguridad al vuelco.');
        if (!caso.cumpleDeslizamiento) avisos.push(nombre + ' · No cumple el factor de seguridad al deslizamiento.');
        if (!caso.cumplePresion) avisos.push(nombre + ' · La presión máxima supera la admisible.');
        if (!caso.cumpleExcentricidad) avisos.push(nombre + ' · Se supera la excentricidad admisible.');
        if (Math.abs(caso.e) > B / 6) avisos.push(nombre + ' · Resultante fuera del tercio central.');
      }
      for (const j of resultado.juntas || []) {
        if (!j.cumple) avisos.push('La junta bajo la hilada ' + j.hilada + ' supera el esfuerzo admisible.');
      }
    }
    return { ok: true, errores: [], avisos, notas, resultado };
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    return { ok: false, errores: [error.message], avisos, notas, resultado: null };
  }
}

// MI-DER p7–8.
function rankineInclinado(phi, i) {
  exigir(enRango(i, 0, phi), 'La inclinación del relleno debe estar entre 0 y φ.');
  const ci = Math.cos(i * RAD);
  const raiz = Math.sqrt(Math.max(0, ci ** 2 - Math.cos(phi * RAD) ** 2));
  return ci * (ci - raiz) / (ci + raiz);
}

// MAN-4 p3, ec. 5.3. β se mide desde la horizontal.
function coulomb(phi, beta, delta, i) {
  exigir(Number.isFinite(i) && i <= phi, 'La inclinación del relleno no puede superar φ.');
  exigir([beta, delta].every(Number.isFinite) && beta > delta && beta + i > 0 && beta + i < 180
    && beta > 0 && beta < 180, 'Geometría de Coulomb no válida.');
  const [f, b, d, e] = [phi, beta, delta, i].map(v => v * RAD);
  const raiz = Math.sqrt(Math.sin(f + d) * Math.sin(f - e) / (Math.sin(b - d) * Math.sin(b + e)));
  const Ka = Math.sin(b + f) ** 2 / (Math.sin(b) ** 2 * Math.sin(b - d) * (1 + raiz) ** 2);
  exigir(positivo(Ka), 'El empuje de Coulomb no tiene solución.');
  return Ka;
}

// MI-DER p7–8. Para Mononobe-Okabe se pasa a la vertical.
function mononobe({ phi, kh, kv = 0, i = 0 }, delta, beta) {
  exigir(Number.isFinite(kv) && kv < 1, 'El coeficiente kv debe ser menor que 1.');
  const th = Math.atan(kh / (1 - kv));
  const f = phi * RAD, d = delta * RAD, b = (90 - beta) * RAD;
  exigir(f - th - i * RAD >= 0, 'Mononobe-Okabe requiere φ − θ − i ≥ 0.');
  const cd = Math.cos(d + b + th);
  exigir(cd > 0, 'Geometría de Mononobe-Okabe no válida.');
  const psi = (1 + Math.sqrt(Math.sin(f + d) * Math.sin(f - th - i * RAD)
    / (cd * Math.cos(i * RAD - b)))) ** 2;
  const KAE = Math.cos(f - th - b) ** 2 / (psi * Math.cos(th) * Math.cos(b) ** 2 * cd);
  exigir(positivo(KAE), 'El empuje sísmico no tiene solución.');
  return { theta: th / RAD, psi, KAE };
}

function calcularEmpuje(datos) {
  return resolverCaso(datos, d => {
    const { phi, beta = 90, delta = 0, i = 0, kh = 0 } = d;
    exigir(positivo(phi) && phi < 50, 'φ debe ser mayor que 0 y menor que 50°.');
    exigir(Number.isFinite(kh) && kh >= 0, 'kh debe ser no negativo.');
    // MI-DER p5 y GEO5-Y p27.
    return {
      K0: 1 - Math.sin(phi * RAD), KaRankine: Math.tan((45 - phi / 2) * RAD) ** 2,
      KaRankineInclinado: rankineInclinado(phi, i), KaCoulomb: coulomb(phi, beta, delta, i),
      ...(kh > 0 ? mononobe(d, delta, beta) : {}),
    };
  });
}

function validarMuro({ gamma, phi, mu, qadm, q = 0, kh = 0, puntoSismo = 0.6 }) {
  exigir([gamma, mu, qadm].every(positivo), 'El peso unitario, μ y la presión admisible deben ser positivos.');
  exigir(positivo(phi) && phi < 50, 'φ debe ser mayor que 0 y menor que 50°.');
  exigir([q, kh].every(Number.isFinite) && q >= 0 && kh >= 0, 'La sobrecarga y kh deben ser no negativos.');
  exigir(Number.isFinite(puntoSismo), 'Indica el punto de aplicación del incremento sísmico.');
}

// MI-DER p7–8 y EST-017 p13. Se descartan reducciones en cada componente (§8.6).
function incrementoSismico(datos, delta, beta, Ka, H) {
  const { gamma, kv = 0, q = 0 } = datos;
  const { KAE } = mononobe(datos, delta, beta);
  const dEae = Math.max(0, 0.5 * gamma * H ** 2 * ((1 - kv) * KAE - Ka))
    + Math.max(0, (KAE - Ka) * q * H);
  return { KAE, dEae };
}

// MAN-4 p6–7, MI-CIC p3. Criterios de proyecto COR-024 p10 y A13-7 p18.
function estabilidad(datos, resultado, B, gavion = false) {
  for (const estado of ['estatico', 'drenado', 'sismo']) {
    const bloque = resultado[estado];
    if (!bloque) continue;
    const sismo = estado === 'sismo';
    const { N, e, FSv, FSd } = bloque;
    const ea = Math.abs(e);
    exigir(positivo(N) && ea < B / 2, 'La resultante cae fuera de la base.');
    const sigmaMax = ea <= B / 6 ? N / B * (1 + 6 * ea / B) : 2 * N / (3 * (B / 2 - ea));
    const sigmaMin = ea <= B / 6 ? N / B * (1 - 6 * ea / B) : 0;
    const fv = sismo ? datos.fsVuelcoSismo ?? (gavion ? 1.1 : 1.5) : datos.fsVuelco ?? (gavion ? 1.5 : 2);
    const fd = sismo ? datos.fsDeslizamientoSismo ?? 1.1 : datos.fsDeslizamiento ?? 1.5;
    const eb = sismo ? datos.excentricidadSismo ?? (gavion ? 1 / 3 : 1 / 4) : datos.excentricidad ?? 1 / 6;
    const q = sismo ? datos.qadmSismo ?? datos.qadm : datos.qadm;
    exigir([fv, fd, eb, q, FSv, FSd, sigmaMax].every(Number.isFinite), 'Revisa los criterios de estabilidad y las cargas.');
    const cumpleVuelco = FSv >= fv, cumpleDeslizamiento = FSd >= fd;
    const cumpleExcentricidad = ea <= eb * B + 1e-12, cumplePresion = sigmaMax <= q;
    Object.assign(bloque, { sigmaMax, sigmaMin, cumpleVuelco, cumpleDeslizamiento, cumpleExcentricidad, cumplePresion,
      cumple: cumpleVuelco && cumpleDeslizamiento && cumpleExcentricidad && cumplePresion });
  }
  resultado.cumple = resultado.estatico.cumple && (resultado.drenado?.cumple ?? true) && (resultado.sismo?.cumple ?? true);
  return resultado;
}

module.exports = { calcularEmpuje, RAD, exigir, resolverCaso, rankineInclinado, coulomb, validarMuro,
  incrementoSismico, estabilidad };
