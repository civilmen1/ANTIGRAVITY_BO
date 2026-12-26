// Aforos en SI: m, s y m³/s.
const { G, geom, tiranteNormal, bordoLibreUSBR, alturaMuro, DATOS_MURO_USBR } = require('./canal');

const PIE = 0.3048;
const PIE_CUBICO = 0.0283168;
const USBR = 'USBR, Water Measurement Manual, 3.ª ed.';
const VILLON = 'Villón, HCanales 3.0';
const GARGANTAS_PIES = [0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4, 5, 6, 7, 8];
const PARSHALL_PULGADAS = {
  0.25: { C: 0.992, m: 1.547, limiteSumergencia: 0.5 },
  0.5: { C: 2.06, m: 1.58, limiteSumergencia: 0.6 },
  0.75: { C: 3.07, m: 1.53, limiteSumergencia: 0.6 },
};
// Caudales de flujo libre de la Fig. 8-9, en ft³/s, por garganta en pies.
const RANGOS_PARSHALL = {
  0.25: [0.03, 1.13], 0.5: [0.05, 3.9], 0.75: [0.09, 8.9],
  1: [0.11, 16.1], 1.5: [0.15, 24.6], 2: [0.42, 33.1],
  3: [0.61, 50.4], 4: [1.3, 67.9], 5: [1.6, 85.6],
  6: [2.6, 103.5], 7: [3.0, 121.4], 8: [3.5, 139.5],
};
const AVISO_MURO_PARSHALL = 'La carga Ha supera la altura útil de pared: elegir una garganta mayor';
const FUENTE_PARSHALL = 'USBR, Water Measurement Manual, Fig. 8-9 (fracciones leídas de figura; verificar)';
const LETRAS_PARSHALL = ['A', 'dosTerciosA', 'B', 'C', 'D', 'E', 'T', 'G', 'K', 'M', 'N', 'P', 'R', 'X', 'Y'];
// Dimensiones de la Fig. 8-9 en pulgadas, indexadas por W en pies.
const DIMENSIONES_PARSHALL = {
  0.25: [18.375, 12.25, 18, 7, 10.1875, 18, 6, 12, 1, null, 2.25, null, null, 1, 1.5],
  0.5: [24.4375, 16.3125, 24, 15.5, 15.625, 24, 12, 24, 3, 12, 4.5, 35.5, 16, 2, 3],
  0.75: [34.625, 23.125, 34, 15, 22.625, 30, 12, 18, 3, 12, 4.5, 42.5, 16, 2, 3],
  1: [54, 36, 52.875, 24, 33.25, 36, 24, 36, 3, 15, 9, 58.75, 20, 2, 3],
  1.5: [57, 38, 55.875, 30, 40.375, 36, 24, 36, 3, 15, 9, 66, 20, 2, 3],
  2: [60, 40, 58.875, 36, 47.5, 36, 24, 36, 3, 15, 9, 73, 20, 2, 3],
  3: [66, 44, 64.75, 48, 61.875, 36, 24, 36, 3, 15, 9, 87.5, 20, 2, 3],
  4: [72, 48, 70.625, 60, 76.25, 36, 24, 36, 3, 18, 9, 106.75, 24, 2, 3],
  5: [78, 52, 76.5, 72, 90.625, 36, 24, 36, 3, 18, 9, 121.25, 24, 2, 3],
  6: [84, 56, 82.375, 84, 105, 36, 24, 36, 3, 18, 9, 135.5, 24, 2, 3],
  7: [90, 60, 88.25, 96, 119.375, 36, 24, 36, 3, 18, 9, 150, 24, 2, 3],
  8: [96, 64, 94.125, 108, 133.75, 36, 24, 36, 3, 18, 9, 164.25, 24, 2, 3],
};
const positivo = (n) => Number.isFinite(n) && n > 0;
const coeficiente = (nombre, valor, fuente, estado = 'SELECCIONADO') => ({ nombre, valor, fuente, estado });
const error = (tipo, mensaje) => ({ ok: false, errores: [mensaje], tipo, coeficientes: [], avisos: [] });

function orificio(e) {
  const forma = e.forma ?? 'circular';
  const Cd = Number(e.Cd ?? 0.61);
  if (!positivo(Cd)) return { error: 'Cd debe ser mayor que cero y finito.' };

  let dimensiones;
  let altura;
  let A;
  if (forma === 'circular') {
    const diametro = Number(e.diametro);
    if (!positivo(diametro)) return { error: 'El diámetro debe ser mayor que cero y finito.' };
    dimensiones = { diametro };
    altura = diametro;
    A = Math.PI * (diametro / 2) ** 2;
  } else if (forma === 'rectangular') {
    const ancho = Number(e.ancho ?? e.b);
    const alto = Number(e.alto ?? e.a);
    if (!positivo(ancho) || !positivo(alto)) return { error: 'El ancho y el alto deben ser positivos y finitos.' };
    dimensiones = { ancho, alto };
    altura = alto;
    A = ancho * alto;
  } else {
    return { error: 'La forma del orificio debe ser circular o rectangular.' };
  }

  const fuente = e.Cd == null ? 'Valor usual para orificio de pared delgada' : 'Valor introducido por el usuario';
  return {
    minimo: altura / 2,
    evaluar: (h) => ({
      Q: Cd * A * Math.sqrt(2 * G * h), h, A, Cd,
      entrada: { forma, ...dimensiones, Cd, h },
      coeficientes: [coeficiente('Cd', Cd, fuente)],
    }),
  };
}

