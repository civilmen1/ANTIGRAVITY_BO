const { control, deDetalle, num } = require('../../../frava-canal/src/draw/controlDocumento');
const { enCm } = require('../../../frava-canal/src/draw/numero');
const { grupoPasos } = require('../../../frava-muro/src/draw/desarrolloArmado');
const { desarrolloBase } = require('../calc/detalle');
const { factorBeta1 } = require('../calc/flexion');
const { documentoViga } = require('./documentoViga');
const { pasosDemanda, pasosResistencia } = require('./desarrolloViga');

function pasos(p, r, filas) {
  const v = { ...p, ...r, db: p.diametro, dt: p.diametroTorsion, de: p.estribo, rec: p.recubrimiento };
  const grupo = nombre => grupoPasos(filas, nombre, v);
  let paso = grupo('Sección bruta');
  paso('Raíz limitada', 'C.11.1.2', 'R = mín(√fc; 8.3)', r.R, '√MPa');
  paso('Área rectangular', 'C.11.5.1', r.usaAla ? 'A0 = b·h' : 'Acp = b·h', r.A0, 'mm²');
  paso('Perímetro rectangular', 'C.11.5.1', r.usaAla ? 'p0 = 2·(b + h)' : 'pcp = 2·(b + h)', r.p0, 'mm');
  if (p.ladosAla) {
    paso('Vuelo por lado', 'C.13.2.4', 'vuelo = mín(h − hf; 4·hf)', r.vuelo, 'mm');
    paso('Área con ala', 'C.11.5.1.1', 'A2 = b·h + ladosAla·vuelo·hf', r.A2, 'mm²');
    paso('Perímetro con ala', 'C.11.5.1.1', 'p2 = 2·(b + h + ladosAla·vuelo)', r.p2, 'mm');
    paso('Sin ala', 'C.11.5.1.1', 'F0 = (b·h)²/(2·(b + h))', r.A0 ** 2 / r.p0, 'mm³');
    paso('Con ala', 'C.11.5.1.1', 'F2 = A2²/p2', r.A2 ** 2 / r.p2, 'mm³');
  }
  paso(r.usaAla ? 'Se adopta el ala' : 'Se adopta el rectángulo', 'C.11.5.1.1', 'F = Acp²/pcp', r.Acp ** 2 / r.pcp, 'mm³');
  paso('Umbral', 'C.11.5.1', 'Tumbral = 0.75·0.083·R·Acp²/pcp/10^6', r.Tumbral, 'kN·m');
  paso('Límite en compatibilidad', 'C.11.5.2.2', 'Tmaximo = 0.75·0.33·R·Acp²/pcp/10^6', r.Tmaximo, 'kN·m');
  const equilibrio = p.origen === 'equilibrio';
  paso('Diferencia frente al umbral', 'C.11.5.1', 'ΔT = Tu − Tumbral', p.Tu - r.Tumbral, 'kN·m');
  if (r.considera && !equilibrio) paso('Torque de diseño', 'C.11.5.2.2', 'Td = mín(Tu; Tmaximo)', r.Td, 'kN·m');

  paso = grupo('Interacción en la sección maciza');
  paso('Ancho al eje', 'C.11-18', 'xo = b − 2·rec − de', r.xo, 'mm');
  paso('Altura al eje', 'C.11-18', 'yo = h − 2·rec − de', r.yo, 'mm');
  paso('Área al eje', 'C.11-18', 'Aoh = xo·yo', r.Aoh, 'mm²');
  paso('Perímetro al eje', 'C.11-18', 'ph = 2·(xo + yo)', r.ph, 'mm');
  paso('Área efectiva', 'C.11-21', 'Ao = 0.85·Aoh', r.Ao, 'mm²');
  paso('Hormigón', 'C.11-3', 'Vc = 0.17·R·b·d/1000', r.Vc, 'kN');
  paso('Umbral de estribos', 'C.11.4.6.1', 'Vlim = 0.5·0.75·Vc', 0.375 * r.Vc, 'kN');
  paso('Cortante requerido', 'C.11-1', 'Vs = máx(0; Vu/0.75 − Vc)', r.Vs, 'kN');
  paso('Máximo', 'C.11.4.7.9', 'VsMax = 0.66·R·b·d/1000', r.VsMax, 'kN');
  paso('Esfuerzo combinado', 'C.11-18', 'v = √((1000·Vu/(b·d))² + (10^6·Td·ph/(1.7·Aoh²))²)', r.esfuerzo, 'MPa');
  paso('Resistencia', 'C.11-18', 'vmax = 0.75·(1000·Vc/(b·d) + 0.66·R)', r.esfuerzoMax, 'MPa');

  paso = grupo('Estribos');
  paso('Fluencia transversal', 'C.11.4.2 y C.11.5.3.4', 'fyd = mín(fyt; 420)', r.fyd, 'MPa');
  paso('Área por rama', 'Geometría', 'Ab = π·de²/4', r.Ab, 'mm²');
  paso('Cortante', 'C.11-15', 'Avs = 1000·Vs/(fyd·d)', r.Avs, 'mm²/mm');
  if (r.considera) {
    paso('Torsión por rama exterior', 'C.11-21', 'Atr = Td·10^6/(0.75·2·Ao·fyd)', r.Atr, 'mm²/mm');
    paso('Paso por resistencia', 'CR11.5.3.8', 'sCalculo = Ab/(Avs/ramas + Atr)', r.sCalculo, 'mm→cm');
    paso('Paso por torsión', 'C.11.5.6.1', 'sTorsion = mín(ph/8; 300)', r.sTorsion, 'mm→cm');
  } else if (r.sCalculo) paso('Paso por resistencia', 'C.11-15', 'sCalculo = ramas·Ab/Avs', r.sCalculo, 'mm→cm');
  if (r.sCortante) paso('Paso por cortante', 'C.11.4.5', r.Vs > r.VsMax / 2 ? 'sCortante = mín(d/4; 300)' : 'sCortante = mín(d/2; 600)', r.sCortante, 'mm→cm');
  if (r.s) {
    paso('Paso por mínimo', r.considera ? 'C.11-23' : 'C.11-13',
      'sMinimo = ' + (r.considera ? '2' : 'ramas') + '·Ab·fyd/máx(0.062·√fc·b; 0.35·b)', r.sMinimo, 'mm→cm');
    const limites = ['sCalculo', 'sMinimo', 'sTorsion', 'sCortante'].filter(k => r[k] != null);
    paso('Paso adoptado', 'C.11.4.5 y C.11.5.6.1', 's = 10·⌊mín(' + limites.join('; ') + ')/10⌋', r.s, 'mm→cm',
      red => 10 * Math.floor(Math.min(...r.limites.map(red)) / 10));
  }
  if (r.considera) {
    paso('Resistencia disponible', 'C.11-21', 'φTn = 0.75·2·Ao·(Ab − Avs·s/ramas)·fyd/s/10^6', r.phiTn, 'kN·m');
    paso('Diámetro menor', 'C.11.5.6.2', 'dmin = mín(db; dt)', Math.min(v.db, v.dt), 'mm');
    paso('Diámetro exigido', 'C.11.5.6.2', 'dlim = máx(10; 0.042·s)', Math.max(10, 0.042 * r.s), 'mm');
    paso = grupo('Acero longitudinal de torsión');
    paso('Fluencia longitudinal', 'C.11.5.3.4', 'fyl = mín(fy; 420)', r.fyl, 'MPa');
    paso('Área por torsión', 'C.11-22', 'Al = Atr·ph·fyd/fyl', r.Al, 'mm²');
    paso('Área mínima', 'C.11-24', 'AlMin = máx(0; 0.42·√fc·Acp/fyl − máx(Atr; 0.175·b/fyd)·ph·fyd/fyl)', r.AlMin, 'mm²');
    paso('Área necesaria', 'C.11.5.5.3', 'AlReq = máx(Al; AlMin)', r.AlReq, 'mm²');
    paso('Prolongación', 'C.11.5.6.3', 'L = b + d', r.prolongacion, 'mm');
  }
  paso = grupo('Distribución perimetral');
  paso('Recubrimiento hasta la barra', 'Geometría', 'cc = rec + de', r.cc, 'mm');
  paso('Barra de tracción', 'Geometría', 'area = π·db²/4', r.area, 'mm²');
  paso('Barra opuesta o lateral', 'Geometría', 'areaT = π·dt²/4', r.areaT, 'mm²');
  if (p.Mu || p.h > 900) {
    v.fs = paso('Esfuerzo de servicio', 'C.10.6.4', 'fs = 2·fy/3', 2 * p.fy / 3, 'MPa');
    paso('Límite por fisuración', 'C.10-4', 'sMaxFisuracion = mín(380·280/fs − 2.5·(rec + de); 300·280/fs)', r.sMaxFisuracion, 'mm→cm');
  }
  if (r.considera) {
    paso('Límite lateral', 'C.11.5.6.2 y C.10.6.7', p.h > 900 ? 'sepLimite = mín(300; sMaxFisuracion)' : 'sepLimite = 300', r.sepLimite, 'mm→cm');
    paso('Niveles por lado', 'C.11.5.6.2', 'niveles = ⌈máx(yo/sepLimite; AlReq·yo/(ph·areaT))⌉ − 1', r.niveles);
    paso('Intervalo lateral', 'C.11.5.6.2', 'paso = yo/(niveles + 1)', r.paso, 'mm→cm');
    if (r.niveles) paso('Libre lateral', 'C.7.6.1', 'sl = paso − dt', r.paso - v.dt, 'mm→cm');
    paso('Por cara', 'CR11.5.3.7', 'AlCara = AlReq·(xo + paso)/ph', r.AlCara, 'mm²');
    paso('Por barra lateral', 'CR11.5.3.7', 'AlLado = AlReq·paso/ph', r.AlLado, 'mm²');
  }
  paso = grupo('Flexión');
  if (!r.armado) {
    paso('Sin raíz real', 'C.10.2', 'Δ = d² − 4·fy/(1.7·fc·b)·Mu·10^6/(0.9·fy)', r.disc, 'mm²');
    return;
  }
  if (p.Mu) {
    pasosDemanda(filas, 'Flexión', v);
    paso('Acero mínimo', 'C.10-3', 'AsMin = máx(0.25·√fc; 1.4)·b·d/fy', r.AsMin, 'mm²');
    paso('Área para flexión', 'C.10.5.3', 'AsFlexion = máx(AsReq; mín(AsMin; 4·AsReq/3))', r.AsFlexion, 'mm²');
    paso('Barras por fisuración', 'C.10-4', 'fis = ⌈(b − 2·cc − db)/sMaxFisuracion⌉ + 1', r.fis);
  }
  if (r.considera) paso('Mínimo por cara', 'C.11.5.6.2', 'borde = ⌈xo/300⌉ + 1', r.borde);
  paso('Barras de tracción', 'C.11.5.3.8', 'nTraccion = máx(borde; fis; ⌈(AsFlexion + AlCara)/area⌉)', r.nTraccion);
  paso('Barras opuestas', 'C.11.5.3.8', 'nCompresion = máx(borde; ⌈AlCara/areaT⌉)', r.nCompresion);
  paso('Toda la cara traccionada', 'C.10.3.5', 'AsTraccion = nTraccion·area', r.AsTraccion, 'mm²');
  if (r.considera) paso('Disponible para torsión', 'C.11.5.5.3', 'AlDispuesto = AsTraccion − AsFlexion + (nCompresion + 2·niveles)·areaT', r.AlDispuesto, 'mm²');
  if (p.Mu) {
    paso('Neto para flexión', 'C.11.5.3.8', 'AsProvisto = AsTraccion − AlCara', r.AsProvisto, 'mm²');
    pasosResistencia(filas, 'Resistencia neta', { ...r.resistencia, d: r.d, AsProvisto: r.AsProvisto }, p);
    paso = grupo('Ductilidad con toda la cara');
    v.beta = paso('Bloque equivalente', 'C.10.2.7', 'beta = máx(0.65; 0.85 − 0.05·máx(fc − 28; 0)/7)', factorBeta1(p.fc));
    v.ct = paso('Eje neutro', 'C.10.2.7', 'ct = AsTraccion·fy/(0.85·fc·b·beta)', r.total.c, 'mm');
    paso('Deformación', 'C.10.3.5', 'εt = 0.003·(d − ct)/ct', r.total.et);
  }
  for (const [nombre, sec, n, detalle] of [['Tracción', r.traccion, r.nTraccion, r.detalleTraccion],
    ['Opuesta y laterales', r.opuesta, r.nCompresion, r.detalleT]]) {
    const libre = sec.anchoUtil / (n - 1) - sec.diametro;
    const { K } = desarrolloBase(sec, libre);
    paso = grupoPasos(filas, nombre, { ...v, db: sec.diametro, n, K });
    paso('Cabida', 'C.7.6.1', 'nmax = 1 + ⌊(b − 2·cc − db)/(db + máx(25; db))⌋', sec.nMaxCapa);
    paso('Separación libre', 'C.7.6.1', 'sl = (b − 2·cc − db)/(n − 1) − db', libre, 'mm→cm');
    paso('Desarrollo recto', 'C.12.2.2', 'ld = máx(300; fy·db/(K·R))', detalle.ld, 'mm');
    paso('Desarrollo superior', 'C.12.2.4', 'lds = máx(300; 1.3·fy·db/(K·R))', detalle.ldSuperior, 'mm');
    paso('Gancho', 'C.12.5.2', 'ldh = máx(150; 8·db; 0.24·fy·db/R)', detalle.ldh, 'mm');
  }
}

