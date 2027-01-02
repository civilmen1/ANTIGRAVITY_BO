const { control, deDetalle, num, documentoHtml, metodoHtml } = require('../../../frava-canal/src/draw/controlDocumento');
const { controlCuantia } = require('../../../frava-canal/src/draw/cuantias');
const { enCm } = require('../../../frava-canal/src/draw/numero');
const { tablaVial } = require('../../../frava-vial/src/draw/documentoVial');
const { desarrollo, grupoPasos } = require('../../../frava-muro/src/draw/desarrolloArmado');
const { flexocompresion } = require('./desarrolloColumna');
const { detalleEnCm } = require('./cuantiasColumna');
const { datosEntrada } = require('./documentoColumna');
const { graficasColumna } = require('./graficasColumna');
const { norma } = require('../calc/observaciones');
const { version } = require('../../app.json').expo;

function filasNudo(r) {
  const filas = [['ΣMnc', num(r.SumaMnc), 'kN·m'], ['ΣMnb', num(r.SumaMnb), 'kN·m'],
    ['ΣMnc/ΣMnb' + (r.exigeFuerte ? '' : ' · referencia'), num(r.relacion), ''],
    ['Mnc inferior', num(r.MncInf), 'kN·m'], ...(r.cargas.length > 2 ? [['Mnc superior', num(r.MncSup), 'kN·m']] : []),
    ['Mn negativo / positivo', num(r.MnNeg) + ' / ' + num(r.MnPos), 'kN·m'],
    ['Mpr negativo / positivo', num(r.MprNeg) + ' / ' + num(r.MprPos), 'kN·m'],
    ['Tneg / Tpos', num(r.Tneg) + ' / ' + num(r.Tpos), 'kN'],
    ['Vcol', num(r.Vcol), 'kN'], ['Vj', num(r.Vj), 'kN'],
    ['φVn' + (r.exigeCortante ? '' : ' · referencia'), num(r.phiVn), 'kN'],
    ['Altura Hj', num(r.Hj), 'mm'], ['Ancho efectivo bj', num(r.bj), 'mm'],
    ['Pares de caras confinadas', r.pares, ''], ['Coeficiente γ', num(r.gamma), ''],
    ['Paso' + (r.reducido ? ' · confinamiento reducido' : ''), r.cumplePaso ? enCm(r.sNudo) : 'Sin solución', 'cm'],
    ['Estribos', r.nEstribos ?? '—', 'ud'], ['Grapas X / Y por nivel', r.detalle.grapasX + ' / ' + r.detalle.grapasY, 'ud']];
  if (r.ldhSup != null) filas.push(['Gancho superior', num(r.ldhSup), 'mm'], ['Gancho inferior', num(r.ldhInf), 'mm'],
    ['Longitud disponible', num(r.ldhDisponible), 'mm']);
  else filas.push(['Canto requerido', r.hRequerido ?? 'Sin exigencia', r.hRequerido ? 'mm' : '']);
  return filas;
}

