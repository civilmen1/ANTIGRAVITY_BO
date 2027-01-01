const { configurarPorCantidad, conTransferencia } = require('../costos/datosCostos');
const { valoresNumericos } = require('../../../frava-agua/src/ui/datosPoblacion');
const { numero } = require('../../../frava-agua/src/calc/tablaPuntos');
const { calcularCanal, pendienteDesdeMm } = require('../calc/canal');
const { entradaMotor } = require('./formulario');
const { NOMBRES_SECCION } = require('../draw/seccion');
const { num } = require('../draw/numero');

const baseCostos = 'por metro de canal';
const config = configurarPorCantidad({
  baseCostos,
  valoresNumericos,
  origenes: ['Alternativa 1', 'Alternativa 2'],
  nombreDiseno: a => a.nombre,
  tituloOrigen: () => 'Canal',
  procedencia: () => 'Cantidades ' + baseCostos + '.',
  campos: { caudal: ['Caudal', 'm³/s'], pendiente: ['Pendiente', '‰'] },
  recomendacion: 'Compara canales con el mismo caudal y la misma pendiente.',
  alcance: 'Las cantidades son por metro de canal y aproximadas. La excavación llega hasta la altura del muro y no incluye relleno, perfilado ni transporte. El revestimiento no incluye juntas, encofrado, refuerzo ni drenes. Agrégalos como partidas si cambian entre alternativas.',
  avisosExtra(alternativas) {
    const materiales = new Set(alternativas.map(a => a.origen.split('-')[1]));
    const avisos = [];
    if (materiales.has('geomembrana'))
      avisos.push('La geomembrana incluye 0.50 m de anclaje por lado. Agrega la cubierta de suelo como partida.');
    if (materiales.size > 1)
      avisos.push('Cada revestimiento pierde distinta cantidad de agua. Calcula las pérdidas en Pérdidas por infiltración y agrega su valor al mantenimiento anual.');
    return avisos;
  },
});

function alternativaCanal(entrada, r) {
  // entradaMotor ya excluye las dimensiones ocultas. El resultado contiene además las calculadas.
  const { Q, S, longitud, revestimiento, ...decisiones } = entrada;
  const origen = ['canal', revestimiento, ...Object.values(decisiones)].join('-');
  const unidad = r.unidadRevestimiento;
  const material = r.revestimiento.nombre + (unidad === 'm³' ? ' ' + num(entrada.espesor * 100, 'dato') + ' cm' : '');
  const nombre = material + ' · ' + NOMBRES_SECCION[r.seccion].toLowerCase() +
    (entrada.z == null ? '' : ' · z ' + num(entrada.z, 'dato'));
  const partidas = [];
  if (unidad) partidas.push({ clave: 'revestimiento', concepto: material, cantidad: r.cantidadRevestimientoPorM, unidad });
  partidas.push({ clave: 'excavacion', concepto: 'Excavación', cantidad: r.excavacionPorM, unidad: 'm³' });
  return { origen, nombre, cumple: r.cumple, condiciones: { caudal: Q, pendiente: pendienteDesdeMm(S, '‰') }, partidas };
}

function disenoCostos(datos) {
  const entrada = entradaMotor(datos);
  const r = calcularCanal(entrada);
  return r.ok ? { ok: true, errores: [], resultado: alternativaCanal(entrada, r) } : { ...r, resultado: null };
}

module.exports = { ...conTransferencia(config, (_, { condiciones, cumple, partidas }) =>
  ({ condiciones, cumple, partidas }), numero), alternativaCanal, disenoCostos };
