const { configurarPorCantidad } = require('../../../frava-canal/src/costos/datosCostos');
const { valoresNumericos } = require('../../../frava-agua/src/ui/datosPoblacion');

const opciones = {
  valoresNumericos,
  origenes: { verificar: 'Zapata aislada', dimensionar: 'Zapata dimensionada',
    corrida: 'Zapata corrida bajo muro', combinada: 'Zapata combinada', medianera: 'Zapata medianera con viga de enlace', cabezal: 'Cabezal de pilotes', losaCimentacion: 'Losa de cimentación' },
  procedencia: origen => origen === 'corrida'
    ? 'Cargas por metro de muro y cantidades para el tramo completo.'
    : 'Se conserva el veredicto global del diseño.',
  campos: { columnas: ['Columnas'], PD: ['Carga muerta', 'kN'], PL: ['Carga viva', 'kN'],
    Mx: ['Momento Mx', 'kN·m'], My: ['Momento My', 'kN·m'] },
  recomendacion: 'Compara cimentaciones que resuelvan las mismas cargas y condiciones de servicio.',
  alcance: 'Las cantidades son por cimentación. La excavación es el volumen neto, sin sobreancho ni taludes, y no se incluyen relleno, solera, agotamiento de agua ni ensayos de pilotes. Agrégalos como partidas si cambian entre alternativas.',
  avisosExtra: alternativas => {
    const avisos = [];
    if (alternativas.some(a => a.origen === 'combinada'))
      avisos.push('El acero de la combinada no incluye el transversal fuera de las franjas.');
    if (alternativas.some(a => a.origen === 'corrida') && alternativas.some(a => a.origen !== 'corrida'))
      avisos.push('Las cargas de muro son por metro. Compare tramos equivalentes de zapata corrida.');
    return avisos;
  },
  // La edición del formulario produce texto. Un peso calculado anterior no sustituye un armado sin resolver.
  conservarCantidad: p => p.clave === 'excavacion' || typeof p.cantidad === 'string',
};

const normal = configurarPorCantidad(opciones);
const losa = configurarPorCantidad({ ...opciones,
  campos: { carga: ['Carga total', 'kN'], qadm: ['Presión admisible', 'kPa'], A: ['Largo', 'm'], B: ['Ancho', 'm'] },
});
const corrida = configurarPorCantidad({ ...opciones,
  campos: { PD: ['Carga muerta', 'kN/m'], PL: ['Carga viva', 'kN/m'], M: ['Momento', 'kN·m/m'], L: ['Tramo', 'm'] },
});

function configuracion(d) {
  const transferidas = Array.isArray(d?.alternativas) ? d.alternativas.filter(a => a?.origen) : [];
  if (transferidas.some(a => a.origen === 'losaCimentacion')) return losa;
  return transferidas.some(a => a.origen === 'corrida') ? corrida : normal;
}

module.exports = { ...normal, calcular: d => configuracion(d).calcular(d),
  calcularCostos: d => configuracion(d).calcularCostos(d) };