function controlesNudo(d, r) {
  const { z, detalle } = r, { des } = z;
  const filas = [];
  const verificar = (...args) => filas.push(deDetalle(control(...args)));
  if (r.exigeFuerte) filas.push(control('Columna fuerte · C.21-4', r.relacion, 1.2, '', r.cumpleFuerte, true));
  if (des) filas.push(control('Cortante · C.21.7.4.1', r.Vj, r.phiVn, 'kN', r.cumpleCortante));
  if (r.hRequerido != null) verificar('Barras pasantes · C.21.7.2.3', d.h, r.hRequerido, 'mm', r.cumpleAnclaje, true);
  if (d.nVigas === 1) for (const [cara, ldh] of [['superior', r.ldhSup], ['inferior', r.ldhInf]]) {
    verificar('Gancho ' + cara + ' · ' + (des ? 'C.21-9' : 'C.12.5.2'), ldh, r.ldhDisponible, 'mm', ldh <= r.ldhDisponible);
  }
  const menor = Math.min(d.b, d.h), proporcion = menor / Math.max(d.b, d.h);
  verificar('Lado menor · ' + (des ? 'C.21.6.1.1' : 'C.21.3.5.1'), menor, des ? 300 : 250, 'mm', menor >= (des ? 300 : 250), true);
  if (des) {
    verificar('Proporción · C.21.6.1.2', proporcion, 0.4, '', proporcion >= 0.4, true);
    verificar('Hormigón · C.21.1.4.2', d.fc, 21, 'MPa', z.cumpleHormigon, true);
  }
  verificar('Estribo · C.7.10.5.1', d.armado.estribo, 10, 'mm', z.cumpleDiametro, true);
  filas.push(detalleEnCm('Ramas · ' + (des ? 'C.21.6.4.2' : 'C.21.3.5.8'), z.hx, 350, z.cumpleHx),
    detalleEnCm('Separación libre · C.7.6.3', Math.min(...Object.values(detalle.separacion)), detalle.separacionMinima, r.cumpleSeparacion, true),
    detalleEnCm('Paso adoptado · ' + (des ? 'C.21.7.3' : 'C.11-13'), r.sNudo, 10, r.cumplePaso, true));
  const cuantia = (nombre, cita, valor, min, max) => {
    filas.push(controlCuantia(nombre, cita, true, 100 * valor, 100 * min, valor >= min - 1e-12));
    if (max) filas.push(controlCuantia(nombre, cita, false, 100 * valor, 100 * max, valor <= max));
  };
  cuantia('longitudinal de columna', des ? 'C.21.6.3.1' : 'C.21.3.5.2', r.cuantia, 0.01, 0.04);
  for (const cara of ['superior', 'inferior']) {
    const s = r[cara];
    cuantia('viga ' + cara, des ? 'C.21.5.2.1' : 'C.21.3.4.3', s.rho, s.minimo, 0.025);
    verificar('Cabida ' + cara + ' · C.7.6.1', s.n, s.nMaxCapa, 'barras', s.n <= s.nMaxCapa);
  }
  if (r.cumplePaso) for (const { eje, Av, ancho } of r.ejes)
    cuantia((des ? 'confinamiento ' : 'estribos ') + eje, des ? 'C.21.7.3' : 'C.11-13', Av / (ancho * r.sNudo), r.minimo);
  return filas;
}

