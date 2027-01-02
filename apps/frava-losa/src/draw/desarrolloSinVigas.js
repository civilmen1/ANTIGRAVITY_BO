const { pasosCuantia } = require('./cuantiasLosa');
const { grupoPasos, pasoMinimo, pasosCorte } = require('../../../frava-muro/src/draw/desarrolloArmado');
const { pasosDemanda, pasosResistencia } = require('../../../frava-viga/src/draw/desarrolloViga');
const { momentoNominal } = require('../../../frava-viga/src/calc/flexion');
const { areaBarra } = require('../../../frava-viga/src/calc/seccion');
const { desarrolloBase } = require('../../../frava-viga/src/calc/detalle');
const { refuerzoTemperatura } = require('../calc/tramo');
const { propiedadesExterior, limitesFilas } = require('../calc/estribosSinVigas');
const { zonas } = require('../calc/sinVigas');

function pasosSinVigas(filas, d, r) {
  const { fy, h, diametro: db } = d;
  const k = fy <= 420 ? 0 : 1;
  const base = { ...d, ...r, db, dp: r.dPunzonamiento, rec: r.estribos?.recubrimientoBarras ?? d.recubrimiento, Ab: areaBarra(db),
    Amin: refuerzoTemperatura(h, fy).As, ha: r.hTabla[k], hb: r.hTabla[k + 1], ...desarrolloBase(d) };
  const califica = r.abaco?.califica;
  if (r.abaco) {
    Object.assign(base, { dp: base.dp - d.hAbaco, qe: r.abaco.qEquivalente, qm: r.qu + r.abaco.qEquivalente });
    const a = grupoPasos(filas, 'Ábaco y descolgado', base);
    a('Proyección mínima para ábaco', 'C.13.2.5', 'hp = h/4', h / 4, 'mm');
    a('Canto junto a la columna', 'C.11.11.1.2(a)', 'dc = h + hAbaco − rec − db', r.dPunzonamiento, 'mm');
    a('Vuelo mínimo', 'C.13.2.6 y C.11.11.1.2', 'vmin = máx(hAbaco; dPunzonamiento/2)', Math.max(d.hAbaco, r.dPunzonamiento / 2), 'mm');
    a('Peso mayorado local', 'C.9-2', 'qw = factorMuerta·pesoHormigon·hAbaco/1000', r.qw, 'kN/m²');
    a('Peso repartido', 'C.13.6.1.5', 'qe = qw·lAbaco1·lAbaco2/(l1·l2)', base.qe, 'kN/m²');
    a('Carga de cálculo del vano', 'C.13.6.1.5', 'qm = qu + qe', base.qm, 'kN/m²');
    if (califica) a('Desarrollo de barras cortas', 'C.12.2.2', 'ld = máx(300; fy·db/(K·mín(√fc; 8.3)))', base.ld, 'mm');
  }
  const p = grupoPasos(filas, 'Aplicabilidad y detalle', base);
  p('Relación de luces', 'C.13.6.1', 'R = máx(l1; l2)/mín(l1; l2)', r.relacion);
  p('Límite de carga viva', 'C.13.6.1', 'Q = 2·(pesoPropio + cargaMuerta)', 2 * r.muerta, 'kN/m²');
  p('Luz libre mayor', 'C.9.5(c)', 'lnMayor = máx(l1 − c1/1000; l2 − c2/1000)', r.lnMayor, 'm');
  for (const i of [k, k + 1]) p('Espesor para ' + [280, 420, 520][i] + ' MPa', 'Tabla C.9.5(c)',
    (i === k ? 'ha' : 'hb') + ' = lnMayor·1000/' + r.divisores[i], r.hTabla[i], 'mm');
  p('Interpolación', 'Tabla C.9.5(c)', k ? 'fraccion = (fy − 420)/100' : 'fraccion = (fy − 280)/140', r.fraccion);
  p('Espesor mínimo', 'C.9.5.3.2', 'hm = máx(' + (califica ? 100 : 125) + '; ha + fraccion·(hb − ha))', r.hMinimo, 'mm');
  if (r.estribos) {
    p('Recubrimiento de barras', 'C.11.11.3.4', 'rec = recubrimiento + diametroEstribo', base.rec, 'mm');
    p('Canto mínimo', 'C.11.11.3', 'dmin = máx(150; 16·diametroEstribo)', Math.max(150, 16 * d.diametroEstribo), 'mm');
    p('Primera fila y paso máximo', 'C.11.11.3.3', 'smaxCm = dp/20', base.dp / 20, 'cm');
    p('Separación máxima de ramas', 'C.11.11.3.3', 'tmaxCm = mín(2·dp; mín(c1; c2)/(ramasEstribo − 1))/10',
      Math.min(2 * base.dp, Math.min(d.c1, d.c2) / (d.ramasEstribo - 1)) / 10, 'cm');
    p('Semiancho del brazo', 'Fig. CR11.11.3', 'g = (ramasEstribo − 1)·separacionRamas/2', (d.ramasEstribo - 1) * d.separacionRamas / 2, 'mm');
  }
  p('Canto medio', 'C.11.11', 'dp = h − rec − db', base.dp, 'mm');
  p('Área de barra', 'Geometría', 'Ab = π·db²/4', base.Ab, 'mm²');
  pasoMinimo(filas, 'Aplicabilidad y detalle', h, fy, base.Amin);
  p('Gancho', 'C.12.5', 'ldh = máx(150; 8·db; 0.24·fy·db/mín(√fc; 8.3))', r.ldh, 'mm');
  p('Empalme B', 'C.12.15', 'B = máx(300; 1.3·fy·db/(K·mín(√fc; 8.3)))', r.empalme, 'mm');
  for (const e of r.direcciones) {
    const id = 'Dirección ' + e.direccion;
    const datos = { ...base, ...e, le: e.lnEfectiva, bc: e.franjas.columna.ancho };
    const q = grupoPasos(filas, id, datos);
    q('Luz libre', 'Geometría', 'ln = l − (c)/1000', e.ln, 'm');
    q('Canto útil', 'Capas', e.d > base.dp ? 'd = dp + db/2' : 'd = dp − db/2', e.d, 'mm');
    if (r.abaco) {
      datos.lat = r.direcciones[2 - e.direccion].lAbaco;
      q('Lado mínimo para ábaco', 'C.13.2.5', 'Lmin = l/3', e.l / 3, 'm');
      q('Lado máximo', 'Proyecto', 'Lmax = l/2', e.l / 2, 'm');
      q('Vuelo desde la cara', 'C.13.2.6', 'vuelo = (1000·lAbaco − c)/2', e.vuelo, 'mm');
      if (califica) q('Canto negativo', 'C.13.3.7', 'dNeg = d + mín(hAbaco; vuelo/4)', e.dNeg, 'mm');
    }
    q('Luz efectiva', 'C.13.6.2', 'le = máx(ln; 0.65·l)', e.lnEfectiva, 'm');
    q('Momento estático', 'C.13-4', 'Mo = ' + (r.abaco ? 'qm' : 'qu') + '·lt·le²/8', e.Mo, 'kN·m');
    if (e.extremo) q('Espacio para gancho', 'C.13.3.4', 'Ldisp = c − rec', e.c - base.rec, 'mm');
    if (e.gancho) {
      q('Altura para el gancho', 'C.7.1', 'hg = d + db/2 − rec', e.gancho.libre, 'mm');
      q('Alto del gancho de ' + e.gancho.angulo + '°', 'C.7.1 y tabla C.7.2', 'alto = ' + (e.gancho.angulo === 90 ? 16 : 8) + '·db', e.gancho.alto, 'mm');
    }
    q('Franja de columna', 'C.13.2.1', 'bc = 500·mín(l; lt)', datos.bc, 'mm');
    q('Franja central', 'C.13.2.1', 'bm = 1000·lt − bc', e.franjas.central.ancho, 'mm');
    if (e.extremo) q('Incremento de reacción', 'Equilibrio del vano', 'extra = (0.70 − 0.26)·Mo/ln', e.extra, 'kN');
    if (r.abaco) {
      for (const seccion of e.secciones) {
        const junto = seccion.seccion === 'columna';
        const paso = grupoPasos(filas, id + ' · viga ancha en ' + (junto ? 'columna' : 'borde del ábaco'), { ...datos, ...seccion });
        const cita = 'C.11.11.1.1';
        paso('Distancia a la cara', cita, junto ? 'x = mín(d + hAbaco; vuelo)' : 'x = vuelo + d', seccion.x, 'mm');
        paso('Área resistente', cita, junto ? 'area = 1000·(lt·d + lat·hAbaco)' : 'area = 1000·lt·d', seccion.area, 'mm²');
        paso('Cortante', cita, 'Vu = qm·lt·(ln/2 − x/1000) + extra', seccion.Vu, 'kN');
        paso('Resistencia', cita, 'φVc = 0.75·0.17·mín(√fc; 8.3)·area/1000', seccion.phiVc, 'kN');
        paso('Uso', cita, 'U = Vu/phiVc', seccion.Vu / seccion.phiVc);
      }
    } else {
      q('Viga ancha', 'C.11.11.1.1', 'Vu = qu·lt·(ln/2 − d/1000) + extra', e.cortante.Vu, 'kN');
      pasosCorte(filas, id, e.cortante, e.lt, e.d, d.fc, { limite: true });
    }
    for (const [nombre, factor] of [['larga', califica ? .33 : .30], ['corta', .20], ['central', .22], ['retiro', .15]])
      q('Longitud ' + nombre, 'Fig. C.13.3.8', 'L = ' + factor + '·ln', e.longitudes[nombre], 'm');
    for (const [nombre, f] of Object.entries(e.franjas)) for (const [z, zona] of Object.entries(zonas)) {
      const a = f[z];
      if (!a) continue;
      const grupo = id + ' · ' + nombre + ', ' + zona;
      const b = f.ancho;
      const seccion = { ...datos, ...a, b, Mu: a.M, AsMin: a.AsMin ?? f.AsMin, comp: a.b, coef: e.momentos[z] / e.Mo, reparto: a.M / e.momentos[z] };
      const paso = grupoPasos(filas, grupo, seccion);
      paso('Momento de franja', 'C.13.6.3–6', 'M = coef·Mo·reparto', a.M, 'kN·m');
      if (a.b) paso('Ancho comprimido', 'Flexión negativa', 'comp = mín(b; 1000·lat)', a.b, 'mm');
      const bloque = a.b ? { ...seccion, b: a.b } : seccion;
      pasosDemanda(filas, grupo, bloque);
      if (a.As == null) continue;
      paso('Acero mínimo', 'C.13.3.1', a.b ? 'AsMin = Amin·(h·b + hAbaco·comp)/(1000·h)' : 'AsMin = Amin·b/1000', seccion.AsMin, 'mm²');
      paso('Acero adoptado', 'C.13.3.1', 'As = máx(AsReq; AsMin)', a.As, 'mm²');
      paso('Separación mínima', 'C.7.6.1', 'sminCm = (db + máx(25; db))/10', f.sMin / 10, 'cm');
      paso('Separación calculada', 'C.13.3.2', 'sCm = ⌊mín(Ab·b/As; 2·h; 450)/10⌋',
        a.s ? a.s / 10 : Math.floor(Math.min(a.sCalculo ?? base.Ab * b / a.As, f.sMax) / 10), 'cm',
        red => Math.floor(Math.min(red(base.Ab) * red(b) / red(a.As), f.sMax) / 10));
      if (!a.s) continue;
      paso('Barras', 'Franja completa', 'N = ⌈b/s⌉', a.barras, 'ud');
      paso('Acero provisto', 'Franja completa', 'Ap = Ab·b/s', a.AsProvisto, 'mm²');
      pasosCuantia(filas, grupo, d, r, a, f);
      pasosResistencia(filas, grupo, { ...a, ...momentoNominal(bloque, a.AsProvisto) }, bloque);
      if (a.bordeAbaco) {
        const borde = grupo + ' · borde del ábaco';
        const { t, M, As, corta } = a.bordeAbaco;
        const q = grupoPasos(filas, borde, { ...seccion, ...a.bordeAbaco });
        q('Posición relativa', 'Geometría', 't = vuelo/(1000·ln)', t);
        q('Momento en el borde', 'Equilibrio', 'Mb = máx(0; reparto·(Mi + (Mj − Mi)·t − 4·Mo·t·(1 − t)))', M, 'kN·m');
        q('Fracción desarrollada', 'C.12.2.2', 'corta = mín(1; máx(0; (200·ln − vuelo)/ld))', corta);
        q('Acero en el borde', 'Fig. C.13.3.8', 'Ae = AsProvisto·(1 + corta)/2', As, 'mm²');
        pasosResistencia(filas, borde, { d: e.d, AsProvisto: As, ...momentoNominal({ ...datos, b }, As) }, { ...datos, b });
      }
    }
  }
  for (const c of r.columnas) {
    pasosColumna(filas, { ...base, dp: r.dPunzonamiento }, c);
    if (c.bordeAbaco) pasosColumna(filas, base, c.bordeAbaco, true);
  }
}