function compuerta(e) {
  const b = Number(e.b);
  const y1 = Number(e.y1);
  const Cc = Number(e.Cc ?? 0.61);
  if (![b, y1, Cc].every(positivo)) return { error: 'b, y1 y Cc deben ser positivos y finitos.' };
  const fuente = VILLON + ', Compuertas';
  return {
    maximo: y1,
    evaluar(a) {
      const Cv = 0.960 + 0.0979 * (a / y1);
      const Cd = Cc * Cv / Math.sqrt(1 + Cc * (a / y1));
      return {
        Q: Cd * b * a * Math.sqrt(2 * G * y1), h: y1, a, y2: Cc * a, Cv, Cd, Cc,
        entrada: { b, y1, a, Cc },
        coeficientes: [
          coeficiente('Cc', Cc, e.Cc == null ? fuente + ' (valor usual)' : 'Valor introducido por el usuario'),
          coeficiente('Cv', Cv, fuente),
          coeficiente('Cd', Cd, fuente),
        ],
      };
    },
  };
}

function francis(e) {
  const L = Number(e.L);
  const N = Number(e.N ?? 0);
  if (!positivo(L)) return { error: 'L debe ser mayor que cero y finito.' };
  if (![0, 1, 2].includes(N)) return { error: 'N debe ser 0, 1 o 2.' };
  const contraccion = 0.1 * N;
  const K = 1.84;
  const fuente = 'Francis, en ' + VILLON + ', Vertederos';
  return {
    // Con contracciones, dQ/dh se anula en esta carga. El inverso usa la rama creciente.
    maximo: N === 0 ? Infinity : (0.6 * L) / contraccion,
    evaluar(h) {
      const Le = L - contraccion * h;
      return {
        Q: K * Le * h ** 1.5, h, Le,
        entrada: { L, N, h },
        coeficientes: [
          coeficiente('K', K, fuente, 'VERIFICADO'),
          ...(N ? [coeficiente('Factor de contracción lateral', 0.1, fuente, 'VERIFICADO')] : []),
        ],
      };
    },
  };
}

function thomson() {
  const K = 1.4;
  return {
    evaluar: (h) => ({
      Q: K * h ** 2.5, h,
      entrada: { h },
      coeficientes: [coeficiente('K', K, 'fórmula usual de Thomson, verificar con el manual de la estructura')],
    }),
  };
}

function parshall(e) {
  const W = Number(e.W);
  const pies = GARGANTAS_PIES.find((ancho) => Math.abs(W - ancho * PIE) <= 1e-9);
  if (pies === undefined) return { error: 'Garganta Parshall no admitida.' };
  const Hb = e.Hb == null || e.Hb === '' ? undefined : Number(e.Hb);
  if (Hb !== undefined && (!Number.isFinite(Hb) || Hb < 0)) return { error: 'Hb debe ser finita y mayor o igual a cero.' };

  const dimensiones = Object.fromEntries(DIMENSIONES_PARSHALL[pies].flatMap((valor, i) => {
    const letra = LETRAS_PARSHALL[i];
    return letra === 'P' || letra === 'R' ? [] : [[letra, valor === null ? null : valor * 0.0254]];
  }));
  const { E, K: desnivelSalida } = dimensiones;
  const { C, m, limiteSumergencia } = PARSHALL_PULGADAS[pies] ??
    { C: 4 * pies, m: 1.522 * pies ** 0.026, limiteSumergencia: 0.7 };
  const K = C * PIE_CUBICO / PIE ** m;
  const coincideTabla = pies === 0.5 || pies === 0.75;
  const fuente = coincideTabla ? USBR + ', tabla 8-6 (conversión a SI)'
    : USBR + ' (referencia); ecuación especificada en la tarea, convertida a SI';
  const estado = coincideTabla ? 'VERIFICADO' : 'SELECCIONADO';
  return {
    cargaParaCaudal: (Q) => (Q / K) ** (1 / m),
    evaluar(Ha) {
      const resultado = {
        Q: K * Ha ** m, h: Ha, Ha, K, m, limiteSumergencia,
        entrada: { W, Ha }, dimensiones,
        muros: [{ nombre: 'Muro del aforador', altura: E, fuente: FUENTE_PARSHALL, estado: 'VERIFICADO' }],
        coeficientes: [coeficiente('K', K, fuente, estado), coeficiente('m', m, fuente, estado)],
        avisos: [],
      };
      if (pies === 0.25) resultado.avisos.push('E = 12 a 18 pulg. según USBR; se adopta 18');
      if (Ha >= E - desnivelSalida) {
        resultado.avisos.push(AVISO_MURO_PARSHALL);
      }
      if (Hb !== undefined) {
        resultado.entrada.Hb = Hb;
        resultado.sumergencia = Hb / Ha;
        if (Hb > limiteSumergencia * Ha) {
          resultado.avisos.push('Flujo sumergido: el caudal libre sobrestima; corregir según USBR');
        }
      }
      return resultado;
    },
  };
}

const USUARIO = 'Valor introducido por el usuario';
const PRESAS = 'USBR, Design of Small Dams';
const BOS = 'Bos, Discharge Measurement Structures (ILRI, 1989), §4.1 (verificar)';
const SIN_LLEGADA = 'Velocidad de llegada despreciada (H = h)';
const opcional = (valor) => valor == null || valor === '' ? undefined : Number(valor);
const noNegativo = (n) => Number.isFinite(n) && n >= 0;

