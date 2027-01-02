const { revisarCuantias } = require('../draw/cuantiasZapata');
const { traccionUnion } = require('../calc/union');
const { valoresNumericos } = require('../../../frava-agua/src/ui/datosPoblacion');
const { calcularZapata } = require('../calc/zapata');
const { dimensionarZapata } = require('../calc/dimensionar');

const { calcularCombinada } = require('../calc/combinada');
const { calcularCabezal } = require('../calc/cabezal');

const { calcularMedianera, predeterminados } = require('../calc/medianera');
const baseMedianera = { ...predeterminados, B1: 1.6, L1: 3, h1: .5, a1: .2, c1x: .4, c1y: .4,
  B2: 2.6, L2: 2.6, h2: .6, c2x: .5, c2y: .5, s: 5, bv: .5, hv: .9, PD1: 500, PL1: 250,
  PD2: 800, PL2: 450, qadm: 230, Df: 1.5, fc: 25 };
const { calcularCorrida, valoresCorrida } = require('../calc/corrida');
const baseCorrida = { ...valoresCorrida, B: 1.2, h: .45, t: .2, L: 15, PD: 120, PL: 40,
  MD: 2, ML: 1, qadm: 180, Df: 1.2, diametro: 12, diametroPasador: 12 };
const motores = { corrida: calcularCorrida, medianera: calcularMedianera, verificar: calcularZapata, dimensionar: dimensionarZapata, combinada: calcularCombinada, cabezal: calcularCabezal };
const comunes = {
  cx: 0.4, cy: 0.4, PD: 350, PL: 200, MxD: 0, MxL: 0, MyD: 0, MyL: 0,
  fc: 25, fy: 420, gammaHormigon: 24, recubrimiento: 75, diametro: 16, diametroPasador: 16,
  qadm: 196, Df: 1.5, gammaSuelo: 18,
};
const inicial = {
  combinada: { L: 6, B: 2.4, h: 0.7, a1: 0.25, s: 4.5, c1x: 0.4, c1y: 0.4, c2x: 0.5, c2y: 0.5,
    PD1: 500, PL1: 300, PD2: 800, PL2: 500, qadm: 200, gammaSuelo: 18, gammaHormigon: 24,
    fc: 21, fy: 420, recubrimiento: 75, diametro: 20, diametroPasador: 16 },
  cabezal: { nx: 2, ny: 2, sx: 1.2, sy: 1.2, borde: 0.4, dp: 0.4, h: 0.9, cx: 0.5, cy: 0.5,
    empotramiento: 100, PD: 1200, PL: 700, MxD: 0, MxL: 0, MyD: 0, MyL: 0, Radm: 600,
    gammaHormigon: 24, fc: 25, fy: 420, recubrimiento: 75, diametro: 20, diametroPasador: 16 },
  verificar: { B: 2, L: 2, h: 0.5, ...comunes },
  dimensionar: { relacion: 1, hMin: 0.3, ...comunes },
};

const campos = {
  recubrimientoColumna: ['Recubrimiento de la columna', 'mm'],
  estriboColumna: ['Diámetro del estribo de la columna', 'mm'],
  vx: ['Voladizo X', 'm'], vy: ['Voladizo Y', 'm'], malla: ['Paso máximo de malla', 'm'],
  k: ['Balasto k para el ancho real de la losa', 'kN/m³'], sobrecarga: ['Sobrecarga uniforme', 'kPa'],
  recubrimientoSuperior: ['Recubrimiento superior', 'mm'], diametroSuperior: ['Diámetro superior', 'mm'],
  largoBarra: ['Barra comercial', 'm'],
  bv: ['Ancho de viga bv', 'm'], hv: ['Altura de viga hv', 'm'],
  recubrimientoViga: ['Recubrimiento de viga', 'mm'], diametroViga: ['Barras de viga', 'mm'],
  estribo: ['Diámetro del estribo', 'mm'], disipacion: ['Disipación NSR-10', ''],
  diametroPasador: ['Diámetro del pasador', 'mm'],
  a1: ['Del borde izquierdo al eje 1', 'm'], s: ['Distancia entre ejes', 'm'],
  nx: ['Pilotes en X'], ny: ['Pilotes en Y'], sx: ['Separación en X', 'm'], sy: ['Separación en Y', 'm'],
  borde: ['Del eje del pilote al borde', 'm'], dp: ['Diámetro del pilote', 'm'],
  empotramiento: ['Empotramiento del pilote', 'mm'], fcPilote: ['Resistencia del pilote f′c', 'MPa'],
  Radm: ['Capacidad admisible del pilote · del estudio geotécnico', 'kN'],
  B: ['Ancho B', 'm'], L: ['Largo L', 'm'], h: ['Altura h', 'm'],
  relacion: ['Relación L/B'], hMin: ['Altura inicial hMin', 'm'],
  cx: ['Lado de columna cx', 'm'], cy: ['Lado de columna cy', 'm'],
  PD: ['Carga muerta PD', 'kN'], PL: ['Carga viva PL', 'kN'],
  MxD: ['Momento muerto MxD', 'kN·m'], MxL: ['Momento vivo MxL', 'kN·m'],
  MyD: ['Momento muerto MyD', 'kN·m'], MyL: ['Momento vivo MyL', 'kN·m'],
  fc: ['Resistencia del hormigón f′c', 'MPa'], fcColumna: ['Resistencia de la columna f′c', 'MPa'],
  fy: ['Fluencia del acero fy', 'MPa'], gammaHormigon: ['Peso unitario del hormigón', 'kN/m³'],
  recubrimiento: ['Recubrimiento', 'mm'], diametro: ['Diámetro de barra', 'mm'],
  qadm: ['Presión admisible bruta qadm', 'kPa'], Df: ['Profundidad Df', 'm'],
  gammaSuelo: ['Peso unitario del suelo', 'kN/m³'],
};

