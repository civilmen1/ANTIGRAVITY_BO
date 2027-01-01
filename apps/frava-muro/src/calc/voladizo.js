const { num } = require('../../../frava-canal/src/draw/numero');
const { positivo, enRango } = require('../../../frava-agua/src/calc/tanque');
const { RAD, exigir, resolverCaso, validarMuro, rankineInclinado, incrementoSismico, estabilidad } = require('./empujes');

const GW = 9.81;

// Integración desde la coronación hasta una cota sobre la base.
function empujeEfectivo({ gamma, gammaSat = gamma, nivelAgua = 0 }, Ka, Hv, y = 0) {
  const a = Hv - Math.max(y, nivelAgua), b = Math.max(0, nivelAgua - y);
  const E1 = Ka * gamma * a ** 2 / 2, E2 = Ka * gamma * a * b, E3 = Ka * (gammaSat - GW) * b ** 2 / 2;
  return { a, E1, E2, E3, Eg: E1 + E2 + E3, P: E1 * (b + a / 3) + E2 * b / 2 + E3 * b / 3,
    Ew: GW * b ** 2 / 2, tension: gamma * a + (gammaSat - GW) * b };
}

function prepararVoladizo(d, { verificarEstabilidad = true } = {}) {
  validarMuro(d);
  const { H, B, puntera: p, espesorCorona: tc, espesorBase: tb, espesorZapata: z,
    gamma, gammaHormigon: gc = 24, phi, i = 0, q = 0, mu, kh = 0, puntoSismo = 0.6, inerciaRelleno = true } = d;
  exigir([H, B, tc, tb, z, gc].every(positivo) && Number.isFinite(p) && p >= 0,
    'Revisa las dimensiones y el peso unitario del hormigón.');
  exigir(tb >= tc && z < H, 'La base de la pantalla debe alcanzar el espesor de corona y la zapata debe medir menos que H.');
  const talon = B - p - tb;
  exigir(talon >= 0, 'La puntera y la pantalla exceden el ancho de la base.');
  exigir(typeof inerciaRelleno === 'boolean', 'Indica si se considera la inercia del relleno.');

  // MI-DER p7–8 y MAN-4 p4, plano vertical del talón (§8.4).
  const Ka = rankineInclinado(phi, i);
  const ci = Math.cos(i * RAD), si = Math.sin(i * RAD);
  const subida = talon * Math.tan(i * RAD), Hv = H + subida;
  const Eg = 0.5 * gamma * Ka * Hv ** 2, Eq = Ka * q * Hv, Ea = Eg + Eq;
  const h = H - z, ancho = tb - tc;
  // Peso y coordenadas del centroide desde la puntera. La sobrecarga no aporta peso.
  const muro = [
    [gc * B * z, B / 2, z / 2],
    [gc * tc * h, p + tb - tc / 2, z + h / 2],
    [gc * ancho * h / 2, p + 2 * ancho / 3, z + h / 3],
  ];
  const suelo = [
    [gamma * talon * h, B - talon / 2, z + h / 2],
    [gamma * talon * subida / 2, B - talon / 3, H + subida / 3],
  ];
  const Wmuro = muro.reduce((s, [w]) => s + w, 0);
  const Wrelleno = suelo.reduce((s, [w]) => s + w, 0);
  const pesos = muro.concat(suelo);
  const Mw = pesos.reduce((s, [w, x]) => s + w * x, 0);

  // Armado solicita solo las cargas drenadas de la pantalla y la zapata.
  const { nivelAgua: hw = 0, gammaSat = gamma, dentellonProfundidad: D = 0, dentellonAncho: w = 0,
    dentellonX: x = p, coberturaFrente: hc = 0, phiFundacion: f = phi, gammaFundacion: gf = gamma,
    fraccionPasivo = 1, fraccionPasivoSismo = .67, activoDentellon = true } = verificarEstabilidad ? d : {};
  exigir(enRango(hw, 0, H), 'El nivel de agua debe estar entre 0 y H.');
  if (hw) exigir(Number.isFinite(gammaSat) && gammaSat >= gamma && gammaSat > GW,
    'El peso saturado debe ser al menos γ y superar 9.81 kN/m³.');
  exigir((D === 0 && w === 0) || (positivo(D) && positivo(w)),
    'La profundidad y el ancho del dentellón deben ser ambos positivos o ambos cero.');
  const r = { Ka, Hv, talon, Ea, Wmuro, Wrelleno };
  if (D) {
    exigir(Number.isFinite(x) && x >= 0 && x + w <= B + 1e-9, 'El dentellón debe quedar dentro de la base desde la puntera.');
    exigir(Number.isFinite(hc) && hc >= 0, 'La cobertura del frente debe ser no negativa.');
    exigir(positivo(f) && f < 50, 'La fricción de fundación debe estar entre 0 y 50° sin incluir los extremos.');
    exigir(positivo(gf) && (!hw || gf > GW), 'El peso unitario de fundación debe ser positivo y superar 9.81 kN/m³ con agua.');
    exigir(enRango(fraccionPasivo, 0, 1) && enRango(fraccionPasivoSismo, 0, 1), 'Las fracciones de pasivo deben estar entre 0 y 1.');
    exigir(typeof activoDentellon === 'boolean', 'Indica si se suma el activo tras el dentellón.');
    r.dentellon = { Kp: Math.tan((45 + f / 2) * RAD) ** 2, Ka: Math.tan((45 - f / 2) * RAD) ** 2 };
  }
  const capas = hw ? empujeEfectivo(d, Ka, Hv) : null;
  const extra = hw ? (gammaSat - gamma) * talon * Math.max(0, hw - z) : 0;
  if (hw) {
    r.agua = { Ew: capas.Ew, U: GW * hw * B / 2 };
    r.Wrelleno += extra;
    r.Ea = capas.Eg + Eq;
  }

  function equilibrio(incremento, masas, agua = false) {
    const E = agua ? r.Ea : Ea + incremento;
    const { Ew = 0, U = 0 } = agua ? r.agua : {};
    const N = Wmuro + (agua ? r.Wrelleno : Wrelleno) + E * si - U;
    exigir(N > 0, 'La normal debe ser positiva. Revisa la subpresión y los pesos.');
    const g = agua ? gf - GW : gf;
    const sv = q + (agua ? capas.tension : gamma * Hv);
    const fraccion = masas.length ? fraccionPasivoSismo : fraccionPasivo;
    const Pp = D ? fraccion * r.dentellon.Kp * g * (hc * D + D ** 2 / 2) : 0;
    const Pad = D ? r.dentellon.Ka * (sv * D + g * D ** 2 / 2) : 0;
    const Hh = E * ci + masas.reduce((s, [w]) => s + kh * w, 0) + Ew + (activoDentellon ? Pad : 0);
    const Mr = Mw + (agua ? extra * (B - talon / 2) : 0) + E * si * B;
    const Mv = agua ? ci * (capas.P + Eq * Hv / 2) + Ew * hw / 3 + U * 2 * B / 3
      : ci * Hv * (Eg / 3 + Eq / 2 + incremento * puntoSismo)
        + masas.reduce((s, [w, , y]) => s + kh * w * y, 0);
    return { N, Hh, Mr, Mv, FSv: Mr / Mv, FSd: (mu * N + Pp) / Hh, e: B / 2 - (Mr - Mv) / N,
      ...(D && { Pp, Pad }) };
  }

  r.estatico = equilibrio(0, [], !!hw);
  if (hw) r.drenado = equilibrio(0, []);
  if (kh > 0) {
    // EST-017 p13 y COR-024 p8.
    Object.assign(r, incrementoSismico(d, i, 90, Ka, Hv));
    r.sismo = equilibrio(r.dEae, inerciaRelleno ? pesos : muro);
  }
  const resultado = verificarEstabilidad ? estabilidad(d, r, B) : r;
  return { resultado, h, ci, si, Eg, Eq, Mw, suelo, muro, gc };
}

function calcularVoladizo(datos) {
  const salida = resolverCaso(datos, d => prepararVoladizo(d).resultado, 'muro');
  const { resultado: r, avisos } = salida;
  if (r?.agua && r.sismo) avisos.push('El sismo se verifica con el relleno drenado. Las fuentes consultadas no dan el incremento sísmico de un relleno sumergido. Si el nivel de agua es permanente, hace falta otro análisis.');
  if (r?.dentellon) {
    const { Pp, Pad } = r.estatico;
    if (datos.activoDentellon === false) avisos.push('No se suma el empuje activo tras el dentellón (' + num(Pad) + ' kN/m). FHWA NHI-11-032 p. 11-29 lo incluye.');
    else if (Pp <= Pad) avisos.push('El dentellón no mejora el deslizamiento: el empuje activo que recibe supera al pasivo. Aumenta su profundidad o cuenta con suelo permanente delante.');
  }
  return salida;
}

module.exports = { calcularVoladizo, prepararVoladizo, empujeEfectivo, GW };