function cargaConLlegada(h, P, ancho, caudalDeH) {
  if (P === undefined) return h;
  const area = ancho * (P + h);
  let H = h;
  for (let i = 0; i < 100; i++) {
    const Q = caudalDeH(H);
    if (!noNegativo(Q)) break;
    const siguiente = h + (Q / area) ** 2 / (2 * G);
    if (Math.abs(siguiente - H) < 1e-12) return siguiente;
    H = siguiente;
  }
  return undefined;
}

function perfilCreager(Hd, puntos = 17) {
  if (!positivo(Hd) || !Number.isInteger(puntos) || puntos < 2) return [];
  return Array.from({ length: puntos }, (_, i) => {
    const x = 1.6 * Hd * (i / (puntos - 1));
    return { x, y: x ** 1.85 / (2 * Hd ** 0.85) };
  });
}

function creager(e) {
  const L = Number(e.L);
  const P = opcional(e.P);
  const diseno = opcional(e.Hd);
  const N = Number(e.N ?? 0);
  const Kp = Number(e.Kp ?? 0.01);
  const Ka = Number(e.Ka ?? 0.10);
  const C = Number(e.C ?? 2.18);
  if (![L, C].every(positivo) || (diseno !== undefined && !positivo(diseno))) {
    return { error: 'L, Hd y C deben ser positivos y finitos.' };
  }
  if (!Number.isInteger(N) || ![N, Kp, Ka].every(noNegativo)) {
    return { error: 'N debe ser entero y N, Kp y Ka deben ser no negativos y finitos.' };
  }
  if (P !== undefined && !noNegativo(P)) return { error: 'P debe ser no negativa y finita.' };

  const contraccion = 2 * (N * Kp + Ka);
  const maximo = contraccion > 0 ? L / contraccion : Infinity;
  const longitudEfectiva = (H) => L - contraccion * H;
  const caudalDeH = (H) => C * longitudEfectiva(H) * H ** 1.5;
  const fuenteContraccion = PRESAS + ', cap. 9 (verificar según forma de pilas y estribos)';
  const errorLe = { error: 'La longitud efectiva de cresta debe ser mayor que cero.' };
  return {
    maximo,
    // Como en Francis, la inversa usa la rama creciente de Q.
    maximoInverso: 0.6 * maximo,
    caudalDeH, anchoLlegada: L, P,
    evaluar(h) {
      if (h >= maximo) return errorLe;
      const He = cargaConLlegada(h, P, L, caudalDeH);
      if (He === undefined) return { error: 'La carga con velocidad de llegada no converge dentro del dominio de la ecuación.' };
      const Le = longitudEfectiva(He);
      if (!positivo(Le)) return errorLe;
      const Hd = diseno ?? h;
      const avisos = P === undefined ? [SIN_LLEGADA] : [];
      if (P !== undefined && P / Hd < 3) {
        avisos.push('P/Hd < 3: el coeficiente C disminuye; leerlo en USBR fig. 9-23 e ingresarlo');
      }
      if (Math.abs(He / Hd - 1) > 0.05) {
        avisos.push('He ≠ Hd: corregir C con USBR fig. 9-24 e ingresarlo');
      }
      avisos.push('Se calcula solo el perfil aguas abajo; el cuadrante aguas arriba según USBR');
      return {
        Q: caudalDeH(He), h, He, Hd, Le, Cv: (He / h) ** 1.5, perfil: perfilCreager(Hd),
        entrada: { L, h, ...(P !== undefined && { P }), Hd, N, Kp, Ka, C },
        coeficientes: [
          coeficiente('C', C, e.C == null ? PRESAS + ', fig. 9-23 (verificar)' : USUARIO),
          coeficiente('Kp', Kp, fuenteContraccion),
          coeficiente('Ka', Ka, fuenteContraccion),
          coeficiente('Perfil WES (K = 2, n = 1.85)', 2,
            'USACE-WES Hydraulic Design Criteria, en USBR Design of Small Dams cap. 9 y Chow (1959) (verificar)'),
        ],
        avisos,
      };
    },
  };
}

