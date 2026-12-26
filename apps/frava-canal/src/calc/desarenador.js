const { avisoAnchoMinimo } = require('./criterios');
const { G, geom, tiranteNormal, bordoLibreUSBR, DATOS_MURO_USBR } = require('./canal');

const ARKHANGELSKI = [
  [0.05, 0.178], [0.10, 0.692], [0.15, 1.560], [0.20, 2.160], [0.25, 2.700],
  [0.30, 3.240], [0.35, 3.780], [0.40, 4.320], [0.45, 4.860], [0.50, 5.400],
  [0.55, 5.940], [0.60, 6.480], [0.70, 7.320], [0.80, 8.070], [1, 9.44],
  [2, 15.29], [3, 19.25], [5, 24.90],
];
const TABLA_K = [[0.20, 1.25], [0.30, 1.50], [0.50, 2]];
const OWENS = { esferica: 9.35, redondeada: 8.25 };
const CARGA_VERTEDERO = 0.25;
const CD = 0.60;
const ANGULO_TRANSICION = 22.5;
const RAD = Math.PI / 180;
const positivo = (valor) => Number.isFinite(valor) && valor > 0;
const error = (mensaje) => ({ ok: false, errores: [mensaje], avisos: [], coeficientes: [] });

function interpolar(tabla, x) {
  const i = tabla.findIndex(([x1]) => x <= x1);
  if (i === 0) return tabla[0][1];
  const [[x0, y0], [x1, y1]] = tabla.slice(i - 1, i + 1);
  return y0 + (y1 - y0) * (x - x0) / (x1 - x0);
}

// Los residuos se orientan en sentido creciente y se comprueban antes de bisecar.
function raizCreciente(residuo, bajo, alto) {
  if (residuo(bajo) > 0 || residuo(alto) < 0) return null;
  for (let i = 0; i < 64; i++) {
    const medio = (bajo + alto) / 2;
    if (residuo(medio) < 0) bajo = medio;
    else alto = medio;
  }
  return alto;
}

