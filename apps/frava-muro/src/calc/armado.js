const { positivo, enRango } = require('../../../frava-agua/src/calc/tanque');
const { raizFc, flexion, aceroMinimo, cortante, comprobar, documentar } = require('../../../frava-zapata/src/calc/armado');
const { momentoNominal } = require('../../../frava-viga/src/calc/flexion');
const { areaBarra } = require('../../../frava-viga/src/calc/seccion');
const { desarrolloBase } = require('../../../frava-viga/src/calc/detalle');
const { momentoSimple, anclaje, doblez, longitudGancho } = require('../../../frava-zapata/src/calc/union');
const { exigir, resolverCaso, incrementoSismico, estabilidad } = require('./empujes');
const { prepararVoladizo, empujeEfectivo, GW } = require('./voladizo');

const notas = [
  'Envolvente de cargas según C.9.2.1, con acción sísmica cuando kh es positivo.',
  'Zapata rígida con presión lineal: la norma no fija el procedimiento de análisis del muro; el calculista confirma la hipótesis.',
  'No se cuenta el suelo sobre la puntera ni el empuje pasivo.',
];

// Área por metro y por capa. Separación entre ejes en mm y distancia libre de C.7.6.1.
function reparto(As, db, limite) {
  if (As === null) return { separacion: null, AsProvisto: null, cumpleSeparacion: false };
  const area = 1000 * areaBarra(db);
  const separacion = 10 * Math.floor(Math.min(450, limite, As > 0 ? area / As : Infinity) / 10 + 1e-9);
  return { separacion, AsProvisto: separacion > 0 ? area / separacion : null,
    cumpleSeparacion: separacion - db >= Math.max(db, 25) };
}

function dimensionar({ Mu, Vu, d, espesor, rec, db, fc, fy, AsJunta = 0, sFisuracion = Infinity }) {
  const pantalla = AsJunta > 0;
  const { phiVc, cumple: cumpleCortante } = cortante(Vu, 1, d, fc);
  const { AsReq: AsRequerido, AsMin, As: aceroZapata } = flexion(Mu, 1, d, espesor, fc, fy, rec, db);
  // C.10.5.1 y C.10.5.3 en pantalla, C.10.5.4 en zapata.
  const AsMinimo = pantalla ? Math.max(0.25 * Math.sqrt(fc), 1.4) * 1000 * d / fy : AsMin;
  let As = aceroZapata;
  if (pantalla && AsRequerido !== null) {
    As = Math.max(AsJunta, AsRequerido, Math.min(AsMinimo, 4 * AsRequerido / 3));
  }
  // El bloque de Viga incorpora β1. Para φ = 0,90 se exige εt ≥ 0,005.
  const cumpleFlexion = AsRequerido !== null && (AsRequerido === 0 ||
    momentoNominal({ b: 1000, d, fc, fy }, AsRequerido).c / d <= 0.375 + 1e-12);
  const barras = reparto(As, db, Math.min(sFisuracion, 3 * espesor * 1000));
  return { Mu, Vu, d, phiVc, AsRequerido, AsMinimo, As, ...barras, cumpleFlexion, cumpleCortante,
    cumple: cumpleFlexion && cumpleCortante && barras.cumpleSeparacion };
}

