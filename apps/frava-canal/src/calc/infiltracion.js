const { avisoAnchoMinimo } = require('./criterios');
const { geom, tiranteNormal } = require('./canal');
const { REVESTIMIENTOS, avisosEspesor } = require('./revestimientos');

const tabla = (pagina, filas, masPermeable = false) => filas.map(([clase, min, max = min]) => ({
  clase, rango: [min, max], pagina, defecto: masPermeable ? max : min,
}));

const TABLA_CE = tabla(34, [
  ['Arcillosos', 0.25, 0.50], ['Franco arcillosos', 0.50, 0.75], ['Limosos y francos', 0.75, 1],
  ['Franco arenosos', 1, 1.50], ['Arenas finas', 1.50, 1.75], ['Arenas gruesas', 2, 2.50],
  ['Gravas', 2.50, 6],
]);
const TABLA_K = tabla(35, [
  ['Grava', 1e-1, 1e2], ['Arena gruesa', 1e-3, 1e-1], ['Arena fina', 1e-4, 1e-2],
  ['Tierra arenosa', 1e-5, 1e-3], ['Tierra franco arcillosa', 1e-9, 1e-5],
  ['Tierra franca', 1e-7, 1e-4], ['Limo', 1e-5, 1e-4], ['Arcilla', 1e-8, 1e-6],
  ['Arcilla compacta', 1e-10, 1e-7],
], true);
const TABLA_CD = tabla(36, [
  ['Hormigón de 10 cm de espesor', 1], ['Arcilla de 15 cm de espesor', 4],
  ['Enlucido de cemento de 2.5 cm', 6], ['Suelo arcilloso', 12], ['Suelo franco arcilloso', 15],
  ['Suelo franco', 20], ['Suelo franco arenoso', 25], ['Suelo arcillo limoso', 30], ['Arena', 40, 70],
]);
const TABLA_CP = tabla(36, [
  ['Suelos muy permeables', 0.03], ['Suelos comunes (medios)', 0.02], ['Suelos impermeables', 0.01],
]);
const TABLA_CM = tabla(37, [
  ['Franco arcilloso impermeable', 0.08, 0.11],
  ['Franco arcilloso semi-impermeable sobre arcilla compacta, a profundidad no mayor de 1 m bajo el fondo del canal', 0.11, 0.15],
  ['Franco arcilloso ordinario, limo', 0.15, 0.23],
  ['Franco arcilloso con arena o grava, grava cementada (conglomerados), arcilla y arena', 0.23, 0.30],
  ['Franco arenoso', 0.30, 0.45], ['Suelos arenosos sueltos', 0.45, 0.55],
  ['Suelos arenosos con grava', 0.55, 0.75], ['Roca desintegrada con grava', 0.75, 0.90],
  ['Suelo con mucha grava', 0.90, 1.90],
]);

const AVISO_DAVIS = 'Unidades de Cd dudosas en la fuente (Villón p. 35); usar como comparación';
const AVISO_UGINCHUS = 'La fórmula impresa usa una sola pared inclinada; posible errata, no verificada';
const UMBRAL_DAVIS = 0.46;
const HINDS = 0.0122;
const FACTOR_UGINCHUS = 0.13;
const CRITERIOS_R = [['constante', 'Constante'], ['promedio', 'Promedio'], ['final', 'Final']];
const DECISIONES_INFILTRACION = [
  'Para K se selecciona el extremo más permeable de la tabla 2-B (p. 35). Para los demás rangos se selecciona el extremo inferior.',
  'K se convierte de cm/s a m/s dividiendo entre 100.',
  'Cd se aplica como coeficiente adimensional en la ecuación impresa (p. 35).',
  'r se deriva de P/Q en km⁻¹. Se selecciona por defecto el promedio de r₀ y r final (p. 38).',
  'Hinds: se adopta 0.0122 m/día, equivalente a 1.41 × 10⁻⁷ m/s (p. 39).',
];

