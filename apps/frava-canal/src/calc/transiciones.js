const { avisoAnchoMinimo } = require('./criterios');
const { G, geom, tiranteNormal, tiranteCritico, bordoLibreUSBR } = require('./canal');

const TIPOS_PERDIDA = {
  curvado: { nombre: 'Curvado', K_expansion: 0.20, K_contraccion: 0.10 },
  cuadrante: { nombre: 'Cuadrante cilíndrico', K_expansion: 0.25, K_contraccion: 0.15 },
  simplificado: { nombre: 'Simplificado en línea recta', K_expansion: 0.30, K_contraccion: 0.20 },
  recto: { nombre: 'Línea recta', K_expansion: 0.50, K_contraccion: 0.30 },
  cuadrados: { nombre: 'Extremos cuadrados', K_expansion: 0.75, K_contraccion: 0.30 },
};
const K_DEFECTO = { K_expansion: 0.20, K_contraccion: 0.10 };
const ANGULO_PRACTICO = 22.5;
const ANGULO_HINDS = 12.5;
const FACTORES_LONGITUD = [4.7, 1.65];
const FACTORES_NB = [0.8, 0.26];
const TIERRA = [[0.40, 0.15], [0.60, 0.25], [1.50, 0.30]];
const TOLERANCIA = 1e-4;
const fuente = (paginas) => `Villón, cap. 1, p. ${paginas}`;
const dato = (nombre, valor, referencia, estado = 'VERIFICADO') => ({ nombre, valor, fuente: referencia, estado });
const positivo = (v) => Number.isFinite(v) && v > 0;
const error = (mensaje) => ({ ok: false, errores: [mensaje], avisos: [] });
const longitudRecta = (diferencia, angulo) => diferencia / (2 * Math.tan(angulo * Math.PI / 180));

function resolverTirante(b, Z, Q, factor, C, inicial) {
  // Acotar la rama creciente de y + C1/A² y exigir además Fr < 1.
  const C1 = factor * Q ** 2 / (2 * G);
  let bajo = Math.max(
    tiranteCritico({ b, z: Z, Q }),
    tiranteCritico({ b, z: Z, Q: Q * Math.sqrt(factor) }),
  );
  let alto = C;
  const evaluar = (y) => {
    const { A, T } = geom(b, y, Z);
    return [y + C1 / A ** 2 - C, 1 - 2 * C1 * T / A ** 3];
  };
  if (!(alto > bajo) || evaluar(bajo)[0] >= 0) return null;
  let y = inicial;
  for (let i = 0; i < 30 && y > bajo; i++) {
    const [F, D] = evaluar(y);
    if (Math.abs(F) < TOLERANCIA) return y;
    y -= F / D;
  }
  for (let i = 0; i < 100; i++) {
    y = (bajo + alto) / 2;
    const [F] = evaluar(y);
    if (Math.abs(F) < TOLERANCIA) return y;
    if (F < 0) bajo = y;
    else alto = y;
  }
  return null;
}

