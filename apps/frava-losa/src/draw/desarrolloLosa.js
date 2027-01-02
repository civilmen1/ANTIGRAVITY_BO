const { minimoNervio, cuantiaLoseta, pasosCuantia } = require('./cuantiasLosa');
const { capasEsquina } = require('../calc/panel');
const { num: numeroVisible } = require('../../../frava-canal/src/draw/numero');
const { areaBarra } = require('../../../frava-viga/src/calc/seccion');
const { desarrollo, grupoPasos, pasosCorte, pasoMinimo, pasosReparto } = require('../../../frava-muro/src/draw/desarrolloArmado');
const { pasosDemanda, pasosResistencia } = require('../../../frava-viga/src/draw/desarrolloViga');
const { momentoNominal } = require('../../../frava-viga/src/calc/flexion');
const { catalogo } = require('../calc/catalogoSobopret');
const { opciones } = require('../ui/datos');
const { franjas } = require('../calc/notas');

function directo(filas, d, r) {
  const { l1, l2, ln, vano, bordeExterior } = d;
  const paso = grupoPasos(filas, 'Luces y franjas', { ...d, ...r, le: r.lnEfectiva, bc: r.anchoFranjaColumna });
  paso('Relación de luces', 'C.13.6.1.2', 'm = l2/l1', l2 / l1);
  paso('Luz efectiva', 'C.13.6.2', 'le = máx(ln; 0.65·l1)', r.lnEfectiva, 'm');
  paso('Momento estático', 'C.13-4', 'Mo = qu·l2·le²/8', r.Mo, 'kN·m');
  paso('Franja de columna', 'C.13.2.1', 'bc = mín(l1; l2)/2', r.anchoFranjaColumna, 'm');
  paso('Franja central', 'C.13.2.1', 'bm = l2 − bc', r.anchoFranjaCentral, 'm');
  const borde = vano === 'extremo' ? ' · ' + opciones.bordeExterior[bordeExterior] : '';
  for (const [clave, nombre, fraccion] of [['negInterior', 'Negativo interior', 0.75], ['positivo', 'Positivo', 0.6], ['negExterior', 'Negativo exterior']]) {
    const M = r.momentos[clave];
    if (M == null) continue;
    const Mc = r.franjaColumna[clave];
    const p = grupoPasos(filas, nombre, { ...d, M, Mo: r.Mo, k: M / r.Mo, f: fraccion, Mc });
    p('Momento total', 'C.13.6.3 · ' + vano + borde, 'M = k·Mo', M, 'kN·m');
    p('Columna', 'C.13.6.4 · αf1 = 0', fraccion ? 'Mc = f·M' : 'Mc = (1 − 0.25·mín(betaT; 2.5)/2.5)·M', Mc, 'kN·m');
    p('Central', 'C.13.6.4', 'Mm = M − Mc', r.franjaCentral[clave], 'kN·m');
  }
}

function vigueta(filas, d, r, ficha) {
  const { paso, h, fc } = d;
  const p = grupoPasos(filas, 'Vigueta · flexión y cortante', { ...d, ...r, complemento: r.anchoComplemento });
  p('Momento mayorado', 'Tramo simple', 'Mu = qu·ln²/8', r.Mu, 'kN·m/m');
  for (const [serie, m] of Object.entries(ficha.momentos)) {
    if (m != null) filas.push(['Vigueta · flexión y cortante', serie + (serie === r.serie ? ' · elegida' : ''),
      `SOBOPRET · ${paso} × ${h} mm`, 'M = Mficha·9.80665/1000', `${m}·9.80665/1000`, r.series[serie].momento, 'kN·m/m']);
  }
  p('Carga por nervio', 'Ancho tributario', 'wu = qu·paso/1000', r.wu, 'kN/m');
  p('Cortante', 'Tramo simple', 'Vu = wu·ln/2', r.Vu, 'kN');
  p('Canto útil estimado', 'C.11.3.1', 'd = 0.8·h', r.d, 'mm');
  p('Ancho del nervio', 'SOBOPRET', 'bw = paso − complemento', r.bw, 'mm');
  pasosCorte(filas, 'Nervio', r, r.bw / 1000, r.d, fc);
  pasosCorte(filas, 'Sección maciza', { phiVc: r.phiVcMacizo }, paso / 1000, r.d, fc);
  const largo = grupoPasos(filas, 'Longitudes', { ...d, ...r });
  largo('Macizado por apoyo', 'Múltiplos de 5 cm', 'Lm = máx(0; ⌈(Vu − phiVc)·20/wu⌉/20)', r.macizado, 'm',
    red => Math.max(0, Math.ceil((red(r.Vu) - red(r.phiVc)) * 20 / red(r.wu)) / 20));
  largo('Largo total', 'Dos entregas', 'L = ln + 2·apoyo/1000', r.largoVigueta, 'm');
}