const METODOS_INFILTRACION = {
  // Ec. 2.1, p. 33.
  ingham: { nombre: 'Ingham', ecuacion: '2.1', pagina: 33, formula: '0.0025·√y·T',
    perdida: ({ y, T }) => 0.0025 * Math.sqrt(y) * T },
  // Ec. 2.2, p. 34.
  etcheverry: { nombre: 'Etcheverry', ecuacion: '2.2', pagina: 34, clave: 'Ce', tabla: TABLA_CE,
    sueloInicial: TABLA_CE[1].clase, formula: '0.0064·Ce·√y·(b + 1.33·y·√(1 + Z²))',
    perdida: ({ y, b, talud }, Ce) => 0.0064 * Ce * Math.sqrt(y) * (b + 1.33 * y * talud) },
  // Ec. 2.3, p. 34.
  pavlovski: { nombre: 'Pavlovski', ecuacion: '2.3', pagina: 34, clave: 'K', tabla: TABLA_K,
    sueloInicial: TABLA_K[4].clase, formula: '1000·K·[b + 2·y·(1 + Z)]',
    perdida: ({ y, b, Z }, K) => 1000 * K * (b + 2 * y * (1 + Z)) },
  // Ec. 2.4, p. 35.
  davisWilson: { nombre: 'Davis-Wilson', ecuacion: '2.4', pagina: 35, clave: 'Cd', tabla: TABLA_CD,
    sueloInicial: TABLA_CD[4].clase, formula: 'Cd·y^(1/3)·p / (8861 + 8·√v)', aviso: AVISO_DAVIS,
    perdida: ({ y, p, v }, Cd) => Cd * Math.cbrt(y) * p / (8861 + 8 * Math.sqrt(v)) },
  // Ec. 2.5, p. 36.
  punjab: { nombre: 'Punjab', ecuacion: '2.5', pagina: 36, clave: 'Cp', tabla: TABLA_CP,
    sueloInicial: TABLA_CP[1].clase, formula: 'Cp·Q^0.563',
    perdida: ({ Q }, Cp) => Cp * Q ** 0.563 },
  // Ec. 2.6, pp. 36–37.
  kostiakov: { nombre: 'Kostiakov', ecuacion: '2.6', pagina: '36–37', clave: 'K', tabla: TABLA_K,
    sueloInicial: TABLA_K[4].clase, formula: '1000·K·(b + 2.4·y·√(1 + Z²))',
    perdida: ({ y, b, talud }, K) => 1000 * K * (b + 2.4 * y * talud) },
  // Ec. 2.7, p. 37.
  moritz: { nombre: 'Moritz', ecuacion: '2.7', pagina: 37, clave: 'Cm', tabla: TABLA_CM,
    sueloInicial: TABLA_CM[2].clase, formula: '0.0375·Cm·√A',
    perdida: ({ A }, Cm) => 0.0375 * Cm * Math.sqrt(A) },
};

const positivo = (valor) => Number.isFinite(valor) && valor > 0;
const noNegativo = (valor) => Number.isFinite(valor) && valor >= 0;
const tasaDiaria = (P, p) => P / (p * 1000) * 86400;
const cmAMetros = (K) => K / 100;
const fuente = (pagina) => `Villón, cap. 2, p. ${pagina}`;

function criterioRevestimientoInfiltracion({ b, Z, revestimiento }) {
  const material = Object.hasOwn(REVESTIMIENTOS, revestimiento) ? REVESTIMIENTOS[revestimiento] : null;
  const seccion = Z === 0 ? 'rectangular' : b === 0 ? 'triangular' : 'trapezoidal';
  return { material, seccion };
}