function desarrolloNudo(d, r) {
  const filas = [], tablas = [], { des } = r.z;
  const v = { ...d, ...d.armado, ...r, ...r.z, menor: Math.min(d.b, d.h), s: r.sNudo / 10 };
  const grupo = (nombre, datos) => grupoPasos(filas, nombre, { ...v, ...datos });
  flexocompresion(filas, tablas, { ...d, factorPnMax: 0.75 }, r, []);
  let p = grupo('Columna · sección y cargas');
  p('Lado menor', 'Geometría', 'l = mín(b; h)', v.menor, 'mm');
  if (des) {
    p('Proporción', 'C.21.6.1.2', 'k = menor/máx(b; h)', v.menor / Math.max(d.b,d.h));
    p('Umbral de carga', 'C.21.6.1', 'Plim = b·h·fc/10000', r.umbral, 'kN');
  }
  p('Cuantía longitudinal', des ? 'C.21.6.3.1' : 'C.21.3.5.2', 'ρ = 100·Ast/(b·h)', 100*r.cuantia, '%');
  for (const [i, nombre] of [[0,'inferior'],[2,'superior']]) {
    if (!r.cargas[i]) continue;
    grupo('Columna ' + nombre, { Ma: r.cargas[i].Mn, Mb: r.cargas[i+1].Mn })(
      'Momento menor', 'C.21.6.2.2', 'Mnc = mín(Ma; Mb)', i ? r.MncSup : r.MncInf, 'kN·m');
  }
  for (const cara of ['superior','inferior']) {
    const s = r[cara], cita = des ? 'C.21.5.2.1' : 'C.21.3.4.3';
    p = grupo('Viga · cara ' + cara, s);
    p('Canto útil', 'Geometría', 'd = hv − recViga − deViga − diametro/2', s.d, 'mm');
    p('Acero colocado', cita, 'As = n·π·diametro²/4', s.As, 'mm²');
    p('Cabida', 'C.7.6.1', 'N = 1 + ⌊(bv − 2·cc − diametro)/(diametro + máx(25; diametro))⌋', s.nMaxCapa);
    p('Cuantía de viga', cita, 'ρ = 100·As/(bv·d)', 100*s.rho, '%');
    p('Cuantía mínima', 'C.10-3', 'ρmin = 100·máx(0.25·√fc; 1.4)/fy', 100*s.minimo, '%');
  }
  p('Tracción negativa con losa', 'C.21.6.2.2', 'Asneg = AsSup + AsLosa', r.AsSup + d.AsLosa, 'mm²');
  for (const [nombre, m] of Object.entries(r.momentos)) {
    p = grupo('Viga · ' + nombre, { ...m, T: m.T / 1000, flimitado: m.fs });
    const cita = 'C.10.2';
    if (nombre.startsWith('Mpr')) p('Esfuerzo probable', 'C.21.7.2.1', 'ft = 1.25·fy', m.ft, 'MPa');
    p('Tracción ' + nombre, cita, 'T = As·ft/1000', m.T/1000, 'kN');
    p('Coeficiente del bloque', cita, 'A = 0.85·fc·bv·beta', m.A, 'N/mm');
    if (m.limitado) p('Eje neutro con fluencia', cita, 'c = (1000·T − Asc·flimitado)/A', m.c, 'mm');
    else {
      p('Coeficiente lineal', cita, 'B = 600·Asc − 1000·T', m.B, 'N');
      p('Término independiente', cita, 'C = 600·Asc·dc', m.C, 'N·mm');
      p('Eje neutro', cita, 'c = (√(B² + 4·A·C) − B)/(2·A)', m.c, 'mm');
    }
    p('Esfuerzo opuesto', cita, 'fs = máx(−ft; mín(fy; 600·(c − dc)/c))', m.fs, 'MPa');
    p('Bloque comprimido', cita, 'a = beta·c', m.a, 'mm');
    p(nombre, cita, 'M = (0.85·fc·a·bv·(d − a/2) + Asc·fs·(d − dc))/1000000', m.M, 'kN·m');
  }
  p = grupo('Jerarquía de resistencias');
  p('Columnas', 'C.21-4', 'Mc = MncInf + MncSup', r.SumaMnc, 'kN·m');
  p('Vigas', 'C.21-4', d.nVigas === 2 ? 'Mb = MnNeg + MnPos' : 'Mb = máx(MnNeg; MnPos)', r.SumaMnb, 'kN·m');
  p('Relación' + (r.exigeFuerte ? '' : ' de referencia'), 'C.21-4', 'k = SumaMnc/SumaMnb', r.relacion);
  for (const sentido of r.sentidos) {
    p = grupo('Equilibrio · ' + sentido.nombre, sentido);
    if (d.columnaSuperior) p('Cortante de columna', 'Equilibrio', d.nVigas === 2 ? 'Vcol = (MprNeg + MprPos)/H' : 'Vcol = M/H', sentido.Vcol, 'kN');
    p('Cortante del nudo', 'C.21.7.2.1', d.nVigas === 2 ? 'Vj = Tneg + Tpos − Vcol' : 'Vj = T − Vcol', sentido.Vj, 'kN');
  }
  if (r.sentidos.length === 2) grupo('Sentido determinante · ' + r.sentido, { Vneg: r.sentidos[0].Vj, Vpos: r.sentidos[1].Vj })(
    'Cortante mayor', 'Equilibrio', 'Vj = máx(Vneg; Vpos)', r.Vj, 'kN');
  const corte = 'C.21.7.4.1';
  p = grupo('Resistencia del nudo' + (des ? '' : ' · referencia'));
  if (d.nTrans) p('Altura del nudo', corte, 'Hj = máx(hv; ht)', r.Hj, 'mm');
  p('Cara longitudinal', corte, 'L = 100·mín(bv; b)·hv/(b·Hj)', 100*r.coberturaL, '%');
  if (d.nTrans) p('Cara transversal', corte, 'Tr = 100·mín(bt; h)·ht/(h·Hj)', 100*r.coberturaT, '%');
  if (d.bv < d.b) p('Ancho efectivo', corte, 'bj = mín(b; bv + h; b − 2·excentricidad)', r.bj, 'mm');
  p('Área efectiva', corte, 'Aj = bj·h', r.Aj, 'mm²');
  p('Raíz limitada', 'C.11.1.2', 'R = mín(√fc; 8.3)', r.R, '√MPa');
  p('Resistencia de diseño', 'C.9.3.4(c)', 'φVn = 0.85·gamma·R·Aj/1000', r.phiVn, 'kN');
  pasosEstribos(grupo, d, r);
  p = grupo('Anclaje');
  if (r.hRequerido) p('Canto requerido', 'C.21.7.2.3', 'hmin = 20·máx(dSup; dInf)', r.hRequerido, 'mm');
  if (d.nVigas === 1) {
    p('Longitud disponible', 'C.21.7.2.2', 'L = h − recubrimiento − estribo', r.ldhDisponible, 'mm');
    for (const k of ['Sup','Inf']) grupo('Anclaje', { db: d['d'+k] })('Gancho ' + k, des ? 'C.21-9' : 'C.12.5.2',
      des ? 'ldh = máx(150; 8·db; fy·db/(5.4·√fc))' : 'ldh = máx(150; 8·db; 0.24·fy·db/R)', r['ldh'+k], 'mm');
  }
  return desarrollo(filas, d) + tablas.join('');
}

