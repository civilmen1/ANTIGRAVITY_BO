const { enCm } = require('../../../frava-canal/src/draw/numero');
const { filasCuantia } = require('./cuantiasZapata');
const { control, num } = require('../../../frava-canal/src/draw/controlDocumento');
const { grupoPasos } = require('../../../frava-muro/src/draw/desarrolloArmado');
const { desarrolloBase } = require('../../../frava-viga/src/calc/detalle');
const { materiales, raizFc, COMBINACIONES } = require('../calc/armado');
const { doblez } = require('../calc/union');
const { camposCorrida, completar } = require('../ui/datos');
const { documentoZapata, filasArmado, comprobarArmado, minimo } = require('./documentoZapata');
const { desarrollo, pasosCorte, pasosFlexion } = require('./desarrolloArmado');
const { pasosAnclajes, pasosDesarrolloPasador } = require('./memoriaUnion');

function resumenCorrida(d, r) {
  const { cortante: c, flexion: f, secundario: s, empalme: e, anclaje: a, pasadores: p, aplastamiento: ap } = r;
  const filas = [
    ['Peso propio y relleno', num(r.W), 'kN/m'], ['Carga de servicio', num(r.Ptotal), 'kN/m'],
    ['Excentricidad', num(r.e), 'm'], ['Presión máxima', num(r.qmax), 'kPa'], ['Presión mínima', num(r.qmin), 'kPa'],
    ['Presión de diseño · ' + r.combinacion, num(r.qu), 'kPa'], ['Axial mayorado', num(r.Pu), 'kN/m'],
    ['Vuelo', num(r.vuelo), 'm'], ['Brazo de flexión', num(r.brazo), 'm'], ['Canto de cálculo', num(r.d), 'mm'],
    ['Momento por metro', num(r.momento), 'kN·m/m'], ['Cortante por metro', num(c.Vu), 'kN/m'],
    ['Resistencia a cortante', num(c.phiVc), 'kN/m'], ['Aplastamiento de zapata', num(ap.phiPnbZapata), 'kN/m'],
  ];
  const verificaciones = [
    control('Presión máxima · C.15.2.2', r.qmax, d.qadm, 'kPa', r.cumplePresion),
    control('Contacto total · Proyecto', r.e, d.B / 6, 'm', r.contactoTotal),
    control(s ? 'Altura sobre acero · C.15.7' : 'Espesor · C.22.7.4', s ? r.dy : d.h * 1000, s ? 150 : 200, 'mm', r.cumpleAltura, true),
    control(s ? 'Cortante · C.15.5.2' : 'Cortante · C.22-9', c.Vu, c.phiVc, 'kN/m', c.cumple),
    control('Aplastamiento · C.15.8.1.1', r.Pu, ap.resistencia, 'kN/m', ap.cumple),
  ];
  if (s) {
    filas.push(...filasArmado('Transversal del tramo', f), ['Anclaje', a.tipo ?? 'Insuficiente'],
      ['Longitudinales', s.barras + ' Ø' + d.diametro, 'mm'], ['Separación longitudinal', enCm(s.separacion), 'cm'],
      ['Empalmes por línea', e.cantidad], ['Longitud de empalme', num(e.longitud), 'mm'],
      ['Largo por línea con empalmes', num(e.largo), 'm']);
    verificaciones.push(...comprobarArmado([], [['Flexión transversal', f]]));
    if (a.ld != null) {
      verificaciones.push(control('Anclaje · C.15.6', a.disponible, a.tipo === 'recta' ? a.ld : a.ldh,
        'mm', a.tipo === 'recta' || a.disponible >= a.ldh, true));
      if (a.tipo !== 'recta') verificaciones.push(control('Doblez · C.7.1.2', a.libre, a.alto, 'mm', a.libre >= a.alto, true));
    }
  } else verificaciones.push(control('Flexión · C.22-2', f.Mu, f.phiMn, 'kN·m/m', f.cumple));
  if (p) {
    filas.push(['Aplastamiento del muro', num(ap.phiPnbColumna), 'kN/m'], ['Pasadores', p.barras + ' Ø' + p.diametro, 'mm'],
      ['Capas', p.capas], ['Separación por capa', enCm(p.separacion), 'cm'], ['Largo por pasador', num(p.longitud), 'mm']);
    verificaciones.push(control('Desarrollo · C.12.3', p.disponible, p.ldc, 'mm', p.cumple, true));
  }
  verificaciones.push(...filasCuantia(d, r));
  return { filas, verificaciones };
}

