const { configurarPorCantidad } = require('../../../frava-canal/src/costos/datosCostos');
const { valoresNumericos } = require('../../../frava-agua/src/ui/datosPoblacion');
const { formas } = require('./datosAxiales');
const { campos } = require('./datos');

module.exports = configurarPorCantidad({
  valoresNumericos,
  origenes: { 'hormigon-rectangular': 'Hormigón rectangular', 'hormigon-circular': 'Hormigón circular',
    ...formas, madera: 'Madera' },
  procedencia: () => 'Cantidades por columna. Se conserva el veredicto global del diseño.',
  campos: { altura: ['Altura', 'm'], Pu: campos.Pu, Mux: campos.Mux, Muy: campos.Muy, Vux: campos.Vux, Vuy: campos.Vuy },
  recomendacion: 'Compara columnas que resuelvan las mismas cargas y la misma altura.',
  alcance: 'Las cantidades son por columna y no incluyen empalmes ni ganchos del refuerzo, placas de base ni extremas, anclajes, uniones, pintura, protección contra el fuego ni cimentación. Agrégalos como partidas si cambian entre alternativas.',
  avisosExtra(alternativas) {
    const hormigon = alternativas.some(a => a.origen.startsWith('hormigon-'));
    const acero = alternativas.some(a => Object.hasOwn(formas, a.origen));
    const madera = alternativas.some(a => a.origen === 'madera');
    const avisos = [];
    if (hormigon) avisos.push('Verificar una columna no amplifica los momentos por esbeltez. Compruébala en Esbeltez y usa el momento amplificado.');
    if (acero || madera) avisos.push('Las columnas de acero y de madera se verifican solo a carga axial.');
    if (madera && (hormigon || acero)) avisos.push('La madera se verifica con carga de servicio y las demás con carga mayorada. Confirma que provienen de las mismas cargas.');
    return avisos;
  },
  conservarCantidad: p => typeof p.cantidad === 'string',
});
