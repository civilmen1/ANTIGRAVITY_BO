const { positivo, enRango } = require('../../../frava-agua/src/calc/tanque');
const { resolverCaso, exigir } = require('../../../frava-muro/src/calc/empujes');
const { momentoNominal } = require('../../../frava-viga/src/calc/flexion');
const { areaBarra } = require('../../../frava-viga/src/calc/seccion');
const { detalleFlexion, desarrolloBase } = require('../../../frava-viga/src/calc/detalle');
const { repartirMomentos } = require('./directo');
const { armadoPanel } = require('./panel');
const { aceroRectangular, refuerzoTemperatura } = require('./tramo');

const { validarEstribos, reforzarColumna, limitesFilas } = require('./estribosSinVigas');

const zonas = { negInterior: 'apoyo interior', positivo: 'vano', negExterior: 'apoyo exterior' };
const ejes = [0, 1];

// C.13.3.4 y C.7.1.1–2. Gancho de las superiores de borde: 90° si cabe en el espesor. Si no, 180°.
// `longitud` se suma a la recta medida hasta el exterior del doblez (diámetro interior 6db, tabla C.7.2).
function ganchoBorde({ diametro: db, recubrimiento }, d) {
  const libre = d + db / 2 - recubrimiento;
  const recto = 16 * db <= libre;
  const angulo = recto ? 90 : 180, alto = recto ? 16 * db : 8 * db, extension = recto ? 12 * db : Math.max(4 * db, 65);
  return { angulo, alto, extension, libre, cabe: alto <= libre,
    longitud: extension + Math.PI * angulo / 180 * 3.5 * db - 4 * db };
}

function disenarDireccion(p, eje, transversal, qu, fcCorte, califica) {
  const { l, ln, d, extremo, vano, vuelo } = eje;
  const dNeg = d + (califica ? Math.min(p.hAbaco, vuelo / 4) : 0);
  const { l: lt } = transversal;
  // La aplicabilidad se informa por separado, incluso para relaciones mayores de dos.
  const reparto = repartirMomentos({ qu, l1: l, l2: lt, ln, vano }, false);
  const { Mo, momentos } = reparto;
  const sMin = p.diametro + Math.max(25, p.diametro);
  const franja = (ancho, magnitudes, columna = false) => {
    const { AsMin, sMax, armarFranja } = armadoPanel(p, ancho, sMin);
    const f = { ancho, AsMin, sMax, sMin };
    for (const k of Object.keys(zonas)) {
      const gruesa = califica && columna && k !== 'positivo' && magnitudes[k] !== null;
      const b = gruesa ? Math.min(ancho, 1000 * transversal.lAbaco) : ancho;
      const incremento = gruesa ? refuerzoTemperatura(p.hAbaco, p.fy).As * b / 1000 : 0;
      const a = armarFranja(magnitudes[k], gruesa ? dNeg : d, b, incremento);
      if (gruesa) {
        Object.assign(a, { b, AsMin: AsMin + incremento });
        if (a.s) {
          const Mi = momentos[k], Mj = k === 'negInterior' && extremo ? momentos.negExterior : momentos.negInterior;
          const t = vuelo / (1000 * ln);
          const M = Math.max(0, a.M / Mi * (Mi + (Mj - Mi) * t - 4 * Mo * t * (1 - t)));
          const { ld } = desarrolloBase(p);
          const corta = Math.min(1, Math.max(0, (200 * ln - vuelo) / ld));
          const As = a.AsProvisto * (1 + corta) / 2;
          const { phiMn, et } = momentoNominal({ b: ancho, d, fc: p.fc, fy: p.fy }, As);
          a.bordeAbaco = { M, As, phiMn, et, Mi, Mj, t, corta, cumple: phiMn >= M - 1e-9 && et >= .004 };
          a.cumpleCara = a.cumple;
          a.cumple = a.cumpleCara && a.bordeAbaco.cumple;
        }
      }
      if (a?.s) a.barras = Math.ceil(ancho / a.s - 1e-9);
      f[k] = a;
    }
    return f;
  };
  const franjas = {
    columna: franja(1000 * reparto.anchoFranjaColumna, reparto.franjaColumna, true),
    central: franja(1000 * reparto.anchoFranjaCentral, reparto.franjaCentral),
  };
  const extra = extremo ? (momentos.negInterior - momentos.negExterior) / ln : 0;
  const corte = (seccion, x, area) => {
    const Vu = qu * lt * (ln / 2 - x / 1000) + extra;
    const resistencia = .75 * .17 * Math.sqrt(fcCorte);
    const phiVc = vuelo ? resistencia * area / 1000 : resistencia * lt * d;
    return { seccion, x, area, Vu, phiVc, cumple: Vu <= phiVc };
  };
  // Área resistente en mm². Sin ábaco se conserva el orden de las operaciones original.
  const secciones = vuelo ? [
    corte('columna', Math.min(d + p.hAbaco, vuelo), 1000 * (lt * d + transversal.lAbaco * p.hAbaco)),
    corte('bordeAbaco', vuelo + d, 1000 * lt * d),
  ] : [corte('columna', d, 1000 * lt * d)];
  const cortante = secciones.reduce((a, b) => b.Vu / b.phiVc > a.Vu / a.phiVc ? b : a);
  const longitudes = { larga: (califica ? .33 : .30) * ln, corta: .20 * ln, central: .22 * ln, retiro: .15 * ln, entrega: .15 };
  return { ...eje, lt, ...reparto, gancho: extremo ? ganchoBorde(p, d) : null, franjas, extra, longitudes,
    ...(vuelo ? { dNeg, secciones } : {}), cortante };
}