function crestaAncha(e) {
  const b = Number(e.b);
  const Lc = Number(e.Lc);
  const P = opcional(e.P);
  const h2 = opcional(e.h2);
  const CdUsuario = opcional(e.Cd);
  if (![b, Lc].every(positivo) || (CdUsuario !== undefined && !positivo(CdUsuario))) {
    return { error: 'b, Lc y Cd deben ser positivos y finitos.' };
  }
  if ([P, h2].some((n) => n !== undefined && !noNegativo(n))) {
    return { error: 'P y h2 deben ser no negativas y finitas.' };
  }

  const limite = 0.66;
  const CdDeH = (H) => CdUsuario ?? (0.93 + 0.10 * (H / Lc));
  const caudalDeH = (H) => CdDeH(H) * (2 / 3) * Math.sqrt(2 * G / 3) * b * H ** 1.5;
  return {
    caudalDeH, anchoLlegada: b, P,
    evaluar(h) {
      const H = cargaConLlegada(h, P, b, caudalDeH);
      if (H === undefined) return { error: 'La carga con velocidad de llegada no converge dentro del dominio de la ecuación.' };
      const relacionHL = H / Lc;
      const Cd = CdDeH(H);
      const avisos = P === undefined ? [SIN_LLEGADA] : [];
      if (CdUsuario === undefined && (relacionHL < 0.1 || relacionHL > 1)) {
        avisos.push('H/Lc fuera del rango de Bos (0.1–1.0): Cd extrapolado');
      }
      if (h2 !== undefined && h2 > limite * h) {
        avisos.push('Flujo sumergido (h2/h > 0.66, límite modular de Bos): el caudal libre sobrestima');
      }
      return {
        Q: caudalDeH(H), h, H, Cd, Cv: (H / h) ** 1.5, relacionHL,
        entrada: { b, Lc, h, ...(P !== undefined && { P }), ...(h2 !== undefined && { h2 }),
          ...(CdUsuario !== undefined && { Cd: CdUsuario }) },
        coeficientes: [
          coeficiente('Cd', Cd, CdUsuario === undefined ? BOS : USUARIO),
          coeficiente('Límite modular', limite, BOS),
        ],
        avisos,
      };
    },
  };
}

function lateral(e) {
  const B = Number(e.B);
  const P = opcional(e.P);
  const Q1 = Number(e.Q1);
  const y1 = Number(e.y1);
  const CmUsuario = opcional(e.Cm);
  if (![B, Q1, y1].every(positivo) || !noNegativo(P)) {
    return { error: 'B, Q1 y y1 deben ser positivos y finitos, y P no negativa y finita.' };
  }
  if (y1 <= P) return { error: 'y1 debe ser mayor que P.' };
  const v1 = Q1 / (B * y1);
  const F1 = v1 / Math.sqrt(G * y1);
  if (F1 >= 1) return { error: 'Régimen supercrítico: no cubierto por esta versión' };
  const Cm = CmUsuario ?? (0.611 * Math.sqrt(1 - 3 * F1 ** 2 / (F1 ** 2 + 2)));
  if (!positivo(Cm)) return { error: 'Cm debe ser positivo y finito.' };

  const cargaCinetica = v1 ** 2 / (2 * G);
  const E = y1 + cargaCinetica;
  // d = E − y. Conservar d evita restar tirantes casi iguales al calcular Q2.
  const phi = (d) => ((2 * E - 3 * P) / (E - P)) * Math.sqrt(d / (E - P - d))
    - 3 * Math.asin(Math.sqrt(d / (E - P)));
  const phi1 = phi(cargaCinetica);
  const longitud = (d) => (3 * B / (2 * Cm)) * (phi(d) - phi1);
  const caudalRestante = (d) => B * (E - d) * Math.sqrt(2 * G * d);
  const maximo = longitud(0);

  return {
    resolver(Q) {
      const Q2 = Q1 - Q;
      const d = bisecarCreciente(caudalRestante, Q2, 0, cargaCinetica);
      return longitud(d);
    },
    evaluar(L) {
      if (L >= maximo) return { error: 'La longitud vierte todo el caudal: reducir L' };
      const d = bisecarCreciente((x) => -longitud(x), -L, 0, cargaCinetica);
      const y2 = E - d;
      const Q2 = caudalRestante(d);
      return {
        avisos: CmUsuario === undefined ? [
          'Cm por defecto según Subramanya y Awasthy; con el m teórico de Villón (p. 78) el caudal vertido resulta mayor. Para canal trapezoidal o control aguas abajo use "Vertedero lateral (Villón)". Equivalencia: m = (2/3)·Cm.',
        ] : [],
        Q: Q1 - Q2, Q1, Q2, y1, y2, E, F1, Cm, L,
        entrada: { B, P, Q1, y1, L, ...(CmUsuario !== undefined && { Cm: CmUsuario }) },
        coeficientes: [coeficiente('Cm', Cm, CmUsuario === undefined
          ? 'Subramanya y Awasthy (1972), J. Hydraulics Div. ASCE 98(1) (verificar)' : USUARIO)],
      };
    },
  };
}

const TABLA_CRESTA_VILLON = [[0, 1], [1 / 3, 1.05], [2 / 3, 1.09], [1, 1.12], [2, 1.14], [4, 1.16]];
const FUENTE_LATERAL_VILLON = 'Villón, Diseño de Estructuras Hidráulicas, cap. 5';
const ERROR_SUPERCRITICO = 'Régimen supercrítico: elige regimen = supercrítico';
const ERROR_RESALTO = 'El flujo pasa a subcrítico dentro del vertedero (resalto); fuera de alcance';
const MAX_PASOS_VILLON = 1000000;
const TOLERANCIA_QV = 1e-6;

