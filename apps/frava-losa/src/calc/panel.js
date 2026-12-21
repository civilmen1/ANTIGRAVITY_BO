// ACI 318-08, según el texto de NSR-10 Título C. Losa maciza sobre cuatro apoyos rígidos.
const { positivo, enRango } = require('../../../frava-agua/src/calc/tanque');
const { exigir, resolverCaso } = require('../../../frava-muro/src/calc/empujes');
const { areaBarra } = require('../../../frava-viga/src/calc/seccion');
const { momentoNominal } = require('../../../frava-viga/src/calc/flexion');
const { coeficientesMetodo3 } = require('./coeficientes');

function verificarPanel({ la, lb, caso, h, fc = 21, fy = 420, recubrimiento = 20, diametro = 10,
  cargaMuerta = 0, cargaViva, pesoHormigon = 24, factorMuerta = 1.2, factorViva = 1.6 }) {
  exigir([la, lb, h, recubrimiento, pesoHormigon, factorMuerta, factorViva].every(positivo),
    'Las luces, el espesor, el recubrimiento, el peso del hormigón y los factores deben ser positivos.');
  exigir(enRango(cargaMuerta, 0, Infinity) && enRango(cargaViva, 0, Infinity),
    'Las cargas muerta y viva deben ser números mayores o iguales a cero.');
  exigir(enRango(fc, 17, 70), 'La resistencia del hormigón debe estar entre 17 y 70 MPa.');
  exigir(enRango(fy, 280, 550), 'La fluencia del acero debe estar entre 280 y 550 MPa.');
  exigir(enRango(diametro, 8, 25), 'El diámetro de las barras debe estar entre 8 y 25 mm.');
  exigir(la <= lb, 'La luz la debe ser la luz libre corta.');
  const m = la / lb;
  const c = coeficientesMetodo3(m, caso);
  const dA = h - recubrimiento - diametro / 2;
  const dB = dA - diametro;
  exigir(dB > 0, 'El espesor no alcanza para el recubrimiento y las barras.');

  // NSR-10 C.9-2 y C.13.9.6 (C.13-8 y C.13-9). Cargas en kN/m² y momentos en kN·m/m.
  const pesoPropio = pesoHormigon * h / 1000;
  const qDu = factorMuerta * (pesoPropio + cargaMuerta);
  const qLu = factorViva * cargaViva;
  const qu = qDu + qLu;
  const MaPos = (c.CaPosD * qDu + c.CaPosL * qLu) * la ** 2;
  const MbPos = (c.CbPosD * qDu + c.CbPosL * qLu) * lb ** 2;
  // C.13.9.4 y ficha §2.2. En a cuentan los bordes largos, en b los cortos.
  const momentos = {
    MaNeg: c.CaNeg === null ? null : c.CaNeg * qu * la ** 2,
    MbNeg: c.CbNeg === null ? null : c.CbNeg * qu * lb ** 2,
    MaPos, MbPos,
    MaNegDiscontinuo: [2, 5, 9].includes(caso) ? null : MaPos / 3,
    MbNegDiscontinuo: [2, 3, 8].includes(caso) ? null : MbPos / 3,
  };

  // NSR-10 C.7.12.2 y C.13.3.1–2. Franja de un metro, acero en mm²/m.
  const b = 1000;
  const cuantia = fy < 420 ? 0.002 : Math.max(0.0014, 0.0018 * 420 / fy);
  const AsMin = cuantia * b * h;
  const sMax = Math.min(2 * h, 450);
  const area = areaBarra(diametro);
  function armarFranja(M, d) {
    if (M === null) return null;
    // Ficha §8.6. Raíz menor racionalizada para φ = 0,90 y verificación con el acero provisto.
    const demanda = M * 1e6 / 0.9 / fy;
    const disc = d ** 2 - 4 * (fy / (1.7 * fc * b)) * demanda;
    if (disc < 0) return { M, d, AsReq: null, As: null, s: null, cumple: false };
    const AsReq = 2 * demanda / (d + Math.sqrt(disc));
    const As = Math.max(AsMin, AsReq);
    const sCalculo = b * area / As;
    const s = Math.floor(Math.min(sCalculo, sMax) / 10 + 1e-9) * 10;
    if (s < 10) return { M, d, AsReq, As, s: null, cumple: false };
    const AsProvisto = b * area / s;
    const { et, phiMn } = momentoNominal({ b, d, fc, fy }, AsProvisto);
    return { M, d, AsReq, As, sCalculo, s, AsProvisto, et, phiMn, cumple: phiMn >= M && et >= 0.004 };
  }
  const armado = {
    aNeg: armarFranja(momentos.MaNeg, dA), aPos: armarFranja(MaPos, dA),
    aNegDiscontinuo: armarFranja(momentos.MaNegDiscontinuo, dA),
    bNeg: armarFranja(momentos.MbNeg, dB), bPos: armarFranja(MbPos, dB),
    bNegDiscontinuo: armarFranja(momentos.MbNegDiscontinuo, dB),
  };

  // NSR-10 C.13.9.9–10 y C.11-3, kN/m. Límite de √fc según validar_losa.py.
  const Vua = c.qa * qu * la / 2;
  const Vub = c.qb * qu * lb / 2;
  const resistencia = 0.75 * 0.17 * Math.min(Math.sqrt(fc), 8.3);
  const phiVca = resistencia * dA, phiVcb = resistencia * dB;
  const cortante = { Vua, Vub, phiVca, phiVcb, cumple: Vua <= phiVca && Vub <= phiVcb };
  const cargaVigaCorta = Math.max(Vub, qu * la / 3);
  // NSR-10 C.9.5.3.3 (C.9-13), αfm > 2.
  const hMinimo = Math.max(90, lb * 1000 * (0.8 + fy / 1400) / (36 + 9 * lb / la));
  const cumpleEspesor = h >= hMinimo;
  const cumple = cumpleEspesor && cortante.cumple && Object.values(armado).every(f => f === null || f.cumple);
  return { m, pesoPropio, qDu, qLu, qu, coeficientes: c, momentos, dA, dB, AsMin, sMax, armado,
    cortante, cargaVigaLarga: Vua, cargaVigaCorta, hMinimo, cumpleEspesor, cumple };
}

const { norma, franjas } = require('./notas');

function calcularPanel(datos) {
  const salida = resolverCaso(datos, verificarPanel);
  const { notas, avisos, resultado: r } = salida;
  notas.push('Norma: ' + norma + '.',
    'Método de coeficientes de NSR-10 C.13.9: panel apoyado en sus cuatro bordes sobre muros o vigas rígidas.',
    'Coeficientes con interpolación lineal en m; la norma no escribe la regla.',
    'Momentos de la franja central, por metro de ancho.');
  if (r) {
    if (!r.cumpleEspesor) avisos.push('El espesor no alcanza el mínimo.');
    if (!r.cortante.cumple) avisos.push('El cortante supera la resistencia disponible.');
    for (const [clave, f] of Object.entries(r.armado)) {
      if (f && !f.cumple) avisos.push('No cumple el armado para el momento ' + franjas[clave] + '.');
    }
  }
  return salida;
}

module.exports = { calcularPanel };
