const { num: numeroVisible } = require('../draw/numero');
// Hidráulica de rápidas y caídas. Unidades SI.
const { avisoAnchoMinimo } = require('./criterios');
const { G, tiranteNormal, alturaMuro, DATOS_MURO_USBR, AVISO_MURO_POZA } = require('./canal');
const { propiedades } = require('./secciones');
const { calcularResalto } = require('./resalto');

const CARABUCO = 'Planilla de Carabuco, Anexo 9';
const PASO = `Rocha, Hidráulica de tuberías y canales, §8.7; ${CARABUCO}`;
const AIRE = `Douma (USACE EM 1110-2-1603, citado en ${CARABUCO}); verificar`;
const MURO = `USBR, Design of Small Canal Structures; ${CARABUCO}; verificar`;
const FRENCH = 'French, Hidráulica de canales abiertos, §9.3';
const SAF = `Blaisdell, en ${FRENCH}, ecs. 9.3.12–9.3.16; verificar`;
const II = `Bradley y Peterka (1957), en ${FRENCH}, fig. 9.32; verificar`;
const EM25 = 'USBR EM-25, §2 (Basin III)';
const GD = 'USBR, Design of Gravity Dams, §9-21(e), pág. 198';
const AVISO_BL_CANAL = 'Bordo libre de poza según criterio de canal. USBR (Design of Gravity Dams, §9-21(e)) recomienda 1.5 a 3.0 m en pozas de vertederos de presas; el EM-25 lo deja a criterio.';
const AVISO_BL_PRESA = 'Valor inferior para pozas pequeñas de baja carga; en vertederos altos usar hasta 3.0 m o modelo hidráulico';
const IV = `${FRENCH}, fig. 9.33; verificar`;
const LONGITUD_RESALTO = 'Rocha, ec. 7-95';
const CHANSON = 'Chanson (1994), planilla del Anexo 3; verificar con Chanson (2001)';
const RAND = 'Rand (1955), en French, Hidráulica de canales abiertos, §9.4 (error ≤ 5 %); Villón, cap. 4, pp. 69–70';
const SIENCHIN = 'Sieñchin, en Villón, Diseño de estructuras hidráulicas, cap. 4, p. 70';
const TABLA_II = [[4, 3.6], [6, 4.0], [8, 4.2], [10, 4.3], [12, 4.3], [14, 4.25]];
const TABLA_III = [[4.5, 2.22], [5, 2.32], [6, 2.46], [7, 2.56], [8, 2.63],
  [9, 2.68], [10, 2.71], [12, 2.74], [14, 2.73], [16, 2.71]];
const SIN_POZA = 'sin poza (resalto ondular)';

const positivo = (v) => Number.isFinite(v) && v > 0;
const noNegativo = (v) => Number.isFinite(v) && v >= 0;
const coeficiente = (nombre, valor, fuente, estado = 'SELECCIONADO') => ({ nombre, valor, fuente, estado });
const resultado = (tipo, entrada) => ({ ok: true, tipo, entrada, errores: [], avisos: [], coeficientes: [] });
const error = (r, mensaje) => ({ ...r, ok: false, errores: [mensaje] });
const criticoRectangular = (q) => Math.cbrt(q ** 2 / G);

function interpolarLongitud(F1, tabla, tipo, avisos) {
  const ultimo = tabla.length - 1;
  if (F1 < tabla[0][0] || F1 > tabla[ultimo][0]) {
    avisos.push(`F₁ fuera de la tabla ${tipo}: se usa el valor del extremo (leído de figura, verificar).`);
  }
  const i = tabla.findIndex(([f]) => f >= F1);
  if (i === -1) return tabla[ultimo][1];
  if (i === 0) return tabla[0][1];
  const [fa, ra] = tabla[i - 1];
  const [fb, rb] = tabla[i];
  return ra + (rb - ra) * (F1 - fa) / (fb - fa);
}

