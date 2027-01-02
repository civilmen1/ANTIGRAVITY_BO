const { num: numeroVisible } = require('../../../frava-canal/src/draw/numero');
const { positivo } = require('../../../frava-agua/src/calc/tanque');
const { exigir } = require('../../../frava-muro/src/calc/empujes');
const { seccionViga, areaBarra } = require('./seccion');
const { factorBeta1 } = require('./flexion');
const { detalleFlexion } = require('./detalle');
const { dimensionarCortante } = require('./cortante');
const { resolverViga } = require('./observaciones');

const paso = x => 10 * Math.floor(x / 10 + 1e-9);
const intervalos = (l, s) => Math.ceil(l / s - 1e-9);

function cara(p, diametro, apoyo, centro) {
  const seccion = seccionViga({ ...p, diametro });
  const { anchoUtil, d, b, fc, fy } = seccion;
  const libre = anchoUtil / (apoyo - 1) - diametro;
  const ramas = libre > 150 ? apoyo : Math.ceil((apoyo - 1) / 2) + 1;
  const detalle = detalleFlexion(seccion, anchoUtil / (centro - 1));
  return { ...seccion, apoyo, centro, libre, ramas, detalle,
    AsApoyo: apoyo * areaBarra(diametro), AsCentro: centro * areaBarra(diametro),
    minimo: Math.max(0.25 * Math.sqrt(fc), 1.4) * b * d / fy, maximo: 0.025 * b * d };
}

// C.10.2. En el tramo elástico, multiplicar el equilibrio por c da
// A·c² + B·c − C = 0. Si fluye el acero opuesto, el equilibrio es lineal.
function resistencia(traccion, opuesta, zona, ft) {
  const { fc, fy, b, h, d } = traccion;
  const As = traccion[zona], Asc = opuesta[zona], dc = h - opuesta.d;
  const beta = factorBeta1(fc), T = As * ft;
  const A = 0.85 * fc * b * beta, B = 600 * Asc - T, C = 600 * Asc * dc;
  const raiz = Math.sqrt(B * B + 4 * A * C);
  let c = B > 0 ? 2 * C / (raiz + B) : (raiz - B) / (2 * A);
  const elastico = 600 * (c - dc) / c;
  const fs = Math.max(-ft, Math.min(fy, elastico));
  if (fs !== elastico) c = (T - Asc * fs) / A;
  const a = beta * c;
  const M = (0.85 * fc * a * b * (d - a / 2) + Asc * fs * (d - dc)) / 1e6;
  return { As, Asc, d, dc, ft, beta, T, A, B, C, limitado: fs !== elastico, c, a, fs, M };
}

function confinamiento(p, d, Vsismo, Vdiseno, des) {
  const { h, b, fc, fyt, ramas, estribo, diametroSup, diametroInf, wu } = p;
  const luz = p.ln * 1000, longitudConfinada = 2 * h;
  const sinVc = des && Vsismo >= Vdiseno / 2;
  const Vcentro = Vdiseno - wu * Math.min(longitudConfinada, luz / 2) / 1000;
  const Vc = 0.17 * Math.min(Math.sqrt(fc), 8.3) * b * d / 1000;
  const base = { bw: b, d, fc, fyt, Av: ramas * areaBarra(estribo) };
  const extremo = dimensionarCortante({ ...base, Vc: sinVc ? 0 : Vc, Vu: Vdiseno });
  const centro = dimensionarCortante({ ...base, Vc, Vu: Vcentro });
  const sc = paso(Math.min(d / 4, 8 * Math.min(diametroSup, diametroInf), 24 * estribo, 300, extremo.s ?? Infinity));
  const s = Math.max(sc, paso(Math.min(d / 2, centro.s ?? Infinity)));
  const n = sc ? intervalos(longitudConfinada - 50, sc) + 1 : 0;
  const resto = luz - 2 * (50 + (n - 1) * sc);
  const estribosPorExtremo = sc && resto > 0 ? n : null;
  const totalEstribos = !sc ? 0 : resto > 0 ? 2 * n + intervalos(resto, s) - 1 : intervalos(luz - 100, sc) + 1;
  return { longitudConfinada, sinVc, Vcentro, extremo, centro, Vs: extremo.Vs,
    separacionConfinada: sc, separacionCentral: s, estribosPorExtremo, totalEstribos, resto };
}

