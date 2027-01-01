const { unionCentrada } = require('./unionMomento');
const { pruebasUnion, avisoTraccion, notaColumna } = require('./union');
const { desarrolloBase } = require('../../../frava-viga/src/calc/detalle');
// ACI 318-08, según el texto de NSR-10 Título C. Criterios de aplicación en zapata.md §11.
const { positivo, enRango } = require('../../../frava-agua/src/calc/tanque');
const { exigir, resolverCaso } = require('../../../frava-muro/src/calc/empujes');
const { COMBINACIONES, cortante, punzonamiento, flexion, cantos } = require('./armado');

// Ficha §11.3–5. Mx desplaza la resultante en x, My en y.
function presion(P, Mx, My, B, L) {
  const ex = Math.abs(Mx) / P, ey = Math.abs(My) / P;
  if (ex / B + ey / L <= 1 / 6 + 1e-12) {
    const k = 6 * ex / B + 6 * ey / L, media = P / (B * L);
    return { ex, ey, qmax: media * (1 + k), qmin: media * (1 - k), contactoTotal: true };
  }
  exigir(ex === 0 || ey === 0, 'El despegue en dos direcciones queda fuera del alcance.');
  const margen = ey === 0 ? B / 2 - ex : L / 2 - ey;
  exigir(margen > 0, 'La resultante cae fuera de la zapata.');
  const qmax = 2 * P / (3 * (ey === 0 ? L : B) * margen);
  return { ex, ey, qmax, qmin: 0, contactoTotal: false };
}

// Demandas de la aislada con presión uniforme.
function cortanteAislada(qu, vuelo, ancho, d, fc) {
  return cortante(qu * ancho * Math.max(0, vuelo - d / 1000), ancho, d, fc);
}

function punzonamientoAislada(qu, B, L, cx, cy, d, fc) {
  const b1 = cx + d / 1000, b2 = cy + d / 1000;
  const bo = 2 * (b1 + b2) * 1000;
  const Vu = b1 < B && b2 < L ? qu * Math.max(0, B * L - b1 * b2) : 0;
  return punzonamiento(Vu, bo, cx, cy, d, fc);
}

function cumpleTanteo(r) {
  return r.punzonamientoMomento.cumple && (!r.unionMomento || r.unionMomento.disponibleGancho >= r.unionMomento.ldh)
    && r.pasadores.cumple && r.cumpleAltura && r.cortanteX.cumple && r.cortanteY.cumple && r.punzonamiento.cumple
    && r.flexionX.cumple && r.flexionY.cumple;
}

