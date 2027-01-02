const { positivo } = require('../../../frava-agua/src/calc/tanque');
const { exigir, resolverCaso } = require('../../../frava-muro/src/calc/empujes');
const { seccionViga } = require('../../../frava-viga/src/calc/seccion');
const { calcularFlexion } = require('../../../frava-viga/src/calc/flexion');
const { calcularCortante, resistenciaCortante } = require('../../../frava-viga/src/calc/cortante');
const { COMBINACIONES, materiales, cantos, cortante, flexion, comprobar, documentar, raizFc } = require('./armado');
const { aplastamiento, pasadores, anclaje, pruebasUnion, longitudGancho, doblez } = require('./union');
const { calcularZapata } = require('./zapata');

const divisores = { DES: 20, DMO: 30, DMI: 40 };
const predeterminados = { PL1: 0, PL2: 0, gammaSuelo: 18, gammaHormigon: 24, fc: 21, fy: 420,
  recubrimiento: 75, diametro: 16, diametroPasador: 16, recubrimientoViga: 60,
  diametroViga: 20, estribo: 10, disipacion: 'DES' };

function resultadoDe(salida) {
  exigir(salida.ok, salida.errores.join(' '));
  return salida.resultado;
}

function flexionEnlace(seccion, Mu) {
  const entrada = { ...seccion, Mu };
  let f = resultadoDe(calcularFlexion(entrada));
  if (f.barras && !f.cumpleFisuracion && f.sMaxFisuracion > 0) {
    entrada.barras = 1 + Math.ceil(seccionViga(seccion).anchoUtil / f.sMaxFisuracion - 1e-9);
    f = resultadoDe(calcularFlexion(entrada));
  }
  return { ...f, Mu, entrada };
}

// Estática de la ficha §3. Tracción superior positiva. Se conserva el salto en C1.
function esfuerzosEnlace({ P, w, B1, a1 }, x, derecha = true) {
  const u = Math.min(x, B1);
  return { x, V: w * u - (x > a1 || (derecha && x === a1) ? P : 0),
    M: P * Math.max(0, x - a1) - w * u * (x - u / 2) };
}

