const { pasosCuantia } = require('./cuantiasColumna');
const { pasosSismo } = require('./sismoColumna');
const { separacionInicial } = require('./acerosColumna');
const { pasosCortante } = require('./cortanteColumna');
const { tablaVial } = require('../../../frava-vial/src/draw/documentoVial');
const { num } = require('../../../frava-canal/src/draw/controlDocumento');
const { desarrollo, grupoPasos } = require('../../../frava-muro/src/draw/desarrolloArmado');
const { bisecar } = require('../../../frava-agua/src/calc/colector');
const { crearSeccion, dimensionesColumna, ejeBarra } = require('../calc/seccion');
const { areaCircular, bloqueCircular } = require('../calc/circular');

function esbeltez(filas, d, r) {
  const { circular, h } = dimensionesColumna(d);
  const v = { ...d, ...r, h, M2: Math.abs(d.M2), δ: r.delta };
  const p = grupoPasos(filas, 'Esbeltez sin desplazamiento lateral', v);
  v.r = p('Radio de giro', 'C.10.10.1.2', circular ? 'r = 0.25·D' : 'r = 0.30·h', (circular ? 0.25 : 0.3) * h, 'mm');
  p('Esbeltez', 'C.10-7', 'λ = k·lu/r', r.esbeltez);
  p(r.esbelta ? 'Límite superado' : 'Columna corta · se omite la amplificación (δ = 1)', 'C.10-7',
    v.M2 ? 'λlim = mín(40; 34 − 12·M1/M2)' : 'λlim = mín(40; 34 − 12·1)', r.limite);
  if (!r.esbelta) return;
  p('Momento mínimo', 'C.10-17', 'Mmin = Pu·(15 + 0.03·h)/1000', r.M2min, 'kN·m');
  v.Mmin = r.M2min;
  if (v.M2 && !d.cargaTransversal) p('Curvatura', 'C.10-16', 'Cm = 0.6 + 0.4·M1/M2', r.Cm);
  v.Ec = p('Módulo del hormigón', 'C.8.5.1', 'Ec = 4700·√fc', 4700 * Math.sqrt(d.fc), 'MPa');
  v.Ig = p('Inercia bruta', 'Geometría', circular ? 'Ig = π·D^4/64/10^6' : 'Ig = b·h³/12/10^6',
    (circular ? Math.PI * h ** 4 / 64 : d.b * h ** 3 / 12) / 1e6, '10⁶ mm⁴');
  p('Rigidez efectiva', 'C.10-15', 'EI = 0.4·Ec·Ig/(1 + betaDns)/1000', r.EI, 'kN·m²');
  p('Carga crítica', 'C.10-13', 'Pc = π²·EI/(k·lu/1000)²', r.Pc, 'kN');
  p(d.cargaTransversal || !v.M2 ? 'Amplificación con Cm = 1' : 'Amplificación', 'C.10-12',
    'δ = máx(1; Cm/(1 − Pu/(0.75·Pc)))', r.delta);
  p('Momento amplificado', 'C.10-11', 'Mc = δ·máx(M2; Mmin)', r.Mc, 'kN·m');
  p('Uso de la amplificación', 'C.10.10.2.1', 'Uso = δ/1.4', r.delta / 1.4);
}

function transversal(filas, d, r) {
  const v = { ...d, ...dimensionesColumna(d), dl: d.diametroLongitudinal, dt: d.diametroTransversal,
    s: d.separacion, Dc: r.nucleo, ρmin: r.cuantiaMinima };
  const p = grupoPasos(filas, 'Refuerzo transversal', v);
  if (!r.nucleo) return p('Separación máxima', 'C.7.10.5', 'smax = mín(16·dl; 48·dt; b; h)', r.separacionMaxima, 'mm→cm');
  const cita = 'C.10.9.3';
  p('Núcleo', cita, 'Dc = D − 2·recubrimiento', r.nucleo, 'mm');
  v.At = p('Área transversal', cita, 'At = π·dt²/4', areaCircular(v.dt), 'mm²');
  pasosCuantia(filas, d, r);
  p('Paso máximo', cita, 'smax = 4·At·(Dc − dt)/(Dc²·ρmin)', r.pasoMaximoPorCuantia, 'mm→cm');
  p('Paso libre', 'C.7.10.4', 'sl = s − dt', r.pasoLibre, 'mm→cm');
}

