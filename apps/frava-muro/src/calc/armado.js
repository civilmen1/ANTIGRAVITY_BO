const { positivo, enRango } = require('../../../frava-agua/src/calc/tanque');
const { flexion, aceroMinimo, cortante, comprobar, documentar } = require('../../../frava-zapata/src/calc/armado');
const { momentoNominal } = require('../../../frava-viga/src/calc/flexion');
const { areaBarra } = require('../../../frava-viga/src/calc/seccion');
const { exigir, resolverCaso } = require('./empujes');
const { prepararVoladizo } = require('./voladizo');

const notas = [
  'Combinación U = 1,2·D + 1,6·(L + H) (C.9-2). La combinación sísmica no se evalúa en el armado.',
  'Zapata rígida con presión lineal: la norma no fija el procedimiento de análisis del muro; el calculista confirma la hipótesis.',
  'No se cuenta el suelo sobre la puntera ni el empuje pasivo.',
  'No se revisan el anclaje, los empalmes ni el dentellón.',
];

// Área por metro y por capa. Separación entre ejes en mm y distancia libre de C.7.6.1.
function reparto(As, db, limite) {
  if (As === null) return { separacion: null, AsProvisto: null, cumpleSeparacion: false };
  const area = 1000 * areaBarra(db);
  const separacion = 10 * Math.floor(Math.min(450, limite, As > 0 ? area / As : Infinity) / 10 + 1e-9);
  return { separacion, AsProvisto: separacion > 0 ? area / separacion : null,
    cumpleSeparacion: separacion - db >= Math.max(db, 25) };
}

function dimensionar({ Mu, Vu, d, espesor, rec, db, fc, fy, pantalla = false }) {
  const { phiVc, cumple: cumpleCortante } = cortante(Vu, 1, d, fc);
  const { AsReq: AsRequerido, AsMin, As: aceroZapata } = flexion(Mu, 1, d, espesor, fc, fy, rec, db);
  // C.10.5.1 y C.10.5.3 en pantalla, C.10.5.4 en zapata.
  const AsMinimo = pantalla ? Math.max(0.25 * Math.sqrt(fc), 1.4) * 1000 * d / fy : AsMin;
  let As = aceroZapata;
  if (pantalla && AsRequerido !== null) {
    As = Math.max(AsRequerido, Math.min(AsMinimo, 4 * AsRequerido / 3));
  }
  // El bloque de Viga incorpora β1. Para φ = 0,90 se exige εt ≥ 0,005.
  const cumpleFlexion = AsRequerido !== null && (AsRequerido === 0 ||
    momentoNominal({ b: 1000, d, fc, fy }, AsRequerido).c / d <= 0.375 + 1e-12);
  const barras = reparto(As, db, 3 * espesor * 1000);
  return { Mu, Vu, d, phiVc, AsRequerido, AsMinimo, As, ...barras, cumpleFlexion, cumpleCortante,
    cumple: cumpleFlexion && cumpleCortante && barras.cumpleSeparacion };
}

// x desde la puntera. Se integra sólo el tramo en contacto, sin tracciones del suelo.
function contacto(Nu, eu, B) {
  const e = Math.abs(eu);
  exigir(e < B / 2, 'La resultante mayorada cae fuera de la base.');
  const total = e <= B / 6;
  const longitud = total ? B : 3 * (B / 2 - e);
  const inicio = eu < 0 ? B - longitud : 0;
  const fin = eu < 0 ? B : longitud;
  const maxima = total ? Nu / B * (1 + 6 * e / B) : 2 * Nu / longitud;
  const minima = total ? Nu / B * (1 - 6 * e / B) : 0;
  const quPuntera = eu >= 0 ? maxima : minima;
  const quTalon = eu >= 0 ? minima : maxima;
  const presion = x => quPuntera + (quTalon - quPuntera) * (x - inicio) / longitud;

  // Área del trapecio y primer momento respecto de la cara.
  function reaccion(desde, hasta, cara) {
    const a = Math.max(inicio, desde), b = Math.min(fin, hasta);
    if (b <= a) return { fuerza: 0, momento: 0 };
    const qa = presion(a), qb = presion(b), L = b - a;
    const fuerza = L * (qa + qb) / 2;
    const momento = (a - cara) * fuerza + L ** 2 * (qa + 2 * qb) / 6;
    return { fuerza, momento };
  }
  return { mayorado: { Nu, eu, quPuntera, quTalon }, reaccion };
}

