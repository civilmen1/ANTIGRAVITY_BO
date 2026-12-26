const { calcularToma } = require('../../../frava-canal/src/calc/tomas');
const { manning, seccionParcial } = require('./colector');
const { positivo } = require('./tanque');

const ROTULO = 'NB 689:2004 y Reglamento de obras de captación (2004)';
const AGUERO = 'Agüero Pittman, 1997, cap. 4 · referencia, no norma boliviana';
const ECUACION_REJA = 'Ecuación reconstruida a partir de las variables del Reg. 2.5.1 (4); el PDF oficial no muestra la ecuación';
const DIAMETROS = [38.1, 50.8, 63.5, 76.2, 101.6, 152.4];
const K_REJA = { rectangular: 0.82, circular: 0.90, parabolica: 0.98 };
const NOTAS_VERTIENTE = [
  'Cámara hermética, criba, rebose, válvula, limpieza, ventilación con malla, zanja de coronamiento y cerco (Reg. 3.5.2 4).',
  'Revestimiento impermeabilizante ≥ 2 cm (Reg. 3.5.2 10).',
  'Diseño estructural no incluido.',
];
const NOTAS_RIO = [
  'Segunda reja de 3–5 mm según sección efectiva del fabricante. Separación ≥ 0,80 m con canal de limpieza.',
  'Barras paralelas al flujo. Reja vertical o a 45°–60° (Reg. 2.5.1 5–8).',
  'Verificar FS al vuelco ≥ 2,00 y al deslizamiento ≥ 1,50 (Reg. 2.6.1 7); diseño estructural no incluido.',
];

const areaCircular = (D) => Math.PI * D ** 2 / 4;
const redondearArriba = (m) => Math.ceil(m * 20 - 1e-10) / 20;
const traza = (nombre, valor, fuente, estado = 'SELECCIONADO') => ({ nombre, valor, fuente, estado });