function calcularTransicion(e = {}) {
  const { Q, tipo = 'expansion', bf, nf, Sf, bc, Zc, S, n, dh = 0, tipoPerdida,
    canalTierra = false } = e;
  if (!positivo(Q)) return error('Q debe ser positivo.');
  if (!['expansion', 'contraccion'].includes(tipo)) return error('Tipo de transición inválido.');
  if (!positivo(bf) || !positivo(bc) || !Number.isFinite(Zc) || Zc < 0 || !Number.isFinite(dh)) {
    return error('Revisa los anchos, el talud y el desnivel de fondo.');
  }
  if ((nf != null && !positivo(nf)) || (Sf != null && (!positivo(Sf) || !positivo(nf)))) {
    return error('Revisa la rugosidad y la pendiente del canal rectangular.');
  }
  if (e.yc == null && (!positivo(n) || !positivo(S))) {
    return error('Indica un tirante yc o la pendiente y rugosidad del canal trapezoidal.');
  }
  if (tipoPerdida != null && !Object.hasOwn(TIPOS_PERDIDA, tipoPerdida)) {
    return error('Tipo de pérdida inválido.');
  }

  const expansion = tipo === 'expansion';
  const K = e.K ?? (TIPOS_PERDIDA[tipoPerdida] ?? K_DEFECTO)[`K_${tipo}`];
  if (!Number.isFinite(K) || K < 0 || K >= 1) return error('K debe estar entre 0 y 1, sin incluir 1.');
  const yc = e.yc ?? tiranteNormal({ Q, S, n, z: Zc, b: bc });
  if (!positivo(yc)) return error('El tirante yc debe ser positivo.');
  const { A: Ac, T: Tc } = geom(bc, yc, Zc);
  const vc = Q / Ac;
  if (!(vc / Math.sqrt(G * Ac / Tc) < 1)) return error('El canal trapezoidal debe estar en régimen subcrítico.');

  // Hinds, ec. B8. En una contracción aumenta la carga de velocidad
  // en el sentido del flujo, por lo que la pérdida usa v_f² − v_c².
  const factor = expansion ? 1 - K : 1 + K;
  const carga = (y, V) => y + factor * V ** 2 / (2 * G);
  const yf = resolverTirante(bf, 0, Q, factor, carga(yc, vc) - dh, 1);
  if (yf == null) return error('La sección rectangular no admite una solución subcrítica con la energía disponible.');
  const Vf = Q / (bf * yf);
  const Tf = bf;
  const recta = {
    L: longitudRecta(Math.abs(Tc - Tf), ANGULO_PRACTICO),
    LHinds: longitudRecta(Math.abs(Tc - Tf), ANGULO_HINDS),
  };
  const LsinRedondear = FACTORES_LONGITUD[0] * (bc - bf) / 2 + FACTORES_LONGITUD[1] * Zc * yc;
  const L = Math.floor(LsinRedondear) + 1;
  const N = L > 5 ? L : 2 * L;
  const nb = FACTORES_NB[0] - FACTORES_NB[1] * Math.sqrt(Zc);
  if (!Number.isSafeInteger(N) || N <= 0 || nb <= 0) {
    return error('La geometría queda fuera del método alabeado de Villón.');
  }

  const BLf = bordoLibreUSBR(Q, yf).BL;
  const BLtierra = canalTierra ? TIERRA.find(([limite]) => yc <= limite)?.[1] : undefined;
  const BLc = BLtierra ?? bordoLibreUSBR(Q, yc).BL;
  const avisos = [];
  avisos.push(...[avisoAnchoMinimo(bf, 'bf'), avisoAnchoMinimo(bc, 'bc')].filter(Boolean));
  if (canalTierra && BLtierra == null) avisos.push('Bordo libre para yc > 1.50 m en tierra según USBR (Villón no indica un valor).');
  const calcularSeccion = (i, anterior) => {
    const t = i / N;
    const b = bf + (bc - bf) * t * (1 - (1 - t) ** nb);
    const Z = Zc * (1 - Math.sqrt(1 - t));
    const dh_i = dh * t;
    const y = anterior
      ? resolverTirante(b, Z, Q, factor, carga(anterior.y, anterior.V) + dh_i - anterior.dh_i, yf)
      : expansion ? yf : yc;
    if (y == null) return null;
    const { A, T } = geom(b, y, Z);
    const V = Q / A;
    const Fr = V / Math.sqrt(G * A / T);
    if (!(Fr < 1)) return null;
    const BL = BLf + t * (BLc - BLf);
    return { i, x: t * L, b, Z, dh_i, y, A, T, V, E: y + V ** 2 / (2 * G), Fr, BL, altura: y + BL };
  };

  const secciones = [];
  for (let tramo = 0; tramo <= N; tramo++) {
    const i = expansion ? tramo : N - tramo;
    const seccion = calcularSeccion(i, secciones.at(-1));
    if (!seccion) return error(`La sección ${i} no admite una solución subcrítica con la energía disponible.`);
    secciones.push(seccion);
  }
  const medio = Math.floor(N / 2);
  const corteMedio = N % 2 ? calcularSeccion(N / 2, secciones[medio]) : secciones[medio];
  if (!corteMedio) return error('La sección intermedia no admite una solución subcrítica.');
  const mayor = [...secciones, corteMedio].reduce((a, s) => (s.altura > a.altura ? s : a));
  const fuenteBL = `${fuente(23)} y USBR`;
  const muros = [{ nombre: 'Muro de la transición', altura: mayor.altura, BL: mayor.BL,
    tirante: mayor.y, x: mayor.x, fuente: fuenteBL, estado: 'DERIVADO' }];
  const coeficientes = [
    dato('Ángulo práctico (°)', ANGULO_PRACTICO, `Comisión Nacional de Irrigación, citado por ${fuente(16)}`),
    dato('Ángulo Hinds (°)', ANGULO_HINDS, `Hinds, citado por ${fuente(16)}`),
    dato('K', K, e.K != null ? 'Dato de entrada. Método de Hinds, citado por ' + fuente(21)
      : fuente(tipoPerdida ? 23 : 21), e.K != null || tipoPerdida ? 'SELECCIONADO' : 'VERIFICADO'),
    dato('g (m/s²)', G, fuente('24–27')),
    dato('Factores de longitud', FACTORES_LONGITUD.join(' / '), fuente(19)),
    dato('Factores de nb', FACTORES_NB.join(' / '), fuente(20)),
    dato('nb', nb, fuente(20), 'DERIVADO'),
    dato('Exponente del talud', 0.5, fuente(20)),
    dato('Newton: arranque / tolerancia', `1 / ${TOLERANCIA}`, fuente('24–27')),
    dato('Redondeo y número de tramos', 'floor(L) + 1; N = L si L > 5, 2L si L ≤ 5', fuente(25)),
    dato('Bordo libre en tierra (límite y / BL, m)', TIERRA.map((par) => par.join(' / ')).join('; '), fuente(23)),
    dato('Bordo libre entre extremos', 'Interpolación lineal', fuenteBL, 'SELECCIONADO'),
  ];
  return { ok: true, errores: [], avisos, tipo, entrada: { ...e, Q, tipo, bf, nf, Sf, bc, Zc, S, n, dh, K, tipoPerdida, canalTierra },
    Q, yc, Tc, yf, Tf, Vf, K, recta, alabeada: { LsinRedondear, L, N, nb }, secciones, corteMedio, muros, coeficientes };
}

module.exports = { calcularTransicion, TIPOS_PERDIDA };
