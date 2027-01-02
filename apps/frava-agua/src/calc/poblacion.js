const PERIODOS_DISENO = {
  'Obra de captación': [[10, 20], [30]],
  Aducción: [[20], [30]],
  'Pozos profundos': [[10], [15, 20]],
  'Estaciones de bombeo': [[20], [30]],
  'Plantas de tratamiento': [[15, 20], [20, 30]],
  'Tanques de almacenamiento': [[20], [20, 30]],
  'Redes de distribución': [[20], [30]],
  'Equipos eléctricos': [[5, 10], [5, 10]],
  'Equipos de combustión interna': [[5], [5]],
};
const METODOS = {
  aritmetico: ['permitido', 'permitido', 'no', 'no'],
  geometrico: ['permitido', 'permitido', 'permitido', 'permitido'],
  exponencial: ['justificar', 'justificar', 'recomendable', 'permitido'],
  logistica: ['no', 'no', 'no', 'permitido'],
};
const NOMBRES_METODOS = {
  aritmetico: 'Aritmético', geometrico: 'Geométrico', exponencial: 'Exponencial', logistica: 'Curva logística',
};
const RANGOS_METODOS = ['Hasta 5 000', '5 001–20 000', '20 001–100 000', '> 100 000'];
const DOTACION = {
  altiplano: [[30, 50], [30, 70], [50, 80], [80, 100], [100, 150], [150, 200]],
  valles: [[50, 70], [50, 90], [70, 100], [100, 140], [150, 200], [200, 250]],
  llanos: [[70, 90], [70, 110], [90, 120], [120, 180], [200, 250], [250, 350]],
};
const NOTAS_DOTACION = {
  1: 'Nota (1). Justificar la dotación mediante un estudio social.',
  4: 'Nota (2). Justificar la dotación mediante un estudio socioeconómico.',
};
const K1 = [1.20, 1.50];
const INCREMENTO_DOTACION = [0.50, 2];
const K2 = [
  { hasta: 2000, rango: [2.20, 2.00] },
  { hasta: 10000, rango: [2.00, 1.80] },
  { hasta: 100000, rango: [1.80, 1.50] },
  { hasta: Infinity, rango: [1.50, 1.50] },
];
const INCENDIO = { baja: 10, media: 16, alta: 32 };
const DURACION_INCENDIO = [2, 4];
const ZONA_POR_REGION = { occidente: 'altiplano', centro: 'valles', oriente: 'llanos' };
const ZONAS = { altiplano: 'Altiplano', valles: 'Valles', llanos: 'Llanos' };
const CITAS = {
  proyeccion: 'NB 689, numeral 2.3.1.1, pp. 18–19',
  indice: 'NB 689, numeral 2.3.1 a), p. 18',
  metodos: 'NB 689, numeral 2.3.1.2, Tabla 2.1, p. 19',
  dotacion: 'NB 689, numeral 2.3.2, Tabla 2.2, p. 21',
  piletas: 'NB 689, numeral 2.3.2.1, p. 22',
  dotacionFutura: 'NB 689, numeral 2.3.2.2, p. 22',
  Qmd: 'NB 689, numeral 2.3.3.1, p. 22',
  Qmaxd: 'NB 689, numeral 2.3.3.2, p. 23',
  Qmaxh: 'NB 689, numeral 2.3.3.3, Tabla 2.3, p. 23',
  incendio: 'NB 689, numeral 2.3.3.5, pp. 23–24',
  volumenIncendio: 'NB 689, numeral 8.5.2, pp. 63–64',
  periodos: 'NB 689, numeral 2.3.4, Tabla 2.4, p. 24',
  aduccion: 'NB 689, numeral 6.4.1, p. 45',
  captacion: 'NB 689, numeral 5.3.3 a), p. 33',
  red: 'NB 689, numeral 9.5.1, p. 72',
};