function puntoEje(filas, tablas, v, seccion, eje, Mu, capacidad, perfiles, nominal) {
  const { h, dt, punto, balanceado } = seccion;
  const { β1, fc, Ab, d0, circular, Pu, fy } = v;
  const girada = eje === 'Y';
  const b = girada ? v.h : v.b;
  const n = circular ? v.barras : girada ? v.barrasX : v.barrasY;
  const m = girada ? v.barrasY : v.barrasX;
  const datos = { ...v, b, h, dt, Mu, n, R: h / 2 };
  const grupo = nominal ? 'Columna ' + nominal.tramo + ' · Pu = ' + nominal.Pu + ' kN' : Pu ? (circular ? 'Flexión resultante' : 'Flexión · eje ' + eje) : 'Punto balanceado';
  const p = grupoPasos(filas, grupo, datos);
  const cita = 'C.10.2';
  if (circular) p('Radio de la sección', 'Geometría', 'R = D/2', h / 2, 'mm');
  p('Profundidad extrema', 'Geometría', circular ? 'dt = R − (R − d0)·cos(2·π·⌊n/2⌋/n)' : 'dt = h − d0', dt, 'mm');
  let pt = nominal ?? balanceado;
  if (!nominal && Pu) {
    if (circular) p('Momento compuesto', 'Resultante', 'Mu = √(Mux² + Muy²)', Mu, 'kN·m');
    const e = p('Excentricidad de diseño', 'Solicitación', 'e = |Mu|·1000/Pu', Math.abs(Mu) * 1000 / Pu, 'mm');
    if (e <= 1e-9) return p('Carga centrada · rige el máximo', 'C.10.3.6', 'φPn = α·φc·Po', capacidad, 'kN');
    const c = bisecar(x => {
      const { Pn, Mn } = punto(x);
      return e * Pn - 1000 * Mn;
    }, 0, 0.001 * h, 20 * h);
    pt = punto(c);
  } else if (!nominal) p('Eje neutro balanceado', 'C.10.3.2', 'c = 3·dt/(3 + εy)', pt.c, 'mm');
  const { c, et, phi, Pn, Mn } = pt;
  Object.assign(datos, { c, Pn, Mn, εt: 1000 * et, φ: phi, φPn: pt.phiPn });
  const a = datos.a = p(Pu || nominal ? 'Bloque · c por bisección = ' + num(c) + ' mm' : 'Bloque comprimido', cita, 'a = mín(β1·c; h)', Math.min(β1 * c, h), 'mm');
  if (circular) {
    const { area, brazo } = bloqueCircular(h, a);
    datos.θ = p('Semiángulo', cita, 'θ = acos(1 − a/R)', Math.acos(1 - a / datos.R), 'rad');
    datos.Ac = p('Segmento circular', cita, 'Ac = R²·(θ − sin(θ)·cos(θ))', area, 'mm²');
    datos.z = p('Brazo del bloque', cita, 'z = 2·R³·sin(θ)³/(3·Ac)', brazo, 'mm');
  } else {
    datos.Ac = p('Área comprimida', cita, 'Ac = a·b', a * b, 'mm²');
    datos.z = p('Brazo del bloque', cita, 'z = (h − a)/2', (h - a) / 2, 'mm');
  }
  datos.Cc = p('Compresión del hormigón', cita, 'Cc = 0.85·fc·Ac/1000', 0.85 * fc * datos.Ac / 1000, 'kN');
  const perfil = { grupo, h, c, a, compresion: 0.85 * fc, acero: [] };
  perfiles.push(perfil);
  const fuerzas = [], momentos = [], capas = [];
  for (let i = 0; i < n; i++) {
    const k = i + 1;
    const capa = grupoPasos(filas, grupo + ' · capa ' + k, datos);
    datos.i = i;
    datos.nb = circular ? 1 : i === 0 || k === n ? m : 2;
    // En los dos cuadrantes horizontales el brazo es exactamente nulo.
    const sobreEje = i * 4 === n || i * 4 === 3 * n;
    const di = datos.di = capa('Profundidad', 'Geometría', circular ? 'di = R − (R − d0)·cos(2·π·i/n)' : 'di = d0 + i·(h − 2·d0)/(n − 1)',
      circular ? (sobreEje ? h / 2 : h / 2 - (h / 2 - d0) * Math.cos(2 * Math.PI * i / n)) : d0 + i * (h - 2 * d0) / (n - 1), 'mm');
    datos.fs = capa('Esfuerzo del acero', cita, 'fs = máx(−fy; mín(fy; 200000·0.003·(c − di)/c))',
      Math.max(-fy, Math.min(fy, 600 * (c - di) / c)), 'MPa');
    perfil.acero.push([di, datos.fs]);
    const F = 'F' + k, M = 'M' + k;
    datos[F] = capa('Fuerza', cita, F + ' = fs·nb·Ab/1000', datos.fs * datos.nb * Ab / 1000, 'kN');
    datos[M] = capa('Momento', cita, M + ' = ' + F + '·(h/2 − di)/1000', datos[F] * (h / 2 - di) / 1000, 'kN·m');
    if (n > 4) capas.push([k, num(di, 2), num(datos.fs, 2), num(datos[F], 2), num(datos[M], 3)]);
    fuerzas.push(F);
    momentos.push(M);
  }
  if (capas.length) tablas.push('<h3>' + grupo + ' · aportes por capa</h3>' +
    tablaVial(capas, ['Capa', 'di (mm)', 'fsi (MPa)', 'Fi (kN)', 'Mi (kN·m)']));
  const fin = grupoPasos(filas, grupo + ' · equilibrio', datos);
  fin('Axial nominal', cita, 'Pn = Cc + ' + fuerzas.join(' + '), Pn, 'kN');
  fin('Momento nominal', cita, 'Mn = Cc·z/1000 + ' + momentos.join(' + '), Mn, 'kN·m');
  if (nominal) return;
  if (Pu) fin('Comprobación de la bisección', cita, 'e = 1000·Mn/Pn', Math.abs(Mu) * 1000 / Pu, 'mm');
  fin('Deformación extrema', cita, 'εt = 1000·0.003·(dt − c)/c', 1000 * et, '‰');
  fin('Reducción de resistencia', 'C.9.3.2', 'φ = mín(0.90; φc + máx(0; εt − εy)·(0.90 − φc)/(5 − εy))', phi);
  fin('Axial de diseño', cita, 'φPn = φ·Pn', pt.phiPn, 'kN');
  fin('Momento de diseño', cita, 'φMn = φ·Mn', pt.phiMn, 'kN·m');
  if (Pu) fin(pt.phiPn > v.φPmax ? 'Rige φPn,máx' : 'Resistencia del eje', 'C.10.3.6', 'Pd = mín(φPn; φPmax)', capacidad, 'kN');
}

