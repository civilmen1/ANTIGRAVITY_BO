const { grupoPasos } = require('../../../frava-muro/src/draw/desarrolloArmado');
const { control, deDetalle, num } = require('../../../frava-canal/src/draw/controlDocumento');
const { materiales, raizFc } = require('../calc/armado');
const { anclajes, doblez } = require('../calc/union');

const columnas = r => r.pasadores1 ? [1, 2] : [''];
const apoyo = 'C.10.14.1, p. 174';
const minimo = 'C.15.8.2.1, p. 304';
const compresion = 'C.12.3, p. 233';
const recta = 'C.12.2.2, p. 230';
const gancho = 'C.12.5, pp. 234–235';
const giro = 'C.7.1.2 y tabla C.7.2, pp. 103–104';
const nucleo = 'C.15.8.1.3, p. 304';

function filasUnion(r) {
  const filas = [];
  for (const n of columnas(r)) {
    const p = r['pasadores' + n], col = n ? ' C' + n : '';
    filas.push(['Pasadores' + col, p.barras + ' Ø' + p.diametro, 'mm'],
      ['Longitud por pasador' + col, num(p.longitud, 1), 'mm'],
      ['Traslapo a compresión' + col, num(p.traslapo, 1), 'mm']);
  }
  return filas.concat(anclajes(r).map(([nombre, a]) => [nombre, a.tipo ?? 'No cabe']));
}

function controlesUnion(r) {
  const filas = [];
  for (const n of columnas(r)) {
    const a = r['aplastamiento' + n], p = r['pasadores' + n], col = n ? ' C' + n : '';
    filas.push(control('Aplastamiento' + col + ' · C.15.8.1.1, p. 303', r['Pu' + n],
      a.resistencia, 'kN', a.cumple, false, 1),
    deDetalle(control('Pasadores' + col + ' · ' + minimo, p.As, a.AsPasadores, 'mm²', p.As >= a.AsPasadores - 1e-6, true, 1)),
    deDetalle(control('Desarrollo a compresión' + col + ' · ' + compresion, p.disponible, p.ldc, 'mm', p.cumple, true, 1)));
  }
  if (r.nucleo) filas.push(deDetalle(control('Núcleo de la columna · ' + nucleo,
    r.nucleo.maximo, 1/6, '', r.traccionUnion ? 'Aviso' : 'Cumple', false, 5, '≤ 1/6')));
  for (const [nombre, a] of anclajes(r)) {
    if (a.tipo === 'sin acero') {
      filas.push(deDetalle(control(nombre + ' sin acero · ' + (r.pilotes ? 'C.22.7.3, p. 427' : 'C.22.5.1, p. 424'),
        a.Mu ?? 0, r.momentoSimple ?? 0, 'kN·m', true, false, 2)));
    } else if (a.ld == null) {
      filas.push([nombre + ' · C.15.6, p. 302', 'Sin armado', 'Requiere sección viable', 'No cumple']);
    } else {
      const esRecta = a.tipo === 'recta';
      filas.push(deDetalle(control(nombre + (esRecta ? ' recta · ' + recta : ' con gancho · ' + gancho),
        a.disponible, esRecta ? a.ld : a.ldh, 'mm', esRecta || a.disponible >= a.ldh, true, 1)));
      if (!esRecta) filas.push(deDetalle(control(nombre + ' doblez · ' + giro, a.libre, a.alto, 'mm', a.libre >= a.alto, true, 1)));
    }
  }
  return filas;
}

function pasosUnion(filas, d, r, { alturaParrilla, diametroApoyo } = {}) {
  const { fc, fy, rec, db } = materiales(d);
  const { B = d.B, L = d.L, h = d.h } = r;
  const fcc = d.fcColumna ?? fc, emp = r.pilotes ? d.empotramiento ?? 100 : 0;
  const mat = { fc, fy, rec, db, B, L, h, fcc, emp, R: raizFc(fc) };
  const paso = grupoPasos(filas, 'Unión con la columna', mat);
  paso('Raíz limitada', 'C.11.1.2 y C.12.1.2, pp. 177 y 229', 'R = mín(√fc; 8.3)', mat.R, '√MPa');
  if (r.pasadores1) {
    paso('Hormigón simple', 'C.22.4.7, C.22.5.1 y C.9.3.5, pp. 423–424 y 139',
      h >= .2 ? 'Ms = 0.60·0.42·R·B·(h − 0.05)²·1000/6' : 'Ms = 0·h', r.momentoSimple, 'kN·m');
  } else if (r.nucleo) {
    for (const { nombre, P, Mx, My, indice } of r.nucleo.casos) {
      grupoPasos(filas, 'Núcleo de la columna', { P, Mx, My, cx: d.cx, cy: d.cy })(
        nombre + ' · límite 1/6', nucleo, 'i = |Mx|/(P·cx) + |My|/(P·cy)', indice);
    }
  }
  for (const n of columnas(r)) {
    const a = r['aplastamiento' + n], p = r['pasadores' + n], dp = p.diametro;
    const { exterior, radio } = doblez(dp);
    const q = grupoPasos(filas, 'Unión' + (n ? ' con columna ' + n : ''), { ...mat, db: diametroApoyo ?? db, cx: d['c' + n + 'x'], cy: d['c' + n + 'y'],
      x: n === 2 ? d.a1 + d.s : d.a1, A1: a.A1, F: a.factor, Amin: a.AsPasadores, dp, N: p.barras,
      Pc: a.phiPnbColumna, Pz: a.phiPnbZapata, D: exterior, radio, disp: p.disponible, tras: p.traslapo });
    q('Área cargada', apoyo, 'A1 = cx·cy·10^6', a.A1, 'mm²');
    const planta = n ? '2·mín(x; L − x)/cx; B/cy' : 'B/cx; L/cy';
    q('Tronco de pendiente 1 a 2', 'A2, p. 26', 'F = máx(1; mín(2; 1 + 4·h/cx; 1 + 4·h/cy; ' + planta + '))', a.factor);
    q('Columna', apoyo, 'Pc = 0.65·0.85·fcc·A1/1000', a.phiPnbColumna, 'kN');
    q('Cimentación', apoyo, 'Pz = 0.65·0.85·fc·A1·F/1000', a.phiPnbZapata, 'kN');
    q('Resistencia al aplastamiento', 'C.15.8.1.1, p. 303', 'Pn = mín(Pc; Pz)', a.resistencia, 'kN');
    q('Área mínima', minimo, 'Amin = 0.005·A1', a.AsPasadores, 'mm²');
    q('Número de pasadores', minimo, 'N = máx(4; ⌈Amin/(π·dp²/4)⌉)', p.barras, '',
      red => Math.max(4, Math.ceil(red(a.AsPasadores) / (Math.PI * red(dp) ** 2 / 4))));
    pasosDesarrolloPasador(q, p, fy, fcc, exterior, radio);
  }
  pasosAnclajes(filas, r, mat, d, alturaParrilla);
}