function lateralVillon(e) {
  const { b, z, n, S } = Object.fromEntries(['b', 'z', 'n', 'S'].map((clave) => [clave, opcional(e[clave])]));
  const taludCresta = opcional(e.taludCresta) ?? 0;
  const dL = opcional(e.dL) ?? 0.01;
  const regimen = e.regimen ?? 'subcritico';
  if (!['subcritico', 'supercritico'].includes(regimen)) return { error: 'Selecciona un régimen válido.' };
  const supercritico = regimen === 'supercritico';
  const perfilDesde = supercritico ? 'aguas arriba' : 'aguas abajo';
  const yDato = opcional(supercritico ? e.y0 : e.y1);
  const qDato = opcional(supercritico ? e.Q0 : e.Q1);
  const aDato = opcional(e.a);
  const seleccion = e.coeficienteM;
  const coeficienteM = seleccion === 'bazin' || seleccion === 'teorica'
    ? seleccion : opcional(seleccion) ?? 'teorica';
  if (![b, z].every(noNegativo) || !(b > 0 || z > 0) || ![n, S, dL].every(positivo)) {
    return { error: 'Ingresa una sección válida y n, S y dL positivos y finitos.' };
  }
  if (!noNegativo(taludCresta) || taludCresta > 4) return { error: 'El talud de cresta debe estar entre 0 y 4.' };
  if (typeof coeficienteM === 'number' && !positivo(coeficienteM)) {
    return { error: 'El coeficiente m debe ser teórica, Bazin o un número positivo y finito.' };
  }
  if (aDato !== undefined && !noNegativo(aDato)) return { error: 'a debe ser no negativa y finita.' };
  if (supercritico && !positivo(qDato)) return { error: 'Q0 aguas arriba es obligatorio y debe ser positivo y finito.' };
  if (yDato === undefined && qDato === undefined) {
    return { error: 'Ingresa y1 o Q1 aguas abajo para determinar el tirante normal.' };
  }
  if ((yDato !== undefined && !positivo(yDato)) || (qDato !== undefined && !positivo(qDato))) {
    return { error: supercritico ? 'y0 debe ser positivo y finito.' : 'y1 y Q1 deben ser positivos y finitos.' };
  }

  const manning = (y) => {
    const { A, R } = geom(b, y, z);
    return A * R ** (2 / 3) * Math.sqrt(S) / n;
  };
  const Qcontrol = qDato ?? manning(yDato);
  if (!positivo(Qcontrol)) return { error: 'No se pudo calcular Q1 con Manning.' };
  const yn = qDato === undefined ? yDato : tiranteNormal({ Q: Qcontrol, b, z, n, S });
  const yControl = yDato ?? yn;
  const froude = (Q, A, D) => Q / A / Math.sqrt(G * D);
  const control = geom(b, yControl, z);
  const a = aDato ?? yn;
  const i = TABLA_CRESTA_VILLON.findIndex(([Z], i) => i > 0 && Z >= taludCresta);
  const [z0, k0] = TABLA_CRESTA_VILLON[i - 1];
  const [z1, k1] = TABLA_CRESTA_VILLON[i];
  const k = k0 + (k1 - k0) * (taludCresta - z0) / (z1 - z0);
  const mDeH = (h, y) => {
    const razon = (h / y) ** 2;
    if (coeficienteM === 'teorica') return 0.434 + 0.21 * razon;
    if (coeficienteM === 'bazin') return (0.405 + 0.003 / h) * (1 + 0.55 * razon);
    return coeficienteM;
  };

  function integrar(L, paso, guardarPerfil = false) {
    const N = supercritico ? Math.ceil(L / paso) : Math.round(L / paso);
    if (N > MAX_PASOS_VILLON || (guardarPerfil && N * paso > MAX_PASOS_VILLON / 2)) return { error: 'Demasiados pasos de integración; aumenta dL o reduce L.' };
    let y = yControl, Q = Qcontrol, sumaM = 0, pasos = 0;
    const perfil = guardarPerfil ? [{ x: 0, y, Q }] : [];
    let xPerfil = 0.5;
    for (let j = 0; j <= N; j++) {
      const { A, T, D } = geom(b, y, z);
      const F = froude(Q, A, D);
      if (supercritico) {
        if (F < 1 && j > 0) return { error: ERROR_RESALTO };
        if (!positivo(y) || !Number.isFinite(F) || F <= 1) {
          return { error: j === 0 ? 'El control aguas arriba debe ser supercrítico (F > 1).' : 'Se alcanzó un estado crítico o inválido dentro del vertedero.' };
        }
      } else if (!positivo(y) || !Number.isFinite(Q) || !(F < 1)) {
        return { error: ERROR_SUPERCRITICO };
      }
      const h = y - a;
      if (j === N || h <= 0) break;
      const m = mDeH(h, y);
      const x = j * paso;
      const xFin = supercritico && j + 1 === N ? L : (j + 1) * paso;
      const dx = supercritico ? xFin - x : paso;
      const dQ = (supercritico ? -k : k) * (m * h) * Math.sqrt(2 * G * h) * dx;
      const dy = Q * dQ / (Q ** 2 * T / A - G * A ** 2);
      if (guardarPerfil) {
        while (xPerfil <= xFin) {
          const fraccion = (xPerfil - x) / dx;
          perfil.push({ x: xPerfil, y: y + fraccion * dy, Q: Q + fraccion * dQ });
          xPerfil += 0.5;
        }
      }
      y += dy;
      Q += dQ;
      sumaM += m;
      pasos++;
    }
    const x = supercritico && pasos === N ? L : pasos * paso;
    if (guardarPerfil && x > perfil[perfil.length - 1].x) perfil.push({ x, y, Q });
    // Después del cese del vertido, esta ecuación ya no cambia y ni Q.
    if (supercritico && guardarPerfil && x < L) {
      for (; xPerfil < L; xPerfil += 0.5) perfil.push({ x: xPerfil, y, Q });
      perfil.push({ x: L, y, Q });
    }
    const extremos = supercritico ? { Q0: Qcontrol, y0: yControl, Q1: Q, y1: y }
      : { Q0: Q, y0: y, Q1: Qcontrol, y1: yControl };
    return { ...extremos, Qv: extremos.Q0 - extremos.Q1, perfil, m: pasos ? sumaM / pasos : null, sinVertido: y <= a };
  }

  return {
    resolver(Qv) {
      const control = integrar(0, dL);
      if (control.error) return control;
      // En subcrítico, Qv es escalonado porque L se redondea a pasos enteros.
      const caudal = (pasos) => {
        const resultado = integrar(pasos * dL, dL);
        return resultado.error ? Infinity : resultado.Qv;
      };
      let inferior = 0;
      let superior = 1;
      const inalcanzable = { error: `No se alcanza el caudal solicitado dentro del régimen ${supercritico ? 'supercrítico' : 'subcrítico'} con este dL. Prueba con un paso menor.` };
      while (true) {
        const prueba = integrar(superior * dL, dL);
        if (prueba.error || prueba.Qv >= Qv) break;
        if (Qv - prueba.Qv < TOLERANCIA_QV) return superior * dL;
        if (prueba.sinVertido || superior === MAX_PASOS_VILLON) return inalcanzable;
        inferior = superior;
        superior = Math.min(2 * superior, MAX_PASOS_VILLON);
      }
      while (superior - inferior > 1) {
        const medio = Math.floor((inferior + superior) / 2);
        if (caudal(medio) < Qv) inferior = medio;
        else superior = medio;
      }
      for (const pasos of [superior, inferior]) {
        if (pasos && Math.abs(caudal(pasos) - Qv) < TOLERANCIA_QV) return pasos * dL;
      }
      if (supercritico) {
        let minimo = inferior * dL;
        let maximo = superior * dL;
        for (let i = 0; i < 50; i++) {
          const L = minimo + (maximo - minimo) / 2;
          const prueba = integrar(L, dL);
          if (prueba.error || prueba.Qv >= Qv) maximo = L;
          else minimo = L;
          if (!prueba.error && Math.abs(prueba.Qv - Qv) < TOLERANCIA_QV) return L;
        }
      }
      return inalcanzable;
    },
    evaluar(L) {
      const resultado = integrar(L, dL, true);
      if (resultado.error) return resultado;
      const avisos = ['El libro recomienda Qpasa = 1.2–1.3·Qd (p. 75); verificar el caudal de diseño'];
      if (Math.abs(a - yn) / yn > 0.05) {
        avisos.push('La cresta se recomienda a la altura del tirante normal (p. 79)');
      }
      if (resultado.sinVertido) avisos.push('El tirante alcanza o baja de la cresta; el vertedero deja de verter.');
      const comparacion = integrar(L, 0.5);
      const { Q0, y0, Q1, y1, Qv } = resultado;
      const h0 = y0 - a;
      const h1 = y1 - a;
      let comparacionPhi = null;
      if (supercritico && Qv > 0 && h0 > 0 && h1 >= 0) {
        // Forma equivalente en h1/h0, con los límites para lámina horizontal y h1 = 0.
        const razon = h1 / h0;
        const phi0 = Math.abs(1 - razon) < 1e-8 ? 1 : (2 / 5) * (1 - razon ** 2.5) / (1 - razon);
        const m = mDeH((h0 + h1) / 2, (y0 + y1) / 2);
        const QvPhi = m * Math.sqrt(2 * G) * L * phi0 * h0 ** 1.5;
        comparacionPhi = { K0: h0 / h1, phi0, m, Qv: QvPhi, diferenciaPorcentual: 100 * (QvPhi / Qv - 1) };
      }
      return {
        ...resultado, Q: Qv, L, yn, k, coeficienteM, comparacion, comparacionPhi, avisos, regimen, perfilDesde,
        F0: supercritico ? froude(Qcontrol, control.A, control.D) : undefined,
        entrada: { b, z, n, S, a, ...(supercritico ? { y0, Q0 } : { y1, Q1 }),
          regimen, L, coeficienteM, taludCresta, dL },
        coeficientes: [
          ...(resultado.m === null ? [] : [coeficiente('m promedio', resultado.m,
            typeof coeficienteM === 'number' ? USUARIO : FUENTE_LATERAL_VILLON + ', p. 78 (' + coeficienteM + ')')]),
          coeficiente('k', k, FUENTE_LATERAL_VILLON + ', tabla 5.1, pp. 78–79'),
          ...(aDato === undefined ? [coeficiente('a (m)', a, FUENTE_LATERAL_VILLON + ', p. 79 (a = yn)')] : []),
          ...(qDato === undefined ? [coeficiente('Q1 (m³/s)', Q1, 'Manning aplicado al tirante y1 aguas abajo')] : []),
          ...(opcional(e.dL) === undefined ? [coeficiente('dL (m)', dL, 'Paso de integración adoptado')] : []),
        ],
      };
    },
  };
}

