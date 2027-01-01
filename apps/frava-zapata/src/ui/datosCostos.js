const { numero } = require('../../../frava-agua/src/calc/tablaPuntos');
const { conTransferencia } = require('../../../frava-canal/src/costos/datosCostos');
const { num } = require('../../../frava-canal/src/draw/numero');
const { tieneArmado, despieceZapata } = require('../draw/acerosZapata');
const { calcular } = require('./datos');
const config = require('./configCostos');

function transferir(origen, d, r) {
  const B = r.B ?? d.B, L = r.L ?? d.L, h = r.h ?? d.h;
  const cabezal = origen === 'cabezal';
  const medianera = origen === 'medianera';
  const condiciones = medianera || origen === 'combinada'
    ? { columnas: 2, PD: d.PD1 + d.PD2, PL: d.PL1 + d.PL2 }
    : { columnas: 1, PD: d.PD, PL: d.PL, Mx: d.MxD + d.MxL, My: d.MyD + d.MyL };
  const acero = tieneArmado(r) ? despieceZapata({ entrada: d, resultado: r }).total : null;
  let hormigon, encofrado, excavacion;
  if (medianera) {
    const { B1, L1, h1, B2, L2, h2, bv, hv, c2x, Df } = d;
    const lateral = hv * r.Lc + (hv - h1) * B1 + (hv - h2) * (B2 + c2x) / 2;
    hormigon = B1 * L1 * h1 + B2 * L2 * h2 + bv * lateral;
    encofrado = 2 * ((B1 + L1) * h1 + (B2 + L2) * h2 + lateral);
    excavacion = (B1 * L1 + B2 * L2 + bv * r.Lc) * Df;
  } else {
    hormigon = B * L * h;
    encofrado = 2 * (B + L) * h;
    excavacion = cabezal ? null : B * L * Math.max(d.Df ?? h, h);
  }
  const partidas = [
    { clave: 'hormigon', concepto: 'Hormigón f′c = ' + num(d.fc, 'dato') + ' MPa', cantidad: hormigon, unidad: 'm³' },
    { clave: 'acero', concepto: 'Acero de refuerzo fy = ' + num(d.fy, 'dato') + ' MPa', cantidad: acero, unidad: 'kg' },
    { clave: 'encofrado', concepto: 'Encofrado', cantidad: encofrado, unidad: 'm²' },
    { clave: 'excavacion', concepto: 'Excavación', cantidad: excavacion, unidad: 'm³' },
  ];
  if (cabezal) partidas.push({ clave: 'pilotes', cantidad: d.nx * d.ny, unidad: 'und',
    concepto: 'Pilotes Ø ' + num(d.dp, 'dato') + ' m', nota: 'El precio incluye el pilote completo con su longitud' });
  return { cumple: r.cumple, condiciones, partidas };
}

function disenoZapata({ origen, datos }) {
  if (!Object.hasOwn(config.origenes, origen)) return { ok: false, errores: ['Origen desconocido.'], resultado: null };
  const caso = calcular(origen, datos);
  if (!caso.ok) return caso;
  const alternativa = transferir(origen, caso.entrada, caso.resultado);
  return { ok: true, errores: [], resultado: { nombre: config.origenes[origen], origen, ...alternativa,
    aceroPlanilla: alternativa.partidas[1].cantidad } };
}

module.exports = { ...conTransferencia(config, transferir, numero), disenoZapata };
