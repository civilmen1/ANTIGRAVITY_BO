const { G, geom, tiranteNormal, tiranteCritico, bordoLibreUSBR } = require('./canal');
const { TIPOS_PERDIDA } = require('./transiciones');

const DIAMETROS = [12, 14, 16, 18, 20, 24, 27, 30, 32, 36, 42, 48, 54, 60].map((pulgadas) => pulgadas * 0.0254);
const ENTRADAS_SIFON = [
  [1, 'Compuerta en pared delgada'], [0.5, 'Arista en ángulo recto'],
  [0.23, 'Arista ligeramente redondeada'], [0.1, 'Arista redondeada, R/D = 0.15'],
  [0.004, 'Entrada abocinada circular'],
];
const DECISIONES_SIFON = [
  'Secciones de la fig. 8.2, con cálculo desde la sección 1 (aguas abajo) hasta la 6.',
  'Kte = 0.10 y Kts = 0.20 (p. 139). El Ke de p. 151 es una errata (§8.8-3).',
  'Archer con exponente 1.919 (p. 143) en lugar de 2 (§8.8-4). Se suma hs con hts: posible doble conteo (§8.8-5), conservador.',
  'Se suma una pérdida por codo. El libro no precisa si se suma por quiebre ni el sentido de 2:1. Se adopta horizontal:vertical.',
  'Las secciones 2 y 5 son rectangulares de ancho D. El ahogamiento se calcula respecto a d = D/cos Δ. Mínimo 10 % y aviso por encima de 50 % (§8.8-7).',
  'La pérdida en válvulas de limpieza es cero (p. 142). La rejilla opcional usa el área neta y bruta (p. 140).',
  'La energía H3 incluye la presión del barril y se conserva al calcular H4 más las pérdidas (§8.8-8). ΔZ usa cotas de fondo y L es la longitud recorrida (§8.8-10 y 11).',
];

const positivo = (x) => Number.isFinite(x) && x > 0;
const carga = (v) => v ** 2 / (2 * G);

// La raíz creciente se busca por encima tanto del mínimo de la ecuación
// ponderada como del tirante crítico físico.
function tiranteSubcritico(Q, b, z, factor, energia) {
  let bajo = tiranteCritico({ Q: Q * Math.sqrt(Math.max(1, factor)), b, z });
  let alto = energia;
  const residuo = (y) => y + factor * carga(Q / geom(b, y, z).A) - energia;
  if (!(bajo > 0 && alto > bajo && residuo(bajo) < 0 && Number.isFinite(alto))) return null;
  for (let i = 0; i < 100 && alto - bajo > 1e-10 * alto; i++) {
    const medio = bajo + (alto - bajo) / 2;
    if (residuo(medio) < 0) bajo = medio;
    else alto = medio;
  }
  return alto;
}