function dimensionesPoza(tipo, b, resalto, avisos, coeficientes) {
  const { y1, y2, Fr1: F1, L } = resalto;
  if (tipo === 'SAF') {
    const LB = 4.5 * y2 / F1 ** 0.76;
    const factor = F1 <= 5.5 ? 1.10 - F1 ** 2 / 120 : F1 <= 11 ? 0.85 : 1.00 - F1 ** 2 / 800;
    const dientes = { altura: y1, ancho: 0.75 * y1, separacion: 0.75 * y1 };
    coeficientes.push(
      coeficiente('Longitud SAF (factor y exponente)', '4.5, 0.76', SAF),
      coeficiente('Bloques y dentellones (ancho, separación, posición/LB)', '0.75, 0.75, 1/3', SAF),
      coeficiente('Umbral/y₂ y bordo/y₂', '0.07, 1/3', SAF),
      coeficiente('Tirante requerido/y₂ (según intervalo de F₁)', factor, SAF),
    );
    return {
      tipo, LB, tiranteRequerido: factor * y2, bloques: dientes,
      dentellones: { ...dientes, posicion: LB / 3 }, umbral: { altura: 0.07 * y2 }, bordo: y2 / 3,
    };
  }
  if (tipo === 'USBR II') {
    const relacionLongitud = interpolarLongitud(F1, TABLA_II, tipo, avisos);
    coeficientes.push(
      coeficiente('LB/y₂', relacionLongitud, `${II}; leído de figura, verificar`),
      coeficiente('Retiro de bloques/y₁', 0.5, II),
      coeficiente('Umbral/y₂ (altura, ancho y separación de dientes)', '0.20, 0.15, 0.15', II),
      coeficiente('Talud del umbral', '2:1', II),
      coeficiente('Tirante requerido/y₂', 1.05, II),
    );
    return {
      tipo, LB: relacionLongitud * y2, relacionLongitud, tiranteRequerido: 1.05 * y2,
      bloques: { altura: y1, ancho: y1, separacion: y1, retiroPared: 0.5 * y1 },
      umbral: { altura: 0.2 * y2, ancho: 0.15 * y2, separacion: 0.15 * y2, talud: '2:1' },
    };
  }
  if (tipo === 'USBR III') {
    const relacionLongitud = interpolarLongitud(F1, TABLA_III, tipo, avisos);
    const longitud = relacionLongitud * y2;
    const h3 = y1 * (1.30 + 0.164 * (F1 - 4));
    const h4 = y1 * (1.25 + 0.056 * (F1 - 4));
    const fila = (altura, ancho) => {
      const separacion = ancho;
      // N anchos, N−1 separaciones interiores y dos medias separaciones:
      // N = piso(b / (ancho + separación)). El sobrante se reparte entre las paredes.
      const cantidad = Math.floor(b / (ancho + separacion));
      return { altura, ancho, separacion, cantidad };
    };
    const reglas = [
      coeficiente('Aplicabilidad III (F₁, V₁, q)', '> 4.5; ≤ 15.2 m/s; ≤ 18.6 m³/s/m', `${EM25}, regla 3; GD §9-21(a)(4)`, 'VERIFICADO'),
      coeficiente('Tirante requerido/y₂', 1, `${EM25}, regla 1`, 'VERIFICADO'),
      coeficiente('Bloques de entrada (altura, ancho, separación y retiro)', 'y₁, mínimo 0.20 m; media separación junto a muros', `${EM25}, regla 4`, 'VERIFICADO'),
      coeficiente('Posición de amortiguadores desde la cara aguas abajo/y₂', 0.8, `${EM25}, regla 6`, 'VERIFICADO'),
      coeficiente('h₃/y₁ y h₄/y₁', '1.30 + 0.164·(F₁ − 4); 1.25 + 0.056·(F₁ − 4)', `${EM25}, fig. 18; Kamel`, 'VERIFICADO'),
      coeficiente('Amortiguadores (ancho, separación, corona y talud posterior)', '0.75·h₃, 0.75·h₃, 0.2·h₃, 1:1; cara de entrada vertical y media separación junto a muros', `${EM25}, fig. 17`, 'VERIFICADO'),
      coeficiente('Umbral macizo (talud)', '2:1', `${EM25}, fig. 17`, 'VERIFICADO'),
      coeficiente('L_III/y₂', relacionLongitud, `${EM25}, fig. 12; leído de figura, verificar`),
    ];
    const entrada = Math.max(y1, 0.20);
    const bloques = fila(entrada, entrada);
    const amortiguadores = { ...fila(h3, 0.75 * h3), posicion: 0.8 * y2, corona: 0.2 * h3 };
    if (!bloques.cantidad || !amortiguadores.cantidad) {
      avisos.push('El ancho de la poza no permite alojar todas las filas de bloques con las separaciones USBR III.');
    }
    coeficientes.push(...reglas);
    return {
      tipo, LB: longitud, longitud, relacionLongitud, tiranteRequerido: y2,
      bloques, amortiguadores, umbral: { altura: h4, talud: 2 }, coeficientes: reglas,
    };
  }
  // Tres bloques y dos separaciones interiores de 2.5 anchos.
  const ancho = Math.min(y1, b / (3 + 2 * 2.5));
  coeficientes.push(
    coeficiente('Bloques IV (mínimo, altura/y₁, ancho máximo/y₁, separación/ancho)', '3, 2, 1, 2.5', IV),
    coeficiente('Tirante requerido/y₂ (extremo superior del rango 1.05–1.10)', 1.10, IV),
    coeficiente('Longitud del resalto libre/(y₂ − y₁)', 6.9, LONGITUD_RESALTO, 'VERIFICADO'),
  );
  return {
    tipo, LB: L, tiranteRequerido: 1.10 * y2,
    bloques: { cantidad: 3, altura: 2 * y1, anchoMaximo: y1, ancho, separacion: 2.5 * ancho },
  };
}

