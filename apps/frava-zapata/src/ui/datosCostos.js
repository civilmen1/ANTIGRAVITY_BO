const { numero } = require('../../../frava-agua/src/calc/tablaPuntos');
const { conTransferencia, esEjemplo } = require('../../../frava-canal/src/costos/datosCostos');
const { num } = require('../../../frava-canal/src/draw/numero');
const { tieneArmado, despieceZapata } = require('../draw/acerosZapata');
const { calcular } = require('./datos');
const config = require('./configCostos');

function transferir(origen, d, r) {
  const B = r.B ?? d.B, L = r.A ?? r.L ?? d.L, h = r.h ?? d.h;
  const cabezal = origen === 'cabezal';
  const medianera = origen === 'medianera';
  const condiciones = origen === 'losaCimentacion' ? { carga: r.carga, qadm: d.qadm, A: r.A, B }
    : origen === 'corrida' ? { PD: d.PD, PL: d.PL, M: d.MD + d.ML, L }
    : medianera || origen === 'combinada'
    ? { columnas: 2, PD: d.PD1 + d.PD2, PL: d.PL1 + d.PL2 }
    : { columnas: 1, PD: d.PD, PL: d.PL, Mx: d.MxD + d.MxL, My: d.MyD + d.MyL };
  const acero = r.sinAcero ? 0 : tieneArmado(r) ? despieceZapata({ entrada: d, resultado: r }).total : null;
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
    { clave: 'acero', concepto: r.sinAcero ? 'Sin acero' : 'Acero de refuerzo fy = ' + num(d.fy, 'dato') + ' MPa', cantidad: acero, unidad: 'kg' },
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

const costos = conTransferencia(config, transferir, numero);

// Conservar las dos soluciones del mismo origen para comparar armada y simple.
function llevarDiseno(datos, origen, entrada, r) {
  if (origen !== 'corrida') return costos.llevarDiseno(datos, origen, entrada, r);
  if (esEjemplo(datos)) datos = costos.vacio;
  const simple = Number(entrada.tipo === 'simple');
  const nombre = 'Zapata corrida ' + entrada.tipo;
  const alternativas = datos.alternativas.map(a => a.origen === origen && a.simple !== simple
    ? { ...a, origen: null } : a);
  const nuevo = costos.llevarDiseno({ ...datos, alternativas }, origen, entrada, r);
  if (!nuevo) return null;
  nuevo.alternativas = nuevo.alternativas.map((a, i) => {
    if (a.origen === origen) return { ...a, simple, nombre: datos.alternativas[i]?.simple != null ? a.nombre : nombre,
      aceroPlanilla: a.partidas[1].cantidad, partidas: a.partidas.filter(p => p.clave !== 'acero' || !r.sinAcero) };
    return datos.alternativas[i]?.origen === origen ? datos.alternativas[i] : a;
  });
  return nuevo;
}

module.exports = { ...costos, llevarDiseno, disenoZapata };