function caudalFinal(Q0, L, criterioR, P, perdida) {
  const r0 = P / Q0;
  let Q = Q0;
  let rf = r0;
  for (let i = 0; i < 100; i++) {
    const r = criterioR === 'constante' ? r0 : criterioR === 'final' ? rf : (r0 + rf) / 2;
    // Ec. 2.9, p. 38.
    if (!noNegativo(r)) return { error: 'No se pudo calcular una tasa de pérdida finita.' };
    if (r * L >= 1) return { error: 'el tramo pierde todo el caudal' };
    const eficiencia = 1 - r * L;
    const Qf = Q0 * eficiencia;
    // El tirante se resuelve con tolerancia 1e-7: en algunos casos Qf oscila apenas por encima de 1e-9 m³/s.
    const cambio = Math.abs(Qf - Q);
    if (criterioR === 'constante' || cambio < 1e-9 || (i > 50 && cambio < 1e-6)) {
      return { Qf, eficiencia, perdidaTotal: Q0 - Qf, r, r0, rf: perdida(Qf) / Qf };
    }
    Q = Qf;
    rf = perdida(Q) / Q;
  }
  return { error: 'El caudal final no convergió en 100 iteraciones.' };
}

function calcularInfiltracion(e = {}) {
  const { Q0, b, Z, n, S, L, metodo = 'ingham', criterioR = 'promedio' } = e;
  const avisos = [];
  const error = (mensaje, datos) => ({ ...datos, ok: false, errores: [mensaje], avisos });
  if (![Q0, n, S].every(positivo) || ![b, Z, L].every(noNegativo) || b + Z === 0
    || !Object.hasOwn(METODOS_INFILTRACION, metodo) || !CRITERIOS_R.some(([id]) => id === criterioR)) {
    return error('Revisa los datos del canal, el método y el criterio de r.');
  }

  const avisoAncho = b > 0 && avisoAnchoMinimo(b);
  if (avisoAncho) avisos.push(avisoAncho);
  const { tabla, clave, sueloInicial, perdida, aviso } = METODOS_INFILTRACION[metodo];
  const clase = e.clase ?? sueloInicial;
  const suelo = tabla?.find((fila) => fila.clase === clase);
  const valorUsuario = e[clave];
  const valor = valorUsuario ?? suelo?.defecto;
  if (clave && (!suelo || !noNegativo(valor))) return error('Revisa la clase de suelo y su coeficiente.');
  if (aviso) avisos.push(aviso);
  const Kms = clave === 'K' ? cmAMetros(valor) : undefined;

  const talud = Math.hypot(1, Z);
  const hidraulica = (Q) => {
    const y = tiranteNormal({ Q, b, z: Z, n, S });
    const { A, P: p, T } = geom(b, y, Z);
    return { Q, y, A, p, T, v: Q / A, b, Z, talud };
  };
  const canal = hidraulica(Q0);
  const perdidaMetodo = (h) => perdida(h, Kms ?? valor);
  const P = perdidaMetodo(canal);
  const tasa = tasaDiaria(P, canal.p);
  if (!noNegativo(P) || !noNegativo(tasa)) return error('No se pudo calcular una pérdida por infiltración finita.');
  const coeficientes = [
    { dato: 'Criterio de r', valor: criterioR, fuente: fuente(38),
      estado: e.criterioR == null ? 'SELECCIONADO' : 'Dato del usuario' },
    { dato: 'Umbral de Davis (m/día)', valor: UMBRAL_DAVIS, fuente: fuente(39), estado: 'VERIFICADO' },
  ];
  if (suelo) coeficientes.push({ dato: clave === 'K' ? 'K (cm/s)' : clave, valor,
    fuente: valorUsuario == null ? `${fuente(suelo.pagina)} · ${clase}` : 'Dato del usuario',
    estado: valorUsuario == null ? 'SELECCIONADO' : 'Dato del usuario' });
  if (Kms != null) coeficientes.push({ dato: 'K (m/s)', valor: Kms, fuente: 'K (cm/s) / 100', estado: 'DERIVADO' });

  const datos = {
    ...canal, entrada: { ...e, metodo, criterioR, clase }, P, tasa, revestir: tasa > UMBRAL_DAVIS,
    coeficientes, coeficiente: valor, Kms,
  };
  const tramo = caudalFinal(Q0, L, criterioR, P, (Q) => perdidaMetodo(hidraulica(Q)));
  if (tramo.error) return error(tramo.error, datos);

  let revestimiento;
  if (e.espesor != null || e.kRevestimiento != null || e.factorUginchus != null) {
    const { espesor, kRevestimiento, factorUginchus = FACTOR_UGINCHUS } = e;
    if (!positivo(espesor) || !noNegativo(kRevestimiento)
      || !noNegativo(factorUginchus) || factorUginchus > 1) {
      return error('Ingresa un espesor positivo, K del revestimiento no negativo y un factor entre 0 y 1.', datos);
    }
    avisos.push(AVISO_UGINCHUS);
    const { material, seccion } = criterioRevestimientoInfiltracion(e);
    if (material) avisos.push(...avisosEspesor(material, seccion, canal.v, espesor));
    const K = cmAMetros(kRevestimiento);
    // Ec. 2.10, p. 39.
    const perdidaUginchus = ({ y }) => 1000 * K * (y / espesor) * (b + y * talud);
    const Puginchus = perdidaUginchus(canal);
    const tramoRevestido = caudalFinal(Q0, L, criterioR, Puginchus, (Q) => perdidaUginchus(hidraulica(Q)));
    if (tramoRevestido.error) return error(`Canal revestido: ${tramoRevestido.error}`, datos);
    revestimiento = {
      ...tramoRevestido, espesor, kRevestimiento, Kms: K, factorUginchus,
      uginchus: { P: Puginchus, tasa: tasaDiaria(Puginchus, canal.p) },
      factor: { P: factorUginchus * P, tasa: factorUginchus * tasa },
      hinds: { P: HINDS * canal.p * 1000 / 86400, tasa: HINDS },
    };
    coeficientes.push(
      { dato: 'K revestimiento (cm/s)', valor: kRevestimiento, fuente: 'Dato del usuario', estado: 'Dato del usuario' },
      { dato: 'K revestimiento (m/s)', valor: K, fuente: 'K (cm/s) / 100', estado: 'DERIVADO' },
      { dato: 'Factor de Uginchus', valor: factorUginchus, fuente: fuente(39),
        estado: e.factorUginchus == null ? 'SELECCIONADO' : 'Dato del usuario' },
      { dato: 'Hinds (m/día)', valor: HINDS, fuente: fuente(39), estado: 'VERIFICADO' },
    );
  }
  return { ...datos, ...tramo, revestimiento, ok: true, errores: [], avisos };
}