function calcularVertiente(datos = {}) {
  const d = { tipo: 'ladera', Dc: 50.8, dCriba: 5, E: 0.30, Srebose: 2, nRebose: 0.010,
    dPantalla: 50.8, rhoSol: 2000, ...datos };
  const { tipo, Qdis, QminFuente, QmaxFuente, Dc, dCriba, E, Srebose, nRebose, dPantalla, cSol, tSol, rhoSol } = d;
  const errores = [], avisos = [];
  const r = { tipo, entrada: d, ok: false, errores, avisos, notas: NOTAS_VERTIENTE, coeficientes: [] };
  if (!['ladera', 'fondo'].includes(tipo)) errores.push('Tipo de vertiente desconocido.');
  if (![Qdis, QminFuente, QmaxFuente, Dc, E, Srebose, nRebose, rhoSol,
    ...(tipo === 'ladera' ? [dPantalla] : []), ...[cSol, tSol].filter((v) => v != null)].every(positivo)) {
    errores.push('Los datos deben ser positivos y finitos.');
  }
  if (!DIAMETROS.includes(Dc)) errores.push('Selecciona un diámetro comercial de salida.');
  if (Qdis > QminFuente) errores.push('La vertiente no cubre el caudal de diseño en estiaje.');
  if (QmaxFuente < QminFuente) errores.push('El caudal máximo es menor que el aforo de estiaje.');
  if (!(dCriba >= 2 && dCriba <= 5)) errores.push('El orificio de criba debe estar entre 2 y 5 mm (Reg. 3.5.2 5b).');
  if (tSol > 30) errores.push('El período de acumulación de sólidos debe ser ≤ 30 días.');
  if (errores.length) return r;

  const B = Dc / 1000;
  const Ac = areaCircular(B);
  const v = Qdis / 1000 / Ac;
  const siguiente = DIAMETROS.find((mm) => mm > Dc);
  if (v > 0.60) avisos.push(`Velocidad mayor que 0,60 m/s (${AGUERO}). ${siguiente ? `Prueba Ø ${siguiente} mm.` : 'No hay un diámetro superior en la lista.'}`);
  const A = 0.10, D = 0.03;
  const H = Math.max(0.30, 1.56 * v ** 2 / (2 * 9.81));
  const Ht = A + B + H + D + E;
  const alturaTotal = redondearArriba(Ht);
  // La lista de canastillas puede requerir un diámetro superior al de las salidas.
  const Dcan = [...DIAMETROS, 203.2, 254, 304.8].find((mm) => mm >= 2 * Dc);
  const Lcan = Math.floor(6 * B * 20 + 1e-10) / 20;
  const areaOrificio = areaCircular(dCriba / 1000);
  const orificios = Math.ceil(2 * Ac / areaOrificio);
  const areaCriba = orificios * areaOrificio;
  if (areaCriba > 0.50 * Math.PI * Dcan / 1000 * Lcan) avisos.push('Los orificios superan el 50 % del área lateral de la canastilla.');

  let pantalla;
  if (tipo === 'ladera') {
    const area = QmaxFuente / 1000 / (0.8 * 0.60);
    const diametro = dPantalla / 1000;
    const n = Math.ceil(area / areaCircular(diametro)) + 1;
    pantalla = { A: area, n, b: diametro * (12 + n + 3 * (n - 1)) };
  }
  const lado = redondearArriba(Math.max(0.60, pantalla?.b ?? 0));
  if (!Number.isSafeInteger(pantalla?.n ?? 0) || ![Ht, lado].every(Number.isFinite)) {
    errores.push('Los datos exceden el rango de cálculo de la cámara.');
    return r;
  }
  const S = Srebose / 100;
  const reboses = DIAMETROS.filter((mm) => d.Drebose == null || mm === d.Drebose);
  const Drebose = reboses.find((mm) => {
    const diametro = mm / 1000;
    const { A, RH } = seccionParcial(diametro, 0.75 * diametro);
    return A * RH ** (2 / 3) * Math.sqrt(S) / nRebose >= QmaxFuente / 1000;
  });
  if (!Drebose) errores.push('Ningún diámetro de rebose admisible evacua el caudal máximo con y/D ≤ 0,75.');
  if (!siguiente) errores.push('La limpieza requiere un diámetro comercial mayor que la salida (Reg. 3.5.2 5e).');
  const rebose = Drebose && manning({ D: Drebose / 1000, S, n: nRebose, Q: QmaxFuente / 1000 });
  const Dlimpieza = Math.max(siguiente ?? 0, Drebose ?? 0);
  const Vs = cSol != null && tSol != null ? cSol * tSol * 86400 * Qdis / 1000 / rhoSol : undefined;
  if (Vs > A * lado ** 2) avisos.push('El volumen de sólidos supera el volumen reservado bajo la salida.');
  const coeficientes = [
    traza('Velocidad de salida de referencia', '≤ 0,60 m/s', AGUERO, 'REFERENCIA'),
    traza('H y resguardo D', 'H ≥ 0,30 m · D = 0,03 m', AGUERO, 'REFERENCIA'),
    traza('Canastilla', 'Ø ≥ 2·Dc · L ≈ 6·Dc', AGUERO, 'REFERENCIA'),
    ...(pantalla ? [traza('Pantalla', 'Cd = 0,8 · v₂ = 0,60 m/s', AGUERO, 'REFERENCIA')] : []),
    traza('Área abierta de criba', '≥ 2·Ac', 'Analogía con tubería-filtro del Reg. 2.5.2 (2)'),
    traza('Rebose', 'y/D ≤ 0,75', 'Criterio adoptado para evacuar Qmáx (Reg. 3.5.2 5c)'),
    traza('Salida, limpieza y tapa', 'A = 0,10 m · piso 1,50 % · tapa 0,60 × 0,60 m', 'Reg. 3.5.2 5b, 5e, 5g'),
  ];
  return { ...r, ok: errores.length === 0, Ac, v, A, B, H, D, E, Ht, alturaTotal, Dcan, Lcan, orificios,
    areaCriba, pantalla, lado, Drebose, rebose, Dlimpieza, Vs, coeficientes };
}