function pasosDetalle(d, { detalle }) {
  const filas = [];
  const { separacion, separacionMinima, empalme } = detalle;
  const { diametro: db, recubrimiento, estribo, barrasX: nx, barrasY: ny, barras } = d.armado;
  const v = { ...d, db, nx, ny, barras, recubrimiento, estribo };
  const p = grupoPasos(filas, 'Detalle longitudinal', v);
  v.d0 = p('Eje de barra exterior', 'Geometría', 'd0 = recubrimiento + estribo + db/2', ejeBarra(d.armado), 'mm');
  const cita = 'C.7.6.3, p. 107';
  p('Separación mínima', cita, 'smin = máx(1.5·db; 40)/10', separacionMinima / 10, 'cm');
  if (separacion.y == null) {
    p('Separación libre · cuerda', cita, 's = ((D − 2·d0)·sin(π/barras) − db)/10', separacion.x / 10, 'cm');
  } else {
    for (const [eje, n, lado] of [['X', 'nx', 'b'], ['Y', 'ny', 'h']]) {
      const libre = separacion[eje.toLowerCase()];
      p('Separación libre ' + eje, cita, 's' + eje + ' = ((' + lado + ' − 2·d0)/(' + n + ' − 1) − db)/10', libre / 10, 'cm');
      if (d.refuerzoTransversal !== 'espiral') {
        const todas = libre > 150;
        p('Grapas ' + eje + (todas ? ' · libre > 15 cm' : ' · libre ≤ 15 cm'), 'C.7.10.5.3, p. 115',
          'g' + eje + ' = ' + (todas ? n + ' − 2' : '⌊(' + n + ' − 2)/2⌋'), detalle['grapas' + eje]);
      }
    }
  }
  if (empalme) {
    v.s = Math.min(...Object.values(separacion)) / 10;
    p('Separación libre en empalme', 'C.7.6.4, p. 107', 'se = s − db/10', v.s - db / 10, 'cm');
    if (empalme.traccion) {
      v.k = db <= 20 ? 2.1 : 1.7;
      p('Empalme a tracción · clase B', 'C.12.15.1, p. 252 y C.12.17.2, p. 257',
        'L = máx(300; 1.3·fy·db/(k·√fc))', empalme.longitud, 'mm');
    } else {
      const base = d.fy <= 420 ? '0.071·fy·db' : '(0.13·fy − 24)·db';
      p('Empalme a compresión', 'C.12.16.1, p. 255',
        'L = máx(300; ' + base + (d.fc < 21 ? '·4/3' : '') + ')', empalme.longitud, 'mm');
    }
  }
  return filas;
}