function comparar(entrada = {}) {
  const { clase, coeficientesPorMetodo, espesor, kRevestimiento, factorUginchus, Ce, K, Cd, Cp, Cm, ...canal } = entrada;
  const coeficientes = { Ce, K, Cd, Cp, Cm };
  return Object.entries(METODOS_INFILTRACION).map(([metodo, { nombre, clave }]) => {
    const seleccionado = metodo === entrada.metodo;
    const valor = seleccionado || !coeficientesPorMetodo ? coeficientes[clave] : undefined;
    const seleccion = clave ? { [clave]: valor, clase: seleccionado ? clase : undefined } : {};
    const r = calcularInfiltracion({ ...canal, ...seleccion, ...coeficientesPorMetodo?.[metodo], metodo });
    return { metodo, nombre, P: r.P, Qf: r.Qf, tasa: r.tasa, revestir: r.revestir,
      coeficientes: r.coeficientes, avisos: r.avisos, errores: r.errores };
  }).sort((a, b) => (b.P ?? -Infinity) - (a.P ?? -Infinity));
}

module.exports = {
  calcularInfiltracion, comparar, criterioRevestimientoInfiltracion, METODOS_INFILTRACION, TABLA_CE, TABLA_K, TABLA_CD, TABLA_CP, TABLA_CM,
  DECISIONES_INFILTRACION, CRITERIOS_R,
};
