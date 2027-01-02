const { conTransferencia } = require('../../../frava-canal/src/costos/datosCostos');
const { num } = require('../../../frava-canal/src/draw/numero');
const { numero } = require('../../../frava-agua/src/calc/tablaPuntos');
const { valoresNumericos } = require('../../../frava-agua/src/ui/datosPoblacion');
const { positivo } = require('../../../frava-agua/src/calc/tanque');
const { areaCircular } = require('../calc/circular');
const { veredictoColumna, errorObra, planillaAceros } = require('../draw/acerosColumna');
const { errorAxial, esAxial, piezasAxiales, planillaMateriales } = require('../draw/materialesAxial');
const { calcular } = require('./datos');
const config = require('./configCostos');

function origenColumna(tipo, d) {
  if (tipo === 'verificar') return 'hormigon-' + (d.seccion ?? 'rectangular');
  return tipo === 'madera' ? tipo : d.forma;
}

function transferir(origen, caso, r) {
  const { datos: d, altura, separacionEstribos, tipo } = caso;
  const condiciones = { altura, Mux: 0, Muy: 0, Vux: 0, Vuy: 0 };
  if (origen === 'madera') {
    return { condiciones, cumple: r.cumple, partidas: [
      { clave: 'madera', concepto: 'Madera del grupo ' + d.grupo, cantidad: r.area * altura / 1e6, unidad: 'm³' },
    ] };
  }
  condiciones.Pu = d.Pu;
  if (tipo === 'acero-armada') {
    const cantidad = errorAxial(altura, r) ? null : planillaMateriales(caso, piezasAxiales(caso, r)).total;
    return { condiciones, cumple: r.cumple, partidas: [
      { clave: 'estructural', concepto: 'Acero estructural Fy = ' + num(d.Fy, 'dato') + ' MPa', cantidad, unidad: 'kg' },
    ] };
  }
  for (const k of ['Mux', 'Muy', 'Vux', 'Vuy']) condiciones[k] = Math.abs(d[k] ?? 0);
  const circular = d.seccion === 'circular';
  const area = circular ? areaCircular(d.D) : d.b * d.h;
  const perimetro = circular ? Math.PI * d.D : 2 * (d.b + d.h);
  const acero = errorObra(caso) ? null : planillaAceros(caso).total;
  const { cumple } = veredictoColumna(d, r, separacionEstribos);
  return { condiciones, cumple, partidas: [
    { clave: 'hormigon', concepto: 'Hormigón f′c = ' + num(d.fc, 'dato') + ' MPa', cantidad: area * altura / 1e6, unidad: 'm³' },
    { clave: 'refuerzo', concepto: 'Acero de refuerzo fy = ' + num(d.fy, 'dato') + ' MPa', cantidad: acero, unidad: 'kg' },
    { clave: 'encofrado', concepto: 'Encofrado', cantidad: perimetro * altura / 1000, unidad: 'm²' },
  ] };
}

function disenoColumna({ tipo, datos, ...obra }) {
  const medidas = valoresNumericos(obra, ['altura', 'separacionEstribos']);
  if (!positivo(medidas.altura) || !(tipo === 'verificar' || esAxial(tipo)))
    return { ok: false, errores: ['Revisa el tipo de columna y la altura de la obra.'], resultado: null };
  const { ok, entrada, resultado, errores } = calcular(tipo, datos);
  if (!ok) return { ok, errores, resultado };
  const origen = origenColumna(tipo, entrada);
  const alternativa = transferir(origen, { tipo, datos: entrada, resultado, ...medidas }, resultado);
  return { ok, errores: [], resultado: { origen, nombre: config.origenes[origen], ...alternativa } };
}

module.exports = { ...conTransferencia(config, transferir, numero), disenoColumna, origenColumna };