// Comentario C.11.11.7. El origen está en la cara exterior del perímetro.
// n lados longitudinales y m transversales. Si falta uno transversal es el de x = 0.
function inerciaCritica(b1, b2, n, m, dp) {
  const xg = (n * b1 ** 2 / 2 + b1 * b2) / (n * b1 + m * b2);
  const J = dp * (n * b1 * ((b1 ** 2 + dp ** 2) / 12 + (b1 / 2 - xg) ** 2)
    + b2 * ((b1 - xg) ** 2 + (m - 1) * xg ** 2));
  return { b1, b2, n, m, xg, J };
}

function perimetro({ direcciones, qu, qLu, fcCorte, libres, qw, areaAbaco }, huella, dp, exterior) {
  const tipo = ['interior', 'borde', 'esquina'][libres.length];
  const alfa = 40 - 10 * libres.length;
  const lados = huella.map((c, i) => c + (libres.includes(i) ? dp / 2 : dp));
  const trib = direcciones.map(({ l, c }, i) => libres.includes(i) ? l / 2 + c / 2000 : l);
  const caras = ejes.map(i => libres.includes(i) ? 1 : 2);
  const bo = caras[1] * lados[0] + caras[0] * lados[1];
  const Ac = bo * dp;
  const extra = libres.length ? 0 : direcciones[0].extra + direcciones[1].extra;
  const interior = lados[0] * lados[1] / 1e6;
  const Vu = qu * (trib[0] * trib[1] - interior) + qw * (areaAbaco - (exterior ? 0 : interior)) + extra;
  // C.11-31 a C.11-33, en MPa con la raíz limitada por C.11.1.2.
  const beta = Math.max(...huella) / Math.min(...huella);
  const phiVn = .75 * Math.sqrt(fcCorte) * Math.min(.17 * (1 + 2 / beta), .083 * (alfa * dp / bo + 2), .33);
  const phiVc = phiVn * Ac / 1000, v0 = Vu * 1000 / Ac;
  const esquina = tipo === 'esquina';
  const limite = esquina ? .5 * phiVc : .75 * phiVc;
  const transferencias = (libres[0] === 1 ? [1, 0] : ejes).map(i => {
    const j = 1 - i, normal = libres.includes(i);
    const { ln, Mo, lt } = direcciones[i];
    const M = normal ? .3 * Mo * trib[j] / lt : .035 * qLu * trib[j] * ln ** 2;
    // En la esquina solo se admite γf = 1. No se ensaya flexión biaxial.
    const propiedades = {};
    let gammaF = 1, vu = Math.abs(v0);
    if (!esquina) {
      const inercia = inerciaCritica(lados[i], lados[j], caras[j], caras[i], dp);
      const { b1, b2, xg, J } = inercia;
      const gf = 1 / (1 + 2 / 3 * Math.sqrt(b1 / b2));
      const pendiente = (1 - gf) * M * 1e6 / J;
      const dentro = Math.abs(v0 + pendiente * (b1 - xg)), fuera = Math.abs(v0 - pendiente * xg);
      Object.assign(propiedades, inercia, { gf, dentro, fuera });
      const maximo = Math.max(dentro, fuera);
      if (!(normal && maximo > phiVn && Vu <= limite)) {
        gammaF = gf;
        vu = maximo;
      }
    }
    return { direccion: i + 1, normal, ...propiedades, M, gammaF, gammaV: 1 - gammaF,
      modo: gammaF === 1 ? 'flexion' : 'excentricidad', vu };
  });
  const vuMax = Math.max(...transferencias.map(t => t.vu));
  return { tipo, direccion: tipo === 'borde' ? libres[0] + 1 : null, libres, lados, trib, extra, alfa, beta,
    bo, Ac, Vu, phiVc, phiVn, v0, limite, transferencias, vuMax, uso: vuMax / phiVn,
    cumple: vuMax <= phiVn && (!esquina || Vu <= limite) };
}

