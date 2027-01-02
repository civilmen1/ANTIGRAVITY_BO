const { avisoAnchoMinimo } = require('./criterios');
const { G, geom, tiranteNormal, tiranteCritico, bordoLibreUSBR } = require('./canal');
const { TIPOS_PERDIDA } = require('./transiciones');

const ANGULO = 22.5;
const LIMITE_REMANSO = 0.10;
const fuente = (pagina) => `Villón, cap. 7, p. ${pagina}`;
const positivo = (valor) => Number.isFinite(valor) && valor > 0;
const error = (mensaje) => ({ ok: false, errores: [mensaje], avisos: [] });

function raizSubcritica(residuo, critico, inicial) {
  let bajo = critico;
  let alto = Math.max(inicial, 2 * critico);
  if (!(Number.isFinite(residuo(bajo)) && residuo(bajo) < 0)) return null;
  while (Number.isFinite(alto) && residuo(alto) < 0) alto *= 2;
  if (!Number.isFinite(alto) || !Number.isFinite(residuo(alto))) return null;
  for (let i = 0; i < 100 && alto - bajo > 1e-8 * alto; i++) {
    const medio = bajo + (alto - bajo) / 2;
    if (residuo(medio) < 0) bajo = medio;
    else alto = medio;
  }
  return alto;
}

