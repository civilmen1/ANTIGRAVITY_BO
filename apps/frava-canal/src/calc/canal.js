/*
 * Planilla 10 — Canal de riego trapezoidal (flujo uniforme, Manning).
 * Motor de cálculo puro (sin React) para poder probarlo con node --test.
 * Unidades SI: m, s, m3/s.
 */
const G = 9.81;

const REVESTIMIENTOS = {
  concreto: { nombre: 'Concreto', n: 0.014, vMax: 3.0, vMin: 0.6 },
  mamposteria: { nombre: 'Mampostería de piedra', n: 0.025, vMax: 2.0, vMin: 0.6 },
  tierra: { nombre: 'Tierra (sin revestir)', n: 0.025, vMax: 0.7, vMin: 0.4 },
};

const geom = (b, y, z) => {
  const A = y * (b + z * y);
  const P = b + 2 * y * Math.sqrt(1 + z * z);
  const T = b + 2 * z * y;
  return { A, P, T, R: A / P, D: A / T };
};

// Biseca f en [lo, hi] (f creciente o decreciente, con cambio de signo).
function biseccion(f, lo, hi, tol = 1e-7, it = 200) {
  let flo = f(lo);
  for (let i = 0; i < it; i++) {
    const mid = (lo + hi) / 2;
    const fm = f(mid);
    if (Math.abs(fm) < tol || hi - lo < tol) return mid;
    if (Math.sign(fm) === Math.sign(flo)) { lo = mid; flo = fm; } else { hi = mid; }
  }
  return (lo + hi) / 2;
}

// Ancho de fondo de máxima eficiencia hidráulica para un tirante y talud dados.
const bMaxEficiencia = (y, z) => 2 * y * (Math.sqrt(1 + z * z) - z);

function tiranteNormal({ Q, S, n, z, b, modo }) {
  const objetivo = (Q * n) / Math.sqrt(S);
  const f = (y) => {
    const bb = modo === 'eficiente' ? bMaxEficiencia(y, z) : b;
    const { A, R } = geom(bb, y, z);
    return A * Math.pow(R, 2 / 3) - objetivo;
  };
  return biseccion(f, 1e-4, 50);
}

function tiranteCritico({ Q, z, b }) {
  const f = (y) => {
    const { A, T } = geom(b, y, z);
    return (Q * Q * T) / (G * A * A * A) - 1;
  };
  return biseccion(f, 1e-4, 50);
}

/*
 * Bordo libre según USBR (Linings for Irrigation Canals): BL = sqrt(C·y), en pies,
 * con C = 1.5 para Q <= 20 pie3/s y 2.5 para Q >= 3000 pie3/s (interpolación
 * logarítmica entre ambos). Se convierte a SI y se exige un mínimo práctico de 0.10 m.
 */
function bordoLibreUSBR(Q, y) {
  const qcfs = Q * 35.3147;
  let C;
  if (qcfs <= 20) C = 1.5;
  else if (qcfs >= 3000) C = 2.5;
  else C = 1.5 + (Math.log10(qcfs / 20) / Math.log10(3000 / 20)) * 1.0;
  const yft = y / 0.3048;
  const blFt = Math.sqrt(C * yft);
  return { BL: Math.max(0.1, blFt * 0.3048), C };
}

const redondearArriba = (x, paso = 0.05) => Math.ceil(x / paso - 1e-9) * paso;

function calcularCanal(entrada) {
  const e = {
    Q: Number(entrada.Q),
    S: Number(entrada.S),
    z: Number(entrada.z),
    b: Number(entrada.b),
    modo: entrada.modo === 'eficiente' ? 'eficiente' : 'fijo',
    revestimiento: entrada.revestimiento || 'concreto',
    espesor: entrada.revestimiento === 'tierra' ? 0 : Number(entrada.espesor ?? 0.075),
    longitud: Number(entrada.longitud ?? 100),
    criterioBL: entrada.criterioBL === 'practico' ? 'practico' : 'usbr',
  };
  const rev = REVESTIMIENTOS[e.revestimiento] || REVESTIMIENTOS.concreto;
  const n = Number(entrada.n) > 0 ? Number(entrada.n) : rev.n;

  const errores = [];
  if (!(e.Q > 0)) errores.push('El caudal Q debe ser mayor que cero.');
  if (!(e.S > 0 && e.S < 0.2)) errores.push('La pendiente S debe estar entre 0 y 0.2 m/m.');
  if (!(e.z >= 0 && e.z <= 4)) errores.push('El talud z debe estar entre 0 y 4.');
  if (e.modo === 'fijo' && !(e.b > 0)) errores.push('El ancho de fondo b debe ser mayor que cero.');
  if (errores.length) return { ok: false, errores };

  let y = tiranteNormal({ ...e, n });
  const b = e.modo === 'eficiente' ? redondearArriba(bMaxEficiencia(y, e.z), 0.05) : e.b;
  if (e.modo === 'eficiente') y = tiranteNormal({ ...e, n, b, modo: 'fijo' });

  const g = geom(b, y, e.z);
  const V = e.Q / g.A;
  const Fr = V / Math.sqrt(G * g.D);
  const yc = tiranteCritico({ Q: e.Q, z: e.z, b });
  const E = y + (V * V) / (2 * G);
  const { BL: blUsbr, C } = bordoLibreUSBR(e.Q, y);
  // Criterio práctico (y/3, mínimo 0.15 m): habitual en canales revestidos pequeños; verificar
  // contra la norma o términos de referencia del contratante.
  const blPractico = Math.max(0.15, y / 3);
  const BL = e.criterioBL === 'practico' ? blPractico : blUsbr;
  const H = redondearArriba(y + BL, 0.05);
  const BLadoptado = H - y;
  const Tcorona = b + 2 * e.z * H;
  const talud = Math.sqrt(1 + e.z * e.z);

  // Cómputos por metro lineal (aprox.: revestimiento de espesor e en fondo y taludes).
  const concretoPorM = e.espesor * (b + 2 * H * talud);
  const bExc = b + 2 * e.espesor;
  const Hexc = H + e.espesor;
  const excavacionPorM = Hexc * (bExc + e.z * Hexc);

  const verificaciones = [
    {
      id: 'vmax', texto: `Velocidad ≤ ${rev.vMax.toFixed(1)} m/s (${rev.nombre.toLowerCase()})`,
      ok: V <= rev.vMax, valor: V,
    },
    {
      id: 'vmin', texto: `Velocidad ≥ ${rev.vMin.toFixed(1)} m/s (evita sedimentación)`,
      ok: V >= rev.vMin, valor: V,
    },
    { id: 'fr', texto: 'Froude < 0.8 (flujo subcrítico estable)', ok: Fr < 0.8, valor: Fr },
  ];

  return {
    ok: true,
    entrada: { ...e, n, b },
    revestimiento: rev,
    y, b, H, BL: BLadoptado, BLusbr: blUsbr, BLpractico: blPractico, C_usbr: C,
    A: g.A, P: g.P, R: g.R, T: g.T, Tcorona, D: g.D,
    V, Fr, yc, E,
    regimen: Fr < 1 ? 'Subcrítico' : Fr > 1 ? 'Supercrítico' : 'Crítico',
    concretoPorM, excavacionPorM,
    concretoTotal: concretoPorM * e.longitud,
    excavacionTotal: excavacionPorM * e.longitud,
    verificaciones,
    cumple: verificaciones.every((v) => v.ok),
  };
}

module.exports = {
  calcularCanal, geom, tiranteNormal, tiranteCritico, bordoLibreUSBR,
  bMaxEficiencia, REVESTIMIENTOS, G,
};