for (const i of [1, 2]) {
  campos['B' + i] = ['Ancho perpendicular al lindero B' + i, 'm'];
  campos['L' + i] = ['Largo paralelo al lindero L' + i, 'm'];
  campos['h' + i] = ['Altura h' + i, 'm'];
  campos['c' + i + 'x'] = ['Lado en X de columna ' + i, 'm'];
  campos['c' + i + 'y'] = ['Lado en Y de columna ' + i, 'm'];
  campos['PD' + i] = ['Carga muerta PD' + i, 'kN'];
  campos['PL' + i] = ['Carga viva PL' + i, 'kN'];
  campos['franja' + i] = ['Ancho de franja ' + i + ' · hipótesis editable', 'm'];
}

const camposCorrida = { ...campos, t: ['Espesor del muro t', 'm'], muro: ['Material del muro'], tipo: ['Tipo de zapata'],
  PD: ['Carga muerta PD', 'kN/m'], PL: ['Carga viva PL', 'kN/m'], MD: ['Momento muerto MD', 'kN·m/m'],
  ML: ['Momento vivo ML', 'kN·m/m'], fcColumna: ['Resistencia del muro f′c', 'MPa'], largoBarra: ['Barra comercial', 'm'] };

function materialesCorrida({ tipo, muro }) {
  const armada = tipo === 'armada', pasadores = muro === 'hormigon';
  return ['fc', 'gammaHormigon', ...(pasadores ? ['fcColumna', 'diametroPasador'] : []),
    ...(armada || pasadores ? ['fy', 'recubrimiento'] : []), ...(armada ? ['diametro', 'largoBarra'] : [])];
}

// Los valores vinculados siguen al dato de referencia hasta que se editan.
function completar(d, tipo) {
  if (tipo === 'losaCimentacion') return require('../calc/losaCimentacion').completarLosa(d);
  if (tipo === 'corrida') {
    const datos = { ...valoresCorrida, Df: d.h, fcColumna: d.fc ?? valoresCorrida.fc, ...d };
    const visibles = materialesCorrida(datos);
    for (const k of materialesCorrida(baseCorrida)) if (!visibles.includes(k)) delete datos[k];
    return datos;
  }
  if (tipo === 'medianera') return { ...predeterminados, fcColumna: d.fc ?? predeterminados.fc, Df: d.hv, ...d };
  if (tipo === 'combinada') return { fcColumna: d.fc, Df: d.h, franja1: '', franja2: '', ...d };
  const datos = { fcColumna: d.fc, ...(tipo === 'cabezal' ? { fcPilote: d.fc } : {}), ...d };
  const cargas = valoresNumericos(d, ['PD', 'PL', 'MxD', 'MxL', 'MyD', 'MyL', 'cx', 'cy']);
  if (traccionUnion(cargas).traccion) return { recubrimientoColumna: 40, estriboColumna: 10, ...datos };
  delete datos.recubrimientoColumna;
  delete datos.estriboColumna;
  return datos;
}

function calcular(tipo, datos) {
  if (tipo === 'losaCimentacion') return revisarCuantias(require('./datosLosa').calcularEntradaLosa(datos));
  if (tipo === 'costos') return require('./configCostos').calcular(datos);
  const d = completar(datos, tipo);
  if (tipo === 'combinada') {
    for (const k of ['franja1', 'franja2']) if (!String(d[k] ?? '').trim()) delete d[k];
  }
  if (tipo === 'cabezal') {
    if (Number(d.nx) === 1) delete d.sx;
    if (Number(d.ny) === 1) delete d.sy;
  }
  const entrada = valoresNumericos(d, Object.keys(d));
  for (const k of Object.keys(entrada)) if (entrada[k] == null) entrada[k] = NaN;
  if (tipo === 'medianera') entrada.disipacion = d.disipacion;
  if (tipo === 'corrida') Object.assign(entrada, { muro: d.muro, tipo: d.tipo });
  const motor = motores[tipo];
  const salida = motor(entrada);
  if (!salida.ok && tipo === 'medianera') {
    salida.errores = salida.errores.map(e => e.replace('separar los estribos al menos 10 mm', 'separar los estribos al menos 1 cm'));
  }
  return revisarCuantias({ entrada, ...salida });
}

module.exports = { baseCorrida, materialesCorrida, camposCorrida, baseMedianera, campos, inicial, completar, calcular };
