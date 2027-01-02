const { exigir } = require('../../../frava-muro/src/calc/empujes');
const { enRango } = require('../../../frava-agua/src/calc/tanque');

const E = 200000;
const G = 77200;

function rango(valor, min, max, nombre) {
  exigir(enRango(valor, min, max), `${nombre} debe estar entre ${min} y ${max}.`);
  return valor;
}

function angular(b, t) {
  // Dos rectángulos sin solape. Por simetría x̄ = ȳ e Ix = Iy.
  const a = b * t, u = (b - t) * t;
  const area = a + u;
  const c = (a * b + u * t) / (2 * area);
  const I = (a * b ** 2 + u * t ** 2) / 12 + a * (b / 2 - c) ** 2 + u * (t / 2 - c) ** 2;
  const Ixy = (t / 2 - c) * (a * (b / 2 - c) + u * ((b + t) / 2 - c));
  return { area, c, I, ri: Math.sqrt((I - Math.abs(Ixy)) / area) };
}

function seccionArmada(d) {
  const { forma, ancho: b, alto: h, espesor: t, ala, espesorAlma: tw, espesorAla: tf,
    altura, area: A, inerciaMayor, inerciaMenor, centroide, orientacion = 'alas-adentro', Fy = 250, Kz = 1 } = d;
  const raiz = Math.sqrt(E / Fy);
  const paredes = {}, lineas = {};
  function pared(nombre, relacion, limite) {
    paredes[nombre] = { relacion, limite, cumple: relacion <= limite };
  }
  let area, Ix, Iy, ri, FeTorsion;
  switch (forma) {
    case 'cuatro-angulares': {
      rango(ala, 25, 250, 'Ala');
      rango(t, 3, 35, 'Espesor');
      rango(b, 100, 1500, 'Ancho');
      rango(h, 100, 1500, 'Alto');
      exigir(2 * t < ala && Math.min(b, h) >= 2 * ala, 'Revise el espesor y la separación de los angulares.');
      const l = angular(ala, t);
      area = 4 * l.area;
      Ix = 4 * l.I + area * (h / 2 - l.c) ** 2;
      Iy = 4 * l.I + area * (b / 2 - l.c) ** 2;
      ri = l.ri;
      lineas.x = h - ala;
      lineas.y = b - ala;
      pared('ala', ala / t, 0.45 * raiz);
      break;
    }
    case 'dos-canales': {
      rango(altura, 50, 400, 'Altura');
      rango(ala, 25, 150, 'Ala');
      rango(tw, 2, 25, 'Espesor del alma');
      rango(tf, 2, 30, 'Espesor del ala');
      rango(A, 100, 20000, 'Área del canal');
      rango(inerciaMayor, 1e4, 5e8, 'Inercia mayor');
      rango(inerciaMenor, 1e3, 5e7, 'Inercia menor');
      rango(centroide, 1, 100, 'Centroide');
      rango(b, 50, 1500, 'Distancia entre dorsos');
      const adentro = orientacion === 'alas-adentro';
      exigir(adentro || orientacion === 'alas-afuera', 'Seleccione la orientación de los canales.');
      exigir(centroide < ala && 2 * tf < altura && inerciaMenor < inerciaMayor && (!adentro || b >= 2 * ala),
        'Revise las dimensiones, el centroide y las inercias de los canales.');
      area = 2 * A;
      Ix = 2 * inerciaMayor;
      Iy = 2 * inerciaMenor + area * (b / 2 + (adentro ? -centroide : centroide)) ** 2;
      ri = Math.sqrt(inerciaMenor / A);
      lineas.y = b + (adentro ? -ala : ala);
      pared('ala', ala / tf, 0.56 * raiz);
      pared('alma', (altura - 2 * tf) / tw, 1.49 * raiz);
      break;
    }
    case 'cajon': {
      rango(b, 80, 1500, 'Ancho');
      rango(h, 80, 1500, 'Alto');
      rango(t, 3, 60, 'Espesor');
      const bi = b - 2 * t, hi = h - 2 * t;
      exigir(Math.min(bi, hi) > 0, 'El cajón debe tener un hueco interior.');
      area = b * h - bi * hi;
      Ix = (b * h ** 3 - bi * hi ** 3) / 12;
      Iy = (h * b ** 3 - hi * bi ** 3) / 12;
      pared('ancho', bi / t, 1.4 * raiz);
      pared('alto', hi / t, 1.4 * raiz);
      break;
    }
    case 'i-soldada': {
      rango(h, 80, 1500, 'Alto');
      rango(b, 60, 1000, 'Ancho');
      rango(tf, 3, 60, 'Espesor del ala');
      rango(tw, 3, 40, 'Espesor del alma');
      rango(Kz, 0.5, 2.5, 'Kz');
      const alma = h - 2 * tf;
      exigir(alma > 0 && tw < b, 'Revise los espesores de la I soldada.');
      area = 2 * b * tf + alma * tw;
      Ix = (b * h ** 3 - (b - tw) * alma ** 3) / 12;
      Iy = (2 * tf * b ** 3 + alma * tw ** 3) / 12;
      const kc = Math.min(0.76, Math.max(0.35, 4 / Math.sqrt(alma / tw)));
      pared('ala', b / (2 * tf), 0.64 * Math.sqrt(kc * E / Fy));
      pared('alma', alma / tw, 1.49 * raiz);
      const Cw = Iy * (h - tf) ** 2 / 4;
      const J = (2 * b * tf ** 3 + (h - tf) * tw ** 3) / 3;
      FeTorsion = (Math.PI ** 2 * E * Cw / (Kz * d.L) ** 2 + G * J) / (Ix + Iy);
      break;
    }
    default: exigir(false, 'Seleccione una sección armada.');
  }
  return { area, Ix, Iy, rx: Math.sqrt(Ix / area), ry: Math.sqrt(Iy / area), paredes, lineas, ri, FeTorsion };
}

module.exports = { seccionArmada, E, rango };