function verificar(p) {
  const { disipacion, b, h, ln, c1, c2, excentricidad, fc, fy, fyt, estribo, ramas,
    nSupApoyo, nSupCentro, nInfApoyo, nInfCentro, diametroSup, diametroInf, wu, VuAnalisis } = p;
  const des = disipacion === 'especial';
  exigir(des || disipacion === 'moderada', 'Elija disipación moderada o especial.');
  exigir([ln, c1, c2, fyt, fc, fy, p.recubrimiento, estribo, diametroSup, diametroInf].every(positivo)
    && ln > 0.1, 'Revise las dimensiones, los materiales y la luz libre entre caras (mayor que 100 mm).');
  exigir([excentricidad, wu, VuAnalisis].every(x => Number.isFinite(x) && x >= 0),
    'La excentricidad, la carga y el cortante deben ser no negativos.');
  exigir([ramas, nSupApoyo, nSupCentro, nInfApoyo, nInfCentro].every(n => Number.isSafeInteger(n) && n >= 2),
    'Indique cantidades enteras de al menos dos barras por cara y dos ramas.');
  exigir(nSupCentro <= nSupApoyo && nInfApoyo <= nInfCentro,
    'Las barras continuas son las superiores del centro y las inferiores del apoyo. Revise las cantidades.');
  const superior = cara(p, diametroSup, nSupApoyo, nSupCentro);
  const inferior = cara(p, diametroInf, nInfApoyo, nInfCentro);
  const dMin = Math.min(superior.d, inferior.d);
  const bloques = {
    MnNegApoyo: resistencia(superior, inferior, 'AsApoyo', fy),
    MnPosApoyo: resistencia(inferior, superior, 'AsApoyo', fy),
    MnNegCentro: resistencia(superior, inferior, 'AsCentro', fy),
    MnPosCentro: resistencia(inferior, superior, 'AsCentro', fy),
    MprNeg: resistencia(superior, inferior, 'AsApoyo', 1.25 * fy),
    MprPos: resistencia(inferior, superior, 'AsApoyo', 1.25 * fy),
  };
  const momentos = Object.fromEntries(Object.entries(bloques).map(([k, v]) => [k, v.M]));
  const { MnNegApoyo, MnPosApoyo, MprNeg, MprPos } = momentos;
  const Msismo = des ? MprNeg + MprPos : MnNegApoyo + MnPosApoyo;
  const Vsismo = Msismo / ln, Vgravedad = wu * ln / 2, Ve = Vsismo + Vgravedad;
  const Vdiseno = Math.max(Ve, VuAnalisis);
  const corte = confinamiento(p, dMin, Vsismo, Vdiseno, des);
  const ramasMinimas = Math.max(superior.ramas, inferior.ramas);
  const gancho = ({ diametro: db, detalle }) => des
    ? Math.max(8 * db, 150, fy * db / (5.4 * Math.sqrt(fc))) : detalle.ldh;
  const ldhNudo = { superior: gancho(superior), inferior: gancho(inferior) };
  const factorSuperior = h - superior.cc - diametroSup > 300 ? 1.3 : 1;
  const empalme = des ? { separacion: paso(Math.min(dMin / 4, 100)), inferior: inferior.detalle.empalme,
    superior: factorSuperior > 1 ? superior.detalle.empalmeSuperior : superior.detalle.empalme,
    disponible: ln * 1000 - 4 * h } : null;
  if (empalme) empalme.cabe = Math.max(empalme.inferior, empalme.superior) <= empalme.disponible;

  // Una sola definición de límites para el veredicto, los avisos y la memoria.
  const controles = [], estado = { cumpleBarras: true, cumpleHormigon: true, cumpleNudo: true };
  function revisar(clave, nombre, cita, valor, limite, minimo = true, unidad = 'mm') {
    const tolerancia = clave === 'cumpleCuantia' ? 1e-6 : 0;
    const cumple = minimo ? valor >= limite - tolerancia : valor <= limite + tolerancia;
    estado[clave] = (estado[clave] ?? true) && cumple;
    controles.push({ clave, nombre, cita, valor, limite, unidad, minimo, cumple });
  }
  if (des) {
    revisar('cumpleGeometria', 'Luz libre', 'C.21.5.1.2', ln * 1000, 4 * Math.max(superior.d, inferior.d));
    revisar('cumpleGeometria', 'Ancho mínimo', 'C.21.5.1.3', b, Math.min(0.3 * h, 250));
    revisar('cumpleGeometria', 'Ancho máximo', 'C.21.5.1.4', b, c2 + 2 * Math.min(c2, 0.75 * c1), false);
    revisar('cumpleHormigon', 'Hormigón', 'C.21.1.4.2', fc, 21, true, 'MPa');
    revisar('cumpleNudo', 'Nudo pasante', 'C.21.7.2.3', c1, 20 * Math.max(diametroSup, diametroInf));
  } else {
    revisar('cumpleGeometria', 'Ancho mínimo', 'C.21.3.4.1', b, 200);
    revisar('cumpleGeometria', 'Excentricidad', 'C.21.3.4.2', excentricidad, c2 / 4, false);
    revisar('cumpleBarras', 'Diámetro continuo', 'C.21.3.4.3', Math.min(diametroSup, diametroInf), 12);
  }
  for (const [nombre, cara] of [['Superior', superior], ['Inferior', inferior]]) {
    const cita = des ? 'C.21.5.2.1' : 'C.21.3.4.3';
    revisar('cumpleCabida', nombre + ' · barras por capa', 'C.7.6.1', Math.max(cara.apoyo, cara.centro), cara.nMaxCapa, false, '');
    for (const zona of ['Apoyo', 'Centro']) {
      const rotulo = nombre + ' · ' + zona + ' · As ';
      revisar('cumpleCuantia', rotulo + 'mín.', cita, cara['As' + zona], cara.minimo, true, 'mm²');
      revisar('cumpleCuantia', rotulo + 'máx.', cita, cara['As' + zona], cara.maximo, false, 'mm²');
    }
  }
  const cita = des ? 'C.21.5.2.2' : 'C.21.3.4.4';
  const minCentro = Math.max(MnNegApoyo, MnPosApoyo) / (des ? 4 : 5);
  revisar('cumpleMomentos', 'Mn positivo en apoyo', cita, MnPosApoyo, MnNegApoyo / (des ? 2 : 3), true, 'kN·m');
  revisar('cumpleMomentos', 'Mn positivo central', cita, momentos.MnPosCentro, minCentro, true, 'kN·m');
  revisar('cumpleMomentos', 'Mn negativo central', cita, momentos.MnNegCentro, minCentro, true, 'kN·m');
  revisar('cumpleEstribo', 'Diámetro del estribo', 'C.21.3.4.6', estribo, 10);
  revisar('cumpleRamas', 'Ramas en apoyo', 'C.7.10.5.3', ramas, ramasMinimas, true, '');
  for (const zona of ['extremo', 'centro']) {
    const { Vs, VsMax } = corte[zona];
    revisar('cumpleCortante', 'Vs en ' + zona, 'C.11.4.7.9', Vs, VsMax, false, 'kN');
  }
  revisar('cumpleCortante', 'Paso viable en múltiplos de 10', 'C.11.4.5', corte.separacionConfinada, 10);
  return { des, superior, inferior, dMin, bloques, ...momentos, Msismo, Vsismo, Vgravedad, Ve, Vdiseno,
    ...corte, ramasMinimas, ldhNudo, factorSuperior, empalme, controles, ...estado, cumple: Object.values(estado).every(Boolean) };
}

