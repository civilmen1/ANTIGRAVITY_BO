// Resalto hidráulico en canal prismático. Unidades SI.
const { avisoAnchoMinimo } = require('./criterios');
const { G, tiranteCritico, alturaMuro, DATOS_MURO_USBR, AVISO_MURO_POZA } = require('./canal');
const { propiedades, centroide } = require('./secciones');
const { SECCIONES } = require('./revestimientos');

const SIN_RESALTO = 'No hay resalto: el flujo de entrada no es supercrítico';
const EN_CARGA = 'El conjugado no cabe por debajo de 0.938·D; el conducto entra en carga.';
const SIN_LONGITUD = 'Sin fórmula de longitud verificada para esta sección; estimar con ensayo o bibliografía específica';
const TABLA_K = [[0, 5], [0.5, 7.9], [0.75, 9.2], [1, 10.6], [1.25, 12.6], [1.5, 15]];

function fuerzaEspecifica(seccion, dims, Q, y) {
  const { A } = propiedades(seccion, dims, y);
  return Q * (Q / A) / G + A * centroide(seccion, dims, y);
}

// Las bisecciones de canal y remanso son privadas. Aquí ambos residuos se
// orientan de menor a mayor y se resuelven hasta la precisión del intervalo.
function biseccion(f, bajo, alto) {
  for (let i = 0; i < 200; i++) {
    const medio = bajo + (alto - bajo) / 2;
    if (medio === bajo || medio === alto) return medio;
    const valor = f(medio);
    if (valor === 0) return medio;
    if (valor < 0) bajo = medio;
    else alto = medio;
  }
  return bajo + (alto - bajo) / 2;
}

function longitud(seccion, z, altura, avisos) {
  let L = null;
  let fuenteL = null;
  if (seccion === 'rectangular') {
    L = 6.9 * altura;
    fuenteL = 'Fórmula práctica L = 6.9·(y₂ − y₁)';
  } else if (seccion === 'trapezoidal') {
    const i = TABLA_K.findIndex(([talud]) => talud >= z);
    if (i === -1) {
      avisos.push('El talud z queda fuera de la tabla de Sieñchin (0 ≤ z ≤ 1.5).');
    } else {
      const [za, ka] = TABLA_K[Math.max(0, i - 1)];
      const [zb, kb] = TABLA_K[i];
      const K = i === 0 ? ka : ka + (kb - ka) * (z - za) / (zb - za);
      L = K * altura;
      fuenteL = `Tabla de Sieñchin, L = K·(y₂ − y₁), K = ${K.toFixed(2)}`;
    }
  } else {
    avisos.push(SIN_LONGITUD);
  }
  return { L, fuenteL, estadoL: L === null ? null : 'SELECCIONADO' };
}