function pasosDesarrolloPasador(q, p, fy, fcc, exterior, radio) {
  const dp = p.diametro;
  q('Área provista', minimo, 'Ap = N·π·dp²/4', p.As, 'mm²');
  q('Desarrollo sin reducción', compresion, 'ldc = máx(200; 0.24·fy·dp/R; 0.043·fy·dp)', p.ldc, 'mm');
  q('Doblez exterior', giro, 'D = ' + exterior / dp + '·dp', exterior, 'mm');
  q('Radio al eje', giro, 'radio = D − dp/2', radio, 'mm');
  q('Tramo recto disponible', 'C.12.1.1, p. 229', 'disp = h·1000 − emp − rec − 2·db − D', p.disponible, 'mm');
  q('Traslapo a compresión', 'C.12.16.1, p. 255', 'tras = máx(300; ' +
    (fy > 420 ? '(0.13·fy − 24)' : '0.071·fy') + '·dp' + (fcc < 21 ? '·4/3' : '') + ')', p.traslapo, 'mm');
  q('Longitud por pasador', giro, 'Lp = disp + tras + π·radio/2 + 12·dp', p.longitud, 'mm');
}

function pasosAnclajes(filas, r, mat, d, alturaParrilla) {
  const { h, db } = mat;
  for (const [nombre, a] of anclajes(r)) {
    const q = grupoPasos(filas, nombre, { ...mat, h: alturaParrilla ?? h, ...a, v: a.vuelo, M1: a.momentos?.[0], M2: a.momentos?.[1], di: r.dL });
    if (a.momentos) q('Envolvente en la cara', 'C.15.6.2, p. 302', 'Mu = máx(0; M1; M2)', a.Mu, 'kN·m');
    if (a.momentos) {
      const n = a.columna;
      const centro = n === 1 ? d.a1 : d.L - d.a1 - d.s;
      grupoPasos(filas, nombre, { centro, cx: d['c' + n + 'x'] })('Distancia al borde', 'C.15.6.2, p. 302',
        a.superior ? 'v = centro + cx/2' : 'v = centro − cx/2', a.vuelo, 'm');
    }
    q(r.brazo != null ? 'Disponible desde la sección crítica' : 'Disponible desde la cara', 'C.15.6.3, p. 302', 'La = v·1000 − rec', a.disponible, 'mm');
    if (a.ld == null || a.tipo === 'sin acero') continue;
    if (a.momentos) q('Acero requerido en la cara', 'C.15.4, p. 300',
      'AsReq = 2·Mu·10^6/(0.9·fy·(di + √(di² − 4·Mu·10^6/(0.9·1.7·fc·B·1000))))', a.AsReq, 'mm²');
    q('Desarrollo recto', recta + ' y C.12.2.4, p. 232', 'ld = máx(300; psi·fy·db/(K·R))', a.ld, 'mm');
    if (a.tipo === 'recta') continue;
    q('Acero colocado', gancho, 'Ap = barras·π·db²/4', a.colocado, 'mm²');
    q('Gancho de 90°', gancho, 'ldh = máx(150; 8·db; 0.24·fy·db·k·mín(1; AsReq/colocado)/R)', a.ldh, 'mm');
    q('Altura disponible', giro, 'H = h·1000 − rec − 50', a.libre, 'mm');
    q('Altura del gancho', giro, 'Hg = ' + a.alto / db + '·db', a.alto, 'mm');
  }
}

module.exports = { pasosAnclajes, pasosDesarrolloPasador, filasUnion, controlesUnion, pasosUnion };