function calcularSismica(datos) {
  const salida = resolverViga('sismica', datos, verificar);
  const { resultado: r, avisos, notas } = salida;
  if (!r) return salida;
  for (const c of r.controles) if (!c.cumple)
    avisos.push(c.nombre + ' no cumple. Se exige ' + (c.minimo ? '≥ ' : '≤ ') + numeroVisible(c.limite) + ' ' + c.unidad + ' (' + c.cita + ').');
  if (r.empalme && !r.empalme.cabe) avisos.push('El empalme no cabe fuera de los tramos de 2h (C.21.5.2.3, p. 385).');
  if (Math.max(...Object.values(r.ldhNudo)) > datos.c1 - r.superior.cc)
    avisos.push('En apoyo extremo el gancho no cabe en c1 menos recubrimiento y estribo (' + (r.des ? 'C.21-9' : 'C.12.5.2') + ').');
  notas.push('Barras superiores de apoyo hasta ln/4 + d. Criterio de dibujo y metrado, longitud de corte por confirmar con el diagrama de momentos.');
  if (datos.nInfCentro > datos.nInfApoyo)
    notas.push('Para dibujo y metrado se supone que las barras inferiores adicionales ocupan la mitad central de la luz. Confirme los cortes.');
  notas.push(r.des ? 'C.21.5.2.2 (p. 385) dice «debe ser menor a un cuarto». Se interpreta como errata y se exige al menos un cuarto.'
    : 'Se adopta C.21.3.3(a), p. 377, conservador frente al menor entre (a) y (b).');
  return salida;
}
module.exports = { calcularSismica, resistencia };