function calcularSifon(e = {}) {
  const { Q, b, Z, n, S, Z6, Z5, Z2, Z1, L, talud = 2, quiebres = 2, vSupuesta = 2,
    Ke = 0.5, nBarril = 0.014, cotaTerreno, cotaCauce, fondoBarril, An, Ag } = e;
  const avisos = [...DECISIONES_SIFON];
  const error = (mensaje) => ({ ok: false, errores: [mensaje], avisos });
  if (![Q, n, S, L, talud, vSupuesta, nBarril].every(positivo)
    || ![b, Z, Z6, Z5, Z2, Z1].every(Number.isFinite) || b < 0 || Z < 0 || b + Z === 0
    || !Number.isInteger(quiebres) || quiebres < 0 || !ENTRADAS_SIFON.some(([k]) => k === Ke)
    || ![cotaTerreno, cotaCauce, fondoBarril].every((cota) => cota == null || Number.isFinite(cota))) {
    return error('Revisa los datos del canal, las cotas y los parámetros del barril.');
  }
  const hayRejilla = An != null || Ag != null;
  if (hayRejilla && !(positivo(An) && positivo(Ag) && An <= Ag)) {
    return error('La rejilla requiere áreas 0 < An ≤ Ag.');
  }
  const yn = tiranteNormal({ Q, b, z: Z, n, S });
  const { A: A1, T } = geom(b, yn, Z);
  const v1 = Q / A1;
  if (!(v1 < Math.sqrt(G * A1 / T))) return error('La sección 1 requiere tirante normal subcrítico.');
  const teorico = Math.sqrt(4 * Q / (Math.PI * vSupuesta));
  const D = e.D ?? DIAMETROS.reduce((mejor, candidato) =>
    Math.abs(candidato - teorico) < Math.abs(mejor - teorico) ? candidato : mejor);
  if (!positivo(D) || D >= T) return error('El diámetro debe ser positivo y menor que el espejo del canal.');
  const A = Math.PI * D ** 2 / 4;
  const v = Q / A;
  // longitudRecta de transiciones.js es privada. Se aplica la misma ecuación (p. 145).
  const Le = (T - D) / (2 * Math.tan(Math.PI / 8));
  const Li = 1.5 * D;
  const delta = Math.atan(1 / talud);
  const d = D / Math.cos(delta);
  const deltaZ = Z6 - Z1;
  const hf = (v * nBarril / (0.3969 * D ** (2 / 3))) ** 2 * L;
  if (e.nBarril == null) avisos.push('n del barril = 0.014 (SELECCIONADO). El libro no da valor.');
  if (v < 1.6 || v > 3) avisos.push('Velocidad del barril fuera de 1.6–3 m/s (p. 136).');
  if (1.25 * hf >= deltaZ) avisos.push('Probablemente no alcanza el desnivel: 1.25·hf ≥ ΔZ (p. 146).');

  const { K_contraccion: Kte, K_expansion: Kts } = TIPOS_PERDIDA.curvado;
  const H1 = Z1 + yn + carga(v1);
  const y2 = tiranteSubcritico(Q, D, 0, 1 - Kts, H1 - Z2 - Kts * carga(v1));
  if (y2 == null) return error('La sección 2 no admite una solución subcrítica.');
  const v2 = Q / (D * y2);
  const hts = Kts * (carga(v2) - carga(v1));
  const ahogamientoSalida = 100 * (y2 - d) / d;
  if (hts < 0) return error('La pérdida hts es negativa (p. 147).');
  if (ahogamientoSalida < 10) return error('El ahogamiento a la salida es inferior a 10 %.');

  const H2 = Z2 + y2 + carga(v2);
  const hs = 0.0508 * Math.abs(v - v2) ** 1.919;
  const hcodos = quiebres * 0.25 * Math.sqrt(delta / (Math.PI / 2)) * carga(v);
  const he = Ke * carga(v);
  const H3 = H2 + hs;
  const H4 = H3 + hf + hcodos;
  const H5 = H4 + he;
  const y5 = tiranteSubcritico(Q, D, 0, 1, H5 - Z5);
  if (y5 == null) return error('La sección 5 no admite una solución subcrítica.');
  const v5 = Q / (D * y5);
  const ahogamientoEntrada = 100 * (y5 - d) / d;
  if (ahogamientoEntrada < 10) return error('El ahogamiento a la entrada es inferior a 10 %.');
  if (ahogamientoSalida > 50) avisos.push('El ahogamiento a la salida supera 50 %.');
  if (ahogamientoEntrada > 50) avisos.push('El ahogamiento a la entrada supera 50 %.');

  const razon = hayRejilla ? An / Ag : 1;
  const hrejilla = hayRejilla ? (1.45 - 0.45 * razon - razon ** 2) * carga(Q / An) : 0;
  const y6 = tiranteSubcritico(Q, b, Z, 1 + Kte, H5 - Z6 + Kte * carga(v5) + hrejilla);
  if (y6 == null) return error('La sección 6 no admite una solución subcrítica.');
  const v6 = Q / geom(b, y6, Z).A;
  const hte = Kte * (carga(v5) - carga(v6));
  if (hte < 0) return error('La pérdida hte es negativa (p. 151).');
  const hvalvulas = 0;
  const hT = hte + he + hf + hcodos + hs + hts + hrejilla;
  if (hT > deltaZ) avisos.push('Las pérdidas superan ΔZ: aumentar D o el desnivel (p. 152).');

  // El límite de recubrimiento es una cota máxima admisible del fondo.
  // La longitud disponible impone una cota mínima geométrica.
  const cotaMaxima = Math.min(cotaTerreno == null ? Infinity : cotaTerreno - 1 - D,
    cotaCauce == null ? Infinity : cotaCauce - 1.5 - D);
  const cotaMinima = (Z5 + Z2 - L * Math.sin(delta)) / 2;
  const extremoBajo = Math.min(Z5, Z2);
  if (!(cotaMinima < extremoBajo)) return error('La longitud del barril es insuficiente para salvar el desnivel al talud dado.');
  const margen = Math.min(D, (extremoBajo - cotaMinima) / 3);
  const fondo = fondoBarril ?? Math.max(cotaMinima, Math.min(extremoBajo - margen, cotaMaxima));
  if (!(fondo >= cotaMinima && fondo < extremoBajo)) return error('La cota del fondo del barril es incompatible con la longitud y el talud.');
  const laderas = cotaTerreno == null ? null : cotaTerreno - fondo - D;
  const cauce = cotaCauce == null ? null : cotaCauce - fondo - D;
  if (fondo > cotaMaxima + 1e-9) avisos.push('El perfil dado no cumple el recubrimiento mínimo de Villón (p. 136).');
  if (cotaTerreno == null || cotaCauce == null) avisos.push('Faltan cotas de terreno o cauce para verificar todo el recubrimiento.');
  if (fondoBarril == null) avisos.push('Se adopta una cota esquemática de fondo para el perfil.');

  const descenso = (Z5 - fondo) * talud;
  const ascenso = (Z2 - fondo) * talud;
  const horizontal = Math.max(0, L - (Z5 + Z2 - 2 * fondo) / Math.sin(delta));
  const xSalida = Le + descenso + horizontal + ascenso;
  const perfilBarril = [[Le, Z5], [Le + descenso, fondo], [xSalida - ascenso, fondo], [xSalida, Z2]];
  const secciones = [
    [xSalida + Le, Z1, yn, v1, H1], [xSalida, Z2, y2, v2, H2],
    [xSalida, Z2, D, v, H3], [Le, Z5, D, v, H4],
    [Le, Z5, y5, v5, H5], [0, Z6, y6, v6, Z6 + y6 + carga(v6)],
  ].map(([x, fondo, y, v, H], i) => ({ numero: i + 1, x, fondo, y, v, H, piezometrica: H - carga(v) }));
  const muros = [
    ['Cabeza de entrada', y5], ['Cabeza de salida', y2],
    ['Transición de entrada', Math.max(y6, y5)], ['Transición de salida', Math.max(yn, y2)],
  ].map(([nombre, tirante]) => {
    const { BL } = bordoLibreUSBR(Q, tirante);
    return { nombre, tirante, BL, altura: tirante + BL, fuente: 'USBR, Linings for Irrigation Canals', estado: 'DERIVADO' };
  });

  return { ok: true, errores: [], avisos, entrada: { ...e, talud, quiebres, vSupuesta, Ke, nBarril },
    yn, v1, T, teorico, D, A, v, Le, Li, delta, d, deltaZ, y1: yn, y2, y3: D, y4: D, y5, y6,
    ahogamientoSalida, ahogamientoEntrada, hf, hs, hcodos, he, hts, hte, hvalvulas, hrejilla, hT,
    remanso: y6 - yn, recubrimiento: { fondo, cotaMinima, cotaMaxima: Number.isFinite(cotaMaxima) ? cotaMaxima : null,
      laderas, cauce }, perfilBarril, secciones, muros };
}

module.exports = { DIAMETROS, calcularSifon, DECISIONES_SIFON, ENTRADAS_SIFON };
