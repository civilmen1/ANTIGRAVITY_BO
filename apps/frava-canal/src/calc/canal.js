/*
 * Planilla 10 — Canal de riego (flujo uniforme, Manning).
 * Motor de cálculo puro (sin React) para poder probarlo con node --test.
 * Unidades SI: m, s, m3/s.
 */
const { avisoAnchoMinimo } = require('./criterios');
const G = 9.81;

const { propiedades, bMaxEficiencia, bMinInfiltracion } = require('./secciones');
const { REVESTIMIENTOS, SUELOS, SECCIONES, compatible, avisosEspesor } = require('./revestimientos');

const geom = (b, y, z) => propiedades('trapezoidal', { b, z }, y);

// SELECCIONADO: llenado máximo usual en conductos circulares abiertos.
const LLENADO_DISENO = 0.75;
const LLENADO_CAPACIDAD = 0.938;
// SELECCIONADO: longitud de anclaje de geomembrana por cada lado, en metros.
const ANCLAJE_GEOMEMBRANA = 0.50;

const CRITERIOS = {
  eficiente: 'Máxima eficiencia hidráulica',
  infiltracion: 'Mínima infiltración',
  fijo: 'Dimensiones fijadas por el usuario',
};

const FACTORES_PENDIENTE = { 'm/m': 1, '%': 100, '‰': 1000 };
const pendienteAmm = (valor, unidad) => valor / FACTORES_PENDIENTE[unidad];
const pendienteDesdeMm = (S, unidad) => S * FACTORES_PENDIENTE[unidad];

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

function anchoDiseno(modo, y, z) {
  return modo === 'infiltracion' ? bMinInfiltracion(y, z) : bMaxEficiencia(y, z);
}

function factorManning(tipo, dims, y) {
  const { A, R } = propiedades(tipo, dims, y);
  return A * Math.pow(R, 2 / 3);
}

function tiranteNormal({ Q, S, n, z, b, modo, seccion = 'trapezoidal', diametro, p }) {
  const objetivo = (Q * n) / Math.sqrt(S);
  if (seccion === 'circular') {
    return bisecarCircular(diametro, (y) => factorManning(seccion, { D: diametro }, y) / objetivo - 1);
  }

  if (seccion === 'parabolica') {
    if (modo === 'eficiente') {
      // SELECCIONADO: p = y, Chow (1959), tabla 7-2 con perímetro aproximado.
      // Con p/y constante, A·R^(2/3) escala con y^(8/3) también con el P exacto.
      const factorUnitario = factorManning(seccion, { p: 1 }, 1);
      return (objetivo / factorUnitario) ** (3 / 8);
    }
    return bisecarParabolica((y) => factorManning(seccion, { p }, y) / objetivo - 1);
  }

  const dimensionar = (seccion === 'trapezoidal' || seccion === 'rectangular')
    && (modo === 'eficiente' || modo === 'infiltracion');
  const talud = seccion === 'rectangular' ? 0 : z;
  const f = (y) => {
    const ancho = dimensionar ? anchoDiseno(modo, y, talud) : b;
    return factorManning(seccion, { b: ancho, z: talud }, y) - objetivo;
  };
  return biseccion(f, 1e-4, 50);
}

function bisecarCircular(diametro, f) {
  const lo = 1e-4;
  const hi = LLENADO_CAPACIDAD * diametro;
  if (hi < lo) return null;
  const flo = f(lo);
  const fhi = f(hi);
  if (flo === 0) return lo;
  if (fhi === 0) return hi;
  if (!Number.isFinite(flo) || !Number.isFinite(fhi) || Math.sign(flo) === Math.sign(fhi)) return null;
  return biseccion(f, lo, hi, 1e-13);
}