const MODELOS = { orificio, compuerta, francis, thomson, parshall, creager, crestaAncha, lateral, lateralVillon };

function calcularAforo(entrada = {}) {
  const { tipo } = entrada;
  if (!Object.hasOwn(MODELOS, tipo)) return error(tipo, 'Tipo de aforo desconocido.');
  const modelo = MODELOS[tipo](entrada);
  if (modelo.error) return error(tipo, modelo.error);

  const carga = Number(tipo === 'parshall' ? entrada.Ha ?? entrada.h : entrada.h);
  const variable = tipo === 'compuerta' ? 'a' : tipo === 'parshall' ? 'Ha' : (tipo === 'lateral' || tipo === 'lateralVillon') ? 'L' : 'h';
  const valor = variable === 'h' || variable === 'Ha' ? carga : Number(entrada[variable]);
  if (!positivo(valor)) return error(tipo, variable + ' debe ser mayor que cero y finita.');
  if (tipo === 'compuerta' && valor >= modelo.maximo) return error(tipo, 'a debe ser menor que y1.');
  if (tipo === 'orificio' && valor < modelo.minimo) {
    return error(tipo, 'h debe ser mayor que la mitad de la altura del orificio');
  }

  const resultado = modelo.evaluar(valor);
  if (resultado.error) return error(tipo, resultado.error);
  if (tipo === 'francis' && resultado.Le <= 0) return error(tipo, 'La longitud efectiva de cresta debe ser mayor que cero.');
  if (!(tipo === 'lateralVillon' ? noNegativo(resultado.Q) : positivo(resultado.Q))) return error(tipo, 'El caudal calculado debe ser positivo y finito.');
  const r = { ok: true, errores: [], tipo, avisos: [], muros: [], ...resultado };
  if (tipo === 'parshall' || tipo === 'orificio') return r;

  let tirante = r.y0 ?? r.entrada.y1;
  if (tirante === undefined) {
    const P = opcional(entrada.P);
    if (P === undefined) {
      r.avisos.push('Sin P no se calcula el muro aguas arriba');
      return r;
    }
    tirante = P + (r.He ?? r.h);
    if (!noNegativo(P) || !positivo(tirante)) {
      r.avisos.push('P o el tirante quedan fuera del rango para calcular el muro aguas arriba');
      return r;
    }
  }
  r.muros.push({ nombre: 'Muro aguas arriba', ...alturaMuro(r.Q0 ?? r.Q1 ?? r.Q, tirante), ...DATOS_MURO_USBR });
  return r;
}

