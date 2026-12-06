const { avisoAnchoMinimo } = require('./criterios');
const { G, geom, tiranteNormal, bordoLibreUSBR } = require('./canal');
const { DIAMETROS } = require('./sifon');

const VMAX = 1.07;
const ANGULO_HINDS = 22.5;
const LONGITUD_MINIMA = 1.525;
const REFERENCIA_TOMA_CANAL = {
  principal: { Q: 1, b: 0.80, S: 0.001, z: 1, n: 0.025, fondo: 100 },
  lateral: { Q: 0.200, b: 0.30, S: 0.001, z: 1, n: 0.025 },
};
const CRITERIOS_SME = [['ec10_10', 'Ec. 10.10 · 1.78hv + 0.0762 m'], ['ec10_9', 'Ec. 10.9 · D']];

const positivo = (valor) => Number.isFinite(valor) && valor > 0;
const fuente = (pagina) => `Villón, cap. 10, p. ${pagina}`;
const areaCircular = (D) => Math.PI * D ** 2 / 4;

function calcularTomaCanal({ principal = {}, lateral = {}, L = 5, nTubo = 0.015,
  Ke = 0.50, criterioSme = 'ec10_10' } = {}) {
  const avisos = [];
  const error = (mensaje) => ({ ok: false, errores: [mensaje], avisos });
  const canales = [principal, lateral];
  if (!canales.every(({ Q, b, z, n, S }) => [Q, n, S].every(positivo)
    && [b, z].every((x) => Number.isFinite(x) && x >= 0) && b + z > 0)
    || !Number.isFinite(principal.fondo) || ![L, nTubo].every(positivo)
    || !Number.isFinite(Ke) || Ke < 0 || !CRITERIOS_SME.some(([id]) => id === criterioSme)) {
    return error('Revisa los datos de ambos canales, de la tubería y de la sumergencia.');
  }
  const avisoAncho = lateral.b > 0 && avisoAnchoMinimo(lateral.b, 'del canal lateral');
  if (avisoAncho) avisos.push(avisoAncho);
  const { Q } = lateral;

  const areaRequerida = Q / VMAX;
  const Dcalc = Math.sqrt(4 * areaRequerida / Math.PI);
  const D = DIAMETROS.find((diametro) => Q / areaCircular(diametro) <= VMAX);
  if (!D) return error('La velocidad del tubo supera 1.07 m/s con el mayor diámetro disponible.');
  const candidatos = DIAMETROS.slice(0, DIAMETROS.indexOf(D) + 1).map((diametro) => ({
    D: diametro, pulgadas: Math.round(diametro / 0.0254), v: Q / areaCircular(diametro), cumple: diametro === D,
  }));
  const area = areaCircular(D);
  const v = Q / area;
  const hv = v ** 2 / (2 * G);
  const dh = (1 + Ke + 124.579 * nTubo ** 2 * L / D ** 1.333) * hv;
  const dhEc10_6 = nTubo === 0.015 && Ke === 0.50 ? (1.5 + 0.028 * L / D ** 1.333) * hv : null;
  const sumergencias = { ec10_9: D, ec10_10: 1.78 * hv + 0.0762 };
  const Sme = sumergencias[criterioSme];
  const Sms = 0.0762;
  const B = D + 0.305;
  const h = (Q / (1.84 * B)) ** (2 / 3);

  const [y1, y2] = canales.map(tiranteNormal);
  if (![y1, y2].every(positivo)) return error('No se encontró un tirante normal para ambos canales.');
  const { T: T1 } = geom(principal.b, y1, principal.z);
  const { T: T2 } = geom(lateral.b, y2, lateral.z);
  const { BL: BL1 } = bordoLibreUSBR(principal.Q, y1);
  const { BL: BL2 } = bordoLibreUSBR(Q, y2);
  const SLAC = principal.fondo + y1;
  const cotaA = SLAC - h;
  const cotaB = SLAC - Sme - D;
  const cotaB2 = cotaB + D;
  const cotaC = cotaB - 0.1016;
  const SLAL = SLAC - dh;
  const cotaD = SLAL - Sms - D;
  const cotaE = SLAL - y2;
  const LHinds = (T2 - D) / (2 * Math.tan(ANGULO_HINDS * Math.PI / 180));
  const Lsalida = Math.max(LHinds, LONGITUD_MINIMA);
  const pendiente = Math.abs(cotaD - cotaE) / Lsalida;
  if (cotaE < cotaD) avisos.push('El fondo del lateral queda bajo la salida del tubo; revisar.');
  if (!Number.isFinite(pendiente) || pendiente > 1 / 4) return error('La transición de salida supera la pendiente máxima de 4H:1V.');

  const muros = [
    { nombre: 'Caja de entrada', altura: SLAC - cotaC + BL1 },
    { nombre: 'Transición de salida', altura: y2 + BL2 },
  ].map((muro) => ({ ...muro, fuente: 'Bordo libre USBR, Linings for Irrigation Canals', estado: 'DERIVADO' }));
  const coeficientes = [
    ['Velocidad máxima (m/s)', VMAX, fuente(177)],
    ['Ke', Ke, `${fuente(174)}, tabla 10.1`, 'SELECCIONADO'],
    ['Manning del tubo', nTubo, fuente(176), 'SELECCIONADO'],
    ['Longitud del tubo (m)', L, fuente(171), 'SELECCIONADO'],
    ['Sumergencia de entrada', CRITERIOS_SME.find(([id]) => id === criterioSme)[1], fuente(177), 'SELECCIONADO'],
    ['Sumergencia de salida (m)', Sms, fuente(178)],
    ['Ángulo de Hinds (°)', ANGULO_HINDS, fuente(180)],
    ['Longitud mínima de salida (m)', LONGITUD_MINIMA, fuente(180)],
    ...muros.map(({ nombre, altura, fuente, estado }) => [`Altura de muro · ${nombre} (m)`, altura, fuente, estado]),
  ].map(([dato, valor, fuente, estado = 'VERIFICADO']) => ({ dato, valor, fuente, estado }));

  return {
    ok: true, errores: [], avisos, entrada: { principal, lateral, L, nTubo, Ke, criterioSme },
    y1, y2, T1, T2, BL1, BL2, areaRequerida, Dcalc, D, pulgadas: candidatos.at(-1).pulgadas,
    candidatos, area, v, hv, dh, dhEc10_6, Sme, Sms, sumergencias, B, h,
    SLAC, SLAL, cotaA, cotaB, cotaB2, cotaC, cotaD, cotaE, LHinds, Lsalida, pendiente, muros, coeficientes,
  };
}

module.exports = { calcularTomaCanal, CRITERIOS_SME, REFERENCIA_TOMA_CANAL, ANGULO_HINDS };
