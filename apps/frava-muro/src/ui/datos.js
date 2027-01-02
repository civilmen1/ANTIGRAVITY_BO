const { valoresNumericos } = require('../../../frava-agua/src/ui/datosPoblacion');
const datosBase = require('./datosBase');
const { completar, camposVoladizo } = datosBase;
const { revisarMuro } = require('../draw/cuantiasMuro');
const { calcularVoladizo } = require('../calc/voladizo');
const { calcularGravedad } = require('../calc/gravedad');
const { calcularGavion } = require('../calc/gavion');
const { calcularTalud } = require('../calc/talud');

const motores = { voladizo: calcularVoladizo, gravedad: calcularGravedad, gavion: calcularGavion, talud: calcularTalud };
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
  const caso = { entrada, ...salida };
  return tipo === 'armado' ? revisarMuro(caso) : caso;
}

module.exports = { ...datosBase, calcular };
