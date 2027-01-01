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

function filasTraccion(u) {
  return [
    ['Barras de la unión', num(u.barras, 0), u.barras ? 'Ø' + u.diametro + ' mm' : ''],
    ['Arreglo por cara', u.barras ? u.nx + ' en X y ' + u.ny + ' en Y' : '—'],
    ['Aprovechamiento de la unión', num(u.uso)],
    ['Traslapo a tracción', num(u.traslapo, 0), 'mm'],
    ['Gancho en la zapata: ldh', num(u.ldh, 0), 'mm'],
    ['Disponible para el gancho', num(u.disponibleGancho), 'mm'],
  ];
}

function filasUnion(r, memoria = false) {
  const filas = [];
  for (const n of columnas(r)) {
    const p = r['pasadores' + n], col = n ? ' C' + n : '';
    if (r.unionMomento) {
      filas.push(['Pasadores mínimos a compresión', p.barras + ' Ø' + p.diametro, 'mm'],
        ['Longitud por barra de la unión', num(r.unionMomento.barras ? r.unionMomento.longitud : null, 1), 'mm']);
      continue;
    }
    filas.push(['Pasadores' + col, p.barras + ' Ø' + p.diametro, 'mm'],
      ['Longitud por pasador' + col, num(p.longitud, 1), 'mm'],
      ['Traslapo a compresión' + col, num(p.traslapo, 1), 'mm']);
  }
  if (r.conMomentos) {
    const { vu, phivc, cumple } = r.punzonamientoMomento;
    const tension = num(vu, 2, cumple ? undefined : phivc);
    if (memoria) {
      filas.push(['Punzonamiento con momento: vu', tension, 'MPa'],
        ['Punzonamiento con momento: φvc', num(phivc), 'MPa']);
      if (r.unionMomento) filas.push(...filasTraccion(r.unionMomento));
    } else filas.push(['Punzonamiento con momento', tension + (cumple ? ' ≤ ' : ' > ') + num(phivc), 'MPa']);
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
  if (r.conMomentos) {
    const { vu, phivc, cumple } = r.punzonamientoMomento;
    filas.push(control('Punzonamiento con momento · C.11.11.7.2', vu, phivc, 'MPa', cumple, false, 2));
  }
  const u = r.unionMomento;
  if (u) filas.push(u.barras ? control('Unión biaxial · criterio de proyecto', u.uso, 1, '', true, false, 2)
    : ['Unión biaxial · C.15.8.1.3', 'Sin arreglo', 'Uso ≤ 1', 'No cumple'],
    control('Gancho de la unión · C.12.5', u.disponibleGancho, u.ldh, 'mm', u.disponibleGancho >= u.ldh, true, 2));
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
  if (r.conMomentos) pasosPerimetro(filas, r, mat);
  if (r.unionMomento) pasosTraccion(filas, r, mat, d);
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

function pasosPerimetro(filas, r, mat) {
  const { ejes, bo, casos, phivc } = r.punzonamientoMomento;
  const cita = 'C.11.11.7.2', grupo = 'Punzonamiento con momento';
  const d = r.d, t = d / 1000, [x, y] = ejes;
  for (const [i, { a, b, gv, J }] of ejes.entries()) {
    const q = grupoPasos(filas, grupo + (i ? ' Y' : ' X'), { a, b, t });
    q('Inercia J', 'CR11.11.7.2', 'J = t·a^3/6 + a·t^3/6 + t·b·a²/2', J, 'm⁴');
    q('Fracción γv', 'C.13.5.3.2', 'γv = 1 − 1/(1 + 2/3·√(a/b))', gv);
  }
  for (const [i, caso] of casos.entries()) {
    const { nombre, P, Mx, My } = r.nucleo.casos[i];
    const { Vu, vu, fueraPilotes, puntos, fraccion, fuera } = caso;
    const g = grupo + ' · ' + nombre;
    const q = grupoPasos(filas, g, { ...mat, P, X: Math.abs(Mx), Y: Math.abs(My), a: x.a, b: y.a,
      V: Vu, M: caso.Mx, N: caso.My, gx: x.gv, gy: y.gv, Jx: x.J, Jy: y.J, bo, d });
    if (fueraPilotes) {
      for (const eje of ['', 'x', 'y']) {
        const suma = fueraPilotes.map((f, j) => '(' + f + ')' + (eje ? '·(' + puntos[j][eje] + ')' : '')).join(' + ');
        filas.push([g, eje ? 'Momento exterior ' + eje : 'Cortante exterior', 'C.15.5.4',
          eje ? 'M = |ΣF·' + eje + '|' : 'V = ΣF', eje ? '|' + suma + '|' : suma, eje ? caso['M' + eje] : Vu, eje ? 'kN·m' : 'kN']);
      }
    } else {
      const factor = termino => fuera ? '0' : fraccion ? '(1 − ' + termino + ')' : '1';
      q('Cortante V', cita, 'V = P·' + factor('a·b/(B·L)'), Vu, 'kN');
      q('Momento X', cita, 'Mx = X·' + factor('a^3·b/(B^3·L)'), caso.Mx, 'kN·m');
      q('Momento Y', cita, 'My = Y·' + factor('b^3·a/(L^3·B)'), caso.My, 'kN·m');
    }
    q('Tensión en la esquina', cita, 'vu = V·1000/(bo·d) + (gx·M·a/Jx + gy·N·b/Jy)/2000', vu, 'MPa');
  }
  grupoPasos(filas, grupo, { bo, d, Vc: (r.punzonamientoColumna ?? r.punzonamiento).phiVc })(
    'Resistencia', cita, 'φvc = Vc·1000/(bo·d)', phivc, 'MPa');
}

function pasosTraccion(filas, r, mat, d) {
  const u = r.unionMomento, dp = u.diametro, { nx, ny, d0 } = u;
  const q = grupoPasos(filas, 'Unión a tracción', { ...mat, ...u, dp, rc: u.recubrimiento, es: u.estribo,
    T: r.pasadores.traslapo, cx: d.cx * 1000, cy: d.cy * 1000, N: u.barras, Lc: u.ld, radio: doblez(dp).radio });
  q('Eje de barra', 'C.7.6.3', 'd0 = rc + es + dp/2', d0, 'mm');
  q('Paso mínimo con empalme', 'C.7.6.3 y C.7.6.4', 's = 2·dp + máx(40; 1.5·dp)', u.paso, 'mm');
  q('Máximo por cara X', 'C.7.6.3', 'Nx = 1 + ⌊(cx − 2·d0)/paso⌋', u.mx, '',
    red => 1 + Math.floor((red(d.cx * 1000) - 2 * red(d0)) / red(u.paso)));
  q('Máximo por cara Y', 'C.7.6.3', 'Ny = 1 + ⌊(cy − 2·d0)/paso⌋', u.my, '',
    red => 1 + Math.floor((red(d.cy * 1000) - 2 * red(d0)) / red(u.paso)));
  q('Recubrimiento lateral', gancho, 'Cl = mín(B·1000 − cx; L·1000 − cy)/2 + rc + es', u.lateral, 'mm');
  q('Desarrollo en columna', recta, 'ld = fy·dp/(K·mín(√fcc; 8.3))', u.ld, 'mm');
  q('Traslapo clase B', 'C.12.17.2 y C.12.15.1', 'Lt = máx(300; 1.3·Lc; T)', u.traslapo, 'mm');
  q('Gancho sin reducción por cuantía', gancho, 'ldh = máx(150; 8·dp; 0.24·fy·dp·k/R)', u.ldh, 'mm');
  q('Disponible para gancho', gancho, 'H = h·1000 − emp − rec − 2·db', u.disponibleGancho, 'mm');
  if (!u.barras) return;
  q('Barras en el perímetro', nucleo, 'N = 2·(nx + ny) − 4', u.barras);
  q('Acero de unión', minimo, 'As = N·π·dp²/4', u.As, 'mm²');
  q('Cuantía máxima 4 %', 'C.10.9.1', 'ρ = 100·As/(cx·cy)', 100 * u.As / r.aplastamiento.A1, '%');
  q('Separación X', 'C.7.6.3', 'sx = (cx − 2·d0)/(nx − 1)', (d.cx * 1000 - 2 * d0) / (nx - 1), 'mm');
  q('Separación Y', 'C.7.6.3', 'sy = (cy − 2·d0)/(ny − 1)', (d.cy * 1000 - 2 * d0) / (ny - 1), 'mm');
  q('Largo con traslapo', giro, 'L = disponible + traslapo + π·radio/2 + 12·dp', u.longitud, 'mm');
  q('Tope axial', 'C.10.3.6', 'Pmax = 0.75·0.65·(0.85·fcc·(cx·cy − As) + fy·As)/1000', u.verificaciones[0].x.tope, 'kN');
  for (const v of u.verificaciones) {
    for (const eje of ['x', 'y']) pasosCapacidad(filas, mat, u, v, eje);
    grupoPasos(filas, 'Unión · ' + v.combinacion, { ...v, Rx: v.phiMnx, Ry: v.phiMny })(
      'Aprovechamiento biaxial', 'Criterio de proyecto', 'U = Mux/Rx + Muy/Ry', v.uso);
  }
}

// Desglose de las capas del punto ya resuelto por crearSeccion, para reproducir la cuenta.
function pasosCapacidad(filas, { fcc, fy }, u, v, eje) {
  const { c, beta1, h, et, phi, Mn, phiMn, phiPn } = v[eje];
  const b = v[eje === 'x' ? 'y' : 'x'].h, n = u['n' + eje];
  const extremas = eje === 'x' ? u.ny : u.nx;
  const g = v.combinacion + ' · Flexión ' + eje.toUpperCase() + ' · Pu = ' + num(v.Pu) + ' kN';
  const a = Math.min(beta1 * c, h), C = 0.85 * fcc * a * b / 1000;
  const datos = { c, h, b, a, fcc, fy, C, beta: beta1, dt: h - u.d0, et, ey: fy / 200000, fi: phi, Mn };
  const q = grupoPasos(filas, g, datos), norma = 'C.10.2';
  q('Eje neutro por bisección', norma, 'c = 0.003·dt/(0.003 + et)', c, 'mm');
  q('Bloque comprimido', norma, 'a = mín(beta·c; h)', a, 'mm');
  q('Fuerza del hormigón', norma, 'C = 0.85·fcc·a·b/1000', C, 'kN');
  const momentos = [q('Momento del hormigón', norma, 'Mc = C·(h − a)/2000', C * (h - a) / 2000, 'kN·m')];
  const fuerzas = [C];
  for (let i = 0; i < n; i++) {
    const y = u.d0 + i * (h - 2 * u.d0) / (n - 1);
    const m = i === 0 || i === n - 1 ? extremas : 2;
    const fs = Math.min(fy, Math.max(-fy, 600 * (c - y) / c));
    const F = fs * m * Math.PI * u.diametro ** 2 / 4000;
    const capa = grupoPasos(filas, g, { ...datos, y, m, fs, F, dp: u.diametro });
    const nombre = 'Capa ' + (i + 1) + ' · ';
    capa(nombre + 'tensión', norma, 'fs = mín(fy; máx(−fy; 600·(c − y)/c))', fs, 'MPa');
    fuerzas.push(capa(nombre + 'fuerza', norma, 'F = fs·m·π·dp²/4000', F, 'kN'));
    momentos.push(capa(nombre + 'momento', norma, 'M = F·(h/2 − y)/1000', F * (h / 2 - y) / 1000, 'kN·m'));
  }
  q('Deformación extrema', norma, 'et = 0.003·(dt − c)/c', et);
  q('Deformación de fluencia', 'C.9.3.2', 'ey = fy/200000', fy / 200000);
  q('Reducción de resistencia', 'C.9.3.2', 'φ = mín(0.90; máx(0.65; 0.65 + 0.25·(et − ey)/(0.005 − ey)))', phi);
  const suma = valores => valores.map(x => '(' + x + ')').join(' + ');
  filas.push([g, 'Equilibrio axial', norma, 'φPn = φ·(C + ΣF)', phi + '·(' + suma(fuerzas) + ')', phiPn, 'kN'],
    [g, 'Momento nominal', norma, 'Mn = Mc + ΣM', suma(momentos), Mn, 'kN·m']);
  q('Resistencia de diseño', 'C.9.3.2', 'φMn = fi·Mn', phiMn, 'kN·m');
}

module.exports = { filasTraccion, pasosAnclajes, pasosDesarrolloPasador, filasUnion, controlesUnion, pasosUnion };