function calcularPoza({ Q, b, y1, caida = 0, tipoPoza, dn, criterioBLPoza = 'canal' } = {}) {
  const r = resultado('poza', { Q, b, y1, caida, ...(tipoPoza != null && { tipoPoza }), ...(dn != null && { dn }), criterioBLPoza });
  if (![Q, b, y1].every(positivo) || !noNegativo(caida) || (dn != null && !noNegativo(dn))) {
    return error(r, 'Q, b e y₁ deben ser positivos y finitos. La caída y dn deben ser no negativos y finitos.');
  }
  const V1 = Q / (b * y1);
  const F1 = V1 / Math.sqrt(G * y1);
  if (!positivo(F1) || !positivo(Q / b)) return error(r, 'No se pudo calcular un caudal unitario y F₁ finitos.');
  const resalto = F1 > 1 ? calcularResalto({ seccion: 'rectangular', dims: { b }, Q, y1 }) : null;
  if (resalto && !resalto.ok) return error(r, resalto.errores[0]);
  const avisoAnchoPoza = avisoAnchoMinimo(b, 'de la poza');
  if (avisoAnchoPoza) r.avisos.push(avisoAnchoPoza);
  const q = Q / b;
  const pozasAplicables = [];
  const motivosIII = [];
  if (F1 <= 4.5) motivosIII.push('F₁ ≤ 4.5');
  if (V1 > 15.2) motivosIII.push('V₁ > 15.2 m/s');
  if (q > 18.6) motivosIII.push('q > 18.6 m³/s/m');
  if (!motivosIII.length) pozasAplicables.push('USBR III');
  if (F1 > 4.5 && caida <= 61 && q <= 46) pozasAplicables.push('USBR II');
  if (F1 >= 2.5 && F1 <= 4.5) pozasAplicables.push('USBR IV');
  if (F1 >= 1.7 && F1 <= 17) pozasAplicables.push('SAF');
  const pozaRecomendada = pozasAplicables[0] ?? (F1 < 1.7 ? SIN_POZA : null);
  const tipoNormalizado = String(tipoPoza ?? '').trim().toUpperCase();
  const solicitada = tipoNormalizado === 'III' ? 'USBR III' : tipoNormalizado;
  if (solicitada && !pozasAplicables.includes(solicitada)) {
    r.avisos.push('La poza solicitada no es aplicable. Se usa la recomendación si existe.');
    if (solicitada === 'USBR III') r.avisos.push(`USBR III fuera de sus límites: ${motivosIII.join(', ')}.`);
  }
  if (F1 >= 4 && F1 <= 4.5) {
    r.avisos.push('USBR III puede servir desde F₁ = 4.0, con incertidumbre (EM-25, regla 3).');
  }
  if (q > 18.6 && (F1 > 4.5 || solicitada === 'USBR III')) {
    r.avisos.push('USBR III: q > 18.6 m³/s/m; hacer modelo hidráulico.');
  }
  if (F1 > 4.5 && !pozasAplicables.includes('USBR II')) {
    r.avisos.push('USBR II fuera de sus límites de caída (≤ 61 m) o caudal unitario (≤ 46 m³/s/m).');
  }
  if (!pozaRecomendada) r.avisos.push('No hay una poza aplicable entre los tipos implementados.');
  if (resalto) {
    r.avisos.push(...resalto.avisos.filter((aviso) => aviso !== AVISO_MURO_POZA && aviso !== avisoAnchoMinimo(b)));
    r.coeficientes.push(coeficiente('Tirantes conjugados', 'Ecuación de Bélanger', FRENCH, 'VERIFICADO'));
  }
  r.coeficientes.push(coeficiente('Aplicabilidad de pozas', 'F₁, caída y caudal unitario', `${FRENCH}, págs. 440–448; verificar`));
  const elegida = pozasAplicables.includes(solicitada) ? solicitada : pozasAplicables[0];
  const poza = elegida ? dimensionesPoza(elegida, b, resalto, r.avisos, r.coeficientes) : null;
  const muros = [];
  if (poza) {
    const nombre = 'Muro de la poza';
    const tirante = poza.tiranteRequerido;
    if (poza.tipo === 'SAF') {
      const BL = poza.bordo;
      muros.push({ nombre, altura: tirante + BL, tirante, BL, fuente: SAF, estado: 'SELECCIONADO' });
    } else if (criterioBLPoza === 'presa') {
      const BL = 1.5;
      muros.push({ nombre, altura: tirante + BL, tirante, BL, fuente: GD, estado: 'SELECCIONADO' });
      r.coeficientes.push(coeficiente('Bordo libre de poza de presa', BL, GD));
      r.avisos.push(AVISO_BL_PRESA);
    } else {
      muros.push({ nombre, ...alturaMuro(Q, tirante), ...DATOS_MURO_USBR });
      r.avisos.push(AVISO_BL_CANAL);
    }
  }
  const deltaZ = poza && dn != null ? Math.max(0, poza.tiranteRequerido - dn) : null;
  if (deltaZ > 0) r.avisos.push(`Tirante aguas abajo insuficiente: profundizar la poza en ΔZ = ${numeroVisible(deltaZ)} m`);
  return { ...r, y1, V1, F1, y2: resalto?.y2 ?? null, pozasAplicables, pozaRecomendada, poza, deltaZ, muros };
}

