// ACI 318-08, según el texto de NSR-10 Título C. Criterios de aplicación en zapata.md §11.
const { positivo, enRango } = require('../../../frava-agua/src/calc/tanque');
const { exigir, resolverCaso } = require('../../../frava-muro/src/calc/empujes');
const { espesorAdoptado: redondearArriba } = require('../../../frava-pavimento/src/calc/aashto93');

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

// NSR-10 C.11.11.1.1 y C.11-3. Vu y φVc en kN.
function cortante(qu, vuelo, ancho, d, fc) {
  const Vu = qu * ancho * Math.max(0, vuelo - d / 1000);
  const phiVc = 0.75 * (0.17 * Math.sqrt(fc) * (ancho * 1000) * d / 1000);
  return { Vu, phiVc, cumple: Vu <= phiVc };
}

// NSR-10 C.11.11.2.1 (C.11-31 a C.11-33), columna interior.
function punzonamiento(qu, B, L, cx, cy, d, fc) {
  const b1 = cx + d / 1000, b2 = cy + d / 1000;
  const bo = 2 * (b1 + b2) * 1000;
  const Vu = b1 < B && b2 < L ? qu * Math.max(0, B * L - b1 * b2) : 0;
  const beta = Math.max(cx, cy) / Math.min(cx, cy);
  const r = Math.sqrt(fc) * bo * d / 1000;
  const phiVc = 0.75 * Math.min(0.17 * (1 + 2 / beta) * r, 0.083 * (40 * d / bo + 2) * r, 0.33 * r);
  return { bo, Vu, phiVc, cumple: Vu <= phiVc };
}

function flexion(qu, vuelo, ancho, d, h, fc, fy, rec, db) {
  // NSR-10 C.15.4.2 y C.10.2.7. Momento en la cara, bloque rectangular.
  const Mu = qu * ancho * vuelo ** 2 / 2, Mn = Mu * 1e6 / 0.9;
  const b = ancho * 1000, k = fy / (1.7 * fc * b);
  const disc = d ** 2 - 4 * k * Mn / fy;
  // NSR-10 C.10.5.4 y C.7.12.2.1. Cuantía fijada por el validador 099.
  const AsMin = 0.0018 * b * h * 1000;
  if (disc < 0) {
    return { Mu, AsReq: null, AsMin, As: null, barras: null, separacion: null, cumple: false };
  }
  const AsReq = (d - Math.sqrt(disc)) / (2 * k), As = Math.max(AsReq, AsMin);
  const util = b - 2 * rec - db, smax = Math.min(3 * h * 1000, 450);
  const barras = Math.max(2, redondearArriba(As / (Math.PI * db ** 2 / 4), 1),
    redondearArriba(util / smax, 1) + 1);
  return { Mu, AsReq, AsMin, As, barras, separacion: util / (barras - 1), cumple: true };
}

function cumpleTanteo(r) {
  return r.cumpleAltura && r.cortanteX.cumple && r.cortanteY.cumple && r.punzonamiento.cumple
    && r.flexionX.cumple && r.flexionY.cumple;
}