function resolverAforo(entrada, variable) {
  const { tipo } = entrada;
  const Q = Number(entrada.Q);
  if (!positivo(Q)) return error(tipo, 'Q debe ser mayor que cero y finito.');
  const modelo = MODELOS[tipo](entrada);
  if (modelo.error) return error(tipo, modelo.error);

  let inferior = modelo.minimo ?? 0;
  let superior = modelo.maximoInverso ?? modelo.maximo ?? Infinity;
  const caudal = (x) => x === 0 ? 0 : (modelo.caudalDeH ? modelo.caudalDeH(x) : modelo.evaluar(x).Q);
  const fueraDeRango = 'El caudal solicitado queda fuera del intervalo de la ecuación.';
  const minimo = caudal(inferior);
  if (Q < minimo) return error(tipo, fueraDeRango);
  if (!Number.isFinite(superior)) {
    superior = Math.max(1, inferior);
    while (caudal(superior) < Q && superior < Number.MAX_VALUE) {
      superior = Math.min(2 * superior, Number.MAX_VALUE);
    }
  }
  const maximo = caudal(superior);
  if (!(Q <= maximo) || (variable === 'a' && Q === maximo)) return error(tipo, fueraDeRango);

  let valor = Q === minimo ? inferior : Q === maximo ? superior
    : bisecarCreciente(caudal, Q, inferior, superior);
  if (modelo.P !== undefined && modelo.caudalDeH) {
    // Con Q conocido, H(h) es creciente a partir del tirante crítico.
    const cargaCinetica = (h) => (Q / (modelo.anchoLlegada * (modelo.P + h))) ** 2 / (2 * G);
    const energia = (h) => h + cargaCinetica(h);
    const critico = Math.cbrt((Q / modelo.anchoLlegada) ** 2 / G) - modelo.P;
    const bajo = Math.max(0, critico);
    if (bajo >= valor || energia(bajo) > valor) return error(tipo, fueraDeRango);
    valor = bisecarCreciente(energia, valor, bajo, valor);
  }
  const resultado = calcularAforo({ ...entrada, [variable]: valor });
  return resultado.ok ? { ...resultado, variableResuelta: variable, Qobjetivo: Q } : resultado;
}

function resolverCarga(entrada = {}) {
  const { tipo } = entrada;
  if (!Object.hasOwn(MODELOS, tipo) || tipo === 'compuerta' || tipo === 'lateral' || tipo === 'lateralVillon') return error(tipo, 'Tipo de aforo incompatible con el cálculo de carga.');
  return resolverAforo(entrada, tipo === 'parshall' ? 'Ha' : 'h');
}

function resolverAbertura(entrada = {}) {
  return resolverAforo({ ...entrada, tipo: 'compuerta' }, 'a');
}

function bisecarCreciente(evaluar, objetivo, inferior, superior) {
  for (;;) {
    const medio = inferior + (superior - inferior) / 2;
    if (medio === inferior || medio === superior) return inferior > 0 ? inferior : superior;
    const estimado = evaluar(medio);
    if (Math.abs(estimado - objetivo) <= Math.min(1e-9, Math.abs(objetivo) * 1e-12)) return medio;
    if (estimado < objetivo) inferior = medio;
    else superior = medio;
  }
}