// Las bisecciones de los motores existentes son privadas. Acota el cero
// de una función creciente con signos opuestos en los extremos.
function bisecarCreciente(f, alto, bajo = 0) {
  for (;;) {
    const medio = bajo + (alto - bajo) / 2;
    if (medio === bajo || medio === alto) return medio;
    const valor = f(medio);
    if (valor === 0) return medio;
    if (valor < 0) bajo = medio;
    else alto = medio;
  }
}

function sugerirAnchoRapida({ Q, En } = {}) {
  if (!positivo(Q)) return null;
  const bEmin = positivo(En) ? Math.sqrt(27 * Q ** 2 / (8 * En ** 3 * G)) : null;
  const bDadenkov = 0.765 * Q ** 0.4;
  const bEmpirica = 18.78 * Math.sqrt(Q) / (10.11 + Q);
  return { bEmin, bDadenkov, bEmpirica, coeficientes: [
    coeficiente('b por energía mínima', bEmin ?? 'Requiere En', 'Villón, cap. 3, pp. 44–45'),
    coeficiente('b de Dadenkov', bDadenkov, 'Villón, cap. 3, p. 45'),
    coeficiente('b por fórmula empírica', bEmpirica, 'Villón, cap. 3, p. 45'),
  ] };
}

function calcularColchon({ q, S0, fin, cotaFinRapida, cotaCanalAbajo, En }) {
  // Villón, pp. 48–54: energía de las curvas con y vertical, sin cos θ.
  const energia = (y) => y + (q / y) ** 2 / (2 * G);
  const EGL0 = cotaFinRapida + (fin.T == null ? energia(fin.d) : fin.E);
  const EGLn = cotaCanalAbajo + En;
  const curvas = (y1) => {
    const y2 = -y1 / 2 + Math.sqrt(2 * q ** 2 / (G * y1) + y1 ** 2 / 4);
    return { y1, y2, elevI: EGL0 - energia(y1), elevII: EGLn - energia(y2) };
  };
  const minimo = 0.01;
  const maximo = fin.d;
  const residuo = (y) => {
    const { elevI, elevII } = curvas(y);
    return elevI - elevII;
  };
  if (maximo < minimo || !(residuo(minimo) <= 0 && residuo(maximo) >= 0)) return null;
  const raiz = residuo(minimo) === 0 ? minimo : bisecarCreciente(residuo, maximo, minimo);
  const { y1, y2, elevI: elevColchon } = curvas(raiz);
  const h = cotaCanalAbajo - elevColchon;
  const tablaCurvas = Array.from({ length: 21 }, (_, i) => curvas(minimo + (maximo - minimo) * i / 20));

  // Villón, pp. 54–56: se resuelve a·x² + S₀·x = caída con la raíz positiva.
  const a = G * (1 + S0 ** 2) / (4.5 * fin.V ** 2);
  const desnivel = Math.max(0, cotaFinRapida - elevColchon);
  const longitudTrayectoria = 2 * desnivel / (S0 + Math.sqrt(S0 ** 2 + 4 * a * desnivel));
  if (!noNegativo(longitudTrayectoria) || longitudTrayectoria / 0.25 > 100000) {
    return { error: 'La trayectoria genera demasiados puntos para el cálculo a intervalos de 0.25 m.' };
  }
  const trayectoria = [];
  for (let x = 0; x < longitudTrayectoria; x += 0.25) {
    const y = -(S0 * x + a * x ** 2);
    trayectoria.push({ x, y, cota: cotaFinRapida + y });
  }
  trayectoria.push({ x: longitudTrayectoria, y: -desnivel, cota: elevColchon });
  return { y1, y2, EGL0, EGLn, elevColchon, h, tablaCurvas, trayectoria, longitudTrayectoria,
    longitudSienchin: 5 * (y2 - y1) };
}

function flujoNormalCanal(canal, Q) {
  if (canal == null) return undefined;
  if (![canal.b, canal.n, canal.S].every(positivo) || !noNegativo(canal.z)) {
    return 'Indica ancho, talud, rugosidad y pendiente válidos para el canal.';
  }
  const yn = tiranteNormal({ ...canal, Q });
  const { A, T: Tn } = propiedades('trapezoidal', canal, yn);
  const vn = Q / A;
  const En = yn + vn ** 2 / (2 * G);
  if (![yn, vn, En, Tn].every(positivo)) return 'No se pudo calcular el flujo normal del canal.';
  return { yn, vn, En, Tn };
}

