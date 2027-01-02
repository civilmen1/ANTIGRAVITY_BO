const { configurarPorCantidad } = require('../../../frava-canal/src/costos/datosCostos');
const { valoresNumericos } = require('../../../frava-agua/src/ui/datosPoblacion');
const { campos } = require('./datos');

const origenes = { armado: 'Muro armado', gravedad: 'Muro de gravedad', gavion: 'Gaviones' };
const procedencia = tipo => ({
  armado: 'Se exige que cumplan el armado y la estabilidad del mismo muro en voladizo. Se verifican vuelco, deslizamiento, excentricidad y presión con los criterios iniciales y con qadm también para sismo.',
  gravedad: 'Se verifica la estabilidad exterior del muro de gravedad.',
  gavion: 'Se verifican la estabilidad exterior y las juntas entre hiladas.',
})[tipo];

module.exports = configurarPorCantidad({
  valoresNumericos, origenes, procedencia,
  campos: { ...Object.fromEntries(['H', 'gamma', 'phi', 'i', 'q', 'kh', 'qadm'].map(k => [k, campos[k]])), nivelAgua: ['Nivel de agua', 'm'] },
  alcance: 'Las cantidades son por metro de muro y no incluyen excavación, relleno, drenaje ni juntas. Agrégalos como partidas si cambian entre alternativas.',
  recomendacion: 'Compara muros que resuelvan el mismo tramo.',
});