function pasosColumna(filas, base, c, exterior = false) {
  const grupo = 'Columna ' + c.tipo + (c.direccion ?? '') + (exterior ? ' · borde del ábaco' : '');
  const [x, y] = c.lados, [tx, ty] = c.trib;
  const datos = { ...base, ...c, x, y, tx, ty, mx: c.libres.includes(0) ? 1 : 2, my: c.libres.includes(1) ? 1 : 2 };
  const p = grupoPasos(filas, grupo, datos);
  for (const [i, letra] of ['x', 'y'].entries()) {
    if (base.abaco) {
      const n = i + 1, libre = c.libres.includes(i);
      datos['u' + n] = libre ? 500 * base['lAbaco' + n] + base['c' + n] / 2 : 1000 * base['lAbaco' + n];
      p('Huella del ábaco ' + letra, 'Geometría', 'u' + n + ' = ' + (libre ? '500·lAbaco' + n + ' + c' + n + '/2' : '1000·lAbaco' + n), datos['u' + n], 'mm');
    }
    p('Lado ' + letra, 'C.11.11.1.2', letra + (exterior ? ' = u' : ' = c') + (i + 1) + ' + dp' + (c.libres.includes(i) ? '/2' : ''), c.lados[i], 'mm');
    if (c.libres.includes(i)) p('Ancho aferente ' + letra, 'Borde al ras', 't' + letra + ' = l' + (i + 1) + '/2 + c' + (i + 1) + '/2000', c.trib[i], 'm');
  }
  p('Perímetro', 'C.11.11.1.2', 'bo = my·x + mx·y', c.bo, 'mm');
  p('Área crítica', 'C.11.11.7', 'Ac = bo·dp', c.Ac, 'mm²');
  if (!c.libres.length) {
    [datos.e1, datos.e2] = base.direcciones.map(e => e.extra);
    p('Reacción adicional', 'Equilibrio de vanos', 'extra = e1 + e2', c.extra, 'kN');
  }
  p('Cortante neto', 'Área aferente', 'Vu = qu·(tx·ty − x·y/10^6) + extra' +
    (exterior ? ' + qw·u1·u2/10^6' : base.abaco ? ' + qw·(u1·u2 − x·y)/10^6' : ''), c.Vu, 'kN');
  p('Relación de lados', 'C.11-31', exterior ? 'beta = máx(u1; u2)/mín(u1; u2)' : 'beta = máx(c1; c2)/mín(c1; c2)', c.beta);
  p('Resistencia unitaria', 'C.11-31 a 33', 'φvc = 0.75·mín(√fc; 8.3)·mín(0.17·(1 + 2/beta); 0.083·(alfa·dp/bo + 2); 0.33)', c.phiVn, 'MPa');
  p('Resistencia total', 'C.11.11.2', 'φVc = (phiVn·Ac)/1000', c.phiVc, 'kN');
  p('Esfuerzo directo', 'C.11.11.7', 'v0 = Vu·1000/Ac', c.v0, 'MPa');
  if (c.libres.length) p('Límite para γf = 1', 'C.13.5.3.3(a)', c.tipo === 'esquina' ? 'Vlim = 0.5·phiVc' : 'Vlim = 0.75·phiVc', c.limite, 'kN');
  for (const t of c.transferencias) {
    const i = t.direccion - 1, j = 1 - i;
    const id = grupo + ' · D' + t.direccion + ' · ' + (t.gammaV ? 'excentricidad' : 'flexión');
    const s = { ...datos, ...base.direcciones[i], ...t, at: c.trib[j], ct: base.direcciones[j].c, b: t.ancho, Mu: t.Mf };
    const q = grupoPasos(filas, id, s);
    q('Momento transferido', t.normal ? 'C.13.6.3.6' : 'C.13-7', t.normal ? 'M = 0.30·Mo·at/lt' : 'M = 0.07·0.5·qLu·at·ln²', t.M, 'kN·m');
    if (c.tipo !== 'esquina') {
      q('Centroide', 'Comentario p. 226', 'xg = (n·b1²/2 + b1·b2)/bo', t.xg, 'mm');
      q('Inercia', 'Comentario p. 226', 'J = dp·(n·b1·((b1² + dp²)/12 + (b1/2 − xg)²) + b2·((b1 − xg)² + (m − 1)·xg²))', t.J, 'mm⁴');
      q('Fracción inicial', 'C.13-1', 'gf = 1/(1 + 2/3·√(b1/b2))', t.gf);
      q('Cara interna', 'C.11.11.7', 'vi = |v0 + (1 − gf)·M·10^6·(b1 − xg)/J|', t.dentro, 'MPa');
      q('Cara externa', 'C.11.11.7', 've = |v0 − (1 − gf)·M·10^6·xg/J|', t.fuera, 'MPa');
    }
    q('Esfuerzo adoptado', 'C.11.11.7', t.gammaV ? 'vu = máx(dentro; fuera)' : 'vu = |Vu·1000/Ac|', t.vu, 'MPa');
    q('Fracción de cortante', 'C.13.5.3', 'gammaV = 1 − gammaF', t.gammaV);
    if (exterior) continue;
    if (c.bordeAbaco) {
      s.ge = c.bordeAbaco.transferencias.find(v => v.direccion === t.direccion).gammaF;
      s.ut = datos['u' + (j + 1)];
    }
    q('Momento por flexión', 'C.13.5.3', base.abaco ? 'Mf = máx(gammaF; ge)·M' : 'Mf = gammaF·M', t.Mf, 'kN·m');
    q('Ancho efectivo', 'C.13.5.3.2', base.abaco?.califica ?
      'b = mín(ut; ct + ' + (c.libres.includes(j) ? '1.5' : '3') + '·(h + hAbaco))' : c.libres.includes(j) ? 'b = ct + 1.5·h' : 'b = ct + 3·h', t.ancho, 'mm');
    pasosDemanda(filas, id, s);
    if (t.s) q('Acero superior', 'C.13.5.3.4', 'Ad = Ab·b/s', t.AsDisponible, 'mm²');
    if (t.barrasExtra == null) continue;
    q('Barras extra', 'C.13.5.3.4', 'Ne = máx(0; ⌈(AsReq − AsDisponible)/Ab⌉)', t.barrasExtra, 'ud',
      red => Math.max(0, Math.ceil((red(t.AsReq) - red(t.AsDisponible)) / red(base.Ab))));
    q('Área final', 'C.13.5.3.4', 'Ap = AsDisponible + barrasExtra·Ab', t.AsProvisto, 'mm²');
    if (t.AsProvisto) pasosResistencia(filas, id, t, s);
  }
  if (c.estribos) return pasosEstribos(filas, base, c, grupo);
  const [v1, v2] = c.transferencias.map(t => t.vu);
  grupoPasos(filas, grupo, { ...datos, v1, v2 })('Uso de punzonamiento', 'C.11.11.7', 'U = máx(v1; v2)/phiVn', c.uso);
}