function verificarColumna(p, datos, libres) {
  const { direcciones, dp, califica } = datos;
  const huella = p.hAbaco ? direcciones.map(({ lAbaco, c }, i) =>
    libres.includes(i) ? 500 * lAbaco + c / 2 : 1000 * lAbaco) : null;
  const areaAbaco = huella ? huella[0] * huella[1] / 1e6 : 0;
  const nodo = { ...datos, libres, areaAbaco };
  const columna = perimetro(nodo, [p.c1, p.c2], dp, false);
  if (huella) columna.bordeAbaco = perimetro(nodo, huella, dp - p.hAbaco, true);
  columna.transferencias = columna.transferencias.map((t, n) => {
    const i = t.direccion - 1, j = 1 - i;
    const { franjas, dNeg, d: base } = direcciones[i], d = dNeg ?? base;
    const normal = t.normal;
    const Mf = Math.max(t.gammaF, columna.bordeAbaco?.transferencias[n].gammaF ?? 0) * t.M;
    const banda = direcciones[j].c + (libres.includes(j) ? 1.5 : 3) * (califica ? p.h + p.hAbaco : p.h);
    const ancho = califica ? Math.min(banda, huella[j]) : banda;
    const seccion = { b: ancho, d, fc: p.fc, fy: p.fy };
    const AsReq = aceroRectangular(Mf, seccion);
    const { s } = normal ? franjas.columna.negExterior : franjas.columna.negInterior;
    const area = areaBarra(p.diametro);
    const AsDisponible = s ? area * ancho / s : 0;
    const barrasExtra = AsReq === null ? null : Math.max(0, Math.ceil((AsReq - AsDisponible) / area - 1e-9));
    const AsProvisto = barrasExtra === null ? null : AsDisponible + area * barrasExtra;
    const resistencia = AsProvisto ? momentoNominal(seccion, AsProvisto) : {};
    return { ...t, Mf, ancho, d, s,
      AsReq, AsDisponible, barrasExtra, AsProvisto, ...resistencia,
      cumple: AsDisponible > 0 && resistencia.et >= .004 };
  });
  return columna;
}

