const { valoresNumericos } = require('../../../frava-agua/src/ui/datosPoblacion');
const { RAD } = require('../calc/empujes');
const { calcularVoladizo } = require('../calc/voladizo');
const { calcularGravedad } = require('../calc/gravedad');
const { calcularGavion } = require('../calc/gavion');
const { calcularTalud } = require('../calc/talud');

const motores = { voladizo: calcularVoladizo, gravedad: calcularGravedad, gavion: calcularGavion, talud: calcularTalud };
const G = 9.80665;
const criterios = { fsVuelco: 2, fsDeslizamiento: 1.5, excentricidad: 1 / 6,
  fsVuelcoSismo: 1.5, fsDeslizamientoSismo: 1.1, excentricidadSismo: 1 / 4 };
const comunes = { gamma: 18, phi: 30, i: 0, q: 10, mu: 0.55, kh: 0, kv: 0, puntoSismo: 0.6, ...criterios };
const inicial = {
  voladizo: { ...comunes, H: 5, B: 3.8, puntera: 0.8, espesorCorona: 0.25, espesorBase: 0.45,
    espesorZapata: 0.5, gammaHormigon: 24, qadm: 196, qadmSismo: 261, kh: 0.1, inerciaRelleno: true },
  gravedad: { ...comunes, H: 4, B: 2, corona: 1.7, frente: 0.3, gammaMuro: 23, phi: 32, delta: 21.3, qadm: 250 },
  gavion: { ...comunes, fsVuelco: 1.5, fsVuelcoSismo: 1.1, excentricidadSismo: 1 / 3,
    hiladas: [3, 2, 1.5, 1].map(ancho => ({ ancho, alto: 1, desfase: 0 })),
    alfa: 6, gammaPiedra: 2.43 * G, porosidad: 0.3, gamma: 1.8 * G, q: 3 * G, mu: Math.tan(27 * RAD), qadm: 196, Pu: 8.6 },
  talud: { H: 8, beta: 33.69, gamma: 19, c: 10, phi: 28, ru: 0, kh: 0, dovelas: 30 },
};

const geometria = ['H', 'B', 'puntera', 'espesorCorona', 'espesorBase', 'espesorZapata', 'gammaHormigon'];
const suelo = ['gamma', 'phi', 'i', 'q', 'mu', 'qadm'];
inicial.armado = {
  ...Object.fromEntries([...geometria, ...suelo, 'kh', 'kv', 'puntoSismo', 'inerciaRelleno'].map(k => [k, inicial.voladizo[k]])),
  fc: 25, fy: 420, recubrimientoPantalla: 50, recubrimientoZapata: 75,
  diametroPantalla: 16, diametroZapata: 16, diametroHorizontal: 12, diametroTemperatura: 12,
};

const camposVoladizo = {
  nivelAgua: ['Nivel sobre el fondo de la zapata', 'm'], gammaSat: ['Peso unitario saturado', 'kN/m³'],
  dentellonProfundidad: ['Profundidad del dentellón', 'm'], dentellonAncho: ['Ancho del dentellón', 'm'],
  dentellonX: ['Cara delantera desde la puntera', 'm'], coberturaFrente: ['Cobertura permanente sobre el fondo de la zapata', 'm'],
  phiFundacion: ['Fricción de fundación', '°'], gammaFundacion: ['Peso unitario de fundación', 'kN/m³'],
  fraccionPasivo: ['Fracción del pasivo'], fraccionPasivoSismo: ['Fracción del pasivo con sismo'],
  activoDentellon: ['Sumar empuje activo tras el dentellón'],
};
const campos = {
  ...camposVoladizo,
  diametroDentellon: ['Ø de la U del dentellón', 'mm'], fisuracionZapata: ['Controlar la fisuración de la zapata'],
  fc: ['Resistencia del hormigón f′c', 'MPa'], fy: ['Fluencia del acero fy', 'MPa'],
  recubrimientoPantalla: ['Recubrimiento de pantalla', 'mm'], recubrimientoZapata: ['Recubrimiento de zapata', 'mm'],
  diametroPantalla: ['Ø vertical de pantalla', 'mm'], diametroZapata: ['Ø de puntera y talón', 'mm'],
  diametroHorizontal: ['Ø horizontal de pantalla', 'mm'], diametroTemperatura: ['Ø de temperatura', 'mm'],
  H: ['Altura H', 'm'], B: ['Ancho de base B', 'm'], puntera: ['Puntera', 'm'],
  espesorCorona: ['Espesor de corona', 'm'], espesorBase: ['Espesor al pie de pantalla', 'm'],
  espesorZapata: ['Espesor de zapata', 'm'], gammaHormigon: ['Peso unitario del hormigón', 'kN/m³'],
  corona: ['Ancho de corona', 'm'], frente: ['Proyección horizontal del frente', 'm'],
  gammaMuro: ['Peso unitario del muro', 'kN/m³'], delta: ['Fricción muro–suelo δ', '°'],
  gamma: ['Peso unitario del suelo γ', 'kN/m³'], phi: ['Ángulo de fricción φ', '°'],
  i: ['Inclinación del relleno i', '°'], q: ['Sobrecarga q', 'kPa'], mu: ['Fricción de base μ'],
  qadm: ['Presión admisible qadm', 'kPa'], qadmSismo: ['Presión admisible qadm con sismo', 'kPa'],
  kh: ['Coeficiente horizontal kh'], kv: ['Coeficiente vertical kv'],
  puntoSismo: ['Altura del incremento sobre el talón', 'fracción de H'], inerciaRelleno: ['Inercia del relleno'],
  fsVuelco: ['FS mínimo al vuelco'], fsDeslizamiento: ['FS mínimo al deslizamiento'],
  excentricidad: ['Máximo |e|/B'], fsVuelcoSismo: ['FS mínimo al vuelco con sismo'],
  fsDeslizamientoSismo: ['FS mínimo al deslizamiento con sismo'], excentricidadSismo: ['Máximo |e|/B con sismo'],
  alfa: ['Inclinación α', '°'], Pu: ['Peso de malla Pu (MAN-4)', 'kgf/m³'],
  gammaGavion: ['Peso unitario directo', 'kN/m³'], gammaPiedra: ['Peso unitario de la piedra', 'kN/m³'],
  porosidad: ['Porosidad n', 'fracción'], ancho: ['Ancho', 'm'], alto: ['Alto', 'm'], desfase: ['Desfase', 'm'],
  beta: ['Ángulo del talud β', '°'], c: ['Cohesión c', 'kPa'], ru: ['Coeficiente de presión de poros ru'],
  dovelas: ['Número de dovelas'], profundidadMax: ['Profundidad máxima bajo el pie', 'm'], fsMinimo: ['FS mínimo de Bishop'],
};

