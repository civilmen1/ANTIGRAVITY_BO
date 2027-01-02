const { pendienteAmm, pendienteDesdeMm } = require('../calc/canal');
const { REVESTIMIENTOS, compatible } = require('../calc/revestimientos');

const { anchoSoleraSugerido } = require('../calc/criterios');

const INICIAL = {
  seccion: 'trapezoidal', Q: '0.50', S: '1', unidadPendiente: '‰', z: '1',
  b: '0.50', D: '1', p: '0.50', espesor: '7.5', longitud: '100', modo: 'automatico',
  revestimiento: 'concreto', suelo: 'franco_firme', criterioBL: 'usbr',
  definirParabola: 'p', T: '1.20', H: '0.60',
  aguaConLimos: false, sinuoso: false, abrasivo: false,
  varianteN: REVESTIMIENTOS.mamposteria.varianteN,
};

const CONDICIONES_TIERRA = [
  ['aguaConLimos', 'Agua con limos coloidales'],
  ['sinuoso', 'Alineamiento sinuoso'],
  ['abrasivo', 'Agua con material abrasivo'],
];

const num = (s) => Number(String(s).replace(',', '.'));

function opcionesRevestimiento(seccion) {
  return Object.entries(REVESTIMIENTOS)
    .filter(([clave]) => compatible(seccion, clave))
    .map(([clave, material]) => [
      clave, material.revestido && !material.variantesN ? `${material.nombre} · n ${material.n.toFixed(3)}` : material.nombre,
    ]);
}

function normalizar(datos) {
  const { seccion, modo } = datos;
  const revestimiento = compatible(seccion, datos.revestimiento)
    ? datos.revestimiento : opcionesRevestimiento(seccion)[0]?.[0];
  const modoValido = ['automatico', 'fijo', 'eficiente', 'infiltracion'].includes(modo)
    && (modo !== 'infiltracion' || revestimiento === 'tierra');
  return { ...datos, revestimiento, modo: modoValido ? modo : 'automatico' };
}

function camposVisibles({ seccion, revestimiento, modo, definirParabola }) {
  const campos = [];
  if (seccion === 'trapezoidal' || seccion === 'triangular') campos.push('z');
  if (modo === 'fijo') {
    if (seccion === 'trapezoidal' || seccion === 'rectangular') campos.push('b');
    if (seccion === 'circular') campos.push('D');
    if (seccion === 'parabolica') {
      campos.push('definirParabola', ...(definirParabola === 'espejo' ? ['T', 'H'] : ['p']));
    }
  }
  if (revestimiento === 'tierra') campos.push('suelo', ...CONDICIONES_TIERRA.map(([clave]) => clave));
  else if (revestimiento !== 'geomembrana') campos.push('espesor');
  return campos;
}

function sugerenciaB(datos) {
  if (!camposVisibles(datos).includes('b')) return null;
  const sugerencia = anchoSoleraSugerido(num(datos.Q));
  if (!sugerencia) return null;
  const { b } = sugerencia;
  return { b, texto: `Sugerido por caudal (Villón): ${b.toFixed(2)} m` };
}

function entradaMotor(datos) {
  const { seccion, revestimiento, modo, criterioBL } = datos;
  const campos = camposVisibles(datos);
  const entrada = {
    seccion, revestimiento, modo, criterioBL,
    Q: num(datos.Q), S: pendienteAmm(num(datos.S), datos.unidadPendiente),
    longitud: num(datos.longitud),
  };
  if (campos.includes('z')) entrada.z = num(datos.z);
  if (campos.includes('b')) entrada.b = num(datos.b);
  if (campos.includes('p')) entrada.p = num(datos.p);
  if (campos.includes('D')) entrada.diametro = num(datos.D);
  if (campos.includes('T')) entrada.T = num(datos.T);
  if (campos.includes('H')) entrada.H = num(datos.H);
  if (campos.includes('suelo')) {
    entrada.suelo = datos.suelo;
    for (const [clave] of CONDICIONES_TIERRA) entrada[clave] = datos[clave] === true;
  }
  if (campos.includes('espesor')) entrada.espesor = num(datos.espesor) / 100;
  if (revestimiento === 'mamposteria') entrada.varianteN = datos.varianteN ?? INICIAL.varianteN;
  if (revestimiento === 'geomembrana') entrada.espesor = REVESTIMIENTOS.geomembrana.espesor;
  return entrada;
}

function cambiarUnidadPendiente(datos, unidadNueva) {
  const valor = num(datos.S);
  if (unidadNueva === datos.unidadPendiente) return datos;
  const S = String(datos.S).trim() && Number.isFinite(valor)
    ? String(pendienteDesdeMm(pendienteAmm(valor, datos.unidadPendiente), unidadNueva))
    : datos.S;
  return { ...datos, S, unidadPendiente: unidadNueva };
}

module.exports = {
  INICIAL, CONDICIONES_TIERRA, opcionesRevestimiento, normalizar, entradaMotor, camposVisibles, cambiarUnidadPendiente, sugerenciaB,
};
