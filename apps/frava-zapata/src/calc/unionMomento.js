const { crearSeccion, ejeBarra } = require('../../../frava-columna/src/calc/seccion');
const { bisecar } = require('../../../frava-agua/src/calc/colector');
const { positivo, enRango } = require('../../../frava-agua/src/calc/tanque');
const { exigir } = require('../../../frava-muro/src/calc/empujes');
const { areaBarra } = require('../../../frava-viga/src/calc/seccion');
const { desarrolloBase } = require('../../../frava-viga/src/calc/detalle');
const { raizFc } = require('./armado');
const { longitudGancho, aplastamiento, pasadores, traccionUnion, anclaje } = require('./union');
const { perimetro } = require('./losaCimentacion');

function flexionColumna(seccion, Pu) {
  const { punto, h, beta1, resumen } = seccion;
  if (Pu > resumen.phiPnMax) return null;
  const c = bisecar(x => punto(x).phiPn, Pu, h * 1e-4, 20 * h);
  return { ...punto(c), beta1, h, tope: resumen.phiPnMax };
}

// C.7.6.3–4. El empalme ocupa dos diámetros en cada paso.
function seleccionarUnion({ cx, cy, fc = 21, fcColumna = fc, fy = 420, diametroPasador: diametro = 16,
  recubrimientoColumna: recubrimiento = 40, estriboColumna: estribo = 10 }, casos) {
  exigir(positivo(recubrimiento) && positivo(estribo) && enRango(fcColumna, 17, 70),
    'Se requieren recubrimiento y estribo positivos y resistencia de la columna de 17 a 70 MPa.');
  const armado = { diametro, recubrimiento, estribo };
  const d0 = ejeBarra(armado), b = cx * 1000, h = cy * 1000;
  exigir(Math.min(b, h) > 2 * d0, 'Las barras no caben en la columna. Aumente su sección.');
  const paso = 2 * diametro + Math.max(40, 1.5 * diametro);
  const caben = lado => 1 + Math.floor((lado - 2 * d0) / paso + 1e-9);
  const mx = caben(b), my = caben(h), Ab = areaBarra(diametro), Ag = b * h;
  const base = { d0, paso, mx, my, recubrimiento, estribo, barras: null };
  for (let barras = 4; barras <= 2 * (mx + my) - 4; barras += 2) {
    const As = barras * Ab;
    if (As < 0.005 * Ag - 1e-6) continue;
    if (As > 0.04 * Ag + 1e-6) break;
    let mejor;
    for (let nx = Math.max(2, barras / 2 + 2 - my); nx <= Math.min(mx, barras / 2); nx++) {
      const ny = barras / 2 + 2 - nx;
      const datos = { b, h, fc: fcColumna, fy, armado: { ...armado, barrasX: nx, barrasY: ny } };
      // Mx desplaza la resultante en x, por eso la profundidad resistente es cx.
      const sx = crearSeccion(datos, true), sy = crearSeccion(datos);
      const verificaciones = [];
      for (const { nombre, P, Mx, My } of casos) {
        const x = flexionColumna(sx, P), y = flexionColumna(sy, P);
        if (!x || !y) break;
        const Mux = Math.abs(Mx), Muy = Math.abs(My);
        const uso = Mux / x.phiMn + Muy / y.phiMn;
        if (uso > 1) break;
        verificaciones.push({ combinacion: nombre, Pu: P, Mux, Muy, phiMnx: x.phiMn, phiMny: y.phiMn, uso, x, y });
      }
      if (verificaciones.length !== casos.length) continue;
      const peor = verificaciones.reduce((a, b) => a.uso >= b.uso ? a : b);
      if (!mejor || peor.uso < mejor.uso - 1e-6) {
        const { x, y, ...resumen } = peor;
        mejor = { ...base, barras, As, nx, ny, ...resumen, verificaciones };
      }
    }
    if (mejor) return mejor;
  }
  return base;
}

function unionMomento(datos, r, seleccion) {
  const { B, L, cx, cy, fc, fy, fcColumna = fc, rec, base, db } = datos;
  const { diametro, disponible, ldc, longitud, traslapo: compresion } = r.pasadores;
  const barras = seleccion ?? seleccionarUnion(datos, r.nucleo.casos);
  const lateral = Math.min(B - cx, L - cy) * 500 + barras.recubrimiento + barras.estribo;
  const k = lateral >= 65 && rec >= 50 ? 0.7 : 1;
  const ldh = longitudGancho(fy, diametro, raizFc(fc), k, 1, 1);
  const { K, l0: ld } = desarrolloBase({ fc: fcColumna, fy, diametro });
  const traslapo = Math.max(compresion, 1.3 * ld), disponibleGancho = base - 2 * db;
  return { ...barras, diametro, disponible, ldc, k, lateral, ldh, disponibleGancho, K, ld, traslapo,
    longitud: longitud - compresion + traslapo,
    cumple: !!barras.barras && disponibleGancho >= ldh && disponible >= ldc };
}

function punzonamientoMomento(datos, d, demandas) {
  // El perímetro interior de la losa aporta J, γv y la resistencia en ambos ejes.
  const { bo, phivc, ejes } = perimetro([false, false], [0, 0], datos, d, 0, 0);
  const casos = demandas.map(({ Vu, Mx, My, ...otros }) => {
    const momentos = [Math.abs(Mx), Math.abs(My)];
    const vu = Vu * 1000 / (bo * d) + ejes.reduce((s, { gv, a, J }, i) =>
      s + gv * momentos[i] * a / (2 * J * 1000), 0);
    return { ...otros, Vu, Mx: momentos[0], My: momentos[1], vu };
  });
  const peor = casos.reduce((a, b) => a.vu >= b.vu ? a : b);
  return { ...peor, phivc, cumple: peor.vu <= phivc, bo, ejes, casos };
}

function unionCentrada(r, datos, demandas, seleccion) {
  const { B, L, cx, cy } = datos;
  r.aplastamiento = aplastamiento(r.Pu, datos);
  r.pasadores = pasadores(datos, r.aplastamiento.AsPasadores);
  r.nucleo = traccionUnion(datos);
  r.traccionUnion = r.nucleo.traccion;
  r.conMomentos = r.nucleo.casos.some(c => c.Mx !== 0 || c.My !== 0);
  r.unionMomento = r.traccionUnion ? unionMomento(datos, r, seleccion) : null;
  r.punzonamientoMomento = punzonamientoMomento(datos, r.d, demandas);
  r.cumpleUnion = r.punzonamientoMomento.cumple && (!r.unionMomento || r.unionMomento.cumple);
  for (const [eje, vuelo] of [['X', (B - cx) / 2], ['Y', (L - cy) / 2]]) {
    const f = r['flexion' + eje];
    r['anclaje' + eje] = anclaje(datos, f, vuelo, false, r.pilotes && f.Mu === 0);
  }
}

module.exports = { flexionColumna, seleccionarUnion, unionCentrada };