function verificarMedianera(datos) {
  const d = { ...predeterminados, Df: datos.hv, ...datos };
  const { B1, L1, h1, a1, c1x, c1y, B2, L2, h2, c2x, c2y, s, bv, hv, PD1, PL1, PD2, PL2, qadm, Df,
    gammaSuelo: gs, gammaHormigon: gc, recubrimientoViga, diametroViga, estribo, disipacion } = d;
  const obligatorios = ['B1', 'L1', 'h1', 'a1', 'c1x', 'c1y', 'B2', 'L2', 'h2', 'c2x', 'c2y',
    's', 'bv', 'hv', 'PD1', 'PL1', 'PD2', 'PL2', 'qadm', 'Df', 'gammaSuelo', 'gammaHormigon'];
  for (const k of obligatorios) {
    const v = d[k];
    const viva = k === 'PL1' || k === 'PL2';
    exigir(positivo(v) || (viva && v === 0), 'Introduzca ' + k + (viva ? ' mayor o igual a cero.' : ' positivo.'));
  }
  exigir(Object.hasOwn(divisores, disipacion), 'Elija DES, DMO o DMI.');
  exigir(Df >= hv, 'Aumente Df hasta cubrir la altura hv de la viga.');
  exigir(hv >= Math.max(h1, h2) - 1e-9, 'Aumente hv hasta la altura de la zapata más alta.');
  const cara = a1 + c1x / 2, borde = a1 - c1x / 2;
  exigir(borde >= -1e-9 && cara < B1, 'Ajuste a1 y B1 para alojar la columna exterior.');
  exigir(c1y <= bv + 1e-9, 'Aumente bv hasta cubrir c1y.');
  exigir(bv < Math.min(L1, L2), 'Reduzca bv por debajo de L1 y L2.');
  const e = B1 / 2 - a1, Lc = a1 + s - B1 - B2 / 2;
  exigir(e > 1e-9, 'No es medianera: use la zapata aislada.');
  exigir(Lc > 1e-9, 'Las zapatas se tocan: use la combinada.');
  exigir(c2x < B2 && c2y < L2, 'Aumente B2 y L2 para alojar la columna interior.');
  const mat = materiales(d), { fc, fy, rec, db } = mat;
  const { dx, dy } = cantos(h1, rec, db);
  exigir(Math.min(B1, L1, B2, L2) * 1000 > 2 * rec + db,
    'Aumente los lados de las zapatas para alojar la parrilla con su recubrimiento.');
  const sup = { b: bv * 1000, h: hv * 1000, fc, fy, estribo, recubrimiento: recubrimientoViga, diametro: diametroViga };
  const inf = { ...sup, recubrimiento: rec + db };
  const { d: dv, cc } = seccionViga(sup);
  seccionViga(inf);

  const Wv = gc * bv * hv * Lc;
  const W1 = B1 * (gc * (L1 * h1 + bv * (hv - h1)) + gs * ((L1 - bv) * (Df - h1) + bv * (Df - hv)));
  const factor = s / (s - e), R1 = (PD1 + PL1) * factor, DeltaR = R1 - (PD1 + PL1);
  const R2 = PD2 + PL2 - DeltaR, q1 = (R1 + Wv / 2 + W1) / (B1 * L1);
  const minimo = s / divisores[disipacion], provisto = Math.max(bv, hv);
  const rigidez = { minimo, provisto, cumple: provisto >= minimo - 1e-9 };
  const cortes = [borde - dv / 1000, cara + dv / 1000].filter(x => x > 0 && x <= B1);
  const casos = COMBINACIONES.map(([nombre, fd, fl]) => {
    const P = fd * PD1 + fl * PL1, R = P * factor, w = R / B1, xm = Math.max(P / w, cara);
    const carga = { nombre, fd, fl, P, R, w, xm, a1, B1 };
    const Vlibre = R - P + fd * Wv / 2;
    const secciones = cortes.map(x => esfuerzosEnlace(carga, x));
    return { ...carga, secciones, Vlibre, Vu: Math.max(Vlibre, ...secciones.map(p => Math.abs(p.V))),
      Ms: esfuerzosEnlace(carga, xm).M, Mi: Math.max(w * borde ** 2 / 2, fd * Wv * Lc / 8),
      qu: (R + fd * Wv / 2) / (B1 * L1) };
  });
  const mayor = k => Math.max(...casos.map(c => c[k]));
  const demanda = Math.max(...casos.map(c => c.R - c.P)), disponible = .9 * PD2;
  const levantamiento = { demanda, disponible, cumple: demanda <= disponible };
  const Vu = mayor('Vu'), salidaCorte = calcularCortante({ ...sup, Vu });
  exigir(salidaCorte.ok, salidaCorte.errores.join(' ') + ' Aumente la sección de la viga o el diámetro del estribo.');
  const c = salidaCorte.resultado;
  const sAmarre = 10 * Math.floor(Math.min(sup.b / 2, sup.h / 2, 300) / 10 + 1e-9);
  const paso = Math.min(c.s ?? sAmarre, sAmarre);
  exigir(paso >= 10, 'Aumente la sección de viga para separar los estribos al menos 10 mm.');
  function gancho(largo) {
    const disponible = largo * 1000 - cc, alto = sup.h - 2 * cc;
    // Razón unitaria para desarrollar fy completa, sin descuento por acero excedente.
    const ldh = longitudGancho(fy, diametroViga, raizFc(fc), cc >= 65 ? .7 : 1, 1, 1);
    const requerido = doblez(diametroViga).alto, cabe = requerido <= alto;
    return { disponible, ldh, alto, requerido, cabe, cumple: disponible >= ldh && cabe };
  }
  const viga = { superior: flexionEnlace(sup, mayor('Ms')), inferior: flexionEnlace(inf, mayor('Mi')),
    cortante: { ...c, ...resistenciaCortante(c, 420, paso, c.VsMax), Vu, sAmarre, s: paso },
    anclajeExterior: gancho(cara), anclajeInterior: gancho(c2x) };

  const qu = mayor('qu'), vuelo = (L1 - bv) / 2, Pu = mayor('P');
  const principal = flexion(qu * B1 * vuelo ** 2 / 2, B1, dx, h1, fc, fy, rec, db);
  const apoyo = aplastamiento(Pu, { ...d, cx: c1x, cy: c1y, h: hv, x: a1, L: B1, B: bv });
  const z = { qu, vuelo, Pu, d: dx, dy, cumpleAltura: dy >= 150, flexion: principal,
    secundario: flexion(0, L1, dy, h1, fc, fy, rec, db),
    cortante: cortante(qu * B1 * Math.max(0, vuelo - dx / 1000), B1, dx, fc),
    anclaje: anclaje({ ...mat, h: h1 }, principal, vuelo), aplastamiento: apoyo,
    pasadores: pasadores({ ...d, db: Math.max(db, diametroViga), base: sup.h - rec }, apoyo.AsPasadores) };
  const sobre = (gc - gs) * bv * (hv - h2) * (B2 - c2x) / 2;
  const entradaInterior = { qadm, Df, fc, fy, fcColumna: d.fcColumna ?? fc, diametro: db,
    recubrimiento: rec, diametroPasador: d.diametroPasador, gammaHormigon: gc, gammaSuelo: gs,
    B: B2, L: L2, h: h2, cx: c2x, cy: c2y, PD: PD2 + Wv / 2 + sobre, PL: PL2 };
  const interior = resultadoDe(calcularZapata(entradaInterior));
  return comprobar({ e, Lc, Wv, W1, R1, DeltaR, R2, q1, cumplePresion1: q1 <= qadm, rigidez, levantamiento,
    casos, viga, zapata1: z, sobre, entradaInterior, interior }, [
    [q1 <= qadm, 'Presión exterior excesiva. Aumente L1 o B1.'],
    [rigidez.cumple, 'Rigidez insuficiente. Aumente hv o bv.'],
    [levantamiento.cumple, 'Riesgo de levantamiento. Aumente a1 o s para reducir el alivio.'],
    ...['superior', 'inferior'].map(k => [viga[k].cumple, 'Flexión ' + k + ' de viga. Aumente hv o bv y revise el diámetro.']),
    [c.cumple, 'Cortante de viga excesivo. Aumente bv o hv.'],
    [viga.anclajeExterior.cumple, 'Gancho exterior insuficiente. Aumente a1 o hv o reduzca el diámetro de viga.'],
    [viga.anclajeInterior.cumple, 'Gancho interior insuficiente. Aumente c2x o hv o reduzca el diámetro de viga.'],
    [z.cumpleAltura, 'Aumente h1 para dejar 150 mm sobre el acero.'],
    [z.cortante.cumple, 'Cortante exterior excesivo. Aumente h1.'],
    [principal.cumple, 'Flexión exterior insuficiente. Aumente h1.'],
    ...pruebasUnion(z).map(([ok, m]) => [ok, 'Exterior · ' + m]),
    [interior.cumple, 'Interior · ' + interior.avisos.join(' ') + ' Revise B2, L2 y h2.'],
  ]);
}

function calcularMedianera(datos) {
  return documentar(resolverCaso(datos, verificarMedianera), [
    'Hipótesis de proyecto según C.15.10. Viga rígida desde el lindero hasta la cara derecha de C2, sin apoyo entre zapatas. Coloque material compresible debajo. La zapata exterior no gira y la presión es uniforme.',
    'Solo cargas verticales. Cada zapata recibe la mitad del peso de la viga libre. El suelo recibe el relleno sobre ese tramo.',
    'Criterios de proyecto. Se diseña la interior con P2 completa. Para levantamiento se compara el alivio mayorado con 0.9 PD2 sin pesos propios.',
    'El momento inferior envuelve el voladizo al lindero y el peso propio como tramo simple. El cortante libre suma medio peso mayorado.',
    'La viga recibe C1 y cruza toda la base exterior. Se verifican dos voladizos sin punzonamiento exterior. El acero inferior de viga se coloca sobre la parrilla y se agregan barras por fisuración.',
    'El calculista elige DES, DMO o DMI según NSR-10. Quedan fuera la fuerza axial sísmica de la viga (C.15.13.1), los momentos de columna y los asentamientos diferenciales.',
  ]);
}

module.exports = { calcularMedianera, esfuerzosEnlace, predeterminados, divisores };