function resolverLongitud(entrada = {}) {
  const { tipo } = entrada;
  if (tipo !== 'lateral' && tipo !== 'lateralVillon') return error(tipo, 'Tipo de aforo incompatible con el cálculo de longitud.');
  const modelo = MODELOS[tipo](entrada);
  if (modelo.error) return error(tipo, modelo.error);
  const Q = Number(tipo === 'lateralVillon' ? entrada.Qv ?? entrada.Q : entrada.Q);
  if (tipo === 'lateral' && (!positivo(Q) || Q >= Number(entrada.Q1))) {
    return error(tipo, 'Q debe ser mayor que cero y menor que Q1.');
  }
  if (!positivo(Q)) return error(tipo, 'El caudal solicitado debe ser positivo y finito.');
  const L = modelo.resolver(Q);
  if (L.error) return error(tipo, L.error);
  const resultado = calcularAforo({ ...entrada, L });
  return resultado.ok ? { ...resultado, variableResuelta: 'L', Qobjetivo: Q } : resultado;
}

function disenarParshall(entrada = {}) {
  const tipo = 'parshall';
  const { Q, b, z, S, n, H } = Object.fromEntries(
    ['Q', 'b', 'z', 'S', 'n', 'H'].map((clave) => [clave, opcional(entrada[clave])]),
  );
  const Qmin = opcional(entrada.Qmin);
  const StUsuario = opcional(entrada.St);
  const E1 = opcional(entrada.E1) ?? 100;
  if (![Q, S, n, H].every(positivo) || !noNegativo(b) || !noNegativo(z) || !(b > 0 || z > 0)) {
    return error(tipo, 'Ingresa Q, S, n y H positivos y una sección trapezoidal válida.');
  }
  if (Qmin !== undefined && (!positivo(Qmin) || Qmin > Q)) {
    return error(tipo, 'Qmin debe ser positivo y menor o igual a Q.');
  }
  if ((StUsuario !== undefined && !noNegativo(StUsuario)) || !Number.isFinite(E1)) {
    return error(tipo, 'St debe ser finito y no negativo, y E1 debe ser finita.');
  }

  const canal = { Q, b, z, S, n, H, Qmin, St: StUsuario, E1 };
  const yn = tiranteNormal(canal);
  if (!positivo(yn)) return error(tipo, 'No se pudo calcular el tirante normal del canal.');
  const BLcriterio = bordoLibreUSBR(Q, yn).BL;
  const candidatas = GARGANTAS_PIES.map((pies) => {
    const W = pies * PIE;
    const [minimo, maximo] = RANGOS_PARSHALL[pies].map((q) => q * PIE_CUBICO);
    // Sin Qmin, Q también debe alcanzar el mínimo USBR para que la regla quede en el rango calibrado.
    if ((Qmin ?? Q) < minimo || Q > maximo) {
      return { W, motivo: 'Q fuera del rango de la garganta (USBR Fig. 8-9)', descartada: true, avisos: [] };
    }

    const modelo = parshall({ W });
    const Ha = modelo.cargaParaCaudal(Q);
    const { limiteSumergencia, avisos } = modelo.evaluar(Ha);
    const St = StUsuario ?? limiteSumergencia;
    const Hb = St * Ha;
    const X = Math.max(0, yn - Hb);
    const y_arriba = X + Ha;
    const p = y_arriba - yn;
    const BL = H - y_arriba;
    const motivo = BL <= 0 ? 'El remanso alcanza o supera la altura del canal'
      : avisos.find((aviso) => aviso === AVISO_MURO_PARSHALL);
    if (W < b / 3 || W > 2 * b / 3) {
      avisos.push('W fuera de b/3 a 2b/3 (criterio del manual Apolinario, MINAG Perú; no verificado)');
    }
    if (St > limiteSumergencia) avisos.push('St mayor que el límite USBR: el aforador trabajaría sumergido');
    if (yn < Hb) avisos.push('La cresta puede ir a nivel del fondo');
    avisos.push('Aproximado: desprecia la carga de velocidad en la regla Ha');
    if (BL < BLcriterio) avisos.push('El remanso del aforador reduce el bordo libre del canal por debajo del criterio USBR');
    return { W, QminGarganta: minimo, Ha, Hb, St, X, y_arriba, p, BL, motivo, descartada: Boolean(motivo), avisos };
  });

  const recomendada = candidatas.find((candidata) => !candidata.descartada);
  const diseno = { canal, candidatas, recomendada, yn, BLcriterio };
  if (!recomendada) {
    return { ...error(tipo, 'Ninguna garganta cumple las verificaciones de diseño.'), ...diseno, cotas: null, regla: [] };
  }

  const { W, Ha, Hb, X } = recomendada;
  const E2 = E1 + X;
  const cotas = { E1, E2, nivelAgua: E2 + Ha };
  const calcularHa = parshall({ W }).cargaParaCaudal;
  const inicio = Qmin ?? recomendada.QminGarganta;
  const regla = Array.from({ length: 11 }, (_, i) => {
    const caudal = i === 10 ? Q : inicio + (Q - inicio) * i / 10;
    return { Q: caudal, Ha: calcularHa(caudal) };
  });
  return {
    ...calcularAforo({ tipo, W, Ha, Hb }), Q, ...diseno, cotas, regla, avisos: recomendada.avisos,
  };
}

module.exports = { calcularAforo, disenarParshall, resolverCarga, resolverAbertura, resolverLongitud, perfilCreager };