function verificar({ B, L, h, cx, cy, PD, PL = 0, MxD = 0, MxL = 0, MyD = 0, MyL = 0,
  qadm, Df = h, fc = 21, fy = 420, fcColumna = fc, recubrimiento: rec = 75, diametro: db = 16,
  gammaSuelo = 18, gammaHormigon = 24 }) {
  exigir([B, L, h, cx, cy, PD, qadm, fc, fy, fcColumna, rec, db, gammaSuelo, gammaHormigon].every(positivo),
    'Las dimensiones, la carga muerta, la presión admisible y los datos de materiales deben ser positivos.');
  exigir(Number.isFinite(PL) && PL >= 0, 'La carga viva debe ser no negativa.');
  exigir([MxD, MxL, MyD, MyL].every(Number.isFinite), 'Los momentos deben ser números finitos.');
  exigir(Number.isFinite(Df) && Df >= h, 'La profundidad Df debe ser al menos igual a h.');
  exigir(cx < B && cy < L, 'La columna no cabe en la zapata.');
  exigir(enRango(fc, 17, 70) && enRango(fy, 280, 550) && enRango(db, 10, 32),
    'Se requiere fc de 17 a 70 MPa, fy de 280 a 550 MPa y diámetro de 10 a 32 mm.');
  // Ficha §11.6. La capa inferior es paralela a x.
  const dx = h * 1000 - rec - db / 2, dy = h * 1000 - rec - 1.5 * db, d = h * 1000 - rec - db;
  exigir(dy > 0, 'La altura no alcanza para el recubrimiento y las barras.');

  // NSR-10 C.15.2.2. Presión bruta de servicio.
  const Wzapata = gammaHormigon * B * L * h, Wsuelo = gammaSuelo * (B * L - cx * cy) * (Df - h);
  const Ptotal = PD + PL + Wzapata + Wsuelo;
  const servicio = presion(Ptotal, MxD + MxL, MyD + MyL, B, L);
  // NSR-10 C.9-1 y C.9-2. El mayor axial puede corresponder a otra combinación.
  let Pu = 0, qu = 0, combinacion;
  for (const [nombre, fd, fl] of [['1.4D', 1.4, 0], ['1.2D + 1.6L', 1.2, 1.6]]) {
    const P = fd * PD + fl * PL;
    const { qmax } = presion(P, fd * MxD + fl * MxL, fd * MyD + fl * MyL, B, L);
    Pu = Math.max(Pu, P);
    if (qmax > qu) {
      qu = qmax;
      combinacion = nombre;
    }
  }

  // NSR-10 C.10.14.1 y C.15.8.2.1. Área cargada en mm².
  const A1 = cx * cy * 1e6, factor = Math.min(2, B / cx, L / cy);
  const phiPnbColumna = 0.65 * 0.85 * fcColumna * A1 / 1000;
  const phiPnbZapata = 0.65 * 0.85 * fc * A1 * factor / 1000;
  const aplastamiento = { phiPnbColumna, phiPnbZapata, AsPasadores: 0.005 * A1,
    cumple: Pu <= Math.min(phiPnbColumna, phiPnbZapata) };

  // NSR-10 C.15.6 y tabla C.12.2.2, caso favorable.
  const ax = (B - cx) / 2, ay = (L - cy) / 2;
  const ld = Math.max(300, fy / ((db <= 20 ? 2.1 : 1.7) * Math.sqrt(fc)) * db);
  const disponibleX = ax * 1000 - rec, disponibleY = ay * 1000 - rec;
  const desarrollo = { ld, disponibleX, disponibleY, cumple: Math.min(disponibleX, disponibleY) >= ld };

  const r = { Wzapata, Wsuelo, Ptotal, ...servicio, cumplePresion: servicio.qmax <= qadm,
    combinacion, Pu, qu, dx, dy, d, aplastamiento, desarrollo,
    cortanteX: cortante(qu, ax, L, dx, fc), cortanteY: cortante(qu, ay, B, dy, fc),
    punzonamiento: punzonamiento(qu, B, L, cx, cy, d, fc),
    flexionX: flexion(qu, ax, L, dx, h, fc, fy, rec, db),
    flexionY: flexion(qu, ay, B, dy, h, fc, fy, rec, db),
    gammaS: 2 / (Math.max(B, L) / Math.min(B, L) + 1), // C.15.4.4 (15-1)
    cumpleAltura: dy >= 150 }; // C.15.7
  r.cumple = r.cumplePresion && r.contactoTotal && cumpleTanteo(r) && aplastamiento.cumple;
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
    if (!r.desarrollo.cumple) avisos.push('La longitud de desarrollo disponible es insuficiente. Hace falta gancho.');
    if (!r.cumplePresion) avisos.push('La presión máxima supera la admisible del suelo.');
    if (!r.contactoTotal) avisos.push('Se pierde el contacto total en servicio. La presión es triangular.');
    for (const eje of ['X', 'Y']) {
      if (!r['cortante' + eje].cumple) avisos.push('El cortante en ' + eje + ' supera la resistencia.');
      if (!r['flexion' + eje].cumple) avisos.push('La sección no alcanza a flexión en ' + eje + '.');
    }
    if (!r.punzonamiento.cumple) avisos.push('Se supera la resistencia al punzonamiento.');
    if (!r.aplastamiento.cumple) avisos.push('Se supera la resistencia al aplastamiento.');
    if (!r.cumpleAltura) avisos.push('No se alcanza la altura mínima de 150 mm sobre el refuerzo.');
    Object.assign(r, { avisos, notas });
  }
  return salida;
}

function calcularZapata(datos) {
  return resolverZapata(datos, verificar);
}

module.exports = { calcularZapata, cumpleTanteo, resolverZapata };