const sismicos = ['fraccionPasivoSismo', 'kv', 'puntoSismo', 'qadmSismo', 'inerciaRelleno', ...Object.keys(criterios).filter(k => k.endsWith('Sismo'))];
function conSismo(d) {
  return valoresNumericos(d, ['kh']).kh > 0;
}

// Los valores dependientes siguen al dato de referencia hasta que se editan.
function completar(tipo, d) {
  if (tipo === 'talud') return { profundidadMax: d.H, fsMinimo: conSismo(d) ? 1.1 : 1.5, ...d };
  const datos = { ...(tipo === 'gavion' && { delta: d.phi }), ...(tipo !== 'armado' && { qadmSismo: d.qadm }), ...d };
  if (tipo === 'voladizo' || tipo === 'armado') {
    const base = { nivelAgua: 0, dentellonProfundidad: 0, dentellonAncho: 0 };
    const n = valoresNumericos({ ...base, ...d }, Object.keys(base));
    const dependientes = { dentellonX: d.puntera, coberturaFrente: 0, phiFundacion: d.phi,
      gammaFundacion: d.gamma, fraccionPasivo: 1, fraccionPasivoSismo: .67, activoDentellon: true };
    if (tipo === 'armado') dependientes.diametroDentellon = 12;
    Object.assign(datos, base, dependientes, { gammaSat: d.gamma }, d);
    if (!(n.nivelAgua > 0)) delete datos.gammaSat;
    if (!(n.dentellonProfundidad > 0 && n.dentellonAncho > 0)) {
      for (const k of Object.keys(dependientes)) delete datos[k];
    }
  }
  if (!conSismo(d)) for (const k of sismicos) delete datos[k];
  return datos;
}

// Otras apps importan datos desde documentoMuro. Solo los consumidores de armado cargan su motor.
function calcular(tipo, d, motor = motores[tipo]) {
  if (tipo === 'costos') return require('./configCostos').calcular(d);
  const { hiladas, inerciaRelleno, activoDentellon, fisuracionZapata, ...numeros } = completar(tipo, d);
  const entrada = valoresNumericos(numeros, Object.keys(numeros));
  if (tipo === 'voladizo' || tipo === 'armado') {
    // Number acepta «0,» como cero aunque aún falten los decimales.
    for (const k of [...Object.keys(camposVoladizo), 'diametroDentellon']) {
      if (/[.,]$/.test(String(numeros[k]).trim())) entrada[k] = NaN;
    }
    if (entrada.nivelAgua === 0) delete entrada.nivelAgua;
    if (entrada.dentellonProfundidad === 0 && entrada.dentellonAncho === 0) {
      delete entrada.dentellonProfundidad;
      delete entrada.dentellonAncho;
    }
    if (activoDentellon !== undefined) entrada.activoDentellon = activoDentellon;
  }
  if (tipo === 'armado' && fisuracionZapata) entrada.fisuracionZapata = true;
  if (inerciaRelleno != null) entrada.inerciaRelleno = inerciaRelleno;
  if (hiladas) entrada.hiladas = hiladas.map(h => valoresNumericos(h, ['ancho', 'alto', 'desfase']));
  // Un campo borrado no debe reactivar silenciosamente el valor por defecto del motor.
  for (const fila of [entrada, ...(entrada.hiladas || [])]) {
    for (const k of Object.keys(fila)) if (fila[k] == null) fila[k] = NaN;
  }
  const salida = motor(entrada);
  if (salida.ok) Object.assign(salida.resultado, { avisos: salida.avisos, notas: salida.notas });
  return { entrada, ...salida };
}

module.exports = { geometria, suelo, inicial, campos, completar, calcular, conSismo, criterios };