function pasosEstribos(grupo, d, r) {
  const { des, hx, so, factor, Ach } = r.z;
  const cita = des ? (r.reducido ? 'C.21.7.3.2' : 'C.21.7.3.1') : 'C.11-13';
  const apoyos = {};
  for (const { eje, grapas } of r.ejes) {
    const libre = r.detalle.separacion[eje.toLowerCase()];
    const n = grapas === d.armado['barras' + eje] - 2 ? 1 : 2;
    apoyos['h' + eje] = grupo('Distancia entre ramas', { libre, n })('Apoyo ' + eje,
      des ? 'C.21.6.4.2' : 'C.21.3.5.8', 'h' + eje + ' = n·(libre + diametro)', n * (libre + d.armado.diametro), 'mm→cm');
  }
  const p = grupo('Estribos del nudo', { ...apoyos, x: r.ejes[0].paso / 10, y: r.ejes[1].paso / 10,
    tope: r.limite / 10, k: r.reducido ? 0.5 : 1 });
  p('Distancia máxima', 'C.21', 'hx = máx(hX; hY)', hx, 'mm→cm');
  p('Área de rama', 'Geometría', 'At = π·estribo²/4', r.At, 'mm²');
  if (des) {
    p('Núcleo', cita, 'Ach = (b − 2·recubrimiento)·(h − 2·recubrimiento)', Ach, 'mm²');
    p('Factor de confinamiento', 'C.21.6.4.4', 'F = máx(0.3·(b·h/Ach − 1); 0.09)', factor);
    if (!r.reducido) {
      p('Límite por apoyo', cita, 'so = mín(150; máx(100; 100 + (350 − hx)/3))', so, 'mm→cm');
      p('Límite geométrico', cita, 'sg = mín(menor/4; 6·diametro; so)', r.limite, 'mm→cm');
    }
  } else p('Límite geométrico', 'C.7.10.5.2', 'sg = mín(16·diametro; 48·estribo; b; h)', r.limite, 'mm→cm');
  p('Cuantía mínima', cita, des ? 'ρmin = 100·k·factor·fc/mín(fyt; 700)' :
    'ρmin = 100·máx(0.062·√fc; 0.35)/mín(fyt; 420)', 100*r.minimo, '%');
  for (const e of r.ejes) {
    const q = grupo('Refuerzo transversal · ' + e.eje, { ...e, rho: 100*r.minimo });
    if (des) q('Ancho del núcleo', cita, 'ancho = '+(e.eje === 'X' ? 'b' : 'h')+' − 2·recubrimiento', e.ancho, 'mm');
    q('Área de ramas', cita, 'Av = (2 + grapas)·At', e.Av, 'mm²');
    q('Paso por cuantía', cita, 'scm = 10·Av/(ancho·rho)', e.paso/10, 'cm');
    if (r.cumplePaso) q('Cuantía colocada', cita, 'ρ = 100·Av/(ancho·10·s)', 100*e.Av/(e.ancho*r.sNudo), '%');
  }
  p('Paso adoptado', cita, 's = ⌊mín(tope; x; y)⌋', r.sNudo/10, 'cm');
  if (r.cumplePaso) p('Número de estribos', 'Geometría', 'N = ⌈Hj/(10·s)⌉', r.nEstribos, 'ud');
}