function demandasZapata({ B, puntera: p, espesorBase, espesorZapata, q = 0 }, cargas, dz) {
  const { resultado, ci, si, Eg, Eq, Mw, suelo, gc } = cargas;
  const { talon: t, Hv, Ea, Wmuro, Wrelleno } = resultado;
  const cara = p + espesorBase;
  const Ev = 1.6 * Ea * si, Mv = 1.6 * ci * Hv * (Eg / 3 + Eq / 2);
  const pz = 1.2 * gc * espesorZapata;
  const xc = Math.max(0, p - dz / 1000);

  function caso(wq) {
    const Nu = 1.2 * (Wmuro + Wrelleno) + Ev + wq * t;
    const Mr = 1.2 * Mw + Ev * B + wq * t * (B - t / 2);
    const { mayorado, reaccion } = contacto(Nu, B / 2 - (Mr - Mv) / Nu, B);
    const Mt = -reaccion(0, p, p).momento - pz * p ** 2 / 2;
    const Vt = reaccion(0, xc, p).fuerza - pz * xc;
    const apoyo = reaccion(cara, B, cara);
    // Momento positivo en el talón indica tracción en la cara superior.
    const Mh = (pz + wq) * t ** 2 / 2 + Ev * t - apoyo.momento
      + 1.2 * suelo.reduce((s, [w, x]) => s + w * (x - cara), 0);
    const Vh = (pz + wq) * t + 1.2 * Wrelleno + Ev - apoyo.fuerza;
    return { mayorado, Mt, Vt, Mh, Vh };
  }

  const sin = caso(0), con = q > 0 && t > 0 ? caso(1.6 * q) : sin;
  return { mayorado: sin.mayorado, Mt: Math.max(0, sin.Mt, con.Mt), Vt: Math.max(0, sin.Vt, con.Vt),
    Mh: Math.abs(sin.Mh) >= Math.abs(con.Mh) ? sin.Mh : con.Mh, Vh: Math.max(Math.abs(sin.Vh), Math.abs(con.Vh)) };
}

function verificarArmado(datos) {
  const cargas = prepararVoladizo(datos);
  const { h, ci, resultado: { Ka, talon } } = cargas;
  const { espesorBase: tb, espesorCorona: tc, espesorZapata: z, gamma, q = 0, fc = 21, fy = 420,
    recubrimientoPantalla: rp = 50, recubrimientoZapata: rz = 75, diametroPantalla: dbp = 16,
    diametroZapata: dbz = 16, diametroHorizontal: dbh = 12, diametroTemperatura: dbt = 12 } = datos;
  exigir(enRango(fc, 17, 70) && enRango(fy, 280, 550), 'Se requiere fc de 17 a 70 MPa y fy de 280 a 550 MPa.');
  exigir([rp, rz, dbp, dbz, dbh, dbt].every(positivo), 'Los recubrimientos y diámetros deben ser positivos.');
  const dp = tb * 1000 - rp - dbp / 2, dz = z * 1000 - rz - dbz / 2;
  exigir(dp > 0 && dz > 0, 'El recubrimiento y la barra deben dejar altura útil en pantalla y zapata.');

  const pantalla = dimensionar({ fc, fy, d: dp, espesor: tb, rec: rp, db: dbp, pantalla: true,
    Mu: 1.6 * ci * Ka * (gamma * h ** 3 / 6 + q * h ** 2 / 2),
    Vu: 1.6 * ci * Ka * (gamma * h ** 2 / 2 + q * h) });
  // C.14.3.3–5. El área horizontal total se distribuye entre las capas.
  const cuantia = dbh <= 16 && fy >= 420 ? 0.0020 : 0.0025;
  const capas = tb > 0.25 + 1e-12 ? 2 : 1;
  const Ash = cuantia * 1e6 * (tc + tb) / 2;
  const horizontal = { cuantia, capas, As: Ash, ...reparto(Ash / capas, dbh, 3 * tc * 1000) };

  const { mayorado, Mt, Vt, Mh, Vh } = demandasZapata(datos, cargas, dz);
  const zapata = { fc, fy, d: dz, espesor: z, rec: rz, db: dbz };
  const puntera = dimensionar({ ...zapata, Mu: Mt, Vu: Vt });
  const talonZapata = dimensionar({ ...zapata, Mu: Math.abs(Mh), Vu: Vh });
  talonZapata.cara = Mh >= 0 ? 'superior' : 'inferior';
  const At = aceroMinimo(1, z, fy);
  const temperatura = { As: At, ...reparto(At, dbt, 5 * z * 1000) };

  const pruebas = [];
  for (const [nombre, elemento] of [['Pantalla', pantalla], ['Puntera', puntera], ['Talón', talonZapata],
    ['Refuerzo horizontal de la pantalla', horizontal], ['Temperatura de la zapata', temperatura]]) {
    if ('cumpleFlexion' in elemento) {
      pruebas.push([elemento.cumpleFlexion, nombre + ' · No cumple flexión.'],
        [elemento.cumpleCortante, nombre + ' · No cumple cortante.']);
    }
    pruebas.push([elemento.cumpleSeparacion, nombre + ' · No cumple la separación de barras.']);
  }
  const r = comprobar({ Ka, talon, pantalla, horizontal, mayorado, puntera, talonZapata, temperatura }, pruebas);
  if (datos.kh > 0) r.avisos.push('El armado no incluye el sismo');
  return r;
}

function calcularArmado(datos) {
  return documentar(resolverCaso(datos, verificarArmado), notas);
}

module.exports = { calcularArmado };