function pasosEstribos(filas, base, c, grupo) {
  const e = c.estribos, x = e.exterior, cita = 'C.11.11.7.2';
  const { menor, minimo, maximo } = limitesFilas(base.dp, base.sEstribo, base.direcciones);
  const { dobleArea, ejes } = propiedadesExterior(base, c, base.dp, e.alcance);
  const datos = { ...base, ...e, vcSolo: c.phiVn, bo: c.bo, menor, dobleArea,
    tx: c.trib[0], ty: c.trib[1], extra: c.extra, interior: c.vuMax };
  const p = grupoPasos(filas, grupo + ' · estribos', datos);
  datos.Av = p('Área de ramas', 'C.11.11.3.2', 'Av = brazos·ramasEstribo·π·diametroEstribo²/4',
    e.brazos * base.ramasEstribo * areaBarra(base.diametroEstribo), 'mm²');
  p('Hormigón', 'C.11.11.3.1', 'φvc = mín(vcSolo; 0.75·0.17·mín(√fc; 8.3))', e.phiVc, 'MPa');
  p('Acero', 'C.11.11.3.2', 'φvs = 0.75·Av·fyEstribo/(bo·sEstribo)', e.phiVs, 'MPa');
  p('Resistencia junto al apoyo', cita, 'φvn = mín(phiVc + phiVs; 0.75·0.5·mín(√fc; 8.3))', e.phiVn, 'MPa');
  p('Filas mínimas', 'Proyecto', 'Nmin = ⌈dp/sEstribo⌉', minimo);
  p('Filas máximas', 'Fig. C.13.3.8', 'Nmax = ⌊300·menor/sEstribo⌋', maximo);
  p('Alcance de ' + e.filas + ' filas', 'C.11.11.3.4', 'L = filas·sEstribo', e.alcance, 'mm');
  for (const i of [1, 2]) p('Extremo D' + i, cita, 'a' + i + ' = c' + i + '/2 + alcance + dp/2',
    base['c' + i] / 2 + e.alcance + base.dp / 2, 'mm');
  const ext = { ...datos, ...x, vn: e.phiVn };
  const q = grupoPasos(filas, grupo + ' · fuera de los estribos', ext);
  q('Área encerrada', cita, 'A = |dobleArea|/(2·10^6)', x.area, 'm²');
  q('Cortante exterior', cita, 'Vu = qu·(tx·ty − area) + extra', x.Vu, 'kN');
  q('Resistencia exterior', cita, 'φvn = 0.75·0.17·mín(√fc; 8.3)', x.phiVn, 'MPa');
  for (const t of x.transferencias) {
    const i = t.direccion - 1, eje = ejes[i];
    const paso = grupoPasos(filas, grupo + ' · exterior D' + t.direccion,
      { ...ext, ...t, ...eje, transversal: ejes[1 - i].ancho });
    paso('Centroide de la línea', cita, 'xg = momento/bo', eje.centro, 'mm');
    paso('Distancia extrema', cita, 'e = máx(max − centro; centro − min)', eje.e, 'mm');
    paso('Inercia de la línea', cita, 'J = dp·inercia', t.J, 'mm⁴');
    paso('Fracción de cortante', cita, t.gammaV ? 'γv = 1 − 1/(1 + 2/3·√(ancho/transversal))' : 'γv = 1 − 1', t.gammaV);
    paso('Esfuerzo exterior', cita, 'vu = Vu·1000/(bo·dp) + gammaV·M·10^6·e/J', t.vu, 'MPa');
  }
  q('Uso máximo', cita, 'U = máx(interior/vn; vuMax/phiVn)', c.uso);
}

module.exports = { pasosSinVigas };