// Ambos residuos crecen con y después de invertir la ecuación crítica.
function bisecarParabolica(f) {
  let hi = 1;
  while (Number.isFinite(hi) && f(hi) < 0) hi *= 2;
  let lo = hi / 2;
  while (lo > 0 && f(lo) > 0) {
    hi = lo;
    lo /= 2;
  }
  if (!Number.isFinite(hi) || !(f(lo) <= 0 && f(hi) >= 0)) return null;
  // Resolver en y/hi con la tolerancia relativa al tamaño de la sección.
  return hi * biseccion((fraccion) => f(hi * fraccion), lo / hi, 1, 1e-13);
}

function tiranteCritico({ Q, z, b, seccion = 'trapezoidal', diametro, p }) {
  const f = (y) => {
    const { A, T } = propiedades(seccion, { b, z, D: diametro, p }, y);
    return (Q * Q * T) / (G * A * A * A) - 1;
  };
  if (seccion === 'parabolica') return bisecarParabolica((y) => -f(y));
  return seccion === 'circular' ? bisecarCircular(diametro, f) : biseccion(f, 1e-4, 50);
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

const DATOS_MURO_USBR = {
  fuente: 'USBR, Linings for Irrigation Canals (bordo libre), aplicado a la altura de muro',
  estado: 'SELECCIONADO',
};
const AVISO_MURO_POZA = 'Bordo libre de poza según criterio de canal; verificar con USBR EM-25';

function alturaMuro(Q, y) {
  const { BL, C } = bordoLibreUSBR(Q, y);
  return { altura: redondearArriba(y + BL, 0.05), tirante: y, BL, C, criterio: 'USBR bordo libre' };
}

function calcularCanal(entrada) {
  const seccion = entrada.seccion ?? 'trapezoidal';
  const revestimiento = Object.hasOwn(REVESTIMIENTOS, entrada.revestimiento)
    ? entrada.revestimiento : 'concreto';
  let material = REVESTIMIENTOS[revestimiento];
  if (material.variantesN && Object.hasOwn(material.variantesN, entrada.varianteN)) {
    const varianteN = entrada.varianteN;
    material = { ...material, ...material.variantesN[varianteN], varianteN };
  }
  const esTierra = !material.revestido;
  const modoSolicitado = entrada.modo ?? 'automatico';
  const modo = modoSolicitado === 'automatico'
    ? (esTierra ? 'infiltracion' : 'eficiente') : modoSolicitado;
  const circular = seccion === 'circular';
  const parabolica = seccion === 'parabolica';
  const triangular = seccion === 'triangular';
  const rectangular = seccion === 'rectangular';

  // Las llamadas de la app anterior conservan sus parámetros sin selector de suelo.
  const legado = entrada.seccion == null && (modoSolicitado === 'fijo' || modoSolicitado === 'eficiente');
  const suelo = esTierra ? (entrada.suelo ?? 'franco_firme') : null;
  const datosSuelo = Object.hasOwn(SUELOS, suelo) ? SUELOS[suelo] : null;
  let rev = datosSuelo && !(legado && entrada.suelo == null)
    ? { ...material, n: datosSuelo.n, vMax: datosSuelo.vMax } : material;
  const nUsuario = Number(entrada.n);
  const n = nUsuario > 0 ? nUsuario : rev.n;
  const espesorDefecto = legado && revestimiento === 'mamposteria' ? 0.075 : rev.espesor;

  const avisos = [];
  const parabolaFija = parabolica && modo === 'fijo';
  const tieneEspejo = parabolaFija && (entrada.T != null || entrada.H != null);
  const usaEspejo = tieneEspejo && entrada.p == null;
  const Tdiseno = parabolaFija && entrada.T != null ? Number(entrada.T) : undefined;
  const Hdiseno = parabolaFija && entrada.H != null ? Number(entrada.H) : undefined;
  const dimensionesDiseno = {
    ...(Tdiseno !== undefined ? { Tdiseno } : {}),
    ...(Hdiseno !== undefined ? { Hdiseno } : {}),
  };
  if (parabolaFija && entrada.p != null && entrada.T != null) {
    avisos.push('Se usó p; T y H se ignoraron');
  }
  const aguaConLimos = esTierra && entrada.aguaConLimos === true;
  const sinuoso = esTierra && entrada.sinuoso === true;
  const abrasivo = esTierra && entrada.abrasivo === true;

  const e = {
    Q: Number(entrada.Q),
    S: Number(entrada.S),
    z: rectangular || circular || parabolica ? 0 : Number(entrada.z ?? (triangular && modo === 'eficiente' ? 1 : NaN)),
    b: circular || triangular || parabolica ? 0 : Number(entrada.b),
    seccion, modo, revestimiento, suelo,
    diametro: circular && modo === 'fijo' ? Number(entrada.diametro) : null,
    ...(parabolica ? { p: parabolaFija ? Number(entrada.p) : null } : {}),
    ...(esTierra ? { aguaConLimos, sinuoso, abrasivo } : {}),
    espesor: esTierra ? 0 : Number(entrada.espesor ?? espesorDefecto),
    longitud: Number(entrada.longitud ?? 100),
    criterioBL: entrada.criterioBL === 'practico' ? 'practico' : 'usbr',
  };

  const errores = [];
  if (!(e.Q > 0) || !Number.isFinite(e.Q)) errores.push('El caudal Q debe ser mayor que cero y finito.');
  if (!(e.S > 0 && e.S < 0.2)) errores.push('La pendiente S debe estar entre 0 y 0.2 m/m.');
  if (!SECCIONES.includes(seccion)) {
    errores.push(`Sección desconocida. Secciones posibles: ${SECCIONES.join(', ')}.`);
  } else if (!compatible(seccion, revestimiento)) {
    errores.push(`La sección ${seccion} es incompatible con ${rev.nombre}. Secciones posibles: ${rev.secciones.join(', ')}.`);
  }
  if (esTierra && !datosSuelo) errores.push(`Suelo desconocido. Suelos posibles: ${Object.keys(SUELOS).join(', ')}.`);
  if (!Object.hasOwn(CRITERIOS, modo)) errores.push('Modo desconocido. Usa automático, eficiente, infiltración o fijo.');
  if (modo === 'infiltracion' && (rectangular || circular || parabolica)) {
    errores.push('La mínima infiltración se aplica a secciones trapezoidales o triangulares.');
  }
  if (!(e.z >= 0 && e.z <= 4)) errores.push('El talud z debe estar entre 0 y 4.');
  else if (triangular && e.z === 0) errores.push('La sección triangular requiere un talud z mayor que cero.');
  if (modo === 'fijo' && !triangular && !circular && !parabolica && !(e.b > 0 && Number.isFinite(e.b))) {
    errores.push('El ancho de fondo b debe ser mayor que cero y finito.');
  }
  if (circular && modo === 'fijo' && !(e.diametro > 0 && Number.isFinite(e.diametro))) {
    errores.push('El diámetro debe ser mayor que cero y finito.');
  }
  if (usaEspejo) {
    if (!(Tdiseno > 0 && Number.isFinite(Tdiseno))) errores.push('El espejo T debe ser mayor que cero y finito.');
    if (!(Hdiseno > 0 && Number.isFinite(Hdiseno))) errores.push('La altura H debe ser mayor que cero y finita.');
    e.p = Tdiseno ** 2 / (8 * Hdiseno);
  }
  if (parabolaFija && (!usaEspejo || errores.length === 0) && !(e.p > 0 && Number.isFinite(e.p))) {
    errores.push('El parámetro p debe ser mayor que cero y finito.');
  }
  if (errores.length) return { ok: false, errores };

  let b = e.b;
  let diametro = e.diametro;
  if (circular && modo === 'eficiente') {
    // A·R^(2/3) escala con D^(8/3) a una fracción de llenado constante.
    const factorUnitario = factorManning(seccion, { D: 1 }, LLENADO_DISENO);
    const objetivo = (e.Q * n) / Math.sqrt(e.S);
    diametro = redondearArriba(Math.pow(objetivo / factorUnitario, 3 / 8));
  }

  let y = tiranteNormal({ ...e, n, diametro });
  if (circular && y === null) {
    return { ok: false, errores: ['El diámetro no admite el caudal solicitado en el intervalo de tirante normal hasta y/D = 0.938.'] };
  }
  let p = e.p;
  if (parabolica && modo === 'eficiente') {
    p = Math.max(0.05, redondearArriba(y));
    y = tiranteNormal({ ...e, n, p, modo: 'fijo' });
  }
  if (parabolica && !(y > 0 && Number.isFinite(y))) {
    return { ok: false, errores: ['No se pudo resolver el tirante normal con los datos de la parábola.'] };
  }
  if (!triangular && !circular && !parabolica && modo !== 'fijo') {
    b = redondearArriba(anchoDiseno(modo, y, e.z));
    y = tiranteNormal({ ...e, n, b, modo: 'fijo' });
  }

  const dims = { b, z: e.z, D: diametro, p };
  const g = propiedades(seccion, dims, y);
  const avisoAncho = b > 0 && avisoAnchoMinimo(b);
  if (avisoAncho) avisos.push(avisoAncho);
  const V = e.Q / g.A;
  avisos.push(...avisosEspesor(material, seccion, V, e.espesor));
  const Fr = V / Math.sqrt(G * g.D);
  const yc = tiranteCritico({ ...e, b, diametro, p });
  const E = y + (V * V) / (2 * G);
  const { altura: alturaUsbr, BL: blUsbr, C } = alturaMuro(e.Q, y);
  // Criterio práctico (y/3, mínimo 0.15 m): habitual en canales revestidos pequeños; verificar
  // contra la norma o términos de referencia del contratante.
  const blPractico = Math.max(0.15, y / 3);
  const practico = e.criterioBL === 'practico';
  const BL = practico ? blPractico : blUsbr;
  const H = circular ? diametro : practico ? redondearArriba(y + BL, 0.05) : alturaUsbr;
  const muros = circular ? [] : [{
    ...DATOS_MURO_USBR, nombre: 'Muro del canal', altura: H, tirante: y, BL,
    fuente: practico ? 'Criterio práctico del canal (y/3, mínimo 0.15 m)' : DATOS_MURO_USBR.fuente,
  }];
  const BLadoptado = H - y;
  const { P: perimetro, T: Tcorona } = propiedades(seccion, dims, H);

  // Cómputo aproximado de volumen de revestimiento por metro lineal.
  const unidadRevestimiento = rev.unidad;
  let cantidadRevestimientoPorM = 0;
  if (unidadRevestimiento === 'm³') cantidadRevestimientoPorM = e.espesor * perimetro;
  if (unidadRevestimiento === 'm²') cantidadRevestimientoPorM = perimetro + 2 * ANCLAJE_GEOMEMBRANA;
  const concretoPorM = revestimiento === 'concreto' ? cantidadRevestimientoPorM : 0;

  // La geomembrana es una lámina y su espesor no incrementa la excavación.
  const espesorExc = unidadRevestimiento === 'm²' ? 0 : e.espesor;
  const Hexc = H + espesorExc;
  const bExc = b + 2 * espesorExc;
  // Excavación aproximada: sección triangular ampliada en altura o zanja envolvente circular.
  let excavacionPorM = Hexc * (bExc + e.z * Hexc);
  if (triangular) excavacionPorM = e.z * Hexc ** 2;
  if (circular) excavacionPorM = (diametro + 2 * espesorExc) * Hexc;

  // Aproximar la curva exterior con el radio de curvatura p + e en el vértice.
  if (parabolica) excavacionPorM = propiedades(seccion, { p: p + espesorExc }, Hexc).A;

  const ajustesVMax = [esTierra && (rev !== material || aguaConLimos) ? datosSuelo.nombre.toLowerCase() : rev.nombre.toLowerCase()];
  if (esTierra) {
    // Tabla según el tipo de agua, luego tirante, abrasión y sinuosidad, en ese orden.
    let vMax = rev.vMax;
    if (aguaConLimos) {
      vMax = datosSuelo.vMaxLimos;
      ajustesVMax.push('agua con limos');
    }
    if (y > 0.91) {
      vMax += 0.15;
      ajustesVMax.push('tirante > 0.91 m (+0.15 m/s)');
    }
    if (abrasivo) {
      vMax -= 0.15;
      ajustesVMax.push('material abrasivo (−0.15 m/s)');
    }
    if (sinuoso) {
      vMax *= 0.75;
      ajustesVMax.push('sinuoso (×0.75)');
    }
    rev = { ...rev, vMax };
    if (V < 0.76) avisos.push('V < 0.76 m/s: puede crecer vegetación (French, cap. 7)');
  }
  const decimalesVMax = esTierra ? 2 : 1;
  const verificaciones = [
    {
      id: 'vmax', texto: `Velocidad ≤ ${rev.vMax.toFixed(decimalesVMax)} m/s (${ajustesVMax.join(' · ')})`,
      ok: V <= rev.vMax, valor: V,
    },
    {
      id: 'vmin', texto: `Velocidad ≥ ${rev.vMin} m/s (${rev.fuenteVMin})`,
      ok: V >= rev.vMin, valor: V,
    },
    { id: 'fr', texto: 'Froude < 0.8 (flujo subcrítico estable)', ok: Fr < 0.8, valor: Fr },
  ];

  if (usaEspejo && y + BL > Hdiseno) {
    verificaciones.push({ id: 'espejo', texto: 'Tirante + bordo libre ≤ H de la canaleta', ok: false });
  }
  if (datosSuelo && e.z < datosSuelo.zMin) {
    verificaciones.push({
      id: 'talud', ok: false, valor: e.z,
      texto: `Talud z ≥ ${datosSuelo.zMin} para ${datosSuelo.nombre} (Villón: ${datosSuelo.materialTalud})`,
    });
  }
  if (circular) {
    const llenado = y / diametro;
    verificaciones.push({
      id: 'llenado', texto: 'Llenado y/D ≤ 0.75', ok: llenado <= LLENADO_DISENO + 1e-9, valor: llenado,
    });
  }

  const cantidadRevestimiento = cantidadRevestimientoPorM * e.longitud;
  return {
    ok: true,
    entrada: { ...e, n, b, diametro, ...(parabolica ? { p } : {}) },
    ...(parabolica ? { p } : {}),
    ...dimensionesDiseno,
    seccion, criterio: CRITERIOS[modo], suelo, diametro,
    revestimiento: rev,
    y, b, H, BL: BLadoptado, BLusbr: blUsbr, BLpractico: blPractico, C_usbr: C,
    A: g.A, P: g.P, R: g.R, T: g.T, Tcorona, D: g.D, Dh: g.D,
    V, Fr, yc, E,
    regimen: Fr < 1 ? 'Subcrítico' : Fr > 1 ? 'Supercrítico' : 'Crítico',
    cantidadRevestimiento, cantidadRevestimientoPorM, unidadRevestimiento,
    concretoPorM, excavacionPorM,
    concretoTotal: concretoPorM * e.longitud,
    excavacionTotal: excavacionPorM * e.longitud,
    muros, verificaciones, avisos,
    cumple: verificaciones.every((v) => v.ok),
  };
}

module.exports = {
  calcularCanal, geom, tiranteNormal, tiranteCritico, bordoLibreUSBR,
  alturaMuro, DATOS_MURO_USBR, AVISO_MURO_POZA,
  bMaxEficiencia, REVESTIMIENTOS, G, pendienteAmm, pendienteDesdeMm,
};