function calcularResalto({ seccion, dims = {}, Q, y1, y2 } = {}) {
  const avisos = [];
  const error = (mensaje) => ({ ok: false, errores: [mensaje], avisos });
  const positivo = (n) => Number.isFinite(n) && n > 0;
  if (!SECCIONES.includes(seccion)) return error('Sección desconocida.');
  if (!positivo(Q)) return error('El caudal Q debe ser mayor que cero y finito.');
  const { b, z, D, p } = dims ?? {};
  if (['rectangular', 'trapezoidal'].includes(seccion) && !positivo(b)) {
    return error('El ancho de fondo b debe ser mayor que cero y finito.');
  }
  if ((seccion === 'triangular' && !positivo(z)) ||
      (seccion === 'trapezoidal' && !(Number.isFinite(z) && z >= 0))) {
    return error('Talud z inválido para la sección.');
  }
  const circular = seccion === 'circular';
  if (circular && !positivo(D)) return error('El diámetro D debe ser mayor que cero y finito.');
  if (seccion === 'parabolica' && !positivo(p)) return error('El parámetro p debe ser mayor que cero y finito.');

  const desdeEntrada = y1 != null;
  if (desdeEntrada === (y2 != null)) return error('Indique un solo tirante conocido, y₁ o y₂.');
  const conocido = desdeEntrada ? y1 : y2;
  const limite = circular ? 0.938 * D : Infinity;
  if (!positivo(conocido)) return error('El tirante conocido debe ser mayor que cero y finito.');
  if (conocido >= limite) return error('El tirante conocido debe ser menor que 0.938·D.');

  function estado(y) {
    const { A, D: Dh } = propiedades(seccion, dims, y);
    const V = Q / A;
    return { V, Fr: V / Math.sqrt(G * Dh), E: y + V ** 2 / (2 * G) };
  }
  const { Fr } = estado(conocido);
  if (desdeEntrada && Fr <= 1) return error(SIN_RESALTO);
  if (!desdeEntrada && Fr >= 1) return error('El tirante y₂ debe corresponder a flujo subcrítico.');
  if (!Number.isFinite(Fr)) return error('No se pudo calcular un número de Froude finito.');

  // Refinar el estimado compartido, cuyo intervalo puede truncar tirantes
  // pequeños o grandes. Fr decrece con el tirante en el dominio de cálculo.
  const critico = (y) => y === 0 ? -Infinity : 1 - estado(y).Fr;
  const estimado = tiranteCritico({ seccion, b, z, diametro: D, p, Q });
  let alto = Math.max(conocido, estimado ?? conocido);
  if (circular) alto = limite;
  else while (critico(alto) < 0 && Number.isFinite(2 * alto)) alto *= 2;
  if (circular && critico(alto) <= 0) return error(EN_CARGA);
  if (!(critico(alto) >= 0)) return error('No se pudo acotar el tirante crítico.');
  let bajo = alto / 2;
  while (bajo > 0 && critico(bajo) > 0) {
    alto = bajo;
    bajo /= 2;
  }
  const yc = biseccion(critico, bajo, alto);

  const M = (y) => fuerzaEspecifica(seccion, dims, Q, y);
  const objetivo = M(conocido);
  const residuo = (y) => M(y) - objetivo;
  if (!(Number.isFinite(objetivo) && residuo(yc) < 0)) {
    return error('No se pudieron distinguir los tirantes conjugados.');
  }
  if (desdeEntrada) {
    alto = circular ? limite : yc * 2;
    if (!circular) {
      while (residuo(alto) < 0 && Number.isFinite(2 * alto)) alto *= 2;
    }
    if (circular && residuo(alto) <= 0) return error(EN_CARGA);
    if (!(residuo(alto) >= 0)) return error('No se pudo acotar el tirante conjugado.');
    y2 = biseccion(residuo, yc, alto);
  } else {
    // M tiende a infinito en la sección seca. Acotar con un tirante positivo.
    bajo = yc / 2;
    while (bajo > 0 && residuo(bajo) < 0) bajo /= 2;
    if (!(bajo > 0 && residuo(bajo) >= 0)) return error('No se pudo acotar el tirante conjugado.');
    y1 = biseccion((y) => -residuo(y), bajo, yc);
  }

  const { V: V1, Fr: Fr1, E: E1 } = estado(y1);
  const { V: V2, Fr: Fr2, E: E2 } = estado(y2);
  const M1 = M(y1);
  const M2 = M(y2);
  const dE = E1 - E2;
  if (Fr1 <= 1) return error(SIN_RESALTO);
  if (circular && y2 >= limite) return error(EN_CARGA);
  if (!(y1 < yc && yc < y2 && Fr2 < 1 && dE > 0) ||
      ![Fr1, E1, E2, M1, M2].every(Number.isFinite) ||
      Math.abs(M1 - M2) / M1 >= 1e-9) {
    return error('No se pudo resolver el resalto con precisión suficiente.');
  }

  const tipo = Fr1 < 1.7 ? 'ondular' : Fr1 < 2.5 ? 'débil' :
    Fr1 < 4.5 ? 'oscilante' : Fr1 <= 9 ? 'estable' : 'fuerte';
  const avisoAncho = (seccion === 'rectangular' || seccion === 'trapezoidal') && avisoAnchoMinimo(b);
  if (avisoAncho) avisos.push(avisoAncho);
  if (tipo === 'oscilante') avisos.push('Resalto oscilante: produce ondas aguas abajo; evitar en el diseño');
  const altura = y2 - y1;
  avisos.push(AVISO_MURO_POZA);
  const muros = [
    { nombre: 'Muro aguas arriba (y1)', ...alturaMuro(Q, y1), ...DATOS_MURO_USBR },
    { nombre: 'Muro de la poza (y2)', ...alturaMuro(Q, y2), ...DATOS_MURO_USBR },
  ];
  return {
    ok: true, errores: [], avisos,
    entrada: { seccion, dims: { ...dims }, Q, ...(desdeEntrada ? { y1 } : { y2 }) },
    y1, y2, yc, Fr1, Fr2, V1, V2, E1, E2, dE, eficiencia: E2 / E1, altura,
    ...longitud(seccion, z, altura, avisos), tipo, M1, M2, muros,
  };
}

module.exports = { calcularResalto, fuerzaEspecifica };