function verificarSinVigas(p) {
  const { h, fc, fy, diametro, recubrimiento, cargaViva, cargaMuerta, pesoHormigon, factorMuerta, factorViva } = p;
  exigir([h, recubrimiento, pesoHormigon, factorMuerta, factorViva].every(positivo),
    'Revise el espesor, recubrimiento, peso y factores de carga. Deben ser positivos.');
  exigir(enRango(fy, 280, 520), 'fy debe estar entre 280 y 520 MPa (tabla C.9.5(c)).');
  exigir(enRango(fc, 17, 70) && enRango(diametro, 8, 25), 'Use f’c entre 17 y 70 MPa y Ø entre 8 y 25 mm.');
  exigir([cargaMuerta, cargaViva].every(x => enRango(x, 0, Infinity)), 'Las cargas deben ser no negativas.');
  const estribos = validarEstribos(p);
  if (estribos) p = { ...p, recubrimiento: estribos.recubrimientoBarras };
  const dp = h - p.recubrimiento - diametro, dx = dp + diametro / 2, dy = dp - diametro / 2;
  exigir(dy > 0, 'El espesor no permite colocar las dos capas.');
  const geometria = [1, 2].map(i => {
    const l = p['l' + i], c = p['c' + i], vano = p['vano' + i], vanos = p['vanos' + i];
    exigir(positivo(l) && positivo(c) && c < 1000 * l, 'Revise la luz y la columna en dirección ' + i + '.');
    exigir(['interior', 'extremo'].includes(vano), 'Seleccione vano interior o extremo en dirección ' + i + '.');
    exigir(Number.isInteger(vanos) && vanos > 0, 'Indique un número entero positivo de vanos en dirección ' + i + '.');
    return { direccion: i, l, c, ln: l - c / 1000, vano, vanos, extremo: vano === 'extremo' };
  });
  const { hAbaco = 0 } = p;
  exigir(hAbaco === 0 || positivo(hAbaco), 'Indique una proyección positiva bajo la losa o cero para omitir el ábaco.');
  const faltas = [];
  if (hAbaco) {
    if (hAbaco < h / 4) faltas.push('proyección ≥ h/4');
    for (const e of geometria) {
      const lado = p['lAbaco' + e.direccion], nombre = 'Lado del ábaco en ' + e.direccion;
      exigir(positivo(lado), nombre + '. Introduzca un valor positivo en metros.');
      const vuelo = (1000 * lado - e.c) / 2;
      exigir(vuelo >= hAbaco, nombre + '. Aumente el vuelo hasta la proyección bajo la losa (C.13.2.6).');
      exigir(vuelo >= (dp + hAbaco) / 2, nombre + '. Aumente el vuelo hasta dp/2 para contener la sección crítica.');
      exigir(lado <= e.l / 2, nombre + '. Reduzca el lado a media luz como máximo.');
      if (lado < e.l / 3 - 1e-9) faltas.push('lado en ' + e.direccion + ' ≥ l' + e.direccion + '/3');
      Object.assign(e, { vuelo, lAbaco: lado });
    }
  }
  const califica = !!hAbaco && !faltas.length;
  const qw = factorMuerta * pesoHormigon * hAbaco / 1000;
  const qEquivalente = hAbaco ? qw * p.lAbaco1 * p.lAbaco2 / (p.l1 * p.l2) : 0;
  const extremos = ejes.filter(i => geometria[i].extremo);
  const lnMayor = Math.max(...geometria.map(e => e.ln));
  const divisores = califica ? (extremos.length ? [36, 33, 31] : [40, 36, 34]) : extremos.length ? [33, 30, 28] : [36, 33, 31];
  const k = fy <= 420 ? 0 : 1;
  const fraccion = k ? (fy - 420) / 100 : (fy - 280) / 140;
  const hTabla = divisores.map(n => lnMayor * 1000 / n);
  const hMinimo = Math.max(califica ? 100 : 125, hTabla[k] + fraccion * (hTabla[k + 1] - hTabla[k]));
  const pesoPropio = pesoHormigon * h / 1000, muerta = cargaMuerta + pesoPropio;
  const qDu = factorMuerta * muerta, qLu = factorViva * cargaViva, qu = qDu + qLu;
  const relacion = Math.max(p.l1, p.l2) / Math.min(p.l1, p.l2);
  const fcCorte = Math.min(fc, 8.3 ** 2); // C.11.1.2, solo para cortante
  const exterior = geometria.findIndex(e => e.ln === lnMayor);
  const direcciones = geometria.map((e, i) => disenarDireccion(p, { ...e, d: i === exterior ? dx : dy },
    geometria[1 - i], qu + qEquivalente, fcCorte, califica));
  const apoyos = [[], ...extremos.map(i => [i])];
  if (extremos.length === 2) apoyos.push(extremos);
  const datos = { direcciones, dp: dp + hAbaco, qu, qLu, fcCorte, qw, califica };
  const columnas = apoyos.map(a => verificarColumna(p, datos, a));
  if (estribos) for (const c of columnas) {
    const e = reforzarColumna(p, c, datos);
    c.estribos = e;
    if (e) {
      c.uso = Math.max(c.vuMax / e.phiVn, e.exterior.vuMax / e.exterior.phiVn);
      c.cumple = e.cumple;
    }
  }
  const perimetros = columnas.flatMap(c => c.bordeAbaco ? [c, c.bordeAbaco] : [c]);
  const { ldh, empalme } = detalleFlexion({ fc, fy, diametro }, diametro * 2);
  const controles = {
    cumpleEspesor: h >= hMinimo - 1e-9,
    cumpleMetodo: Math.min(p.vanos1, p.vanos2) >= 3 && relacion <= 2 && cargaViva <= 2 * muerta,
    cumpleFlexion: direcciones.every(e => Object.values(e.franjas).every(f => Object.keys(zonas).every(z => f[z]?.cumple ?? true))),
    cumpleCortante: direcciones.every(e => e.cortante.cumple),
    cumplePunzonamiento: perimetros.every(c => c.cumple),
    cumpleTransferencia: columnas.every(c => c.transferencias.every(t => t.cumple)),
  };
  return { pesoPropio, muerta, qDu, qLu, qu, relacion, lnMayor, divisores, fraccion, hTabla, hMinimo,
    estribos, abaco: hAbaco ? { califica, qEquivalente } : null, ...(hAbaco ? { qw, faltas } : {}),
    dPunzonamiento: dp + hAbaco, direcciones, columnas, ldh, empalme, uso: Math.max(...perimetros.map(c => c.uso)),
    ...controles, cumple: Object.values(controles).every(Boolean) };
}

