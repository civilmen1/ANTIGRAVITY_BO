// Aforos en SI: m, s y m³/s.
const { G } = require('./canal');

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

  const { C, m, limiteSumergencia } = PARSHALL_PULGADAS[pies] ??
    { C: 4 * pies, m: 1.522 * pies ** 0.026, limiteSumergencia: 0.7 };
  const K = C * PIE_CUBICO / PIE ** m;
  const coincideTabla = pies === 0.5 || pies === 0.75;
  const fuente = coincideTabla ? USBR + ', tabla 8-6 (conversión a SI)'
    : USBR + ' (referencia); ecuación especificada en la tarea, convertida a SI';
  const estado = coincideTabla ? 'VERIFICADO' : 'SELECCIONADO';
  return {
    evaluar(Ha) {
      const resultado = {
        Q: K * Ha ** m, h: Ha, Ha, K, m, limiteSumergencia,
        entrada: { W, Ha },
        coeficientes: [coeficiente('K', K, fuente, estado), coeficiente('m', m, fuente, estado)],
        avisos: [],
      };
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

const MODELOS = { orificio, compuerta, francis, thomson, parshall };

function calcularAforo(entrada = {}) {
  const { tipo } = entrada;
  if (!Object.hasOwn(MODELOS, tipo)) return error(tipo, 'Tipo de aforo desconocido.');
  const modelo = MODELOS[tipo](entrada);
  if (modelo.error) return error(tipo, modelo.error);

  const carga = Number(tipo === 'parshall' ? entrada.Ha ?? entrada.h : entrada.h);
  const variable = tipo === 'compuerta' ? 'a' : tipo === 'parshall' ? 'Ha' : 'h';
  const valor = tipo === 'compuerta' ? Number(entrada.a) : carga;
  if (!positivo(valor)) return error(tipo, variable + ' debe ser mayor que cero y finita.');
  if (tipo === 'compuerta' && valor >= modelo.maximo) return error(tipo, 'a debe ser menor que y1.');
  if (tipo === 'orificio' && valor < modelo.minimo) {
    return error(tipo, 'h debe ser mayor que la mitad de la altura del orificio');
  }

  const resultado = modelo.evaluar(valor);
  if (tipo === 'francis' && resultado.Le <= 0) return error(tipo, 'La longitud efectiva de cresta debe ser mayor que cero.');
  if (!positivo(resultado.Q)) return error(tipo, 'El caudal calculado debe ser positivo y finito.');
  return { ok: true, errores: [], tipo, avisos: [], ...resultado };
}

function resolverAforo(entrada, variable) {
  const { tipo } = entrada;
  const Q = Number(entrada.Q);
  if (!positivo(Q)) return error(tipo, 'Q debe ser mayor que cero y finito.');
  const modelo = MODELOS[tipo](entrada);
  if (modelo.error) return error(tipo, modelo.error);

  let inferior = modelo.minimo ?? 0;
  let superior = modelo.maximo ?? Infinity;
  const caudal = (x) => x === 0 ? 0 : modelo.evaluar(x).Q;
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

  let valor = superior;
  if (Q === minimo) valor = inferior;
  else if (Q !== maximo) {
    for (;;) {
      const medio = inferior + (superior - inferior) / 2;
      if (medio === inferior || medio === superior) {
        valor = inferior > 0 ? inferior : superior;
        break;
      }
      valor = medio;
      const estimado = caudal(medio);
      if (Math.abs(estimado - Q) <= Math.min(1e-9, Q * 1e-12)) break;
      if (estimado < Q) inferior = medio;
      else superior = medio;
    }
  }
  const resultado = calcularAforo({ ...entrada, [variable]: valor });
  return resultado.ok ? { ...resultado, variableResuelta: variable, Qobjetivo: Q } : resultado;
}

function resolverCarga(entrada = {}) {
  const { tipo } = entrada;
  if (!Object.hasOwn(MODELOS, tipo) || tipo === 'compuerta') return error(tipo, 'Tipo de aforo incompatible con el cálculo de carga.');
  return resolverAforo(entrada, tipo === 'parshall' ? 'Ha' : 'h');
}

function resolverAbertura(entrada = {}) {
  return resolverAforo({ ...entrada, tipo: 'compuerta' }, 'a');
}

module.exports = { calcularAforo, resolverCarga, resolverAbertura };