function calcularTomaRio(datos = {}) {
  const d = { hayTanque: true, TrCrecida: 20, c: 2, forma: 'rectangular', va: 0.80, sGruesa: 0.020,
    tBarra: 0.0127, lBarra: 0.40, ...datos };
  const { tipo, QminRio, TrCrecida, c, forma, va, sGruesa, tBarra, lBarra } = d;
  const toma = calcularToma({ ...datos, tipo: ['lateral', 'tirolesa'].includes(tipo) ? tipo : undefined });
  const { errores, avisos, coeficientes } = toma;
  const Q = tipo === 'lateral' ? toma.Q : toma.entrada.Qdis;
  const Qcaptado = 1000 * (tipo === 'lateral' ? toma.Q : toma.Qcap);
  const Qdis = (d.hayTanque ? d.Qmaxd : d.Qmaxh) ?? Q * 1000;
  const Qmaxd = d.Qmaxd ?? (d.hayTanque ? Qdis : undefined);
  if (!positivo(QminRio)) errores.push('Indica el caudal mínimo diario del río (Tr ≥ 5 años).');
  if (![Qdis, Qmaxd, TrCrecida, tBarra, lBarra].every(positivo)) {
    errores.push('El caudal de diseño, el caudal máximo diario, el retorno y las dimensiones de barra deben ser positivos.');
  }
  if (Qcaptado < Qdis * (1 - 1e-10)) errores.push('El caudal captado es inferior al caudal de diseño (Reg. 2.4.1 1).');
  const k = Object.hasOwn(K_REJA, forma) ? K_REJA[forma] : undefined;
  const validaReja = k && c >= 1.5 && c <= 2 && va >= 0.60 && va <= 1 && sGruesa >= 0.020 && sGruesa <= 0.025;
  if (!validaReja) errores.push('Revisa los rangos de forma, c, va y espaciamiento de la reja gruesa.');
  let reja;
  if (validaReja && [Q, tBarra, lBarra].every(positivo)) {
    const Af = c * Q / (k * va);
    const m = Math.ceil(Af / (sGruesa * lBarra));
    const n = m - 1;
    const W = m * sGruesa + n * tBarra;
    reja = { Af, m, n, W, As: n * tBarra * lBarra, At: W * lBarra, k };
    if (!Number.isSafeInteger(m) || !Object.values(reja).every(Number.isFinite)) errores.push('La reja excede el rango de cálculo.');
    coeficientes.push(
      traza('Área efectiva de la reja', 'Af = c·Q/(k·va)', ECUACION_REJA),
      traza('Caudal de diseño', d.hayTanque ? 'Qmáx.d' : 'Qmáx.h', 'Reg. 2.4.1 (1)'),
      traza('Límite ambiental', '20 % del caudal mínimo diario', 'Reg. 2.4.1 (2); RMCH Ley 1333, art. 48'),
    );
  }
  if (Qmaxd > 0.20 * QminRio && positivo(QminRio)) {
    avisos.push('La captación supera el 20 % del caudal mínimo del río (Reg. 2.4.1 2; RMCH Ley 1333, art. 48): requiere justificación o convenio ante la Autoridad Competente.');
  }
  if (TrCrecida < 20) avisos.push('Tr de crecida menor de 20 años para el vertedero (Reg. 2.6.1 4).');
  if (TrCrecida < 10) avisos.push('Tr de crecida menor de 10 años para el diseño general (Reg. 2.6.1 2).');
  return { ...toma, ok: errores.length === 0, requisitos: { ...d, Qdis, Qmaxd }, Qcaptado, reja, notas: NOTAS_RIO };
}

module.exports = { ROTULO, AGUERO, ECUACION_REJA, DIAMETROS, calcularVertiente, calcularTomaRio };
