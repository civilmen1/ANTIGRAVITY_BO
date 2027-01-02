const { avisoAnchoMinimo } = require('./criterios');
const { G, geom, tiranteNormal, bordoLibreUSBR } = require('./canal');

const LIMITES = {
  tierra: [0.076, 0.112, 0.176, 0.238, 0.311, 0.393, 0.487, 0.589, 0.699, 0.821,
    0.954, 1.096, 1.246, 1.407, 1.578, 1.756, 1.946, 2.146, 2.356, 2.574, 2.803],
  concreto: [0.110, 0.173, 0.249, 0.340, 0.445, 0.564, 0.694, 0.841, 1.000,
    1.175, 1.362, 1.563, 1.778, 2.008, 2.251, 2.509, 2.781],
};
const VELOCIDAD = { tierra: 1.06, concreto: 1.52 };
const TIPOS_CRUCE = [['parcelario', 'Camino parcelario'], ['principal', 'Carretera principal'], ['ferrocarril', 'Ferrocarril']];
const ENTRADAS_ALCANTARILLA = [
  [0.50, 'Arista rectangular al ras'], [0.10, 'Arista redondeada al ras (r/D ≥ 0.15)'],
  [0.15, 'Tubo de concreto al ras'], [0.20, 'Tubo de concreto saliente'], [0.85, 'Tubo de metal'],
];
const DECISIONES_ALCANTARILLA = [
  'Tabla 9.1 (§9.9-2): se asigna el hueco 0.113–0.122 m³/s a 18 pulgadas.',
  'Se utiliza 1.52 m/s para concreto según la tabla 9.1 y el paso 2.',
  'Ec. 9.2 (§9.9-4): se conserva 0.0828. Con g = 9.81, 8/(π²g) da 0.0826.',
  'Se distingue zCanal, zCamino y taludTransicion (§9.9-6). En la salida se usa L2/(Cota D − Cota C).',
  'Longitud comercial de 1.0 m por defecto (SELECCIONADO). El libro no da valor. Se redondea L hacia arriba.',
  'Si Cota F < Cota E, se debe revisar la cobertura (§9.9-8).',
];
const positivo = (valor) => Number.isFinite(valor) && valor > 0;
const fuente = (pagina) => `Villón, cap. 9, p. ${pagina}`;
const usbr = (pagina) => `${fuente(pagina)} (USBR citado en p. 158)`;