const positivo = (n) => Number.isFinite(n) && n > 0;
const dentro = (n, min, max) => Number.isFinite(n) && n >= min && n <= max;
const indiceRango = (p, limites) => limites.findIndex((limite) => p <= limite);
const indiceDotacion = (p) => indiceRango(p, [500, 2000, 5000, 20000, 100000, Infinity]);
const rangoDotacionPara = (zona, p) => Object.hasOwn(DOTACION, zona) ? DOTACION[zona][indiceDotacion(p)] : undefined;

function periodoPara(componente, poblacion) {
  if (poblacion === 20000) return undefined;
  return PERIODOS_DISENO[componente][poblacion < 20000 ? 0 : 1];
}

function proyectar({ metodo, Po, i, t, censos }) {
  if (!Object.hasOwn(METODOS, metodo)) return { error: 'Método de proyección desconocido.' };
  if (!positivo(Po) || !Number.isFinite(t) || t < 0) return { error: 'Revisa Po y el tiempo de proyección.' };
  if (metodo === 'logistica') {
    const { P1, P2, t1 } = censos ?? {};
    if (![P1, P2, t1].every(positivo)) return { error: 'La curva logística requiere P1, P2 y t1 positivos, con censos equidistantes.' };
    const L = (2 * Po * P1 * P2 - P1 ** 2 * (Po + P2)) / (Po * P2 - P1 ** 2);
    const argumento = Po * (L - P1) / (P1 * (L - Po));
    if (!Number.isFinite(L) || L <= Math.max(Po, P2) || !positivo(argumento)) {
      return { error: 'Los censos no muestran saturación válida para la curva logística.' };
    }
    const m = (L - Po) / Po;
    const a = Math.log(argumento) / t1;
    const Pf = L / (1 + m * Math.exp(a * t));
    return positivo(Pf) ? { Pf, L, m, a } : { error: 'La proyección logística no da una población positiva y finita.' };
  }
  if (!Number.isFinite(i)) return { error: 'Ingresa un índice de crecimiento válido.' };
  const tasa = i / 100;
  if (metodo === 'geometrico' && tasa <= -1) return { error: 'El método geométrico requiere un índice superior a −100 %.' };
  const Pf = {
    aritmetico: () => Po * (1 + tasa * t),
    geometrico: () => Po * (1 + tasa) ** t,
    exponencial: () => Po * Math.exp(tasa * t),
  }[metodo]();
  return positivo(Pf) ? { Pf } : { error: 'La proyección no da una población positiva y finita.' };
}

function indiceDesdeCensos({ P1, P2, n, metodo }) {
  if (![P1, P2, n].every(positivo)) return undefined;
  const razon = P2 / P1;
  const formulas = {
    geometrico: () => (razon ** (1 / n) - 1) * 100,
    aritmetico: () => (razon - 1) * 100 / n,
    exponencial: () => Math.log(razon) * 100 / n,
  };
  return Object.hasOwn(formulas, metodo) ? formulas[metodo]() : undefined;
}