const torsion = documentoViga({
  tipo: 'torsion', pasos,
  metodo: [
    'C.11.5.1 y C.13.2.4 (pp. C-180–181). El ala se incluye si conserva o aumenta Acp²/pcp. Si Tu es menor que el umbral, Td = 0 y se dejan al menos dos barras por cara.',
    'C.11.5.2 (pp. C-182–183). En equilibrio Td = Tu. En compatibilidad se limita a Tmaximo y se redistribuyen las acciones.',
    'C.11-18 y C.11-21 (pp. C-184–185). Sección maciza con θ = 45°, cot θ = 1 y φ = 0.75. Se limita la raíz a 8.3 en resistencias y se usa completa en mínimos.',
    'C.11-22 y CR11.5.3.8 (pp. C-186–188). Cada rama exterior toma Avs/ramas más Atr. La separación se redondea hacia abajo a centímetros enteros.',
    'C.11-23 y C.11-24 (p. C-190). Las cuantías se refieren a b·s para estribos, Acp para torsión longitudinal y b·d para tracción.',
    'C.11.5.6 (p. C-191). Una barra en cada esquina y distribución uniforme sobre el perímetro. Para φMn se reserva AlCara y para εt se cuenta toda la cara.',
  ],
  resumenCaso: (d, r) => [['Sección', d.b + ' × ' + d.h, 'mm'], ['Torque de diseño', num(r.Td), 'kN·m'],
    ['Tracción ' + d.caraTraccion, r.armado ? r.nTraccion + ' Ø' + d.diametro : 'Sin solución'],
    ['Estribos', r.s ? d.ramas + ' ramas Ø' + d.estribo + ' c/' + enCm(r.s) + ' cm' : 'No requeridos']],
  filas: r => [
    ['Canto útil', num(r.d), 'mm'], ['Ala en la sección bruta', r.usaAla ? 'Incluida' : 'Sin aporte'],
    ['Área bruta adoptada', num(r.Acp), 'mm²'], ['Perímetro adoptado', num(r.pcp), 'mm'],
    ['Umbral de torsión', num(r.Tumbral), 'kN·m'], ['Límite en compatibilidad', num(r.Tmaximo), 'kN·m'],
    ['Torque de diseño', num(r.Td), 'kN·m'], ['Cortante en estribos', num(r.Vs), 'kN'],
    ['Paso de estribos', r.s ? enCm(r.s) : 'No requeridos', r.s ? 'cm' : ''],
    ...(r.considera ? [['Resistencia a torsión φTn', num(r.phiTn), 'kN·m'],
      ['Acero longitudinal necesario para torsión', num(r.AlReq), 'mm²'],
      ['Prolongación', num(r.prolongacion), 'mm']] : []),
    ...(r.armado ? [
      ['Acero para flexión', num(r.AsFlexion), 'mm²'],
      ['Cara en tracción', r.nTraccion + ' Ø' + r.traccion.diametro],
      ['Cara opuesta', r.nCompresion + ' Ø' + r.opuesta.diametro],
      ['Barras intermedias por lado', r.niveles],
      ...(r.AsReq ? [['Resistencia a flexión φMn', num(r.phiMn), 'kN·m']] : []),
      ...[['Tracción', r.detalleTraccion], ['Opuesta y laterales', r.detalleT]].map(([cara, det]) =>
        [cara + ' · anclaje recto / superior / gancho', [det.ld, det.ldSuperior, det.ldh].map(x => num(x)).join(' / '), 'mm']),
    ] : [['Armado', 'Sin solución a flexión']]),
  ],
  verificaciones: (_, r) => r.controles.map(c => {
    const fila = control(c.nombre + ' · ' + c.cita, c.valor, c.limite, c.unidad, c.cumple, c.minimo, c.nombre.startsWith('Cabida') ? 0 : 2);
    return ['MPa', 'kN', 'kN·m'].includes(c.unidad) ? fila : deDetalle(fila);
  }),
});

module.exports = { torsion, memoriaTorsionHtml: torsion.html };
