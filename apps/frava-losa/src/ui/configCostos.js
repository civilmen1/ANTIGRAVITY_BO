const { configurarPorCantidad } = require('../../../frava-canal/src/costos/datosCostos');
const { valoresNumericos } = require('../../../frava-agua/src/ui/datosPoblacion');
const { campos } = require('./datos');
const { OBRAS } = require('./menu');

module.exports = configurarPorCantidad({
  valoresNumericos,
  origenes: ['Alternativa 1', 'Alternativa 2'],
  nombreDiseno: a => a.nombre,
  tituloOrigen(origen) {
    const tipo = origen.split('-')[0];
    return OBRAS.find(o => o.id === (tipo === 'panel' ? 'plano' : tipo))?.titulo;
  },
  procedencia: () => 'Cantidades por m² de losa.',
  campos: { luz: ['Luz libre', 'm'], cargaMuerta: campos.cargaMuerta, cargaViva: campos.cargaViva },
  recomendacion: 'Compara losas del mismo vano, con la misma continuidad y las mismas cargas.',
  alcance: 'Las cantidades son por m² de losa y no incluyen empalmes, ganchos del refuerzo recto ni apuntalamiento. Agrégalos como partidas si cambian entre alternativas.',
  avisosExtra(alternativas) {
    const tipos = new Set(alternativas.map(a => a.origen.split('-')[0]));
    const avisos = [];
    if (['panel', 'unaDireccion', 'nervada', 'vigueta'].some(t => tipos.has(t)))
      avisos.push('Estas losas necesitan vigas o muros de apoyo, que no están incluidos. Agrégalos antes de compararlas con la losa sin vigas.');
    if (tipos.has('nervada') || tipos.has('vigueta'))
      avisos.push('El acero de la loseta y el superior de los nervios es el área teórica. No incluye riostras.');
    if (tipos.has('sinVigas')) avisos.push('La losa sin vigas se verifica solo para cargas de gravedad.');
    return avisos;
  },
});
