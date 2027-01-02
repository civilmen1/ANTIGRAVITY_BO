const { bisecar } = require('../../../frava-agua/src/calc/colector');
const { positivo, enRango } = require('../../../frava-agua/src/calc/tanque');

const PSI_MPA = 145.0377377;
const CM_IN = 2.54;
const KIP_T = 0.45359237;

// DAP-03 p. 53 y DAP-04 p. 18. Serie de Φ(x) − 1/2 para x entre 0 y 5.
// Al extraer la densidad normal, los términos tienen el mismo signo.
function calcularZr(R) {
  if (!enRango(R, 50, 99.999)) throw new RangeError('R debe estar entre 50 y 99.999 %.');
  if (R === 50) return 0;
  return -bisecar((x) => {
    let termino = x, suma = x;
    for (let i = 3; termino > suma * Number.EPSILON; i += 2) {
      termino *= x * x / i;
      suma += termino;
    }
    return suma * Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI);
  }, R / 100 - 0.5, 0, 5);
}

function validarDiseno({ W18, R, So, pt }, pi, minSo, maxSo) {
  const errores = [], avisos = [];
  if (!positivo(W18)) errores.push('W18 debe ser positivo.');
  if (!enRango(R, 50, 99.999)) errores.push('R debe estar entre 50 y 99.999 %.');
  // DAP-03 p. 52 y DAP-04 p. 17.
  if (!positivo(So)) errores.push('So debe ser positiva.');
  else if (!enRango(So, minSo, maxSo)) avisos.push(`So está fuera del intervalo de ${minSo} a ${maxSo}.`);
  // B3 (DAP-03 p. 74) y B5 (DAP-04 p. 42) usan la condición de falla.
  if (!positivo(pi) || !positivo(pt) || pt < 1.5 || pt >= pi) {
    errores.push('pt debe ser al menos 1.5 y menor que pi.');
  } else if (pt === 1.5) avisos.push('pt = 1.5 corresponde a la condición de falla.');
  return { ok: false, errores, avisos, notas: [], resultado: null };
}

function espesorAdoptado(requerido, paso, minimo = 0) {
  return Math.max(minimo, Math.ceil(requerido / paso - 1e-9) * paso);
}

function factorEquivalencia(datos) {
  const { pavimento, eje, cargaT, pt, SN, D } = datos ?? {};
  const errores = [];
  const flexible = pavimento === 'flexible';
  const pi = flexible ? 4.2 : 4.5;
  const L2 = ['sencillo', 'tandem', 'tridem'].indexOf(eje) + 1;
  if (!flexible && pavimento !== 'rigido') errores.push('Selecciona pavimento flexible o rígido.');
  if (!L2) errores.push('El eje debe ser sencillo, tándem o trídem.');
  if (!positivo(cargaT)) errores.push('La carga por eje debe ser positiva.');
  if (!positivo(flexible ? SN : D)) errores.push(flexible ? 'SN debe ser positivo.' : 'D debe ser positivo.');
  if (!positivo(pt) || pt <= 1.5 || pt >= pi) errores.push(`pt debe ser mayor que 1.5 y menor que ${pi}.`);
  const salida = { ok: false, errores, avisos: [], notas: [], resultado: null };
  if (errores.length) return salida;

  // DAP-03 p. 46 y DAP-04 p. 12. Evaluar β18 sin redondear su numerador.
  const Lx = cargaT / KIP_T;
  const Gt = Math.log10((pi - pt) / (pi - 1.5));
  const beta = flexible
    ? (L, n) => 0.40 + 0.081 * (L + n) ** 3.23 / ((SN + 1) ** 5.19 * n ** 3.23)
    : (L, n) => 1 + 3.63 * (L + n) ** 5.20 / ((D / CM_IN + 1) ** 8.46 * n ** 3.52);
  const logInverso = (flexible ? 4.79 : 4.62) * Math.log10(19 / (Lx + L2))
    + (flexible ? 4.33 : 3.28) * Math.log10(L2) + Gt / beta(Lx, L2) - Gt / beta(18, 1);
  const LEF = 10 ** -logInverso;
  if (!positivo(LEF)) {
    errores.push('El factor de equivalencia está fuera del rango numérico.');
    return salida;
  }
  return { ...salida, ok: true, resultado: { LEF } };
}

function validarEstaciones({ estaciones, Mr, CBR, k }, errores) {
  if (Mr != null || CBR != null || k != null) errores.push('Las estaciones reemplazan al Mr, CBR o k único.');
  if (!Array.isArray(estaciones) || !estaciones.length ||
      estaciones.some(e => !positivo(e?.Mr) || !positivo(e.meses) || !Number.isInteger(2 * e.meses))) {
    errores.push('Cada estación requiere Mr positivo y meses positivos en pasos de medio mes.');
  } else if (estaciones.reduce((s, e) => s + e.meses, 0) !== 12) errores.push('Las estaciones deben sumar 12 meses.');
}

const promedioAnual = (filas, clave) => filas.reduce((s, f) => s + f.meses * f[clave], 0) / 12;
module.exports = { PSI_MPA, CM_IN, calcularZr, validarDiseno, espesorAdoptado, factorEquivalencia,
  validarEstaciones, promedioAnual };
