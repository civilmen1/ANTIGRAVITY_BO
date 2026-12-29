const { aplastamiento, pasadores, anclaje, pruebasUnion } = require('./union');
const { positivo } = require('../../../frava-agua/src/calc/tanque');
const { exigir, resolverCaso } = require('../../../frava-muro/src/calc/empujes');
const { COMBINACIONES, raizFc, materiales, cantos, aceroMinimo, cortante, punzonamiento, flexion,
  comprobar, documentar } = require('./armado');

function verificarCombinada(datos) {
  const { L, B, h, a1, s, c1x, c1y, c2x, c2y, PD1, PL1 = 0, PD2, PL2 = 0, qadm,
    Df = h, gammaSuelo = 18, gammaHormigon = 24 } = datos;
  exigir([L, B, h, a1, s, c1x, c1y, c2x, c2y, PD1, PD2, qadm, gammaSuelo, gammaHormigon].every(positivo),
    'Las dimensiones, cargas muertas, presión admisible y pesos específicos deben ser positivos.');
  const { fc, fy, rec, db } = materiales(datos);
  exigir([PL1, PL2, Df].every(Number.isFinite) && PL1 >= 0 && PL2 >= 0 && Df >= h,
    'Las cargas vivas deben ser no negativas y Df debe ser al menos igual a h.');
  const x1 = a1, x2 = a1 + s;
  const caras = [x1 - c1x / 2, x1 + c1x / 2, x2 - c2x / 2, x2 + c2x / 2];
  exigir(caras[0] >= -1e-9 && caras[3] <= L + 1e-9, 'Las columnas no caben en el largo de la zapata.');
  exigir(caras[1] < caras[2], 'Las columnas se traslapan.');
  const { base, dx: dL, dy: dT, d } = cantos(h, rec, db);
  exigir(Math.max(c1y, c2y) + d / 1000 < B, 'Zapata demasiado angosta para el punzonamiento.');

  // C.15.2.2. Los pesos centrados reducen la excentricidad de servicio.
  const W = gammaHormigon * B * L * h + gammaSuelo * (B * L - c1x * c1y - c2x * c2y) * (Df - h);
  const Ps = PD1 + PL1 + PD2 + PL2, Ptotal = Ps + W;
  const xResultante = ((PD1 + PL1) * x1 + (PD2 + PL2) * x2) / Ps;
  const excentricidad = xResultante - L / 2, et = Ps * excentricidad / Ptotal;
  exigir(Math.abs(et) <= L / 6 + 1e-12, 'La resultante sale del tercio central. Alargue la zapata.');
  const qmax = Ptotal / (B * L) * (1 + 6 * Math.abs(et) / L);
  const qmin = Ptotal / (B * L) * (1 - 6 * Math.abs(et) / L);
  const r = { W, Ptotal, xResultante, excentricidad, LIdeal: 2 * xResultante, qmax, qmin,
    cumplePresion: qmax <= qadm, dL, dT, d, qu: 0, cumpleAltura: dT >= 150 };

  const columnas = [[x1, c1x, c1y], [x2, c2x, c2y]].map(([x, cx, cy]) => {
    const izq = x - cx / 2 - d / 2000, der = x + cx / 2 + d / 2000;
    const inicio = Math.max(0, izq), fin = Math.min(L, der);
    return { cx, cy, borde: izq < 0 || der > L, centro: (inicio + fin) / 2,
      b1: fin - inicio, b2: cy + d / 1000, Pu: 0, Vu: 0 };
  });
  const secciones = caras.map((x, i) => x + (i % 2 ? 1 : -1) * dL / 1000);
  const hayEspacio = secciones[1] <= secciones[2] + 1e-9;
  const cortes = secciones.filter(x => x > 0 && x < L && (hayEspacio || x <= caras[1] || x >= caras[2]));
  const momentos = caras.map(() => []);
  let inferior = 0, superior = 0, Vu = 0;
  for (const [nombre, fd, fl] of COMBINACIONES) {
    const P1 = fd * PD1 + fl * PL1, P2 = fd * PD2 + fl * PL2, R = P1 + P2;
    const eu = (P1 * x1 + P2 * x2) / R - L / 2;
    exigir(Math.abs(eu) <= L / 6 + 1e-12, 'La resultante mayorada sale del tercio central. Alargue la zapata.');
    const q0 = R / (B * L) * (1 - 6 * eu / L), q1 = R / (B * L) * (1 + 6 * eu / L);
    if (Math.max(q0, q1) > r.qu) {
      r.qu = Math.max(q0, q1);
      r.combinacion = nombre;
    }
    // Integración de w(x) = w0 + kx. Raíz de V entre ejes racionalizada para k próximo a cero.
    const w0 = B * q0, k = B * (q1 - q0) / L;
    const x0 = 2 * P1 / (w0 + Math.sqrt(Math.max(0, w0 ** 2 + 2 * k * P1)));
    for (const [i, x] of (x1 < x0 && x0 < x2 ? [...caras, x0] : caras).entries()) {
      const M = w0 * x ** 2 / 2 + k * x ** 3 / 6 - P1 * Math.max(0, x - x1) - P2 * Math.max(0, x - x2);
      momentos[i]?.push(i === 1 || i === 2 ? -M : M);
      inferior = Math.max(inferior, M);
      superior = Math.max(superior, -M);
    }
    for (const x of cortes) {
      const V = w0 * x + k * x ** 2 / 2 - (x >= x1 ? P1 : 0) - (x >= x2 ? P2 : 0);
      Vu = Math.max(Vu, Math.abs(V));
    }
    columnas.forEach((c, i) => {
      const P = i === 0 ? P1 : P2;
      c.Pu = Math.max(c.Pu, P);
      c.Vu = Math.max(c.Vu, P - (q0 + (q1 - q0) * c.centro / L) * c.b1 * c.b2);
    });
  }

  r.cortante = cortante(Vu, B, dL, fc);
  r.longitudinalInferior = flexion(inferior, B, dL, h, fc, fy, rec, db);
  r.longitudinalSuperior = flexion(superior, B, dL, h, fc, fy, rec, db);
  const mat = { ...datos, fc, fy, rec, db, base };
  r.momentoSimple = h >= 0.2 ? 0.60 * 0.42 * raizFc(fc) * B * h ** 2 / 6 * 1000 : 0;
  columnas.forEach(({ cx, cy, borde, b1, b2, Pu, Vu }, i) => {
    const n = i + 1, bo = (borde ? 2 * b1 + b2 : 2 * (b1 + b2)) * 1000;
    r['Pu' + n] = Pu;
    const apoyo = aplastamiento(Pu, { ...mat, cx, cy, x: i ? x2 : x1 });
    r['aplastamiento' + n] = apoyo;
    r['pasadores' + n] = pasadores(mat, apoyo.AsPasadores);
    r['punzonamiento' + n] = { ...punzonamiento(Vu, bo, cx, cy, d, fc, borde ? 30 : 40), borde };
    const ancho = datos['franja' + n] ?? b1;
    exigir(Number.isFinite(ancho) && cx <= ancho + 1e-9 && ancho <= L + 1e-9,
      'Ancho de franja transversal fuera de rango en la columna ' + n + '.');
    const Mu = Pu / B * ((B - cy) / 2) ** 2 / 2;
    r['transversal' + n] = { ...flexion(Mu, ancho, dT, h, fc, fy, rec, db), ancho };
    r['anclajeTransversal' + n] = anclaje(mat, r['transversal' + n], (B - cy) / 2);
    for (const capa of ['Inferior', 'Superior']) {
      const sup = capa === 'Superior', j = i ? (sup ? 2 : 3) : (sup ? 1 : 0);
      const momento = Math.max(0, ...momentos[j]);
      const { AsReq } = flexion(momento, B, dL, h, fc, fy, rec, db);
      const { barras } = r['longitudinal' + capa];
      const a = anclaje(mat, { AsReq, barras }, i ? L - caras[j] : caras[j], sup, momento <= r.momentoSimple);
      r['anclaje' + capa + n] = { ...a, Mu: momento, momentos: momentos[j], columna: n, superior: sup };
    }
  });
  r.transversalMinimo = aceroMinimo(1, h);
  return comprobar(r, [
    ...pruebasUnion(r),
    [r.cumplePresion, 'La presión máxima supera la admisible del suelo.'],
    [r.cortante.cumple, 'Se supera la resistencia a cortante longitudinal.'],
    [r.punzonamiento1.cumple, 'Falla el punzonamiento de la columna 1.'],
    [r.punzonamiento2.cumple, 'Falla el punzonamiento de la columna 2.'],
    [r.longitudinalInferior.cumple, 'La sección no alcanza a flexión longitudinal inferior.'],
    [r.longitudinalSuperior.cumple, 'La sección no alcanza a flexión longitudinal superior.'],
    [r.transversal1.cumple, 'La franja 1 no alcanza a flexión transversal.'],
    [r.transversal2.cumple, 'La franja 2 no alcanza a flexión transversal.'],
    [r.cumpleAltura, 'No se alcanza la altura mínima de 150 mm sobre el refuerzo.'],
  ]);
}

function calcularCombinada(datos) {
  return documentar(resolverCaso(datos, verificarCombinada), [
    'Zapata rígida con presión lineal: la norma no fija el procedimiento (C.15.10.3); el calculista confirma la hipótesis.',
    'El ancho de la franja transversal bajo cada columna (cx + d) es una hipótesis editable; la norma no lo fija.',
    'No se incluye el momento desbalanceado en el punzonamiento de la columna de borde (C.11.11.7).',
    'No se usa el Método Directo de Diseño (C.15.10.2).',
  ]);
}

module.exports = { calcularCombinada };