function calcularPoblacion(entrada) {
  const { Po, t, i, metodo, zona, Do, d, k1, densidad, incendio = 'auto', duracionIncendio = DURACION_INCENDIO[0] } = entrada;
  const errores = [];
  const avisos = [];
  const resultado = {
    ok: false, errores, avisos, entrada, Pf: undefined, Df: undefined,
    Qmd: undefined, Qmaxd: undefined, Qmaxh: undefined, Qi: 0, Vi: 0,
    rangoDotacion: undefined, rangoK2: undefined, k2: entrada.k2,
    metodosPermitidos: {}, curva: {}, componentes: [], citas: CITAS,
  };
  if (!positivo(Po)) errores.push('Ingresa una población actual Po positiva.');
  if (!positivo(t) || t > 50) errores.push('Ingresa un período mayor que 0 y de hasta 50 años.');
  if (!positivo(Do)) errores.push('Ingresa una dotación inicial Do positiva.');
  if (!Object.hasOwn(DOTACION, zona)) errores.push('Elige una zona de dotación válida.');
  if (!dentro(k1, ...K1)) errores.push(`k1 debe estar entre 1,20 y 1,50. ${CITAS.Qmaxd}.`);
  if (!dentro(d, ...INCREMENTO_DOTACION)) errores.push(`d debe estar entre 0,50 y 2 %. ${CITAS.dotacionFutura}.`);

  const proyeccion = proyectar(entrada);
  if (proyeccion.error) {
    if ((positivo(Po) && positivo(t)) || !Object.hasOwn(METODOS, metodo)) errores.push(proyeccion.error);
    return resultado;
  }
  if (!positivo(t) || t > 50) return resultado;
  const { Pf } = proyeccion;
  const grupo = indiceRango(Pf, [5000, 20000, 100000, Infinity]);
  const estados = Object.fromEntries(Object.entries(METODOS).map(([id, estados]) => [id, estados[grupo]]));
  const permitidos = Object.keys(estados).filter((id) => estados[id] !== 'no');
  const rangoDotacion = rangoDotacionPara(zona, Pf);
  const tramo = K2.findIndex(({ hasta }) => Pf <= hasta);
  const { hasta, rango: rangoK2 } = K2[tramo];
  const desde = K2[tramo - 1]?.hasta ?? 0;
  const [maxK2, minK2] = rangoK2;
  const k2Interpolado = entrada.k2 === undefined;
  const k2 = entrada.k2 ?? maxK2 + (minK2 - maxK2) * (Pf - desde) / (hasta - desde);
  Object.assign(resultado, { Pf, proyeccion, rangoDotacion, rangoK2, k2, k2Interpolado, metodosPermitidos: estados });

  if (estados[metodo] === 'no') {
    avisos.push(`${NOMBRES_METODOS[metodo]} no previsto para ${RANGOS_METODOS[grupo]} hab. Métodos aplicables: ${permitidos.map((id) => NOMBRES_METODOS[id]).join(', ')}. ${CITAS.metodos}.`);
  }
  if (estados[metodo] === 'justificar') avisos.push(`Justifica el método ${NOMBRES_METODOS[metodo].toLowerCase()}. ${CITAS.metodos}.`);
  if (Number.isFinite(i) && i < 1 && metodo !== 'logistica') {
    avisos.push(`El índice es menor que 1 %. El mínimo indicado para crecimiento negativo es 1 %. Revisa el índice adoptado. ${CITAS.indice}.`);
  }
  if (positivo(Do) && rangoDotacion && !dentro(Do, ...rangoDotacion)) {
    avisos.push(`Do fuera del rango de ${ZONAS[zona]} (${rangoDotacion.join('–')} l/hab·d). ${CITAS.dotacion}.`);
  }
  if (positivo(Do) && Do < 30) avisos.push(`Con Do menor que 30 l/hab·d, solo piletas públicas, sin conexiones domiciliarias. ${CITAS.piletas}.`);
  const nota = NOTAS_DOTACION[indiceDotacion(Pf)];
  if (nota) avisos.push(`${nota} ${CITAS.dotacion}.`);
  if (!positivo(k2)) errores.push('Ingresa un k2 positivo o deja el campo vacío para interpolarlo.');
  else if (!dentro(k2, minK2, maxK2)) avisos.push(`k2 fuera del rango ${rangoK2.join('–')}. ${CITAS.Qmaxh}.`);
  const periodoAduccion = periodoPara('Aducción', Pf)?.[0];
  const periodoRed = periodoPara('Redes de distribución', Pf)?.[0];
  if (periodoAduccion === undefined) {
    avisos.push(`La Tabla 2.4 deja sin clasificar exactamente 20 000 hab. Aducción y redes indican 20 años por debajo y 30 por encima. ${CITAS.periodos}.`);
  } else if (t !== periodoAduccion || t !== periodoRed) {
    avisos.push(`Períodos de referencia: aducción ${periodoAduccion} años, redes de distribución ${periodoRed} años. ${CITAS.periodos}.`);
  }

  const obligatorio = Pf > 100000;
  const considera = obligatorio || incendio === 'si' || (incendio === 'auto' && Pf >= 10000);
  if (obligatorio && incendio === 'no') {
    avisos.push(`Se incluye el incendio obligatorio para más de 100 000 hab. ${CITAS.incendio}.`);
  } else if (Pf >= 10000 && !obligatorio) {
    avisos.push(`Entre 10 000 y 100 000 hab se considera el incendio. El proyectista puede justificar su omisión. ${CITAS.incendio}.`);
  } else if (considera) {
    avisos.push(`Justifica la protección contra incendios para menos de 10 000 hab. ${CITAS.incendio}.`);
  }
  if (considera && !positivo(densidad)) errores.push(`Ingresa la densidad en hab/ha para calcular el incendio. ${CITAS.volumenIncendio}.`);
  if (!dentro(duracionIncendio, ...DURACION_INCENDIO)) {
    errores.push(`La duración de incendio debe estar entre 2 y 4 h. ${CITAS.volumenIncendio}.`);
  }
  const anios = Array.from({ length: Math.floor(t) + 1 }, (_, anio) => anio);
  if (!Number.isInteger(t)) anios.push(t);
  for (const id of new Set([...permitidos, metodo])) {
    const puntos = anios.map((anio) => ({ anio, Pf: proyectar({ ...entrada, metodo: id, t: anio }).Pf }));
    if (!puntos.every((punto) => positivo(punto.Pf))) continue;
    if (estados[id] === 'no') resultado.curvaElegida = puntos;
    else resultado.curva[id] = puntos;
  }
  if (errores.length) return resultado;

  const Df = Do * (1 + d / 100) ** t;
  const Qmd = Pf * Df / 86400;
  const Qmaxd = k1 * Qmd;
  const Qmaxh = k2 * Qmaxd;
  const Qi = considera ? INCENDIO[densidad < 100 ? 'baja' : densidad <= 300 ? 'media' : 'alta'] : 0;
  const Vi = 3.6 * Qi * duracionIncendio;
  if (![Df, Qmd, Qmaxd, Qmaxh].every(positivo)) {
    errores.push('Los datos exceden el intervalo numérico del cálculo de caudales.');
    return resultado;
  }
  const componentes = [
    { obra: 'Captación de río o arroyo con tanque o planta', criterio: 'Qmáx.d', caudal: Qmaxd, fuente: CITAS.captacion },
    { obra: 'Aducción por gravedad a tanque o planta', criterio: 'Qmáx.d', caudal: Qmaxd, fuente: CITAS.aduccion },
    { obra: 'Red de distribución · demanda máxima horaria', criterio: 'Qmáx.h', caudal: Qmaxh, fuente: CITAS.red },
  ];
  if (considera) componentes.push(
    { obra: 'Red de distribución · caudal de diseño con incendio', criterio: 'máx(Qmáx.h, Qmáx.d + Qi)',
      caudal: Math.max(Qmaxh, Qmaxd + Qi), fuente: CITAS.red },
    { obra: 'Red de distribución · verificación adicional de la app', criterio: 'Qmáx.h + Qi',
      caudal: Qmaxh + Qi, fuente: `Suma informativa de Qmáx.h y Qi. ${CITAS.Qmaxh} y ${CITAS.volumenIncendio}.` },
  );
  return Object.assign(resultado, { ok: true, Df, Qmd, Qmaxd, Qmaxh, Qi, Vi, consideraIncendio: considera, duracionIncendio, componentes });
}

module.exports = {
  PERIODOS_DISENO, METODOS, NOMBRES_METODOS, RANGOS_METODOS, DOTACION, NOTAS_DOTACION, K1, K2,
  INCENDIO, DURACION_INCENDIO, INCREMENTO_DOTACION, ZONA_POR_REGION, ZONAS, CITAS,
  periodoPara, rangoDotacionPara, proyectar, indiceDesdeCensos, calcularPoblacion,
};