function transicionesRectas(canalNormal, b, avisos, estructura) {
  if (!canalNormal) return undefined;
  const angulo = 22.5;
  const L = (canalNormal.Tn - b) / (2 * Math.tan(angulo * Math.PI / 180));
  if (L < 0) avisos.push(`El ancho de la ${estructura} supera el espejo del canal. Revisa el sentido de las transiciones de Villón.`);
  return { entrada: { L, angulo }, salida: { L, angulo } };
}

function calcularRapida({ Q, b, z = 0, n, S0, longitud, cotaInicio, dx = longitud / 22,
  alfa = 1, y0, tipoPoza, dn, criterioBLPoza = 'canal', canal, cotaFinRapida,
  cotaCanalAbajo, criterioColchon = 'sienchin' } = {}) {
  const tipo = 'rapida';
  const entrada = { Q, b, ...(z !== 0 && { z }), n, S0, longitud, dx, alfa, ...(y0 != null && { y0 }),
    ...(cotaInicio != null && { cotaInicio }), ...(tipoPoza != null && { tipoPoza }), ...(dn != null && { dn }), criterioBLPoza };
  if (canal != null) entrada.canal = canal;
  if (cotaFinRapida != null) entrada.cotaFinRapida = cotaFinRapida;
  if (cotaCanalAbajo != null) entrada.cotaCanalAbajo = cotaCanalAbajo;
  const r = resultado(tipo, entrada);
  if (![cotaInicio, cotaFinRapida, cotaCanalAbajo].every((cota) => cota == null || Number.isFinite(cota))) {
    return error(r, 'Las cotas deben ser finitas.');
  }
  if (!['sienchin', 'usbr'].includes(criterioColchon)) return error(r, 'Criterio de colchón inválido.');
  if (!positivo(Q)) return error(r, 'Q debe ser positivo y finito.');
  const canalNormal = flujoNormalCanal(canal, Q);
  if (typeof canalNormal === 'string') return error(r, canalNormal);
  const anchos = sugerirAnchoRapida({ Q, En: canalNormal?.En });
  r.anchos = anchos;
  if (anchos) r.coeficientes.push(...anchos.coeficientes);
  if (b == null && positivo(anchos?.bEmin)) {
    b = anchos.bEmin;
    entrada.b = b;
    r.avisos.push('Se adoptó el ancho b por energía mínima del canal.');
  }
  if (![Q, b, n, S0, longitud, dx, alfa].every(positivo) || (y0 != null && !positivo(y0)) ||
      (dn != null && !noNegativo(dn))) {
    return error(r, 'Q, b, n, S₀, longitud, dx, α e y₀ deben ser positivos y finitos. Indica b o los datos del canal para sugerirlo. dn debe ser no negativo y finito.');
  }
  if (!noNegativo(z)) return error(r, 'El talud z debe ser no negativo y finito.');
  const avisoAncho = avisoAnchoMinimo(b);
  if (avisoAncho) r.avisos.push(avisoAncho);
  const q = Q / b;
  const trapezoidal = z > 0;
  const seccion = trapezoidal ? 'trapezoidal' : 'rectangular';
  const dims = { b, z };
  const ycRectangular = criticoRectangular(q);
  // El tirante crítico rectangular acota el del trapecio por arriba.
  const yc = trapezoidal && positivo(ycRectangular) ? bisecarCreciente((d) => {
    const { A, T } = propiedades(seccion, dims, d);
    return 1 - Q ** 2 * T / (G * A ** 3);
  }, ycRectangular) : ycRectangular;
  if (trapezoidal) {
    r.avisos.push('Aireación de Douma deducida para sección rectangular; verificar',
      'Transición del trapecio de la rápida a la poza rectangular no dimensionada');
  }
  const caida = S0 * longitud;
  const theta = Math.atan(S0);
  const cosTheta = Math.cos(theta);
  if (!positivo(yc) || !positivo(caida)) return error(r, 'El tirante crítico y la caída deben ser positivos y finitos.');
  const hidraulica = (d) => {
    const { A, P, R, T } = propiedades(seccion, dims, d);
    const V = Q / A;
    const E = d * cosTheta + alfa * V ** 2 / (2 * G);
    const Sf = (n * V / R ** (2 / 3)) ** 2;
    return { d, A, P, R, V, E, Sf, ...(trapezoidal && { T }) };
  };
  const muro = (d, V) => d + 0.60 + 0.037 * V * Math.cbrt(d);
  const fila = (x, estado) => {
    const { d, V, R, A, T } = estado;
    const F = V / Math.sqrt(G * (trapezoidal ? A / T : d));
    const aire = 10 * Math.sqrt(Math.max(0, 0.2 * V ** 2 / (G * R) - 1));
    const da = d * (1 + aire / 100);
    return {
      x, ...estado, F, 'B%': aire, da, muro: muro(d, V), muroAire: muro(da, V),
      ...(cotaInicio != null && { cota: cotaInicio - S0 * x }),
    };
  };
  const tramos = Math.max(1, Math.ceil(longitud / dx - Number.EPSILON * longitud / dx));
  if (!Number.isSafeInteger(tramos) || tramos > 100000) return error(r, 'dx genera demasiados tramos para el cálculo.');
  const inicio = y0 ?? yc;
  entrada.y0 = inicio;
  const perfil = [fila(0, hidraulica(inicio))];
  for (let i = 1; i <= tramos; i++) {
    const anterior = perfil[i - 1];
    const x = i === tramos ? longitud : i * dx;
    const paso = x - anterior.x;
    const balance = ({ E, Sf }) => anterior.E - E + (S0 - (anterior.Sf + Sf) / 2) * paso;

    let alto = Math.min(anterior.d, yc);
    // E + Sf·paso/2 es convexa. Si el extremo no encierra la raíz,
    // se busca su mínimo dentro del intervalo antes de bisecar.
    if (balance(hidraulica(alto)) < 0) {
      const derivada = (d) => {
        const { V, Sf, P, A, T } = hidraulica(d);
        if (trapezoidal) {
          const dP = 2 * Math.sqrt(1 + z ** 2);
          const dSf = Sf * (4 * dP / P - 10 * T / A) / 3;
          return cosTheta - alfa * V ** 2 * T / (G * A) + dSf * paso / 2;
        }
        const dSf = -Sf * (2 + 4 * (b / P) / 3) / d;
        return cosTheta - alfa * V ** 2 / (G * d) + dSf * paso / 2;
      };
      if (derivada(alto) > 0) alto = bisecarCreciente(derivada, alto);
    }
    if (!(balance(hidraulica(alto)) >= 0)) {
      return error(r, `No se encontró un tirante supercrítico decreciente en x = ${x} m.`);
    }
    const d = bisecarCreciente((tirante) => balance(hidraulica(tirante)), alto);
    perfil.push(fila(x, hidraulica(d)));
  }
  if (!perfil.every((f) => Object.values(f).every(Number.isFinite))) return error(r, 'El perfil contiene valores fuera del rango numérico.');
  const fin = perfil.at(-1);
  const transiciones = transicionesRectas(canalNormal, b, r.avisos, 'rápida');
  let colchon;
  if (cotaFinRapida != null && cotaCanalAbajo != null && canalNormal) {
    entrada.criterioColchon = criterioColchon;
    colchon = calcularColchon({ q, S0, fin, cotaFinRapida, cotaCanalAbajo, En: canalNormal.En });
    if (colchon?.error) return error(r, colchon.error);
    if (!colchon) r.avisos.push('Las curvas I y II no se cortan entre 0.01 m y el tirante al final de la rápida. Se aplica el criterio de tirantes.');
  } else if (cotaFinRapida != null || cotaCanalAbajo != null) {
    r.avisos.push('Para calcular el colchón según Villón se requieren ambas cotas y los datos del canal.');
  }
  const caidaPoza = colchon ? caida + cotaFinRapida - colchon.elevColchon : caida;
  const pie = calcularPoza({ Q, b, y1: colchon?.y1 ?? fin.d, caida: caidaPoza, tipoPoza,
    dn: dn ?? canalNormal?.yn, criterioBLPoza });
  if (!pie.ok) return error(r, pie.errores[0]);
  const { y1, V1, F1, y2, pozasAplicables, pozaRecomendada, poza, deltaZ } = pie;
  if (colchon) {
    colchon.criterioColchon = criterioColchon;
    colchon.longitudUSBR = poza?.LB ?? null;
    colchon.longitud = criterioColchon === 'sienchin' ? colchon.longitudSienchin : colchon.longitudUSBR;
    r.coeficientes.push(coeficiente('Longitud de Sieñchin/(y₂ − y₁)', 5, 'Villón, cap. 3, p. 54'));
  }
  r.avisos.push('muroAire usa el tirante aireado como alternativa conservadora; verificar.',
    ...pie.avisos.filter((aviso) => !colchon || !aviso.startsWith('Tirante aguas abajo insuficiente')));
  r.coeficientes.push(
    coeficiente('Perfil por paso estándar', 'Balance de energía', PASO, 'VERIFICADO'),
    coeficiente('Coeficiente de energía α', alfa, `${PASO}; verificar para el flujo de diseño`),
    coeficiente('Manning n', n, 'Valor introducido por el usuario; verificar para el revestimiento'),
    coeficiente('Aire incorporado (factor exterior y factor del radicando)', '10, 0.2', AIRE),
    coeficiente('Altura de muro (bordo fijo y factor de velocidad)', '0.60 m, 0.037', MURO),
    ...pie.coeficientes,
  );
  const murosRapida = [[perfil[0], 'inicio'], [perfil.at(-1), 'pie']].map(([fila, lugar]) => ({
    nombre: `Muro de la rápida (${lugar})`, altura: fila.muro, tirante: fila.d,
    BL: fila.muro - fila.d, fuente: MURO, estado: 'SELECCIONADO',
  }));
  const muros = [...murosRapida, ...pie.muros];
  return { ...r, q, yc, theta, caida, perfil, y1, V1, F1, y2, pozasAplicables, pozaRecomendada, poza, deltaZ, muros, canalNormal, transiciones, colchon };
}