function calcularPuenteCanal(e = {}) {
  const { Q, b_canal, Z, S, n, L_conducto, n_conducto = 0.014, tipoPerdida = 'recto', cota1 = 100 } = e;
  if (![Q, b_canal, S, n, L_conducto, n_conducto].every(positivo)
    || !Number.isFinite(Z) || Z < 0 || !Number.isFinite(cota1)
    || (e.BL != null && (!Number.isFinite(e.BL) || e.BL < 0))) {
    return error('Revisa el caudal, la geometría, las rugosidades, la pendiente, el bordo libre y la cota inicial.');
  }
  if (!Object.hasOwn(TIPOS_PERDIDA, tipoPerdida)) return error('Tipo de transición inválido.');
  const { K_contraccion: Ke, K_expansion: Ks } = TIPOS_PERDIDA[tipoPerdida];
  const canal = { Q, b: b_canal, z: Z };
  const yn = tiranteNormal({ ...canal, S, n });
  const carga = (v) => v ** 2 / (2 * G);
  const seccion = (ancho, talud, y) => {
    const { A, T, R } = geom(ancho, y, talud);
    const v = Q / A;
    return { y, v, T, R, E: y + carga(v), Fr: v / Math.sqrt(G * A / T) };
  };
  const s4 = seccion(b_canal, Z, yn);
  if (!(s4.Fr < 1)) return error('La sección 4 debe estar en régimen subcrítico.');
  const { T: T1, E: E4, v: vn } = s4;
  const bCritico = Math.sqrt(27 * Q ** 2 / (8 * G * E4 ** 3));
  const b = e.b ?? (Math.ceil(bCritico * 20) + 2) / 20;
  if (!positivo(b) || b < bCritico) return error('El ancho del conducto debe alcanzar el ancho crítico.');
  if (b > T1) return error('El ancho del conducto no puede superar el espejo del canal según la transición de Villón.');
  // longitudRecta de transiciones.js es privada.
  const Lt = (T1 - b) / (2 * Math.tan(ANGULO * Math.PI / 180));
  const rectangular = (y) => seccion(b, 0, y);
  const yc = Math.cbrt(Q ** 2 / (b ** 2 * G));
  const y3 = raizSubcritica((y) => {
    const s = rectangular(y);
    return S * Lt + s.E - E4 - Ks * (carga(s.v) - carga(vn));
  }, yc, E4);
  if (y3 == null) return error('La sección 3 no admite una solución subcrítica.');
  const s3 = rectangular(y3);
  const friccion = ({ v, R }) => (n_conducto * (v + s3.v) / 2 / ((R + s3.R) / 2) ** (2 / 3)) ** 2;
  const y2 = raizSubcritica((y) => {
    const s = rectangular(y);
    return S * L_conducto + s.E - s3.E - friccion(s) * L_conducto;
  }, yc, s3.E);
  if (y2 == null) return error('La sección 2 no admite una solución subcrítica.');
  const s2 = rectangular(y2);
  if (!(s2.Fr < 1 && s3.Fr < 1)) return error('El conducto debe estar en régimen subcrítico.');
  const criticoEntrada = tiranteCritico({ ...canal, Q: Q * Math.sqrt(1 + Ke) });
  const y1 = raizSubcritica((y) => {
    const s = seccion(b_canal, Z, y);
    return S * Lt + s.E - s2.E - Ke * (carga(s2.v) - carga(s.v));
  }, criticoEntrada, s2.E);
  if (y1 == null) return error('La sección 1 no admite una solución subcrítica.');
  const s1 = seccion(b_canal, Z, y1);
  const remanso = y1 - yn;
  const BLcanal = bordoLibreUSBR(Q, yn).BL;
  const tirante = Math.max(y2, y3);
  const BL = e.BL ?? bordoLibreUSBR(Q, tirante).BL;
  const fuenteBL = e.BL == null ? 'USBR, Linings for Irrigation Canals' : 'Dato de entrada';
  const muro = (nombre, y) => ({ nombre, tirante: y, altura: y + BL, BL,
    fuente: `${fuente('125–131')} y ${fuenteBL}`, estado: 'DERIVADO' });
  const muros = [muro('Pared del conducto', tirante), muro('Muros de las transiciones', y1)];
  const secciones = [s1, s2, s3, s4].map((s, i) => {
    const x = [0, Lt, Lt + L_conducto, 2 * Lt + L_conducto][i];
    return { ...s, numero: i + 1, x, fondo: cota1 - S * x };
  });
  const avisos = [
    'Se usa la tabla 7.1 (p. 128). Sus coeficientes difieren de la figura 7.4 (F-7.2).',
    'Se adopta ΔZ(2–3) = S·L del conducto, interpretación F-7.4.',
    'Diseño estructural fuera del alcance (Villón, cap. 7).',
  ];
  const avisoAncho = avisoAnchoMinimo(b);
  if (avisoAncho) avisos.push(avisoAncho);
  if (e.n_conducto == null) avisos.push('n del concreto = 0.014, seleccionado. El libro no da valor.');
  if (e.b == null) avisos.push('Ancho seleccionado: ancho crítico redondeado arriba a 0.05 m, más 0.10 m (F-7.5).');
  if (tipoPerdida === 'cuadrados') avisos.push('La tabla 7.1 indica 0.30⁺ para Ke. Se adopta su límite inferior 0.30.');
  if (remanso > LIMITE_REMANSO * BLcanal) avisos.push('El remanso supera el 10 % del bordo libre del canal (Villón, p. 127).');
  const coeficientes = [
    ['Ke', Ke, fuente(128), tipoPerdida === 'cuadrados' ? 'SELECCIONADO' : 'VERIFICADO'],
    ['Ks', Ks, fuente(128), 'VERIFICADO'],
    ['Ángulo de transición (°)', ANGULO, fuente('127–128'), 'VERIFICADO'],
    ['Límite de remanso / BL del canal', LIMITE_REMANSO, fuente(127), 'VERIFICADO'],
    ['g (m/s²)', G, fuente('126–131'), 'VERIFICADO'],
    ['n del conducto', n_conducto, e.n_conducto == null ? `${fuente(125)}: el libro no da valor` : 'Dato de entrada', 'SELECCIONADO'],
    ['Ancho adoptado (m)', b, e.b == null ? `${fuente(127)} y criterio F-7.5` : 'Dato de entrada', 'SELECCIONADO'],
    ['Bordo libre del conducto (m)', BL, fuenteBL, e.BL == null ? 'DERIVADO' : 'SELECCIONADO'],
  ].map(([nombre, valor, referencia, estado]) => ({ nombre, valor, fuente: referencia, estado }));
  return { ok: true, errores: [], avisos, entrada: { ...e, Q, b_canal, Z, S, n, L_conducto, n_conducto, tipoPerdida, cota1 },
    yn, vn, T1, E4, bCritico, b, Lt, y1, y2, y3, y4: yn, remanso, BL, BLcanal, secciones, muros, coeficientes };
}

module.exports = { calcularPuenteCanal };