function memoriaNudoHtml(d, r, meta = {}) {
  const metodo = [norma + '. Hormigón de peso normal. h paralelo a la viga y b perpendicular.',
    'C.10.2. Se busca por bisección Pn = Pu para cada extremo. Rige el menor Mn por tramo. No se descuenta el hormigón desplazado por el acero.',
    'C.21-4 · ΣMnc ≥ 1.2·ΣMnb. ' + (r.z.des ? 'C.21.6.1–2, pp. C-378–379. Aplica si algún Pu supera Ag·fc/10.' : 'C.21.3.6.2, p. C-369.'),
    'C.21.7.2.1, p. C-383. Tracción probable a 1.25·fy. Vcol usa momentos en las caras, sin traslado al eje. Sin columna superior Vcol es cero.',
    'C.21.7.4.1, p. C-385. Cada cara requiere 75 % de cobertura. Para cero, uno o dos pares opuestos resulta γ de 1.0, 1.2 o 1.7. Si bv ≥ b se toma bj = b. Sin transversales Hj = hv. φ de C.9.3.4(c), p. C-127.',
    r.z.des ? 'C.21.7.3, p. C-384. Con cuatro vigas de igual altura y anchos de al menos 75 % se permite la mitad del acero y hasta 15 cm. ' +
      (r.reducido ? 'Se aplica la reducción.' : 'Se conserva el confinamiento completo.') + (d.nVigas === 1 ? ' Gancho de 90° según C.21-9, p. C-386.' : ' Barras pasantes según C.21.7.2.3.')
      : 'C.21.3.5.12, C.11.10.2 y C.11-13, pp. C-369 y C-203. ' + (d.nVigas === 1 ? 'Gancho de 90° según C.12.5.2.' : 'Sin requisito de canto para barras pasantes.'),
    'Las cuantías se expresan en %. La columna usa b·h y cada cara de viga usa bv·d sin losa. El paso se redondea hacia abajo en cm.'];
  const caso = { ok: true, entrada: d, resultado: r };
  return documentoHtml({ app: 'Columna', prefijo: 'FC', tipo: 'nudo', titulo: 'Nudo viga–columna', subtitulo: 'Hormigón',
    meta: { ...meta, proyecto: meta.proyecto || 'Columnas', version }, entrada: d, controles: controlesNudo(d,r), avisos: r.avisos, notas: r.notas,
    resumen: [['Columna', d.b+' × '+d.h, 'mm'], ['Viga', d.bv+' × '+d.hv, 'mm'], ['Estribos', r.cumplePaso ? 'Ø'+d.armado.estribo+' c/'+enCm(r.sNudo)+' cm' : 'Sin solución']],
    css: 'svg{display:block;width:100%;max-width:540px;margin:auto}.esquema svg{max-height:110mm}',
    secciones: '<h2>Datos de entrada</h2>'+datosEntrada('nudo', d)+'<h2>Método y ecuaciones</h2>'+metodoHtml(metodo)+
      desarrolloNudo(d,r)+'<h2>Resultados</h2>'+tablaVial(filasNudo(r)),
    figuras: graficasColumna('nudo', caso, []) });
}

module.exports = { memoriaNudoHtml, filasNudo, controlesNudo };