function calcularSinVigas(datos) {
  const salida = resolverCaso(datos, verificarSinVigas);
  const { resultado: r, avisos, notas } = salida;
  if (!r) return salida;
  if (r.estribos) {
    datos = { ...datos, recubrimiento: r.estribos.recubrimientoBarras };
    const tipos = r.columnas.filter(c => c.estribos).map(c => c.tipo + (c.direccion ? ' ' + c.direccion : ''));
    avisos.push(tipos.length ? 'Columnas con estribos de punzonamiento: ' + tipos.join(', ') + '.' : 'Ninguna columna necesita estribos.');
    if (datos.h < 250) avisos.push('Con h menor de 250 mm puede ser difícil anclar los estribos (CR11.11.3).');
  }
  notas.push('NSR-10 Título C. Solo gravedad uniforme (C.13.6.1.5). No usar como sistema de resistencia sísmica (C.13.1.9, p. 262).',
    'Vanos contiguos iguales. Compruebe diferencias de hasta un tercio y desalineación de columnas hasta 10 % (C.13.6.1).',
    (r.abaco ? 'Sin capiteles,' : 'Sin ábacos, capiteles,') + (r.estribos ? ' vigas de borde ni pernos con cabeza.' : ' vigas de borde ni refuerzo de cortante.') + ' Sin aberturas cerca de columnas (C.11.11.6, p. 225).',
    'Columnas exteriores al ras. En borde paralelo se mantiene el armado por metro. Pasar al menos dos barras inferiores por dirección dentro del refuerzo de columna (C.13.3.8.5).',
    'En esquina solo se admite transferencia por flexión con Vu ≤ 0.50φVc. No se analiza excentricidad en dos ejes.',
    'Las cantidades por franja son teóricas. La planilla ajusta el reparto de cada media franja para colocar las barras de integridad y cubrir el borde paralelo.',
    'Las barras sobre apoyos interiores se comparten con el panel vecino. Evite contarlas dos veces.');
  if (r.abaco) notas.push('Sin armadura inferior propia del ábaco. Los ábacos no son contiguos.');
  if (r.abaco && !r.abaco.califica) avisos.push('Descolgado. Solo cuenta para el cortante. Para C.13.2.5 falta ' + r.faltas.join(' y ') + '.');
  if (!r.cumpleEspesor) avisos.push('Aumente h al mínimo de la tabla C.9.5(c), pp. 144–145.');
  if (!r.cumpleMetodo) avisos.push('C.13.6.1, p. 272. Revise los vanos (≥ 3), la relación de luces (≤ 2) y la carga viva (≤ 2 veces la muerta). Use otro método si excede estos límites.');
  for (const e of r.direcciones) {
    const prefijo = 'Dirección ' + e.direccion + '. ';
    if (!e.cortante.cumple) avisos.push(prefijo + 'Aumente h por cortante como viga ancha (C.11.11.1.1).');
    if (e.extremo && e.c - datos.recubrimiento < 1000 * e.longitudes.entrega) {
      avisos.push(prefijo + 'Amplíe la columna de borde para alojar la entrega inferior de 150 mm (fig. C.13.3.8).');
    }
    if (e.extremo && r.ldh > e.c - datos.recubrimiento) avisos.push(prefijo + 'El gancho no cabe. Amplíe la columna de borde (C.13.3.4 y C.12.5).');
    if (e.gancho && !e.gancho.cabe) avisos.push(prefijo + 'El gancho de borde no cabe en el espesor. Aumente h o use barras más delgadas (C.13.3.4 y C.7.1).');
    for (const [nombre, f] of Object.entries(e.franjas)) for (const [z, zona] of Object.entries(zonas)) {
      if (f[z]?.bordeAbaco?.cumple === false) avisos.push(prefijo + zona + '. En el borde del ábaco a flexión use más acero o un ábaco más grande.');
      if (f[z] && !(f[z].cumpleCara ?? f[z].cumple)) avisos.push(prefijo + nombre + ', ' + zona + '. Aumente h o cambie Ø (C.7.6.1, C.10.3.5 y C.13.3.2).');
    }
  }
  for (const c of r.columnas) {
    const apoyo = 'Columna ' + c.tipo + (c.direccion ? ' ' + c.direccion : '') + '. ';
    if (c.bordeAbaco?.cumple === false) avisos.push(apoyo + 'Por punzonamiento exterior use un ábaco más grande o una losa más gruesa.');
    if (c.estribos) {
      const e = c.estribos;
      if (c.vuMax > e.phiVn) avisos.push(apoyo + (c.vuMax > .75 * .5 * Math.min(8.3, Math.sqrt(datos.fc))
        ? 'Se supera el tope de 0.5√f’c. Aumente el espesor de la losa.'
        : 'Use más ramas, mayor diámetro o filas más juntas.'));
      if (e.filas > limitesFilas(r.dPunzonamiento, datos.sEstribo, r.direcciones).maximo)
        avisos.push(apoyo + 'Las filas mínimas superan el largo de las barras superiores. Revise el paso o aumente la columna para prescindir de estribos.');
      if (!e.exterior.cumple)
        avisos.push(apoyo + 'Fuera de los estribos, use una losa más gruesa o una columna mayor.');
    } else if (!c.cumple) avisos.push(apoyo + (r.estribos ? 'Los estribos no cubren la esquina. ' : '') + 'Aumente el espesor o la columna por punzonamiento (C.11.11.7 y C.13.5.3.3(a)).');
    for (const t of c.transferencias) if (!t.cumple) avisos.push(apoyo + 'Dirección ' + t.direccion + '. Aumente h o cambie el armado de transferencia (C.13.5.3.4 y C.10.3.5).');
  }
  return salida;
}

module.exports = { calcularSinVigas, zonas };