function calcularAlcantarilla(e = {}) {
  const { Q, b, zCanal, n, S, cotaA, transicion = 'tierra', tipoCruce = 'parcelario',
    nTubo = 0.014, So = 0.005, Ke = 0.50, anchoCamino, zCamino = 1.5, longitudTubo = 1 } = e;
  const coberturaMinima = tipoCruce === 'parcelario' ? 0.60 : 0.90;
  const cobertura = e.cobertura ?? coberturaMinima;
  const avisos = [];
  const error = (mensaje) => ({ ok: false, errores: [mensaje], avisos });
  if (![Q, n, S, nTubo, anchoCamino, longitudTubo].every(positivo)
    || ![b, zCanal, cotaA, zCamino, So, cobertura].every(Number.isFinite)
    || b < 0 || zCanal < 0 || b + zCanal === 0 || zCamino < 0 || cobertura <= 0
    || !Object.hasOwn(LIMITES, transicion) || !TIPOS_CRUCE.some(([tipo]) => tipo === tipoCruce)
    || !ENTRADAS_ALCANTARILLA.some(([coeficiente]) => coeficiente === Ke)) {
    return error('Revisa los datos del canal, camino, tubo y entrada.');
  }
  const avisoAncho = b > 0 && avisoAnchoMinimo(b, 'del canal de llegada');
  if (avisoAncho) avisos.push(avisoAncho);
  if (So < 0.005) return error('So debe ser al menos 0.005 m/m (Villón, p. 160).');
  const indice = LIMITES[transicion].findIndex((maximo) => Q <= maximo);
  if (indice < 0) return error('El caudal supera el máximo de la tabla 9.1 para esta transición.');
  if (transicion === 'tierra' && Q > 0.112 && Q < 0.123) avisos.push(DECISIONES_ALCANTARILLA[0]);

  const y = tiranteNormal({ Q, b, z: zCanal, n, S });
  if (!positivo(y)) return error('No se encontró un tirante normal para el canal.');
  const { A: areaCanal, T } = geom(b, y, zCanal);
  const vCanal = Q / areaCanal;
  const bordo = bordoLibreUSBR(Q, y);
  const H = e.H ?? y + bordo.BL;
  if (!Number.isFinite(H) || H < y) return error('H debe ser mayor o igual al tirante normal.');
  const BL = e.H == null ? bordo.BL : H - y;

  const pulgadas = 12 + 3 * indice;
  const D = pulgadas * 0.0254;
  const area = Math.PI * D ** 2 / 4;
  const v = Q / area;
  const hv = v ** 2 / (2 * G);
  const NAEA = cotaA + y;
  const cotaB = NAEA - 1.5 * hv - D;
  const cotaF = cotaB + D + cobertura;
  const cotaE = cotaA + H;
  if (cotaF < cotaE) return error('El camino queda bajo la corona del canal; revisar cobertura.');
  if (cobertura < coberturaMinima) avisos.push(`Cobertura inferior al mínimo USBR de ${coberturaMinima} m (p. 160).`);

  const LsinRedondear = 2 * zCamino * (cotaF - cotaE) + anchoCamino;
  const tubos = LsinRedondear / longitudTubo;
  const L = Math.ceil(tubos - Number.EPSILON * tubos) * longitudTubo;
  const deltaZ = L * So;
  const cotaC = cotaB - deltaZ;
  const SE = (v * nTubo / (D / 4) ** (2 / 3)) ** 2;
  const hfE = L * SE;
  const hT1 = 1.5 * hv + hfE;
  const NASA = NAEA - hT1;
  const cotaD = NASA - y;
  const L1 = Math.max(3 * D, 1.524);
  const L2 = Math.max(4 * D, 1.524);
  // longitudRecta de transiciones.js es privada. Aquí se aplica la expresión
  // firmada de la p. 165, con el ángulo práctico de 22.5°.
  const LHinds = (T - D) / (2 * Math.tan(Math.PI / 8));
  const desnivelEntrada = cotaA - cotaB;
  const desnivelSalida = cotaD - cotaC;
  const taludTransicion = {
    entrada: desnivelEntrada === 0 ? null : L1 / desnivelEntrada,
    salida: desnivelSalida === 0 ? null : L2 / desnivelSalida,
  };
  for (const [extremo, talud] of Object.entries(taludTransicion)) {
    if (talud != null && talud < 4) avisos.push(`Talud de transición de ${extremo} inferior a 4H:1V (p. 165).`);
  }
  const hT2 = Q ** 2 * (0.0828 * (1 + Ke) / D ** 4 + 10.2907 * nTubo ** 2 * L / D ** (16 / 3));
  if (hT2 > hT1) avisos.push('hT2 supera hT1: aumentar D o revisar (p. 166).');
  const motivosConcreto = [
    tipoCruce !== 'parcelario' && TIPOS_CRUCE.find(([tipo]) => tipo === tipoCruce)[1],
    pulgadas > 36 && 'D > 36 pulgadas',
    v > VELOCIDAD.tierra && 'v > 1.06 m/s',
  ].filter(Boolean);
  if (motivosConcreto.length) {
    avisos.push(`USBR exige transición de concreto por ${motivosConcreto.join(', ')} (p. 160).`);
  }

  const geometriaMuro = { espesor: 0.30, dentellon: { profundidad: 0.60, ancho: 0.40 },
    fuente: `${fuente(157)}, fig. 9.2, sin cálculo estructural`, estado: 'SELECCIONADO' };
  const muros = [
    { ...geometriaMuro, nombre: 'Entrada', altura: cotaF - cotaB },
    { ...geometriaMuro, nombre: 'Salida', altura: cotaF - cotaC },
  ];
  const coeficientes = [
    ['Velocidad límite (m/s)', VELOCIDAD[transicion], usbr(159)],
    ['Ke', Ke, fuente(161), 'SELECCIONADO'],
    ['Manning del tubo', nTubo, 'Villón, cap. 9, p. 167 (ejemplo)', 'SELECCIONADO'],
    ['So (m/m)', So, usbr(160), 'SELECCIONADO'],
    ['Cobertura (m)', cobertura, usbr(160), 'SELECCIONADO'],
    ['zCamino (H:1V)', zCamino, usbr(160), 'SELECCIONADO'],
    ['Longitud comercial (m)', longitudTubo, `${fuente(164)}, el libro no da valor`, 'SELECCIONADO'],
    ['Factor de hv', 1.5, usbr(160)],
    ['Radio hidráulico de tubo lleno', 'D/4', fuente(164)],
    ['Factores de L1 y L2', '3 y 4', fuente(165)],
    ['Longitud mínima de transición (m)', 1.524, fuente(165)],
    ['Ángulo de Hinds (°)', 22.5, `${fuente(165)}, Hinds citado`],
    ['Talud mínimo de transición (H:1V)', 4, usbr(160)],
    ['Coeficientes de Ec. 9.2', '0.0828 y 10.2907', usbr(161)],
    ['Gravedad (m/s²)', G, fuente(163)],
    ['Corona y dentellón (m)', '0.30 y 0.60 × 0.40', geometriaMuro.fuente, geometriaMuro.estado],
    ...(e.H == null ? [['C de bordo libre', bordo.C, 'USBR, Linings for Irrigation Canals', 'SELECCIONADO']] : []),
  ].map(([dato, valor, fuente, estado = 'VERIFICADO']) => ({ dato, valor, fuente, estado }));
  return {
    ok: true, errores: [], avisos, entrada: { Q, b, zCanal, n, S, cotaA, transicion, tipoCruce,
      nTubo, So, Ke, anchoCamino, zCamino, cobertura, longitudTubo, H },
    y, vCanal, T, H, BL, D, pulgadas, area, v, hv, NAEA, NASA, cotaA, cotaB, cotaC, cotaD, cotaE, cotaF,
    LsinRedondear, L, deltaZ, SE, hfE, hT1, hT2, L1, L2, LHinds, taludTransicion, muros, coeficientes,
  };
}

module.exports = { calcularAlcantarilla, TIPOS_CRUCE, ENTRADAS_ALCANTARILLA, DECISIONES_ALCANTARILLA };