function geometria(filas, d, r) {
  const { h, hf, bw, s, ln, aligeramiento } = d;
  const p = grupoPasos(filas, 'Geometría del nervio', { ...d, ...r, libre: s - bw, sr: r.separacionRiostras });
  const g = r.geometria;
  p('Altura bajo loseta', 'Geometría', 'resalto = h − hf', h - hf, 'mm');
  p('Espacio libre', 'C.8.13', 'libre = s − bw', s - bw, 'mm');
  p('Altura máxima', 'C.8.13.2', 'hm = 5·bw', g.alturaMaxima, 'mm');
  p('Separación máxima entre nervios', 'C.8.13', 'sm = mín(2.5·h; 1200)', g.separacionMaxima, 'mm');
  p('Loseta mínima', 'C.8.13 · ' + aligeramiento, aligeramiento === 'permanente' ?
    'hfmin = máx(40; libre/20)' : 'hfmin = máx(50; libre/12)', g.losetaMinima, 'mm');
  p('Ancho del ala', 'C.8.12.2', 'bf = mín(s; ln·1000/4; bw + 16·hf)', r.bf, 'mm');
  p('Separación de riostras', 'C.8.13.3', 'sr = mín(10·h; 4000)', r.separacionRiostras, 'mm');
  p('Riostras', 'C.8.13.3', 'n = máx(0; ⌈ln·1000/sr⌉ − 1)', r.riostras, 'ud',
    red => Math.max(0, Math.ceil(red(ln) * 1000 / red(r.separacionRiostras)) - 1));
  p('Espesor equivalente', 'Volumen por m²', 'he = hf + bw·(h − hf)/s', hf + bw * (h - hf) / s, 'mm');
}

// La fórmula compartida usa mm también para el área. Convertir solo el resultado de s.
function pasosRepartoCm(filas, grupo, datos) {
  if (datos.s == null) return;
  const indice = filas.length;
  pasosReparto(filas, grupo, datos);
  const [, concepto, cita, formula, cuenta, s, , entero] = filas[indice];
  filas[indice] = [grupo, concepto, cita, 'sCm = (' + formula.split(' = ')[1] + ')/10',
    '(' + cuenta + ')/10', s / 10, 'cm', red => entero(red) / 10];
}