function calcularDesarenador(e = {}, { caida = 'promedio' } = {}) {
  const { Q, d = 0.5, rhoS = 2.65, h = 1.50, C = 2, S = 0.02, llegada = {},
    metodo, tLavado = 600, taludFondo = 6, grano = 'cuarzo' } = e;
  if (!positivo(Q) || !positivo(h) || !positivo(tLavado) || !Number.isFinite(rhoS) || rhoS <= 1) {
    return error('Revisa el caudal, la profundidad, la densidad del grano y el tiempo de lavado.');
  }
  if (!Number.isFinite(d) || d < ARKHANGELSKI[0][0] || d > ARKHANGELSKI.at(-1)[0]) {
    return error('Diámetro fuera de la tabla 6.3 de Arkhangelski (0.05–5 mm).');
  }
  if (![2, 1.84].includes(C) || !positivo(S) || !Number.isFinite(taludFondo) || taludFondo < 5 || taludFondo > 8) {
    return error('Revisa el coeficiente del vertedero y las pendientes del fondo.');
  }
  if (grano !== 'cuarzo' && !Object.hasOwn(OWENS, grano)) return error('Tipo de grano inválido.');
  const a = d < 0.1 ? 51 : d <= 1 ? 44 : 36;
  const v = e.v ?? a * Math.sqrt(d) / 100;
  if (!positivo(v)) return error('La velocidad horizontal debe ser positiva.');
  const avisos = [];
  if (v < 0.20 || v > 0.60) avisos.push('Velocidad horizontal fuera de 0.20–0.60 m/s (Villón, p. 104).');

  const dm = d / 1000;
  const k = grano === 'cuarzo' ? (d < 0.7 ? 1.28 : d > 3 ? 6.12 : null) : OWENS[grano];
  const caidas = {
    arkhangelski: interpolar(ARKHANGELSKI, d) / 100,
    owens: k == null ? null : k * Math.sqrt(dm * (rhoS - 1)),
    scottiFoglieni: 3.8 * Math.sqrt(dm) + 8.3 * dm,
  };
  if (k == null) avisos.push('La tabla 6.4 de Owens no da k para cuarzo entre 0.7 y 3 mm.');
  const disponibles = Object.values(caidas).filter(positivo);
  const w = caida === 'arkhangelski' ? caidas.arkhangelski
    : disponibles.reduce((suma, valor) => suma + valor, 0) / disponibles.length;
  const b = Q / (h * v);
  const t = h / w;
  const V = Q * t;
  const alfaBestelli = 0.132 / Math.sqrt(h);
  const wLevin = alfaBestelli * v;
  const wEghiazaroff = v / (5.7 + 2.3 * h);
  if (w <= Math.max(wLevin, wEghiazaroff)) return error('w ≤ w′: la velocidad de caída no supera la reducción por turbulencia.');
  const vTabla = Math.max(TABLA_K[0][0], Math.min(TABLA_K.at(-1)[0], v));
  const K = interpolar(TABLA_K, vTabla);
  if (v !== vTabla) avisos.push('Velocidad fuera de la tabla 6.5. Se usa el K del extremo más próximo.');
  if (![b, t, V].every(positivo)) return error('Dimensiones hidráulicas fuera del intervalo numérico.');
  const simple = h * v / w;
  const longitudes = { simple, levin: h * v / (w - wLevin), eghiazaroff: h * v / (w - wEghiazaroff), K: K * simple };
  if (metodo != null && !Object.hasOwn(longitudes, metodo)) return error('Método de longitud inválido.');
  const adoptado = metodo ?? Object.keys(longitudes).reduce((mayor, clave) =>
    longitudes[clave] > longitudes[mayor] ? clave : mayor, 'simple');
  const L = Math.ceil(longitudes[adoptado] * 10) / 10;
  if (metodo == null) avisos.push(`Longitud máxima obtenida por el método ${adoptado}.`);

  const { b: bc, z, n, S: Sc } = llegada;
  if (!Number.isFinite(bc) || bc < 0 || !Number.isFinite(z) || z < 0 || bc + z <= 0 || !positivo(n) || !positivo(Sc)) {
    return error('Indica una sección válida, rugosidad y pendiente del canal de llegada.');
  }
  const avisoAncho = bc > 0 && avisoAnchoMinimo(bc, 'del canal de llegada');
  if (avisoAncho) avisos.push(avisoAncho);
  const yLlegada = tiranteNormal({ Q, b: bc, z, n, S: Sc });
  if (yLlegada <= 1e-4 || yLlegada >= 50) return error('Tirante del canal de llegada fuera del intervalo de cálculo.');
  const { T: T2 } = geom(bc, yLlegada, z);
  // longitudRecta de transiciones.js es privada. Aquí solo se requiere la geometría de Hind del cap. 6.
  const Lt = Math.abs(b - T2) / (2 * Math.tan(ANGULO_TRANSICION * RAD));
  if (T2 > b) avisos.push('El espejo de llegada es más ancho que la cámara. La transición es una contracción.');

  const Lv = Q / (C * CARGA_VERTEDERO ** 1.5);
  // F-6.9: en la rama hasta 90° el centro del arco queda fuera de la cámara.
  const objetivoArco = Lv / b;
  const angulo = raizCreciente((x) => {
    if (x === 0) return -Infinity;
    const factor = x === Math.PI / 2 ? x : x / (2 * Math.sin(x / 2) ** 2);
    return objetivoArco - factor;
  }, 0, Math.PI / 2);
  if (!angulo) return error('Vertedero curvo: α limitado a 90° según F-6.9. Con C < 90 el método no sirve (C = 180·Lᵥ/(π·b)).');
  const alfa = angulo / RAD;
  const R = Lv / angulo;
  const L1 = R * Math.sin(angulo);
  // F-6.8: el primer sumando es la longitud del arco, según el contexto de p. 116.
  const Lmedia = (Lv + L1) / 2;
  const LT = Lt + L + Lmedia;
  const deltaZ = S * (LT - Lt);
  const H = h + deltaZ;
  const hc = H - CARGA_VERTEDERO;
  if (!positivo(hc)) return error('La carga del vertedero debe ser menor que la profundidad frente a la compuerta.');
  const Qlavado = Q + V / tLavado;
  const caudalOrificio = (lado) => CD * lado ** 2 * Math.sqrt(2 * G * (H - lado / 2));
  const ladoNecesario = raizCreciente((lado) => caudalOrificio(lado) - Qlavado, 0, H);
  const l = Math.ceil(ladoNecesario * 20) / 20;
  if (!ladoNecesario || l > H) return error('La compuerta de lavado redondeada no cabe bajo la lámina de agua.');
  const cargaLavado = H - l / 2;
  const vs = Qlavado / l ** 2;
  if (vs < 3 || vs > 5) avisos.push('Velocidad de lavado fuera de 3–5 m/s (Villón, p. 118).');
  if (vs > 6) avisos.push('Velocidad de lavado superior a 6 m/s: riesgo de erosión del concreto.');
  if (S < 0.02 || S > 0.06) avisos.push('Pendiente longitudinal fuera de 2–6 % (Villón, p. 102).');
  const { BL, C: cUSBR } = bordoLibreUSBR(Q, H);
  const alturaMuro = H + BL;
  const capacidad = b * h * L;
  const coef = (nombre, valor, pagina, estado = 'VERIFICADO') =>
    ({ nombre, valor, fuente: `Villón, cap. 6, p. ${pagina}`, estado });
  const coeficientes = [
    ...(e.v == null ? [coef('a de Camp', a, 105)] : [coef('Velocidad horizontal adoptada (m/s)', v, 104, 'SELECCIONADO')]),
    ...(k == null ? [] : [coef('k de Owens', k, '106–107', 'SELECCIONADO')]),
    coef('Factores de Scotti–Foglieni', '3.8 / 8.3', 108),
    coef('Factor de Bestelli', 0.132, 110), coef('α de Bestelli', alfaBestelli, 110, 'DERIVADO'),
    coef('Factores de Eghiazaroff', '5.7 / 2.3', 110),
    coef('K de baja velocidad', K, 111, 'DERIVADO'), coef('Ángulo de Hind (°)', ANGULO_TRANSICION, 113),
    coef('C de Francis', C, '101, 114', 'SELECCIONADO'), coef('Carga del vertedero (m)', CARGA_VERTEDERO, '101, 114'),
    coef('Pendiente del fondo (m/m)', S, '102, 113', 'SELECCIONADO'),
    coef('Cd de orificio', CD, 118), coef('g (m/s²)', G, 118),
    { nombre: 'Tiempo de lavado (s)', valor: tLavado, fuente: 'Villón, cap. 6, p. 103. El libro no da valor.', estado: 'SELECCIONADO' },
    coef('Pendiente transversal', `1:${taludFondo}`, 100, 'SELECCIONADO'),
    { nombre: 'C de bordo libre', valor: cUSBR, ...DATOS_MURO_USBR, estado: 'DERIVADO' },
  ];
  const muros = [{ nombre: 'Muro de la cámara', altura: alturaMuro, BL, tirante: H, ...DATOS_MURO_USBR }];
  return { ok: true, errores: [], avisos, entrada: { Q, d, rhoS, h, C, S, llegada, v: e.v, metodo, tLavado, taludFondo, grano },
    Q, a, h, v, w, caida, caidas, b, t, V, capacidad, volumenSuficiente: capacidad >= V,
    alfaBestelli, wLevin, wEghiazaroff, K, longitudes, adoptado, L, yLlegada, T2, Lt,
    vertedero: { Lv, alfa, R, L1, Lmedia, carga: CARGA_VERTEDERO }, LT,
    deltaZ, H, hc, Qlavado, ladoNecesario, l, cargaLavado, vs, BL, alturaMuro, muros, coeficientes };
}

module.exports = { calcularDesarenador };