function verificar({ B, L, h, cx, cy, PD, PL = 0, MxD = 0, MxL = 0, MyD = 0, MyL = 0,
  qadm, Df = h, fc = 21, fy = 420, fcColumna = fc, recubrimiento: rec = 75, diametro: db = 16,
  diametroPasador, recubrimientoColumna, estriboColumna, gammaSuelo = 18, gammaHormigon = 24 }, seleccion) {
  exigir([B, L, h, cx, cy, PD, qadm, fc, fy, fcColumna, rec, db, gammaSuelo, gammaHormigon].every(positivo),
    'Las dimensiones, la carga muerta, la presión admisible y los datos de materiales deben ser positivos.');
  exigir(Number.isFinite(PL) && PL >= 0, 'La carga viva debe ser no negativa.');
  exigir([MxD, MxL, MyD, MyL].every(Number.isFinite), 'Los momentos deben ser números finitos.');
  exigir(Number.isFinite(Df) && Df >= h, 'La profundidad Df debe ser al menos igual a h.');
  exigir(cx < B && cy < L, 'La columna no cabe en la zapata.');
  exigir(enRango(fc, 17, 70) && enRango(fy, 280, 550) && enRango(db, 10, 32),
    'Se requiere fc de 17 a 70 MPa, fy de 280 a 550 MPa y diámetro de 10 a 32 mm.');
  // Ficha §11.6. La capa inferior es paralela a x.
  const { base, dx, dy, d } = cantos(h, rec, db);

  // NSR-10 C.15.2.2. Presión bruta de servicio.
  const Wzapata = gammaHormigon * B * L * h, Wsuelo = gammaSuelo * (B * L - cx * cy) * (Df - h);
  const Ptotal = PD + PL + Wzapata + Wsuelo;
  const servicio = presion(Ptotal, MxD + MxL, MyD + MyL, B, L);
  // NSR-10 C.9-1 y C.9-2. El mayor axial puede corresponder a otra combinación.
  const demandas = [], b1 = cx + d / 1000, b2 = cy + d / 1000;
  let Pu = 0, qu = 0, combinacion;
  for (const [nombre, fd, fl] of COMBINACIONES) {
    const P = fd * PD + fl * PL;
    const Mx = fd * MxD + fl * MxL, My = fd * MyD + fl * MyL;
    const { qmax, contactoTotal } = presion(P, Mx, My, B, L);
    const fraccion = contactoTotal ? b1 * b2 / (B * L) : 0;
    demandas.push(b1 >= B || b2 >= L ? { Vu: 0, Mx: 0, My: 0, fuera: true } :
      { Vu: P * (1 - fraccion), Mx: Mx * (1 - fraccion * (b1 / B) ** 2),
        My: My * (1 - fraccion * (b2 / L) ** 2), fraccion });
    Pu = Math.max(Pu, P);
    if (qmax > qu) {
      qu = qmax;
      combinacion = nombre;
    }
  }

  // NSR-10 C.15.6 y tabla C.12.2.2, caso favorable.
  const ax = (B - cx) / 2, ay = (L - cy) / 2;
  const { ld } = desarrolloBase({ fc, fy, diametro: db });
  const disponibleX = ax * 1000 - rec, disponibleY = ay * 1000 - rec;
  const desarrollo = { ld, disponibleX, disponibleY, cumple: Math.min(disponibleX, disponibleY) >= ld };

  const r = { Wzapata, Wsuelo, Ptotal, ...servicio, cumplePresion: servicio.qmax <= qadm,
    combinacion, Pu, qu, dx, dy, d, desarrollo,
    cortanteX: cortanteAislada(qu, ax, L, dx, fc), cortanteY: cortanteAislada(qu, ay, B, dy, fc),
    punzonamiento: punzonamientoAislada(qu, B, L, cx, cy, d, fc),
    flexionX: flexion(qu * L * ax ** 2 / 2, L, dx, h, fc, fy, rec, db),
    flexionY: flexion(qu * B * ay ** 2 / 2, B, dy, h, fc, fy, rec, db),
    gammaS: 2 / (Math.max(B, L) / Math.min(B, L) + 1), // C.15.4.4 (15-1)
    cumpleAltura: dy >= 150 }; // C.15.7
  unionCentrada(r, { B, L, h, cx, cy, fc, fcColumna, fy, rec, db, base, diametroPasador,
    recubrimientoColumna, estriboColumna, PD, PL, MxD, MxL, MyD, MyL }, demandas, seleccion);
  r.cumple = r.cumpleUnion && r.cumplePresion && r.contactoTotal && cumpleTanteo(r) && pruebasUnion(r).every(([ok]) => ok);
  return r;
}

function resolverZapata(datos, calcular) {
  const salida = resolverCaso(datos, calcular);
  const { resultado: r, notas, avisos } = salida;
  notas.push(
    'Norma: ACI 318-08, según el texto de NSR-10 Título C.',
    'qadm es dato del estudio geotécnico; la app no calcula la capacidad portante.',
    'El contacto total en servicio es criterio de proyecto, no de norma.',
    'La presión de diseño máxima se aplica uniforme en toda la zapata; queda del lado seguro.');
  if (r) {
    for (const [ok, aviso] of pruebasUnion(r)) if (!ok) avisos.push(aviso);
    if (r.traccionUnion) { avisos.push(avisoTraccion); notas.push(notaColumna); }
    if (!r.cumplePresion) avisos.push('La presión máxima supera la admisible del suelo.');
    if (!r.contactoTotal) avisos.push('Se pierde el contacto total en servicio. La presión es triangular.');
    for (const eje of ['X', 'Y']) {
      if (!r['cortante' + eje].cumple) avisos.push('El cortante en ' + eje + ' supera la resistencia.');
      if (!r['flexion' + eje].cumple) avisos.push('La sección no alcanza a flexión en ' + eje + '.');
    }
    if (!r.punzonamiento.cumple) avisos.push('Se supera la resistencia al punzonamiento.');
    if (!r.cumpleAltura) avisos.push('No se alcanza la altura mínima de 150 mm sobre el refuerzo.');
    Object.assign(r, { avisos, notas });
  }
  return salida;
}

function calcularZapata(datos, seleccion) {
  return resolverZapata(datos, d => verificar(d, seleccion));
}

module.exports = { calcularZapata, cumpleTanteo, resolverZapata };