function flexion(filas, grupo, d, r, f, capa) {
  const { fc, fy, diametro: db, h, hf } = d;
  const b = d.bw ?? 1000, bf = f.bf ?? b;
  const seccion = { fc, fy, b, bf, hf, forma: !!f.bf, d: f.d };
  pasosDemanda(filas, grupo, { ...seccion, Mu: f.M, AsReq: f.AsReq }, r.nervio ? 'mm²' : 'mm²/m');
  if (f.AsReq == null) return;
  const datos = { ...seccion, ...f, db, AsMin: r.AsMin };
  const p = grupoPasos(filas, grupo, datos);
  if (r.nervio) {
    const { ancho, base, AsMin, cita } = minimoNervio(d, r, f);
    datos.ancho = ancho;
    datos.Amin = p('Mínimo por sección', 'C.10.5.1–2', 'Amin = máx(0.25·√fc; 1.4)·ancho·d/fy',
      base, 'mm²');
    datos.AsMin = p('Mínimo aplicable', cita, 'AsMin = mín(Amin; 4·AsReq/3)', AsMin, 'mm²');
    if (f.bf) {
      if (!f.barras) return;
      p('Acero de ' + f.barras + ' barras halladas por búsqueda', 'Por nervio', 'Ap = barras·π·db²/4', f.AsProvisto, 'mm²');
    } else p('Acero superior continuo', 'Por nervio', 'As = máx(AsReq; AsMin)', f.As, 'mm²');
  } else {
    p('Acero adoptado', 'Por metro', 'As = máx(AsReq; AsMin)', f.As, 'mm²/m');
    if (capa?.startsWith('superior')) {
      p('Acero adicional sin descontar barras de borde', 'C.13.3.6', 'Aad = As − 0', f.As, 'mm²/m');
    }
    if ('AsPanel' in f) {
      if (f.AsPanel == null) return;
      datos.sp = (capa === 'inferiorA' ? r.armado.aPos : r.armado.bPos).s;
      p('Acero del panel', 'CR13.3.6', 'AsPanel = 1000·π·db²/(4·sp)', f.AsPanel, 'mm²/m');
      p('Acero adicional requerido', 'CR13.3.6', 'AsAdicional = máx(0; As − AsPanel)', f.AsAdicional, 'mm²/m');
      if (f.AsProvisto == null) return;
      pasosRepartoCm(filas, grupo, { As: f.AsAdicional, s: f.s, db, h, k: 2 });
      p(f.s ? 'Acero total' : 'Bastan las barras del panel', 'CR13.3.6',
        f.s ? 'Ap = AsPanel + 1000·π·db²/(4·s)' : 'Ap = AsPanel + 0', f.AsProvisto, 'mm²/m');
    } else if (r.armado) pasosRepartoCm(filas, grupo, { ...f, db, h, k: 2 });
    else if (f.s) {
      datos.sm = r.sMax;
      p('Separación entre ejes', 'C.10.6.4', 'sCm = ⌊mín(1000·π·db²/(4·As); sm)/10⌋', f.s / 10, 'cm',
        red => Math.floor(Math.min(1000 * Math.PI * red(db) ** 2 / (4 * red(f.As)), red(r.sMax)) / 10));
      p('Acero provisto', 'Por metro', 'Ap = 1000·π·db²/(4·s)', f.AsProvisto, 'mm²/m');
    }
  }
  const Ap = f.AsProvisto ?? (r.nervio ? f.As : null);
  if (!Ap) return;
  pasosCuantia(filas, grupo, d, r, f);
  const enAla = !!f.bf && Ap * fy <= 0.85 * fc * bf * hf;
  const alas = f.bf && !enAla ? 0.85 * fc * (bf - b) * hf / fy : 0;
  const bloque = momentoNominal({ ...seccion, b: enAla ? bf : b }, Ap - alas);
  pasosResistencia(filas, grupo, { ...bloque, ...f, AsProvisto: Ap, enAla }, seccion, r.nervio ? 'kN·m' : 'kN·m/m');
}

