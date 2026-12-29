const { positivo } = require('../../../frava-agua/src/calc/tanque');
const { RAD, exigir, resolverCaso, validarMuro, rankineInclinado, incrementoSismico, estabilidad } = require('./empujes');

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

  function equilibrio(incremento, masas) {
    const N = Wmuro + Wrelleno + (Ea + incremento) * si;
    const Hh = (Ea + incremento) * ci + masas.reduce((s, [w]) => s + kh * w, 0);
    const Mr = Mw + (Ea + incremento) * si * B;
    const Mv = ci * Hv * (Eg / 3 + Eq / 2 + incremento * puntoSismo)
      + masas.reduce((s, [w, , y]) => s + kh * w * y, 0);
    return { N, Hh, Mr, Mv, FSv: Mr / Mv, FSd: mu * N / Hh, e: B / 2 - (Mr - Mv) / N };
  }

  const r = { Ka, Hv, talon, Ea, Wmuro, Wrelleno, estatico: equilibrio(0, []) };
  if (kh > 0) {
    // EST-017 p13 y COR-024 p8.
    Object.assign(r, incrementoSismico(d, i, 90, Ka, Hv));
    r.sismo = equilibrio(r.dEae, inerciaRelleno ? pesos : muro);
  }
  const resultado = verificarEstabilidad ? estabilidad(d, r, B) : r;
  return { resultado, h, ci, si, Eg, Eq, Mw, suelo, muro, gc };
}

function calcularVoladizo(datos) {
  return resolverCaso(datos, d => prepararVoladizo(d).resultado, 'muro');
}

module.exports = { calcularVoladizo, prepararVoladizo };