// x desde la puntera. Se integra sólo el tramo en contacto, sin tracciones del suelo.
function contacto(Nu, eu, B, nombre) {
  const e = Math.abs(eu);
  exigir(e < B / 2, 'La resultante mayorada cae fuera de la base en ' + nombre + '.');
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

// Sección a una altura y sobre la zapata. La parte rectangular pesa en proporción
// a la altura restante y la cartela, por semejanza de triángulos, a su cuadrado.
function accionesPantalla(datos, cargas, y = 0) {
  const { kh = 0, puntoSismo = 0.6, gamma, q = 0 } = datos;
  const { resultado: { Ka }, ci, muro } = cargas;
  const h = cargas.h - y, f = h / cargas.h;
  const Ep = kh ? incrementoSismico(datos, datos.i ?? 0, 90, Ka, h).dEae : 0;
  const rectangulo = muro[1][0] * f, cartela = muro[2][0] * f ** 2;
  const Fi = kh * (rectangulo + cartela);
  const Mi = kh * h * (rectangulo / 2 + cartela / 3);
  function esfuerzos(sis) {
    const fl = sis ? 1 : 1.6;
    const Mpantalla = ci * Ka * (1.6 * gamma * h ** 3 / 6 + fl * q * h ** 2 / 2)
      + (sis ? ci * Ep * puntoSismo * h + Mi : 0);
    const Vpantalla = ci * Ka * (1.6 * gamma * h ** 2 / 2 + fl * q * h) + (sis ? ci * Ep + Fi : 0);
    return { fl, Mpantalla, Vpantalla };
  }
  const casos = [esfuerzos(false)];
  if (kh) casos.push(esfuerzos(true));
  if (datos.nivelAgua) {
    const pie = datos.espesorZapata + y;
    const b = Math.max(0, datos.nivelAgua - pie);
    const { P, Eg, Ew } = empujeEfectivo(datos, Ka, datos.H, pie);
    casos.push({ fl: 1.6, Mpantalla: 1.6 * (ci * (P + Ka * q * h ** 2 / 2) + Ew * b / 3),
      Vpantalla: 1.6 * (ci * (Eg + Ka * q * h) + Ew) });
  }
  return { Ep, Fi, Mi, casos };
}

function demandas(datos, cargas, dz) {
  const { B, puntera: p, espesorBase, espesorZapata: z, q = 0, kh = 0 } = datos;
  const { resultado, ci, si, Eg, Eq, Mw, suelo, gc } = cargas;
  const { talon: t, Hv, Wmuro, agua, sismo, estatico, drenado = estatico, dEae = 0 } = resultado;
  const cara = p + espesorBase, xc = Math.max(0, p - dz / 1000);
  const Ms = suelo.reduce((s, [w, x]) => s + w * (x - cara), 0);
  const { Ep, Fi, Mi, casos } = accionesPantalla(datos, cargas);
  const combinaciones = [];
  function caso(fd, sis, conQ = false, mojado = false) {
    const { fl, Mpantalla, Vpantalla } = mojado ? casos.at(-1) : casos[Number(sis)];
    const wq = conQ ? fl * q : 0;
    const nombre = fd + 'D + ' + (sis ? '1.6H + 1.0L + 1.0E' : '1.6(H + L)') + (conQ ? ', q en el talón' : '') + (mojado ? ' · con agua' : '');
    const Ev = mojado ? 1.6 * resultado.Ea * si : (1.6 * Eg + fl * Eq + (sis ? dEae : 0)) * si;
    // La diferencia de vuelco incluye la inercia de las masas seleccionadas en estabilidad.
    const Mv = mojado ? 1.6 * estatico.Mv : ci * Hv * (1.6 * Eg / 3 + fl * Eq / 2) + (sis ? sismo.Mv - drenado.Mv : 0);
    const pz = fd * gc * z;
    const extra = mojado ? cargas.extra : 0;
    const Wrelleno = cargas.Wrelleno + extra;
    const Nu = fd * (Wmuro + Wrelleno) + Ev + wq * t - (mojado ? 1.6 * agua.U : 0);
    exigir(Nu > 0, 'La normal mayorada no es positiva en ' + nombre + '.');
    const Mr = fd * (Mw + extra * (B - t / 2)) + Ev * B + wq * t * (B - t / 2);
    const { mayorado, reaccion: sueloEfectivo } = contacto(Nu, B / 2 - (Mr - Mv) / Nu, B, nombre);
    function reaccion(a, b, cara) {
      const r = sueloEfectivo(a, b, cara);
      if (mojado) {
        // La subpresión actúa incluso donde se pierde el contacto.
        const pendiente = 1.6 * GW * datos.nivelAgua / B;
        const F = pendiente * (b ** 2 - a ** 2) / 2;
        r.fuerza += F;
        r.momento += pendiente * (b ** 3 - a ** 3) / 3 - cara * F;
      }
      return r;
    }
    const apoyo = reaccion(cara, B, cara);
    combinaciones.push({ nombre, ...(mojado && { conAgua: true }), fd, fl, sis, wq, Ev, Mv, Mr, ...mayorado, Mpantalla, Vpantalla,
      Mpuntera: -reaccion(0, p, p).momento - pz * p ** 2 / 2,
      Vpuntera: reaccion(0, xc, p).fuerza - pz * xc,
      Mtalon: (pz + wq) * t ** 2 / 2 + Ev * t - apoyo.momento + fd * (Ms + extra * t / 2),
      Vtalon: (pz + wq) * t + fd * Wrelleno + Ev - apoyo.fuerza });
  }
  for (const sis of kh > 0 ? [false, true] : [false]) {
    caso(1.2, sis);
    if (q > 0 && t > 0) caso(1.2, sis, true);
    caso(0.9, sis);
  }
  if (agua) {
    caso(1.2, false, false, true);
    if (q > 0 && t > 0) caso(1.2, false, true, true);
    caso(0.9, false, false, true);
  }
  const { Nu, eu, quPuntera, quTalon } = combinaciones[0];
  return { combinaciones, mayorado: { Nu, eu, quPuntera, quTalon }, KAE: resultado.KAE, dEae, Ep, Fi, Mi };
}

function envolvente(combinaciones, parte, seccion) {
  const valor = x => parte === 'talon' ? Math.abs(x) : Math.max(0, x);
  const rige = k => combinaciones.reduce((a, b) => valor(b[k]) > valor(a[k]) ? b : a);
  const m = rige('M' + parte), v = rige('V' + parte);
  const e = dimensionar({ ...seccion, Mu: valor(m['M' + parte]), Vu: valor(v['V' + parte]) });
  if (parte === 'talon') e.cara = m.Mtalon >= 0 ? 'superior' : 'inferior';
  return { ...e, combinacionM: m.nombre, combinacionV: v.nombre };
}

function armarDentellon(datos, resultado, zapata, disponibleArriba, dt) {
  const { dentellonProfundidad: D, dentellonAncho: w, diametroDentellon: db = 12,
    gammaFundacion: gf = datos.gamma, coberturaFrente: hc = 0, q = 0 } = datos;
  const { fc, fy, rec, sFisuracion } = zapata;
  const { Kp, Ka } = resultado.dentellon;
  const sv = q + datos.gamma * resultado.Hv;
  const d = w * 1000 - rec - db / 2;
  exigir(positivo(db) && d > 0, 'Revise el diámetro y el recubrimiento del dentellón. Debe quedar altura útil positiva.');
  const Mp = Kp * gf * (hc * D ** 2 / 2 + D ** 3 / 3), Ma = Ka * (sv * D ** 2 / 2 + gf * D ** 3 / 3);
  const Vp = Kp * gf * (hc * D + D ** 2 / 2), Va = Ka * (sv * D + gf * D ** 2 / 2);
  const e = dimensionar({ fc, fy, rec, db, d, espesor: w, sFisuracion,
    Mu: 1.6 * Math.max(Mp, Ma), Vu: 1.6 * Math.max(Vp, Va) });
  const disponibleAbajo = D * 1000 - rec, ancho = w * 1000 - 2 * rec;
  const { K, ld } = desarrolloBase({ fc, fy, diametro: db });
  const k = rec >= 65 ? .7 : 1;
  const ldh = e.AsProvisto ? longitudGancho(fy, db, raizFc(fc), k, e.AsRequerido, e.AsProvisto) : null;
  const arriba = !ldh ? null : disponibleArriba >= ld ? 'recta' : disponibleArriba >= ldh ? 'gancho' : null;
  const minimoDoblez = 2 * doblez(db).exterior;
  const cabe = ancho >= minimoDoblez;
  e.anclaje = { disponibleArriba, disponibleAbajo, ld, ldh, k, K, arriba, cabe, ancho, minimoDoblez,
    cumple: !!arriba && disponibleAbajo >= ldh && cabe };
  e.cumple &&= e.anclaje.cumple;
  e.longitud = 2 * (disponibleAbajo + disponibleArriba) + ancho + (arriba === 'gancho' ? 24 * db : 0);
  const As = aceroMinimo(w, D, fy);
  const barras = 2 * Math.max(2, Math.ceil(As / (2 * areaBarra(dt)) - 1e-9), 1 + Math.ceil(disponibleAbajo / 450 - 1e-9));
  e.longitudinal = { As, barras, AsProvisto: barras * areaBarra(dt) };
  return { ...e, Kp, Ka, sv, Mp, Ma, Vp, Va, combinacionM: Mp >= Ma ? 'Pasivo drenado' : 'Activo drenado',
    combinacionV: Vp >= Va ? 'Pasivo drenado' : 'Activo drenado' };
}

function verificarArmado(datos) {
  const cargas = prepararVoladizo(datos, { verificarEstabilidad: false });
  const { resultado: { Ka, talon } } = cargas;
  const { espesorBase: tb, espesorCorona: tc, espesorZapata: z, H, B, puntera: p, fc = 21, fy = 420,
    recubrimientoPantalla: rp = 50, recubrimientoZapata: rz = 75, diametroPantalla: dbp = 16,
    diametroZapata: dbz = 16, diametroHorizontal: dbh = 12, diametroTemperatura: dbt = 12 } = datos;
  exigir(enRango(fc, 17, 70) && enRango(fy, 280, 550), 'Se requiere fc de 17 a 70 MPa y fy de 280 a 550 MPa.');
  exigir([rp, rz, dbp, dbz, dbh, dbt].every(positivo), 'Los recubrimientos y diámetros deben ser positivos.');
  const dp = tb * 1000 - rp - dbp / 2, dz = z * 1000 - rz - dbz / 2;
  exigir(dp > 0 && dz > 0, 'El recubrimiento y la barra deben dejar altura útil en pantalla y zapata.');

  const cargasU = demandas(datos, cargas, dz);
  // Primero identificar por nombre la combinación que pierde contacto.
  estabilidad(datos, cargas.resultado, B);
  const { combinaciones } = cargasU;
  const capas = tb > 0.25 + 1e-12 ? 2 : 1;
  const minimoVertical = db => (db <= 16 && fy >= 420 ? 0.0012 : 0.0015) * tb * 1e6 / capas;
  const AsJunta = minimoVertical(dbp), fs = 2 * fy / 3;
  const limiteFisuracion = rec => Math.min(380 * 280 / fs - 2.5 * rec, 300 * 280 / fs);
  const sFisuracion = limiteFisuracion(rp);
  const sfz = datos.fisuracionZapata ? limiteFisuracion(rz) : Infinity;
  exigir(sfz >= 10, 'Reduzca el recubrimiento de zapata para controlar la fisuración (C.10.6.4).');
  exigir(sFisuracion >= 10, 'Reduzca el recubrimiento de pantalla para controlar la fisuración (C.10.6.4).');
  const pantalla = envolvente(combinaciones, 'pantalla', { fc, fy, d: dp, espesor: tb, rec: rp, db: dbp, AsJunta, sFisuracion });
  Object.assign(pantalla, { AsJunta, sFisuracion });
  const disponible = z * 1000 - rz - dbz - dbt;
  function longitud(db) {
    const { exterior, arco, extension } = doblez(db);
    return (H - z) * 1000 - rp + disponible - exterior + arco + extension;
  }
  const { alto } = doblez(dbp);
  const haciaPunta = (p + tb) * 1000 - rp - rz, haciaTalon = talon * 1000 + rp + dbp - rz;
  const sentido = alto <= haciaPunta + 1e-9 ? 'puntera' : alto <= haciaTalon + 1e-9 ? 'talon' : null;
  const { AsProvisto, AsRequerido, Vu } = pantalla;
  const k = rz >= 50 ? 0.7 : 1;
  const ldh = AsProvisto ? longitudGancho(fy, dbp, raizFc(fc), k, AsRequerido, AsProvisto) : null;
  const { l0, K } = desarrolloBase({ fc, fy, diametro: dbp });
  pantalla.anclaje = { disponible, k, K, ldh, sentido, haciaPunta, haciaTalon, alto,
    traslapo: Math.max(300, 1.3 * l0), longitud: longitud(dbp), cumple: ldh != null && disponible >= ldh && !!sentido };
  pantalla.cumple &&= pantalla.anclaje.cumple;
  const frente = capas === 2 ? { As: minimoVertical(dbh), longitud: longitud(dbh),
    ...reparto(minimoVertical(dbh), dbh, 3000 * tc) } : null;
  const phiVn = AsProvisto ? 0.75 * Math.min(0.6 * AsProvisto * Math.min(fy, 420),
    Math.min(0.2 * fc, 5.5) * tb * 1e6) / 1000 : null;
  const junta = { Vu, phiVn, cumple: phiVn != null && Vu <= phiVn };
  const cuantia = dbh <= 16 && fy >= 420 ? 0.0020 : 0.0025;
  const Ash = cuantia * 1e6 * (tc + tb) / 2;
  const horizontal = { cuantia, capas, As: Ash, ...reparto(Ash / capas, dbh, 3000 * tc) };

  const zapata = { fc, fy, d: dz, espesor: z, h: z, rec: rz, db: dbz, sFisuracion: sfz };
  const puntera = envolvente(combinaciones, 'puntera', zapata);
  const talonZapata = envolvente(combinaciones, 'talon', zapata);
  const simple = momentoSimple(z, fc);
  const At = aceroMinimo(1, z, fy), ct = talonZapata.cara === 'superior' ? 2 : 1;
  const temperatura = { As: At, capas: ct, ...reparto(At / ct, dbt, 5000 * z) };

  const pruebas = [];
  const dentellon = cargas.resultado.dentellon && armarDentellon(datos, cargas.resultado, zapata, disponible, dbt);
  if (dentellon) {
    const a = dentellon.anclaje;
    pruebas.push([!!a.arriba, 'Dentellón · Aumente el espesor de zapata o reduzca el diámetro para anclar la U arriba.'],
      [a.ldh != null && a.disponibleAbajo >= a.ldh, 'Dentellón · Aumente la profundidad para desarrollar el gancho inferior.'],
      [a.cabe, 'Dentellón · La U no cabe. Aumente el ancho o reduzca el diámetro.']);
  }
  for (const [nombre, e, vuelo] of [['Puntera', puntera, p], ['Talón', talonZapata, talon]]) {
    const acero = { AsReq: e.AsRequerido, barras: e.separacion ? 1000 / e.separacion : null };
    for (const [clave, lado, luz] of [['anclaje', 'exterior', vuelo], ['anclajeInterior', 'interior', B - vuelo]]) {
      e[clave] = anclaje(zapata, acero, luz, e.cara === 'superior', e.Mu <= simple);
      e.cumple &&= e[clave].cumple;
      pruebas.push([e[clave].cumple, nombre + ' · Anclaje ' + lado + ' insuficiente (C.15.6 y C.12.5). Aumente el vuelo o el espesor de zapata, o use una barra más delgada.']);
    }
  }
  for (const [nombre, e] of [['Pantalla', pantalla], ['Puntera', puntera], ['Talón', talonZapata],
    ['Dentellón', dentellon], ['Cara frontal', frente], ['Refuerzo horizontal de la pantalla', horizontal], ['Temperatura de la zapata', temperatura]]) {
    if (!e) continue;
    if ('cumpleFlexion' in e) {
      pruebas.push([e.cumpleFlexion, nombre + ' · No cumple flexión (C.10.3). Aumente el espesor.'],
        [e.cumpleCortante, nombre + ' · No cumple cortante (C.11.2.1.1). Aumente el espesor.']);
    }
    pruebas.push([e.cumpleSeparacion, nombre + ' · No cumple la separación (C.7.6.1). Revise el diámetro y aumente el espesor útil.']);
  }
  pruebas.push([!!sentido, 'La pata de pantalla no cabe (C.12.5). Alargue la puntera o use una barra más delgada.'],
    [ldh != null && disponible >= ldh, 'Gancho de pantalla insuficiente (C.12.5). Aumente el espesor de zapata o use una barra más delgada.'],
    [junta.cumple, 'Cortante por fricción insuficiente (C.11.6 y C.15.8.1.4). Aumente el acero vertical y revise el espesor de pantalla.']);
  return comprobar({ Ka, talon, ...cargasU, pantalla, frente, junta, horizontal, momentoSimple: simple,
    puntera, talonZapata, temperatura, ...(dentellon && { dentellon }),
    ...(datos.fisuracionZapata && { sFisuracionZapata: sfz }),
    ...(datos.nivelAgua && { hidraulica: cargas.resultado }) }, pruebas);
}

function calcularArmado(datos) {
  const salida = resolverCaso(datos, verificarArmado);
  const info = [...notas];
  if (datos?.dentellonProfundidad) info[2] = 'El dentellón se arma en ambas caras para el mayor empuje drenado, sin reducir el pasivo. Se vacía contra el suelo, sin encofrado adicional.';
  if (datos?.nivelAgua && datos.kh) info.push('El sismo se verifica con el relleno drenado. Si el nivel de agua es permanente, hace falta otro análisis.');
  if (!datos?.fisuracionZapata) info.push('Queda fuera el control voluntario de fisuración de la zapata.');
  if (datos?.fisuracionZapata) info.push('Control voluntario de fisuración de la zapata, recomendable con agua. C.10.6 se refiere a vigas y losas en una dirección.');
  return documentar(salida, info);
}

module.exports = { calcularArmado, accionesPantalla };