function memoriaCorridaHtml(entrada, r, meta) {
  const d = completar(entrada, 'corrida');
  const { B, h, L, fc, fy, fcColumna, largoBarra } = d;
  const { secundario: s, pasadores: p, empalme: e, aplastamiento: ap, cortante: c } = r;
  const { filas, verificaciones } = resumenCorrida(d, r);
  const metodo = [
    'C.15.2.2. Presión bruta en una franja de un metro con peso propio y relleno. qadm procede del estudio geotécnico.',
    'C.9.2.1. Envolventes independientes de axial y presión neta para 1.4D y 1.2D + 1.6L.',
    'C.15.4.2. Flexión ' + (p ? 'en la cara del muro de hormigón.' : 'a mitad de distancia entre eje y cara de la albañilería.'),
    ...(s ? ['C.15.5.2. Cortante a d de la cara. C.15.4.3. Reparto uniforme en todo el tramo.', minimo,
      'C.12.15.1. Empalme clase B con longitud de desarrollo sin mínimo. Se descuentan los recubrimientos extremos.']
      : ['C.22.7.4 y C.22.4.7. Espesor mínimo 200 mm. Se descuentan 50 mm por vaciado contra suelo para flexión (C.22-2) y cortante (C.22-9).']),
    ...(p ? ['C.15.8.2.2 y C.14.3.2. Pasadores en dos capas si t supera 250 mm. Separación máxima de 3t y 45 cm.'] : []),
  ];
  const pasos = [], mat = { ...materiales(d), h, R: raizFc(fc) };
  const datos = { ...d, ...mat, ...r, P: r.Ptotal, a: r.vuelo, v: r.brazo, gc: d.gammaHormigon, gs: d.gammaSuelo };
  const paso = grupoPasos(pasos, 'Servicio por metro', datos);
  paso('Peso propio y suelo', 'C.15.2.2', 'W = gc·B·h + gs·(B − t)·(Df − h)', r.W, 'kN/m');
  paso('Carga total', 'C.15.2.2', 'P = PD + PL + W', r.Ptotal, 'kN/m');
  paso('Excentricidad', 'Equilibrio', 'e = |MD + ML|/P', r.e, 'm');
  paso('Núcleo central', 'Proyecto', 'em = B/6', B / 6, 'm');
  paso('Presión máxima', 'C.15.2.2', r.contactoTotal ? 'qmax = P/B·(1 + 6·e/B)' : 'qmax = 2·P/(3·(B/2 − e))', r.qmax, 'kPa');
  paso('Presión mínima', 'C.15.2.2', r.contactoTotal ? 'qmin = P/B·(1 − 6·e/B)' : 'qmin = 0·P', r.qmin, 'kPa');
  for (const [i, { nombre, P, Mx, indice }] of r.nucleo.casos.entries()) {
    const [, fd, fl] = COMBINACIONES[i];
    const q = grupoPasos(pasos, nombre + ' por metro', { ...datos, P, M: Mx, fd, fl });
    q('Axial', 'C.9.2.1', 'P = fd·PD + fl·PL', P, 'kN/m');
    q('Momento', 'C.9.2.1', 'M = fd·MD + fl·ML', Mx, 'kN·m/m');
    q('Unión · límite 1/6', 'C.15.8.1.3', 'i = |M|/(P·t)', indice);
    if (nombre === r.combinacion) q('Presión neta máxima', 'C.15.2.1', Math.abs(Mx) / P / B <= 1/6 + 1e-12
      ? 'qu = (P + 6·|M|/B)/B' : 'qu = 2·P/(3·(B/2 − |M|/P))', r.qu, 'kPa');
  }
  const q = grupoPasos(pasos, 'Sección por metro', { ...datos, P1: r.nucleo.casos[0].P, P2: r.nucleo.casos[1].P });
  q('Axial máximo', 'C.9.2.1', 'Pu = máx(P1; P2)', r.Pu, 'kN/m');
  q('Raíz limitada', 'C.11.1.2', 'R = mín(√fc; 8.3)', mat.R, '√MPa');
  q('Vuelo', 'Geometría', 'a = (B − t)/2', r.vuelo, 'm');
  q('Brazo', 'C.15.4.2', p ? 'v = (B − t)/2' : 'v = a + t/4', r.brazo, 'm');
  q('Momento por metro', 'C.15.4.2', 'm = qu·v²/2', r.momento, 'kN·m/m');
  q('Canto efectivo', s ? 'C.15.7' : 'C.22.4.7', s ? 'd = h·1000 − rec − db/2' : 'd = h·1000 − 50', r.d, 'mm');
  q('Cortante', s ? 'C.15.5.2' : 'C.22.7.6.2', 'Vu = qu·máx(0; a − d/1000)', c.Vu, 'kN/m');
  if (s) {
    pasosCorte(pasos, 'Sección por metro', c, 1, r.d, fc, { limite: true, unidad: 'kN/m' });
    q('Canto longitudinal', 'C.15.7', 'dy = h·1000 − rec − 1.5·db', r.dy, 'mm');
    q('Momento del tramo', 'C.15.4.2', 'Mu = momento·L', r.flexion.Mu, 'kN·m');
    pasosFlexion(pasos, 'Transversal del tramo', r.flexion, L, r.d, h, mat);
    pasosFlexion(pasos, 'Longitudinal del tramo', s, B, r.dy, h, mat);
    pasosAnclajes(pasos, r, mat, d);
    const { K, l0 } = desarrolloBase(d);
    const emp = grupoPasos(pasos, 'Longitudinales', { ...datos, K, l0, util: L * 1000 - 2 * mat.rec,
      barra: largoBarra * 1000, le: e.longitud, n: e.cantidad });
    emp('Desarrollo base', 'C.12.2.2', 'l0 = fy·db/(K·R)', l0, 'mm');
    emp('Empalme clase B', 'C.12.15.1', 'le = máx(300; 1.3·l0)', e.longitud, 'mm');
    emp('Empalmes por línea', 'Despiece', 'n = máx(0; ⌈(util − barra)/(barra − le)⌉)', e.cantidad);
    emp('Largo por línea', 'Despiece', 'l = (util + n·le)/1000', e.largo, 'm');
  } else {
    q('Espesor', 'C.22.7.4', 'H = h·1000', h * 1000, 'mm');
    q('Resistencia a cortante', 'C.22-9', 'φVc = 0.60·0.11·R·d', c.phiVc, 'kN/m');
    q('Resistencia a flexión', 'C.22-2', 'φMn = 0.60·0.42·R·d²/6000', r.flexion.phiMn, 'kN·m/m');
  }
  const union = grupoPasos(pasos, 'Aplastamiento por metro', { ...datos, A1: ap.A1, fcc: fcColumna, Pz: ap.phiPnbZapata, Pc: ap.phiPnbColumna });
  union('Área cargada', 'C.10.14.1', 'A1 = t·10^6', ap.A1, 'mm²');
  union('Zapata', 'C.15.8.1.1', 'Pz = ' + (s ? '0.65' : '0.60') + '·0.85·fc·A1/1000', ap.phiPnbZapata, 'kN/m');
  if (p) {
    union('Muro', 'C.15.8.1.1', 'Pc = 0.65·0.85·fcc·A1/1000', ap.phiPnbColumna, 'kN/m');
    union('Resistencia', 'C.15.8.1.1', 'Pr = mín(Pz; Pc)', ap.resistencia, 'kN/m');
    const dp = p.diametro, { exterior, radio } = doblez(dp);
    const pas = grupoPasos(pasos, 'Pasadores del tramo', { ...datos, dp, D: exterior, radio, emp: 0,
      db: s ? mat.db : 0, N: p.barras, disp: p.disponible, tras: p.traslapo, rho: p.rho, capas: p.capas,
      Amin: p.AsMin, u: L * 1000 - 2 * mat.rec - dp });
    pas('Acero mínimo', 'C.14.3.2', 'Amin = rho·t·L·10^6', p.AsMin, 'mm²');
    pas('Número de pasadores', 'C.14.3.5', 'N = máx(4; capas·máx(2; ⌈4·Amin/(capas·π·dp²)⌉; ⌈u/mín(3000·t; 450)⌉ + 1))', p.barras);
    pas('Separación por capa', 'C.14.3.5', 's = u/(N/capas − 1)', p.separacion, 'mm→cm');
    pasosDesarrolloPasador(pas, p, fy, fcColumna, exterior, radio);
  }
  const entradas = Object.entries(d).map(([k, v]) => {
    const [nombre, unidad = ''] = camposCorrida[k];
    return [nombre, k === 'muro' ? p ? 'Hormigón' : 'Albañilería' : v, unidad,
      ['qadm', 'Df', 'gammaSuelo'].includes(k) ? 'Estudio geotécnico' : 'Proyecto'];
  });
  return documentoZapata(d, r, meta, metodo, filas, verificaciones, 'corrida', '', { filas: entradas }, desarrollo(pasos, d, r));
}

module.exports = { resumenCorrida, memoriaCorridaHtml };