function calcularEscalonada({ Q, b, h, l, alturaTotal, ce = 0.54, fe = 0.43, factorMuro = 1.2 } = {}) {
  const r = resultado('escalonada', { Q, b, h, l, ...(alturaTotal != null && { alturaTotal }), ce, fe, factorMuro });
  if (![Q, b, h, l, fe, factorMuro].every(positivo) || !(ce >= 0 && ce < 1) || !Number.isFinite(ce) ||
      (alturaTotal != null && !positivo(alturaTotal))) {
    return error(r, 'Q, b, h, l, fe, factorMuro y alturaTotal deben ser positivos y finitos. ce debe estar en [0, 1).');
  }
  const avisoAncho = avisoAnchoMinimo(b);
  if (avisoAncho) r.avisos.push(avisoAncho);
  const q = Q / b;
  const yc = criticoRectangular(q);
  const theta = Math.atan(h / l);
  const seno = Math.sin(theta);
  const coseno = Math.cos(theta);
  const ks = h * coseno;
  const dc_onset = h * (1.057 - 0.465 * h / l);
  const regimen = yc < dc_onset ? 'nappe' : 'rasante';
  if (regimen === 'nappe') r.avisos.push('Flujo escalón a escalón (nappe): las fórmulas de flujo rasante no aplican');
  const Fstar = q / Math.sqrt(G * seno * ks ** 3);
  const LI = 9.719 * seno ** 0.0796 * Fstar ** 0.713 * ks;
  const di = 0.4034 * seno ** (-0.04) * Fstar ** 0.592 * ks;
  const longitudInclinada = alturaTotal == null ? null : alturaTotal / seno;
  if (longitudInclinada !== null && LI > longitudInclinada) r.avisos.push('El flujo no llega a airearse');
  const doClaro = Math.cbrt(fe * q ** 2 / (8 * G * seno));
  const y90 = doClaro / (1 - ce);
  const V = q / doClaro;
  const muro = factorMuro * y90;
  const Hres = doClaro * coseno + V ** 2 / (2 * G);
  if (![q, yc, ks, Fstar, LI, di, doClaro, y90, V, muro, Hres].every(positivo) ||
      !Number.isFinite(dc_onset) || (longitudInclinada !== null && !positivo(longitudInclinada))) {
    return error(r, 'No se obtuvieron resultados finitos para la rápida escalonada.');
  }
  r.coeficientes.push(
    coeficiente('Inicio del flujo rasante', '1.057, 0.465', CHANSON),
    coeficiente('Escala de rugosidad y F*', 'ks = h·cosθ', CHANSON),
    coeficiente('LI (factor y exponentes)', '9.719, 0.0796, 0.713', CHANSON),
    coeficiente('di (factor y exponentes)', '0.4034, −0.04, 0.592', CHANSON),
    coeficiente('Concentración de aire ce', ce, CHANSON),
    coeficiente('Factor de fricción fe', fe, CHANSON),
    coeficiente('Tirante uniforme de agua clara (divisor y exponente)', '8, 1/3', CHANSON),
    coeficiente('Factor de muro', factorMuro, CHANSON),
    coeficiente('Energía residual', 'Tirante de agua clara', CHANSON),
  );
  const muros = [{
    nombre: 'Muro de la rápida escalonada', altura: muro, tirante: y90,
    BL: muro - y90, fuente: CHANSON, estado: 'SELECCIONADO',
  }];
  return { ...r, q, yc, theta, ks, dc_onset, regimen, Fstar, LI, di, longitudInclinada, do: doClaro, y90, V, muro, Hres, muros };
}