function panel(filas, d, r) {
  const { la, caso, fc } = d;
  const c = r.coeficientes;
  const tabla = ` · caso ${caso}, m = ${numeroVisible(r.m)}`;
  const p = grupoPasos(filas, 'Panel · geometría', { ...d, ...r });
  p('Relación de luces', 'C.13.9', 'm = la/lb', r.m);
  p('Espesor mínimo', 'C.9-13', 'hm = máx(90; 1000·lb·(0.8 + fy/1400)/(36 + 9·lb/la))', r.hMinimo, 'mm');
  p('Canto en la luz larga', 'C.13.3', 'dB = dA − diametro', r.dB, 'mm');
  for (const eje of ['a', 'b']) {
    const grupo = 'Reparto · luz ' + eje;
    const q = c['q' + eje], l = d['l' + eje];
    const datos = { ...r, ...c, q, l, Vub: r.cortante.Vub, la };
    const paso = grupoPasos(filas, grupo, datos);
    datos.w = paso('Carga en ' + eje, 'C.13.9-4' + tabla, 'w = q·qu', q * r.qu, 'kN/m²');
    paso('Cortante', 'C.13.9.9–10', 'Vu = w·l/2', r.cortante['Vu' + eje], 'kN/m');
    pasosCorte(filas, grupo, { phiVc: r.cortante['phiVc' + eje] }, 1, eje === 'a' ? r.dA : r.dB, fc, { limite: true, unidad: 'kN/m' });
    if (eje === 'b') paso('Carga en viga corta', 'C.13.9.10', 'wvc = máx(Vub; qu·la/3)', r.cargaVigaCorta, 'kN/m');
    for (const sufijo of ['Pos', 'Neg', 'NegDiscontinuo']) {
      const clave = eje + sufijo, f = r.armado[clave];
      if (!f) continue;
      const nombre = 'Momento ' + franjas[clave];
      const [origen, formula] = sufijo === 'Pos' ? ['C.13.9-2 y 3' + tabla, `M = (C${eje}PosD·qDu + C${eje}PosL·qLu)·l²`] :
        sufijo === 'Neg' ? ['C.13.9-1' + tabla, `M = C${eje}Neg·qu·l²`] : ['C.13.9.4', 'M = Mpos/3'];
      grupoPasos(filas, nombre, { ...datos, Mpos: r.armado[eje + 'Pos'].M })(nombre, origen, formula, f.M, 'kN·m/m');
      flexion(filas, nombre, d, r, f);
    }
  }
  const e = r.esquinas;
  if (e) {
    const paso = grupoPasos(filas, 'Esquinas exteriores', { ...r.momentos, lb: d.lb });
    paso('Momento de esquina', 'C.13.3.6.1', 'M = máx(MaPos; MbPos)', e.M, 'kN·m/m');
    paso('Lado del refuerzo de esquina', 'C.13.3.6.3', 'lado = lb/5', e.lado, 'm');
    for (const [k, nombre] of Object.entries(capasEsquina)) flexion(filas, nombre, d, r, e[k], k);
  }
}

function divisoresTramo({ tramo, apoyoExterior, ln, vanos }) {
  const simple = tramo === 'simple', vol = tramo === 'voladizo', interior = tramo === 'interior';
  return {
    positivo: simple ? 8 : interior ? 16 : apoyoExterior === 'libre' ? 11 : 14,
    negativoInterior: vol ? 2 : ln <= 3 ? 12 : interior ? 11 : vanos === 2 ? 9 : 10,
    negativoExterior: apoyoExterior === 'viga' ? 24 : 16,
  };
}

function tramo(filas, d, r, zonas) {
  const { tramo, vanos, apoyoExterior, fc, h } = d;
  const simple = tramo === 'simple', vol = tramo === 'voladizo', interior = tramo === 'interior';
  const origen = simple || vol ? 'Estática · ' + tramo :
    `C.13.5.5.3 · ${tramo}, ${vanos} vanos${interior ? '' : ', ' + apoyoExterior}`;
  const K = (r.nervio ? { simple: 16, extremo: 18.5, interior: 21, voladizo: 8 } :
    { simple: 20, extremo: 24, interior: 28, voladizo: 10 })[tramo];
  const divisores = divisoresTramo(d);
  const datos = { ...d, ...r, K, wu: r.wu ?? r.qu };
  const grupo = 'Tramo ' + tramo;
  const p = grupoPasos(filas, grupo, datos);
  if (r.nervio) p('Carga por nervio', 'Ancho tributario', 'wu = qu·s/1000', r.wu, 'kN/m');
  p('Espesor mínimo', 'Tabla C.9.5(a) · ' + tramo, 'hm = ln·1000·(0.4 + fy/700)/K', r.hMinimo, 'mm');
  const unidad = r.nervio ? 'kN' : 'kN/m';
  p('Cortante', origen, vol ? 'Vu = wu·ln' : tramo === 'extremo' ? 'Vu = 1.15·wu·ln/2' : 'Vu = wu·ln/2', r.Vu, unidad);
  pasosCorte(filas, grupo, r, (d.bw ?? 1000) / 1000, r.d, fc, { limite: true, aumento: r.nervio ? 1.1 : 1, unidad });
  for (const [clave, f] of Object.entries(r.nervio ?? r.franjas)) {
    if (!f) continue;
    const nombre = 'Momento ' + zonas[clave];
    grupoPasos(filas, nombre, datos)(nombre, origen, `M = wu·ln²/${divisores[clave]}`, f.M, r.nervio ? 'kN·m' : 'kN·m/m');
    flexion(filas, nombre, d, r, f);
  }
  if (r.temperatura) {
    pasosRepartoCm(filas, 'Repartición', { ...r.temperatura, db: d.diametro, h, k: 5 });
    pasosCuantia(filas, 'Repartición', d, r, r.temperatura);
  }
}

