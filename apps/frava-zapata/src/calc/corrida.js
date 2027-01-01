const { positivo } = require('../../../frava-agua/src/calc/tanque');
const { exigir, resolverCaso } = require('../../../frava-muro/src/calc/empujes');
const { areaBarra } = require('../../../frava-viga/src/calc/seccion');
const { detalleFlexion } = require('../../../frava-viga/src/calc/detalle');
const { materiales, cantos, raizFc, flexion, comprobar, documentar } = require('./armado');
const { aplastamiento, pasadores, validarDiametroPasador, anclaje, momentoSimple } = require('./union');
const { calcularZapata } = require('./zapata');

const valoresCorrida = { muro: 'hormigon', tipo: 'armada', PL: 0, MD: 0, ML: 0, gammaSuelo: 18,
  gammaHormigon: 24, fc: 21, fy: 420, recubrimiento: 75, diametro: 16, diametroPasador: 16, largoBarra: 12 };

function verificarCorrida(datos) {
  const d = { ...valoresCorrida, Df: datos.h, ...datos };
  const { B, h, t, L, PD, PL, MD, ML, Df, qadm, muro, tipo, gammaHormigon, gammaSuelo, largoBarra } = d;
  const armado = tipo === 'armada', hormigon = muro === 'hormigon';
  exigir(armado || tipo === 'simple', 'Elija zapata armada o simple.');
  exigir(hormigon || muro === 'albanileria', 'Elija muro de hormigón o albañilería.');
  for (const [k, v] of Object.entries({ B, h, t, L, PD, qadm, gammaHormigon, gammaSuelo })) {
    exigir(positivo(v), 'Introduzca ' + k + ' positivo.');
  }
  exigir(PL === 0 || positivo(PL), 'Introduzca PL mayor o igual a cero.');
  exigir([MD, ML].every(Number.isFinite), 'Introduzca momentos MD y ML finitos.');
  exigir(positivo(Df) && Df >= h, 'Aumente Df hasta cubrir h.');
  exigir(t < B, 'Aumente B por encima del espesor del muro.');
  exigir(L >= B, 'Para L menor que B use la zapata aislada.');
  const mat = materiales(d), { fc, fy, rec, db } = mat;
  const fcColumna = hormigon ? d.fcColumna ?? fc : fc;
  exigir(positivo(fcColumna), 'Introduzca una resistencia positiva para el muro.');
  if (armado) {
    cantos(h, rec, db);
    exigir(B * 1000 > 2 * rec + db, 'Aumente B para alojar la parrilla y su recubrimiento.');
  } else exigir(h > .05, 'Aumente h por encima de 50 mm.');

  // Franja de 1 m. Se concentra todo el peso en la base para excluir el
  // relleno sobre el muro continuo. La altura auxiliar solo sirve para que
  // la aislada admita la franja sin acero. El peso y los momentos se conservan.
  const W = gammaHormigon * B * h + gammaSuelo * (B - t) * (Df - h);
  const H = armado ? h : Math.max(h, (rec + 2 * db) / 1000);
  const franja = calcularZapata({ B, L: 1, h: H, cx: t, cy: .5, PD, PL, MxD: MD, MxL: ML, qadm,
    gammaHormigon: W / (B * H), fc, fy, recubrimiento: rec, diametro: db });
  exigir(franja.ok, 'Vuelco. Aumente B o reduzca los momentos.');
  const { Ptotal, ex: e, qmax, qmin, contactoTotal, cumplePresion, qu, Pu, combinacion, nucleo, traccionUnion } = franja.resultado;
  const vuelo = (B - t) / 2, brazo = vuelo + (hormigon ? 0 : t / 4), momento = qu * brazo ** 2 / 2;
  const r = { sinAcero: !armado && !hormigon, W, Ptotal, e, qmax, qmin, contactoTotal, cumplePresion, qu, Pu, vuelo, brazo, momento, combinacion, nucleo, traccionUnion };
  if (armado) {
    const { dx, dy, cortanteX } = franja.resultado;
    const principal = flexion(momento * L, L, dx, h, fc, fy, rec, db);
    const { empalme: longitud } = detalleFlexion({ fc, fy, diametro: db }, 2 * db);
    const util = L * 1000 - 2 * rec, barra = largoBarra * 1000;
    exigir(positivo(largoBarra) && barra > longitud, 'Use una barra comercial más larga que el empalme.');
    const cantidad = Math.max(0, Math.ceil((util - barra) / (barra - longitud) - 1e-9));
    Object.assign(r, { d: dx, dy, cortante: cortanteX, flexion: principal, cumpleAltura: dy >= 150,
      secundario: flexion(0, B, dy, h, fc, fy, rec, db), anclaje: anclaje({ ...mat, h }, principal, brazo),
      empalme: { longitud, cantidad, largo: (util + cantidad * longitud) / 1000 } });
  } else {
    const he = h - .05, Vu = qu * Math.max(0, vuelo - he), phiVc = .60 * .11 * raizFc(fc) * he * 1000;
    // C.22-2 sigue informándose aunque falle el espesor mínimo de C.22.7.4.
    const phiMn = h >= .2 ? momentoSimple(h, fc) : momentoSimple(.2, fc) * (he / .15) ** 2;
    Object.assign(r, { d: he * 1000, cumpleAltura: h >= .2 - 1e-9,
      cortante: { Vu, phiVc, cumple: Vu <= phiVc }, flexion: { Mu: momento, phiMn, cumple: momento <= phiMn } });
  }
  const ap = aplastamiento(Pu, { cx: t, cy: 1, h, fc, fcColumna, B, L: 1 });
  delete ap.AsPasadores;
  if (!armado) ap.phiPnbZapata *= .60 / .65;
  if (!hormigon) ap.phiPnbColumna = null;
  ap.resistencia = Math.min(ap.phiPnbZapata, ap.phiPnbColumna ?? Infinity);
  ap.cumple = Pu <= ap.resistencia;
  r.aplastamiento = ap;
  r.pasadores = null;
  if (hormigon) {
    const dp = validarDiametroPasador(d.diametroPasador), capas = t > .25 + 1e-9 ? 2 : 1;
    const rho = dp <= 16 && fy >= 420 ? .0012 : .0015, AsMin = rho * t * L * 1e6;
    const util = L * 1000 - 2 * rec - dp;
    exigir(util > 0 && t * 1000 > dp, 'Aumente L o el espesor del muro para alojar los pasadores.');
    const n = Math.max(2, Math.ceil(AsMin / capas / areaBarra(dp) - 1e-9),
      Math.ceil(util / Math.min(3000 * t, 450) - 1e-9) + 1);
    const p = pasadores({ ...d, fcColumna, base: h * 1000 - rec, db: armado ? db : 0 }, capas * n * areaBarra(dp));
    r.pasadores = { ...p, rho, AsMin, capas, separacion: util / (n - 1) };
  }
  const resultado = comprobar(r, [
    [cumplePresion, 'Presión excesiva. Aumente B.'],
    [contactoTotal, 'Despegue en servicio. Aumente B o reduzca los momentos.'],
    [r.cumpleAltura, 'Altura insuficiente. Aumente h.'],
    [r.cortante.cumple, 'Cortante excesivo. Aumente h.'],
    [r.flexion.cumple, 'Flexión insuficiente. Aumente h.'],
    [ap.cumple, 'Aplastamiento excesivo. Aumente el espesor del muro.'],
    [!armado || r.anclaje.cumple, 'Anclaje insuficiente. Aumente B o h o reduzca el diámetro.'],
    [!hormigon || r.pasadores.cumple, 'Desarrollo insuficiente de pasadores. Aumente h o reduzca su diámetro.'],
  ]);
  if (traccionUnion) resultado.avisos.push('Tracción en la unión (C.15.8.1.3). Diseñe el refuerzo a tracción por separado.');
  return resultado;
}

function calcularCorrida(datos) {
  return documentar(resolverCaso(datos, verificarCorrida), [
    'Muro centrado y zapata rígida. Se exige contacto total en servicio con presión lineal. Se aplica qu máxima uniforme en el vuelo.',
    'Sin aumento por área en aplastamiento porque el apoyo no crece a lo largo del muro (C.10.14.1).',
    'Se excluyen la resistencia de la albañilería y el hormigón ciclópeo.',
    'La barra comercial de 12 m es editable. Compare alternativas que cumplan para las mismas cargas y período por costo en valor presente.',
    ...(datos?.tipo === 'simple' ? ['C.22.10.1. En DES no se admite hormigón simple salvo viviendas ligeras o con dos barras continuas de al menos 12 mm y cuantía 0.002. Verifique la aplicabilidad.'] : []),
  ]);
}

module.exports = { calcularCorrida, valoresCorrida };