function calcularCaidaVertical({ Q, b, dz, criterioResalto = 'sienchin', canal, obstaculos = false, tiranteAbajo } = {}) {
  const entrada = { Q, b, dz, criterioResalto, ...(canal != null && { canal }),
    ...(obstaculos && { obstaculos }), ...(tiranteAbajo != null && { tiranteAbajo }) };
  const r = resultado('caida', entrada);
  if (![Q, dz].every(positivo)) return error(r, 'Q y dz deben ser positivos y finitos.');
  const canalNormal = flujoNormalCanal(canal, Q);
  if (typeof canalNormal === 'string') return error(r, canalNormal);
  const anchos = sugerirAnchoRapida({ Q, En: canalNormal?.En });
  r.anchos = anchos;
  r.coeficientes.push(...anchos.coeficientes.map((dato) => ({ ...dato, fuente: 'Villón, cap. 4, pp. 67–68' })));
  if (b == null && positivo(anchos.bEmin)) {
    entrada.b = b = anchos.bEmin;
    r.avisos.push('Se adoptó el ancho b por energía mínima del canal.');
  }
  if (!positivo(b)) return error(r, 'Indica un ancho b positivo y finito o los datos del canal.');
  if (tiranteAbajo != null && !noNegativo(tiranteAbajo)) {
    return error(r, 'El tirante aguas abajo debe ser no negativo y finito.');
  }
  if (!['sienchin', 'rocha'].includes(criterioResalto)) {
    return error(r, 'El criterio de longitud del resalto debe ser sienchin o rocha.');
  }
  const rocha = criterioResalto === 'rocha';
  const factorResalto = rocha ? 6.9 : 5;
  const avisoAncho = avisoAnchoMinimo(b);
  if (avisoAncho) r.avisos.push(avisoAncho);
  const q = Q / b;
  const yc = criticoRectangular(q);
  const D = (yc / dz) ** 3;
  const y1 = 0.54 * dz * D ** 0.425;
  const y2 = 1.66 * dz * D ** 0.27;
  const Ld = 4.30 * dz * D ** 0.27;
  const yp = dz * D ** 0.22;
  const Lj = factorResalto * (y2 - y1);
  const Lt = Ld + Lj;
  const escalonFinal = y2 / 6;
  if (![q, yc, D, y1, y2, yp, Ld, Lj, Lt, escalonFinal].every(positivo)) {
    return error(r, 'Las ecuaciones de caída no dan tirantes y longitudes positivos y finitos.');
  }
  r.coeficientes.push(
    coeficiente('y₁/dz (factor y exponente de D)', '0.54, 0.425', RAND, 'VERIFICADO'),
    coeficiente('y₂/dz (factor y exponente de D)', '1.66, 0.27', RAND, 'VERIFICADO'),
    coeficiente('Ld/dz (factor y exponente de D)', '4.30, 0.27 (D = (y꜀/dz)³)', RAND, 'VERIFICADO'),
    coeficiente('yp/dz (factor y exponente de D)', '1.00, 0.22', RAND, 'VERIFICADO'),
    coeficiente('Lj/(y₂ − y₁)', factorResalto, rocha ? LONGITUD_RESALTO : SIENCHIN, 'VERIFICADO'),
    coeficiente('Escalón final/y₂ (opcional según Villón, fig. 4.2)', '1/6', RAND),
  );
  r.avisos.push(
    AVISO_MURO_POZA,
    'Villón, fig. 4.2, marca el umbral final como opcional',
    'Ventilar la cámara de aire bajo la lámina: agujeros en los muros o ensanchar la poza 10–20 cm por lado; colocar lloraderos en la pared vertical (Villón, cap. 4, pp. 70–71).',
  );
  const muros = [
    { nombre: 'Muro del canal de llegada', ...alturaMuro(Q, yc), ...DATOS_MURO_USBR },
    { nombre: 'Muro de la poza', ...alturaMuro(Q, y2), ...DATOS_MURO_USBR },
  ];
  const transiciones = transicionesRectas(canalNormal, b, r.avisos, 'caída');
  let pozaObstaculos;
  if (obstaculos === true) {
    pozaObstaculos = {
      Lmin: Ld + 2.55 * yc, Lob: Ld + 0.8 * yc, y2min: 2.15 * yc,
      altura: 0.8 * yc, ancho: 0.4 * yc, espaciamiento: 0.4 * yc, umbralFinal: 0.4 * yc,
    };
    const fuente = 'USBR, en Villón, cap. 4, p. 72';
    r.coeficientes.push(
      coeficiente('(Lmín − Ld)/yc', 2.55, fuente, 'VERIFICADO'),
      coeficiente('(Lob − Ld)/yc y altura/yc', 0.8, fuente, 'VERIFICADO'),
      coeficiente('y₂ mínimo/yc', 2.15, fuente, 'VERIFICADO'),
      coeficiente('Ancho, espaciamiento y umbral final / yc', 0.4, fuente, 'VERIFICADO'),
    );
    r.avisos.push('Para la caída con obstáculos, Ld/Δh se toma de Rand como aproximación.');
    if (tiranteAbajo != null && tiranteAbajo < pozaObstaculos.y2min) {
      r.avisos.push('tirante aguas abajo insuficiente para caída con obstáculos');
    }
  }
  return { ...r, q, yc, D, y1, y2, Ld, yp, Lj, Lt, criterioResalto, escalonFinal, muros,
    canalNormal, transiciones, ...(pozaObstaculos && { obstaculos: pozaObstaculos }) };
}

module.exports = { sugerirAnchoRapida, calcularRapida, calcularPoza, calcularEscalonada, calcularCaidaVertical };
