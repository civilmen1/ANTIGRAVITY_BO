const { configurarCostos } = require('../../../frava-canal/src/costos/datosCostos');
const { valoresNumericos } = require('../../../frava-agua/src/ui/datosPoblacion');

module.exports = configurarCostos({
  valoresNumericos, espesores: true, clavePartida: 'capa',
  vacio: { periodo: 35, precios: {}, alternativas: [{ nombre: 'Flexible' }, { nombre: 'Rígido' }] },
  origenes: { flexible: 'Flexible', rigido: 'Rígido', pca: 'Rígido PCA' },
  procedencia: tipo => tipo === 'pca' ? '1984' : 'AASHTO 93',
  faltan: 'Faltan tasa y fuente, moneda, fecha y fuente de precios, inversiones y nivel de servicio.',
  avisos: (d, valido) => valido && d.periodo < 35 ? ['Período menor de 35 años (FHWA p. 9).'] : [],
  avisoAlternativa(a, avisos) {
    if (!a.intervenciones?.length) avisos.push(a.nombre + ' no incluye ninguna rehabilitación.');
  },
});
