const { configurarPorCantidad, conTransferencia } = require('../../../frava-canal/src/costos/datosCostos');
const { REVESTIMIENTOS } = require('../../../frava-canal/src/calc/canal');
const { valoresNumericos } = require('../../../frava-agua/src/ui/datosPoblacion');
const { numero } = require('../../../frava-agua/src/calc/tablaPuntos');
const { OBRAS } = require('./menu');

const baseCostos = 'por metro de obra';
const config = configurarPorCantidad({
  baseCostos, valoresNumericos,
  origenes: ['Alternativa 1', 'Alternativa 2'],
  nombreDiseno: a => a.nombre,
  tituloOrigen: origen => OBRAS.find(o => o.id === origen.split('-')[0])?.titulo,
  procedencia: () => 'Cantidades ' + baseCostos + '.',
  campos: { caudal: ['Caudal de diseño', 'm³/s'], pendiente: ['Pendiente', '%'],
    relleno: ['Relleno', 'm'], longitud: ['Longitud', 'm'] },
  recomendacion: 'Compara alternativas con el mismo caudal, pendiente, relleno y longitud.',
  alcance: 'Expresa también el mantenimiento y las intervenciones por metro de obra.',
  avisosExtra(alternativas) {
    const cajon = alternativas.some(a => a.origen.startsWith('cajon-'));
    const cunetas = alternativas.filter(a => a.origen.startsWith('cuneta-'));
    const avisos = [];
    if (cajon) avisos.push('Las cantidades del cajón son por metro y aproximadas. El acero no incluye ganchos, traslapes ni desperdicio. Faltan excavación, relleno, solado, cabezales, aletas y protección de la salida. Agrégalos como partidas si cambian entre alternativas.');
    if (cunetas.length) avisos.push('La cuneta se mide hasta la profundidad disponible en los dos taludes, también el del lado de la calzada. La excavación no incluye el espesor del revestimiento.');
    if (cunetas.some(a => Object.hasOwn(REVESTIMIENTOS, a.origen.split('-')[1])))
      avisos.push('Una cuneta cumple aquí si también respeta la velocidad admisible de su revestimiento.');
    if (cajon && cunetas.length) avisos.push('Hay obras de distinto tipo. Compara cajón con cajón y cuneta con cuneta.');
    return avisos;
  },
});

function aceroCajon(elementos, Bc, Ht, n) {
  const largos = { losaSuperior: Bc, losaInferior: Bc, muroExterior: 2 * Ht, muroInterior: (n - 1) * Ht };
  let volumen = 0;
  for (const [grupo, { caras, AsTemp }] of Object.entries(elementos)) {
    if (!caras.interior.barra || !caras.exterior.barra) return null;
    volumen += largos[grupo] * (caras.interior.As + caras.exterior.As + 2 * AsTemp);
  }
  return volumen * 7850e-6; // mm² × m a kg
}

function alternativaVial({ tipo, agua, datos, hidraulica, estructura, resistencia }) {
  const caudal = agua.Qd;
  if (tipo === 'cuneta') {
    const { revestimiento, z1, z2, h, SL } = datos;
    const material = REVESTIMIENTOS[revestimiento];
    const n = datos.n ?? material.n;
    const partidas = [];
    if (revestimiento !== 'tierra') partidas.push({ clave: 'revestimiento',
      concepto: material ? 'Revestimiento: ' + material.nombre : 'Revestimiento',
      cantidad: h * (Math.hypot(1, z1) + Math.hypot(1, z2)), unidad: 'm²' });
    partidas.push({ clave: 'excavacion', concepto: 'Excavación', cantidad: h ** 2 * (z1 + z2) / 2, unidad: 'm³' });
    return {
      origen: [tipo, revestimiento, n, z1, z2, h].join('-'),
      nombre: `Cuneta · ${material?.nombre ?? 'n ' + n} · z ${z1} / ${z2} · h ${h} m`,
      cumple: agua.cumple && (!material || agua.V <= material.vMax),
      condiciones: { caudal, pendiente: SL * 100 }, partidas,
    };
  }
  const { celdas: n, luz, altura, espesorLosaSuperior: ts, espesorLosaInferior: ti,
    espesorMuro, fc, fy, relleno } = estructura;
  const { Bc } = resistencia.cargas;
  const Ht = altura + ts + ti;
  return {
    origen: [tipo, n, luz, altura, ts, ti, espesorMuro, fc, fy, hidraulica.entrada].join('-'),
    nombre: `Cajón ${n} ${n === 1 ? 'celda' : 'celdas'} · ${luz} × ${altura} m`,
    cumple: agua.cumple && resistencia.cumple,
    condiciones: { caudal, pendiente: hidraulica.S * 100, relleno, longitud: hidraulica.L },
    partidas: [
      { clave: 'hormigon', concepto: `Hormigón f′c = ${fc} MPa`, cantidad: Bc * Ht - n * luz * altura, unidad: 'm³' },
      { clave: 'acero', concepto: `Acero de refuerzo fy = ${fy} MPa`, cantidad: aceroCajon(resistencia.elementos, Bc, Ht, n), unidad: 'kg' },
      { clave: 'encofrado', concepto: 'Encofrado', cantidad: n * (luz + 2 * altura) + 2 * Ht, unidad: 'm²' },
    ],
  };
}

module.exports = { ...conTransferencia(config, (_, { condiciones, cumple, partidas }) =>
  ({ condiciones, cumple, partidas }), numero), alternativaVial };
