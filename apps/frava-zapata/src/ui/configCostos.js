const { configurarPorCantidad } = require('../../../frava-canal/src/costos/datosCostos');
const { valoresNumericos } = require('../../../frava-agua/src/ui/datosPoblacion');

module.exports = configurarPorCantidad({
  valoresNumericos,
  origenes: { verificar: 'Zapata aislada', dimensionar: 'Zapata dimensionada',
    combinada: 'Zapata combinada', medianera: 'Zapata medianera con viga de enlace', cabezal: 'Cabezal de pilotes' },
  procedencia: () => 'Se conserva el veredicto global del diseño.',
  campos: { columnas: ['Columnas'], PD: ['Carga muerta', 'kN'], PL: ['Carga viva', 'kN'],
    Mx: ['Momento Mx', 'kN·m'], My: ['Momento My', 'kN·m'] },
  recomendacion: 'Compara cimentaciones que resuelvan las mismas cargas y condiciones de servicio.',
  alcance: 'Las cantidades son por cimentación. La excavación es el volumen neto, sin sobreancho ni taludes, y no se incluyen relleno, solera, agotamiento de agua ni ensayos de pilotes. Agrégalos como partidas si cambian entre alternativas.',
  avisosExtra: alternativas => alternativas.some(a => a.origen === 'combinada')
    ? ['El acero de la combinada no incluye el transversal fuera de las franjas.'] : [],
  // La edición del formulario produce texto. Un peso calculado anterior no sustituye un armado sin resolver.
  conservarCantidad: p => p.clave === 'excavacion' || typeof p.cantidad === 'string',
});
