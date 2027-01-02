const { positivo, enRango } = require('../../../frava-agua/src/calc/tanque');
const { RAD, exigir, resolverCaso, validarMuro, coulomb, incrementoSismico, estabilidad } = require('./empujes');

// MAN-4 p3–6, ec. 5.2–5.7. Coordenadas locales desde el frente inferior del bloque.
function equilibrioBloque(datos, { B, h, xTop, W, Xg, Yg }, alfa) {
  const { gamma, phi, delta = phi, i = 0, q = 0, mu, kh = 0, puntoSismo = 0.6 } = datos;
  exigir(enRango(delta, 0, phi), 'δ debe estar entre 0 y φ.');
  const a = alfa * RAD, ca = Math.cos(a), sa = Math.sin(a);
  const beta = Math.atan2(h, B - xTop) / RAD + alfa;
  const H = (h + (B - xTop) * Math.tan(a)) * ca;
  const Ka = coulomb(phi, beta, delta, i);
  const hs = q / gamma;
  const Ea = 0.5 * Ka * gamma * H ** 2 * (1 + 2 * hs / H);
  const hE = H / 3 * (H + 3 * hs) / (H + 2 * hs);
  const ang = (90 + delta - beta) * RAD, tb = Math.tan(beta * RAD);
  const Ev = Ea * Math.sin(ang), Eh = Ea * Math.cos(ang);
  // Brazos físicos corregidos según §6.1 y §8.5.
  const Mr = W * (Xg * ca + Yg * sa) + Ev * (B * ca - hE / tb);
  const Mv = Eh * (hE - B * sa);

  function equilibrio(V, horizontal, resistente, vuelco) {
    exigir(positivo(vuelco) && positivo(horizontal), 'No hay empuje que produzca vuelco.');
    const N = V * ca + horizontal * sa, T = horizontal * ca - V * sa;
    const FSd = (N * mu + V * sa) / (horizontal * ca);
    return { N, T, Mr: resistente, Mv: vuelco, FSv: resistente / vuelco, FSd,
      e: B / 2 - (resistente - vuelco) / N };
  }

  const r = { beta, H, Ka, Ea, Ev, Eh, W, estatico: equilibrio(W + Ev, Eh, Mr, Mv) };
  if (kh > 0) {
    // EST-017 p13 y A13-7 p15. Inercia en el centro de gravedad.
    Object.assign(r, incrementoSismico(datos, delta, beta, Ka, H));
    const hsis = puntoSismo * H, Fi = kh * W;
    const Dv = r.dEae * Math.sin(ang), Dh = r.dEae * Math.cos(ang);
    r.sismo = equilibrio(W + Ev + Dv, Eh + Dh + Fi, Mr + Dv * (B * ca - hsis / tb),
      Mv + Dh * (hsis - B * sa) + Fi * (Yg * ca - Xg * sa));
  }
  return r;
}

function calcularGravedad(datos) {
  return resolverCaso(datos, d => {
    validarMuro(d);
    const { H, B, corona, frente = 0, gammaMuro = 23 } = d;
    exigir([H, B, corona, gammaMuro].every(positivo) && Number.isFinite(frente) && frente >= 0,
      'Revisa las dimensiones del trapecio y el peso unitario del muro.');
    const atras = B - corona - frente;
    exigir(atras >= 0, 'La base es menor que la suma de corona y frente.');
    const xTop = frente + corona;
    const partes = [
      [frente * H / 2, 2 * frente / 3, H / 3],
      [corona * H, frente + corona / 2, H / 2],
      [atras * H / 2, xTop + atras / 3, H / 3],
    ];
    const A = partes.reduce((s, [area]) => s + area, 0);
    const Xg = partes.reduce((s, [area, x]) => s + area * x, 0) / A;
    const Yg = partes.reduce((s, [area, , y]) => s + area * y, 0) / A;
    return estabilidad(d, equilibrioBloque(d, { B, h: H, xTop, W: gammaMuro * A, Xg, Yg }, 0), B);
  }, 'muro');
}

module.exports = { calcularGravedad, equilibrioBloque };
