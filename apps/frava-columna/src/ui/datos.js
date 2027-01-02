const { camposEnCm } = require('../../../frava-canal/src/draw/numero');
const { inicialAxial, calcularAxial } = require('./datosAxiales');
const { factorAxial, cuantiaMaxima } = require('../calc/observaciones');
const { valoresNumericos } = require('../../../frava-agua/src/ui/datosPoblacion');
const { calcularDiagrama } = require('../calc/diagrama');
const { verificarColumna } = require('../calc/verificar');
const { calcularEsbeltez } = require('../calc/esbeltez');
const { calcularTransversal } = require('../calc/transversal');

const { calcularNudo } = require('../calc/nudo');
const seccion = { seccion: 'rectangular', D: 500, barras: 8, b: 400, h: 400, fc: 25, fy: 420, refuerzoTransversal: 'estribos',
  barrasX: 3, barrasY: 3, diametro: 20, recubrimiento: 40, estribo: 10, cuantiaMax: 0.04 };
const inicial = {
  ...inicialAxial,
  nudo: { disipacion: 'especial', fc: 28, fy: 420, fyt: 420, b: 500, h: 500, barrasX: 4, barrasY: 4,
    diametro: 20, recubrimiento: 40, estribo: 10, columnaSuperior: true, PuInfMin: 900, PuInfMax: 1500,
    PuSupMin: 700, PuSupMax: 1200, H: 3, nVigas: 2, bv: 300, hv: 500, nSup: 4, dSup: 20, nInf: 3,
    dInf: 20, recViga: 40, deViga: 10, AsLosa: 0, excentricidad: 0, nTrans: 2, bt: 300, ht: 500 },
  diagrama: seccion,
  verificar: { ...seccion, disipacion: 'minima', lu: 2700, Pu: 900, Mux: 150, Muy: 0, Vux: 0, Vuy: 0, fyt: 420 },
  transversal: { seccion: 'rectangular', b: 400, h: 500, D: 500, refuerzoTransversal: 'estribos',
    diametroLongitudinal: 20, diametroTransversal: 10, separacion: 300, fc: 25, fyt: 420, recubrimiento: 40 },
  esbeltez: { seccion: 'rectangular', D: 300, b: 300, h: 300, fc: 25, lu: 4500, k: 1, Pu: 500, M2: 40, M1: 40, betaDns: 0.6, cargaTransversal: false },
};
const editable = { ayuda: 'parámetro de norma, editable' };
const axial = { teclado: 'numbers-and-punctuation' };
const campos = {
  columnaSuperior: ['Columna superior'], H: ['Distancia entre puntos de inflexión H', 'm'],
  PuInfMin: ['Pu inferior mínimo', 'kN', axial], PuInfMax: ['Pu inferior máximo', 'kN', axial],
  PuSupMin: ['Pu superior mínimo', 'kN', axial], PuSupMax: ['Pu superior máximo', 'kN', axial],
  nVigas: ['Vigas del plano'], bv: ['Ancho de viga', 'mm'], hv: ['Altura de viga', 'mm'],
  nSup: ['Barras superiores'], dSup: ['Diámetro superior', 'mm'], nInf: ['Barras inferiores'], dInf: ['Diámetro inferior', 'mm'],
  recViga: ['Recubrimiento de viga', 'mm'], deViga: ['Estribo de viga', 'mm'], AsLosa: ['Acero desarrollado de losa', 'mm²'],
  excentricidad: ['Excentricidad', 'mm'], nTrans: ['Vigas transversales'], bt: ['Ancho transversal', 'mm'], ht: ['Altura transversal', 'mm'],
  disipacion: ['Capacidad de disipación'],
  seccion: ['Sección'], D: ['Diámetro D', 'mm'], barras: ['Número de barras'],
  diametroLongitudinal: ['Diámetro longitudinal', 'mm'], diametroTransversal: ['Diámetro transversal', 'mm'],
  separacionEstribos: ['Separación de obra', 'cm'],
  separacion: ['Separación de estribos', 'cm'], paso: ['Paso de la espiral', 'cm'], fyt: ['Acero transversal fyt', 'MPa'],
  b: ['Ancho b', 'mm'], h: ['Altura h', 'mm'], fc: ["Hormigón f'c", 'MPa'], fy: ['Acero fy', 'MPa'],
  refuerzoTransversal: ['Refuerzo transversal'], barrasX: ['Barras por cara X'], barrasY: ['Barras por cara Y'],
  diametro: ['Diámetro longitudinal', 'mm'], recubrimiento: ['Recubrimiento', 'mm'], estribo: ['Diámetro transversal', 'mm'],
  factorPnMax: [factorAxial, '', editable], cuantiaMax: [cuantiaMaxima, 'fracción', editable],
  Pu: ['Carga axial Pu', 'kN'], Mux: ['Momento Mux', 'kN·m'], Muy: ['Momento Muy', 'kN·m'],
  Vux: ['Cortante Vux', 'kN', { teclado: 'numbers-and-punctuation', ayuda: 'Paralelo a h, acompaña a Mux.' }],
  Vuy: ['Cortante Vuy', 'kN', { teclado: 'numbers-and-punctuation', ayuda: 'Paralelo a b, acompaña a Muy.' }],
  lu: ['Longitud libre lu', 'mm'], k: ['Factor de longitud efectiva k'], betaDns: ['Fracción sostenida βdns'],
  M1: ['Momento menor M1', 'kN·m', { teclado: 'numbers-and-punctuation', ayuda: 'Negativo en doble curvatura.' }],
  M2: ['Momento mayor M2', 'kN·m'], cargaTransversal: ['Carga transversal entre apoyos'],
};