function flexocompresion(filas, tablas, d, r, perfiles, controles, separacion) {
  const s = crearSeccion(d);
  const v = { ...d, ...d.armado, ...dimensionesColumna(d), α: d.factorPnMax, nx: d.armado.barrasX, ny: d.armado.barrasY, φc: s.phiC, β1: s.beta1, Ast: s.Ast,
    Po: r.Po, φPmax: r.phiPnMax, φPn: r.phiPn, φPnx: r.phiPnx, φPny: r.phiPny };
  const p = grupoPasos(filas, 'Sección y compresión pura', v);
  v.Ag = p('Área bruta', 'Geometría', v.circular ? 'Ag = π·D²/4' : 'Ag = b·h', v.circular ? areaCircular(v.D) : v.b * v.h, 'mm²');
  v.Ab = p('Área de barra', 'Geometría', 'Ab = π·diametro²/4', areaCircular(v.diametro), 'mm²');
  p('Acero longitudinal', 'C.10.9.1', v.circular ? 'Ast = barras·Ab' : 'Ast = (2·nx + 2·ny − 4)·Ab', s.Ast, 'mm²');
  p('Bloque equivalente', 'C.10.2.7.3', 'β1 = máx(0.65; 0.85 − 0.05·máx(0; fc − 28)/7)', s.beta1);
  p('Compresión pura', 'C.10.3.6', 'Po = (0.85·fc·(Ag − Ast) + fy·Ast)/1000', r.Po, 'kN');
  p('Máximo de diseño', 'C.10.3.6', 'φPn,máx = α·φc·Po', r.phiPnMax, 'kN');
  v.d0 = ejeBarra(d.armado);
  v.εy = p('Deformación de fluencia', 'C.8.5.2', 'εy = 1000·fy/200000', v.fy / 200, '‰');
  filas.push(...pasosDetalle(d, r));
  if (r.cargas) {
    for (const carga of r.cargas) puntoEje(filas, tablas, v, s, 'X', null, null, perfiles, carga);
    return;
  }
  puntoEje(filas, tablas, v, s, 'X', r.Mu ?? d.Mux, r.phiPnx ?? r.phiPn, perfiles);
  if (r.biaxial) {
    puntoEje(filas, tablas, v, crearSeccion(d, true), 'Y', d.Muy, r.phiPny, perfiles);
    grupoPasos(filas, 'Resultado', v)('Bresler con máximo axial', 'CR10.3.6–7', 'φPn = mín(φPmax; 1/(1/φPnx + 1/φPny − 1/(φc·Po)))', r.phiPn, 'kN');
  }
  if (r.cortante) pasosCortante(filas, controles, v, r, separacion);
  if (r.sismo) pasosSismo(filas, controles, v, r, separacion);
  if (d.Pu) grupoPasos(filas, 'Resultado', v)('Uso axial', 'C.10.3.6', 'Uso = Pu/φPn', r.relacion);
}

function desarrolloColumna(tipo, d, r, perfiles = [], controles = [], separacion = separacionInicial) {
  const filas = [], tablas = [];
  if (tipo === 'esbeltez') esbeltez(filas, d, r);
  else if (tipo === 'transversal') transversal(filas, d, r);
  else flexocompresion(filas, tablas, d, r, perfiles, controles, separacion);
  if (d.armado) pasosCuantia(filas, d, r, separacion);
  return desarrollo(filas, d) + tablas.join('');
}

module.exports = { flexocompresion, pasosDetalle, desarrolloColumna };