function desarrolloLosa(tipo, d, r, zonas) {
  const filas = [];
  if (tipo === 'directo') {
    directo(filas, d, r);
    return desarrollo(filas, d);
  }
  const { h, hf, s, bw, fy, paso } = d;
  if (r.nervio) geometria(filas, d, r);
  const ficha = catalogo.find(f => f.h === h && f.paso === paso);
  const datos = { ...d, ...r, pp: r.pesoPropio, he: r.nervio ? hf + bw * (h - hf) / s : h,
    libre: s - bw, resalto: h - hf, peso: ficha?.peso, db: d.diametro, rec: d.recubrimiento };
  const p = grupoPasos(filas, 'Cargas y sección', datos);
  if (ficha) p('Peso propio', `SOBOPRET · ${paso} × ${h} mm`, 'pp = peso·9.80665/1000', r.pesoPropio, 'kN/m²');
  else p('Peso propio', 'Por m²', r.nervio ? 'pp = pesoHormigon·he/1000 + pesoAligeramiento' : 'pp = pesoHormigon·h/1000', r.pesoPropio, 'kN/m²');
  datos.D = p('Carga muerta', 'C.9-2', 'D = factorMuerta·(pp + cargaMuerta)', r.qDu ?? d.factorMuerta * (r.pesoPropio + d.cargaMuerta), 'kN/m²');
  datos.L = p('Carga viva', 'C.9-2', 'L = factorViva·cargaViva', r.qLu ?? d.factorViva * d.cargaViva, 'kN/m²');
  p('Carga mayorada', 'C.9-2', 'qu = D + L', r.qu, 'kN/m²');
  if (r.direcciones) {
    require('./desarrolloSinVigas').pasosSinVigas(filas, d, r);
    return desarrollo(filas, d);
  }
  if (!ficha) {
    p('Canto útil', 'Geometría', (r.armado ? 'dA' : 'd') + ' = h − rec − db/2', r.dA ?? r.d, 'mm');
    if (!r.nervio) {
      p('Área de una barra', 'Geometría', 'Ab = π·db²/4', areaBarra(d.diametro), 'mm²');
      pasoMinimo(filas, 'Cargas y sección', h, fy, r.AsMin);
      if (r.armado) p('Separación máxima', 'C.13.3', 'smCm = mín(2·h; 450)/10', r.sMax / 10, 'cm');
      else {
        p('Esfuerzo de servicio', 'C.10.6.4', 'fs = 2·fy/3', r.fs, 'MPa');
        p('Fisuración', 'C.10.6.4', 'sfCm = mín(380·280/fs − 2.5·rec; 300·280/fs)/10', r.sFisura / 10, 'cm');
        p('Separación máxima', 'C.7.6.5 y C.10.6.4', 'smCm = mín(3·h; 450; sFisura)/10', r.sMax / 10, 'cm');
      }
    }
  }
  if (ficha) vigueta(filas, d, r, ficha);
  else if (r.armado) panel(filas, d, r);
  else tramo(filas, d, r, zonas);
  if (r.loseta) {
    pasoMinimo(filas, 'Repartición en loseta', hf ?? 50, fy ?? 420, r.loseta.As);
    const loseta = grupoPasos(filas, 'Repartición en loseta', { hf: hf ?? 50, As: r.loseta.As });
    loseta('Cuantía mínima de la loseta', 'C.7.12.2.1', 'ρmin = 100·As/(1000·hf)', cuantiaLoseta(d, r), '%');
    loseta('Separación máxima', 'C.7.12', 'smCm = mín(5·hf; 450)/10', r.loseta.sMax / 10, 'cm');
  }
  return desarrollo(filas, d);
}

module.exports = { divisoresTramo, desarrolloLosa };