function completar(d) {
  if (d.cuantiaMax === undefined) return d;
  return { factorPnMax: d.refuerzoTransversal === 'espiral' ? 0.8 : 0.75, ...d };
}

const motores = { nudo: calcularNudo, diagrama: calcularDiagrama, verificar: verificarColumna, esbeltez: calcularEsbeltez, transversal: calcularTransversal };
function calcular(tipo, datos) {
  if (tipo === 'costos') return require('./configCostos').calcular(datos);
  if (Object.hasOwn(inicialAxial, tipo)) return calcularAxial(tipo, datos);
  const { seccion, refuerzoTransversal, cargaTransversal, disipacion, columnaSuperior, ...numeros } = completar(datos);
  const circular = seccion === 'circular';
  for (const k of circular ? ['b', 'h', 'barrasX', 'barrasY'] : ['D', 'barras']) delete numeros[k];
  if (tipo === 'transversal' && refuerzoTransversal === 'estribos') {
    for (const k of ['fc', 'fyt', 'recubrimiento']) delete numeros[k];
  }
  const sismico = tipo === 'verificar' && disipacion && disipacion !== 'minima';
  if (tipo === 'verificar' && !sismico) delete numeros.lu;
  if (tipo === 'nudo') {
    if (!columnaSuperior) for (const k of ['PuSupMin', 'PuSupMax', 'H']) delete numeros[k];
    if (Number(numeros.nTrans) === 0) for (const k of ['bt', 'ht']) delete numeros[k];
  }
  const entrada = valoresNumericos(numeros, Object.keys(numeros));
  // Un campo borrado no debe activar un valor por defecto del motor.
  for (const k in entrada) if (entrada[k] == null) entrada[k] = NaN;
  if (sismico) entrada.disipacion = disipacion;
  if (circular || tipo === 'transversal') entrada.seccion = seccion;
  if (tipo === 'esbeltez') entrada.cargaTransversal = cargaTransversal;
  else if (tipo === 'nudo') Object.assign(entrada, { disipacion, columnaSuperior });
  else entrada.refuerzoTransversal = refuerzoTransversal;
  if (tipo === 'diagrama' || tipo === 'verificar' || tipo === 'nudo') {
    entrada.armado = {};
    for (const k of ['barras', 'barrasX', 'barrasY', 'diametro', 'recubrimiento', 'estribo']) {
      if (k in entrada) entrada.armado[k] = entrada[k];
      delete entrada[k];
    }
  }
  const salida = motores[tipo](entrada);
  // El motor conserva sus unidades internas. Adaptar solo los mensajes de separación.
  const mensaje = texto => texto.replace('entre 25 y 75 mm', 'entre 2.5 y 7.5 cm')
    .replace('entre ramas supera 350 mm', 'entre ramas supera 35 cm')
    .replace('pasos de 10 mm', 'pasos de 1 cm').replace('separación inferior a 10 mm', 'separación inferior a 1 cm')
    .replace('paso libre resulta inferior a 25 mm', 'paso libre resulta inferior a 2.5 cm')
    .replace('so = 100 mm', 'so = 10 cm');
  salida.avisos = salida.avisos.map(mensaje);
  salida.notas = salida.notas.map(mensaje);
  if (salida.ok) Object.assign(salida.resultado, { avisos: salida.avisos, notas: salida.notas });
  return { entrada, ...salida };
}

function medidasObra(obra) {
  return valoresNumericos(camposEnCm(obra, campos, true), Object.keys(obra));
}

module.exports = { medidasObra, inicial, campos, completar, calcular };
