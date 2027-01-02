// ACI 318-08, según el texto de NSR-10 Título C. Losa maciza sobre cuatro apoyos rígidos.
const { positivo, enRango } = require('../../../frava-agua/src/calc/tanque');
const { exigir, resolverCaso } = require('../../../frava-muro/src/calc/empujes');
const { areaBarra } = require('../../../frava-viga/src/calc/seccion');
const { momentoNominal } = require('../../../frava-viga/src/calc/flexion');
const { coeficientesMetodo3 } = require('./coeficientes');

const { refuerzoTemperatura, aceroRectangular } = require('./tramo');

// En planta lb es horizontal. Bordes continuos en sentido horario desde el norte.
const bordes = ['', '', 'NESO', 'EO', 'NE', 'NS', 'N', 'E', 'NEO', 'NES'];
const capasEsquina = {
  superiorA: 'Esquina superior corta', superiorB: 'Esquina superior larga',
  inferiorA: 'Esquina inferior corta', inferiorB: 'Esquina inferior larga',
};

// C.7.12.2 y C.13.3.1–2. Momento y áreas referidos al ancho b en mm.
function armadoPanel({ h, fc, fy, diametro }, b = 1000, sMin = 10) {
  const AsMin = refuerzoTemperatura(h, fy).As * (b / 1000);
  const sMax = Math.min(2 * h, 450);
  function reparto(As) {
    const sCalculo = As ? b * areaBarra(diametro) / As : 0;
    const s = Math.floor(Math.min(sCalculo, sMax) / 10 + 1e-9) * 10;
    return { sCalculo, s: s >= sMin ? s : null };
  }
  function comprobar(seccion, M, AsProvisto) {
    const { et, phiMn } = momentoNominal(seccion, AsProvisto);
    return { AsProvisto, et, phiMn, cumple: phiMn >= M && et >= 0.004 };
  }
  function armarFranja(M, d, comprimido = b, incremento = 0) {
    if (M === null) return null;
    const seccion = { b: comprimido, d, fc, fy };
    const AsReq = aceroRectangular(M, seccion);
    const As = AsReq === null ? null : Math.max(AsMin + incremento, AsReq);
    const base = { M, d, AsReq, As };
    const { sCalculo, s } = reparto(As);
    if (!s) return { ...base, s: null, cumple: false };
    return { ...base, sCalculo, s, ...comprobar(seccion, M, b * areaBarra(diametro) / s) };
  }

  // CR13.3.6. Solo el acero inferior del panel atraviesa toda la zona garantizada.
  function inferiorEsquina({ M, d, AsReq, As }, panel) {
    const AsPanel = panel.AsProvisto ?? null;
    const f = { M, d, AsReq, As, AsPanel, AsAdicional: null, sCalculo: null, s: null,
      AsProvisto: null, et: null, phiMn: null, cumple: false };
    if (As == null || AsPanel == null) return f;
    f.AsAdicional = Math.max(0, As - AsPanel);
    let total = AsPanel;
    if (f.AsAdicional > 1e-6) {
      Object.assign(f, reparto(f.AsAdicional));
      if (!f.s) return f;
      total += b * areaBarra(diametro) / f.s;
    }
    return { ...f, ...comprobar({ b, d, fc, fy }, M, total) };
  }
  return { AsMin, sMax, armarFranja, inferiorEsquina };
}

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

  const { AsMin, sMax, armarFranja, inferiorEsquina } = armadoPanel({ h, fc, fy, diametro });
  const armado = {
    aNeg: armarFranja(momentos.MaNeg, dA), aPos: armarFranja(MaPos, dA),
    aNegDiscontinuo: armarFranja(momentos.MaNegDiscontinuo, dA),
    bNeg: armarFranja(momentos.MbNeg, dB), bPos: armarFranja(MbPos, dB),
    bNegDiscontinuo: armarFranja(momentos.MbNegDiscontinuo, dB),
  };

  // C.13.3.6.1, .3 y .4. Dos direcciones paralelas a los bordes en ambas caras.
  const cuales = ['NE', 'SE', 'SO', 'NO'].filter(par => [...par].every(l => !bordes[caso].includes(l)));
  let esquinas = null;
  if (cuales.length) {
    const M = Math.max(MaPos, MbPos);
    const superiorA = armarFranja(M, dA), superiorB = armarFranja(M, dB);
    esquinas = { cuales, lado: lb / 5, M, superiorA, superiorB,
      inferiorA: inferiorEsquina(superiorA, armado.aPos), inferiorB: inferiorEsquina(superiorB, armado.bPos) };
    esquinas.cumple = Object.keys(capasEsquina).every(k => esquinas[k].cumple);
  }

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
  const cumple = cumpleEspesor && (!esquinas || esquinas.cumple) && cortante.cumple && Object.values(armado).every(f => f === null || f.cumple);
  return { m, pesoPropio, qDu, qLu, qu, coeficientes: c, momentos, dA, dB, AsMin, sMax, armado, esquinas,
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
    if (r.esquinas) {
      notas.push('Refuerzo de esquinas exteriores (' + r.esquinas.cuales.join(', ') +
        '). El calculista detalla los anclajes de C.13.3.3 y C.13.3.4.');
      for (const [k, nombre] of Object.entries(capasEsquina)) {
        if (!r.esquinas[k].cumple) avisos.push(nombre + ' no cumple. Aumente el espesor y vuelva a verificar la flexión.');
      }
    }
    if (!r.cumpleEspesor) avisos.push('El espesor no alcanza el mínimo.');
    if (!r.cortante.cumple) avisos.push('El cortante supera la resistencia disponible.');
    for (const [clave, f] of Object.entries(r.armado)) {
      if (f && !f.cumple) avisos.push('No cumple el armado para el momento ' + franjas[clave] + '.');
    }
  }
  return salida;
}

module.exports = { calcularPanel, armadoPanel, bordes, capasEsquina };
