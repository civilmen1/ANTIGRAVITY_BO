const { numero } = require('../../../frava-agua/src/calc/tablaPuntos');
const { conTransferencia } = require('../../../frava-canal/src/costos/datosCostos');
const config = require('./configCostos');
const { capasPlano } = require('../draw/planosPavimento');

function transferir(tipo, entrada, resultado) {
  const partidas = capasPlano({ tipo, entrada, resultado }).capas.map(c => ({
    capa: c.capa, concepto: c.nombre, espesor: c.cm,
  }));
  return { cumple: resultado.cumple, partidas };
}

module.exports = conTransferencia(config, transferir, numero);
