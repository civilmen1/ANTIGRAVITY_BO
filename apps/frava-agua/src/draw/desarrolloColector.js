const { desarrolloCanalHtml, grupoPasos, normal } = require('../../../frava-canal/src/draw/desarrolloHidraulico');
const { nombreDato } = require('./documentoAgua');
const { seleccion } = require('./desarrolloRed');
const { velocidadCritica } = require('../calc/colector');

function demandaSanitaria(pasos, r) {
  const c = r.caudales, v = { ...c, At: r.sumaA };
  const p = grupoPasos(pasos, 'Caudales sanitarios', v, r.citas.caudales);
  p('Media diaria', 'QMD = C·P·Dot/86400', c.QMD, 'L/s');
  const formulas = { harmon: 'mín(3.8; máx(2; 1 + 14/(4 + √(P/1000))))',
    babbit: '5/(P/1000)^0.2', flores: '3.5/P^0.1', k1k2: 'k1·k2' };
  if (c.metodo === 'popel' && c.P <= 250000) {
    const tabla = [[0,2.4],[5000,2],[10000,1.85],[50000,1.6],[250000,1.33]];
    const j = tabla.findIndex(([P]) => P >= c.P);
    [v.Pa,v.Ma] = tabla[j - 1];
    [v.Pb,v.Mb] = tabla[j];
    formulas.popel = 'Ma + (Mb − Ma)·(P − Pa)/(Pb − Pa)';
  }
  if (formulas[c.metodo]) p('Punta · ' + nombreDato(c.metodo), 'M = ' + formulas[c.metodo], c.M);
  p('Máxima horaria', 'QMH = M·QMD', c.QMH, 'L/s');
  p('Infiltración', 'Qinf = qinf·L', c.Qinf, 'L/s');
  p('Conexiones erradas', 'QCE = CE·QMH', c.QCE, 'L/s');
  p('Máximo total', 'Qmax = QMH + Qinf + QCE + QDC', c.QDT, 'L/s');
  p('Aporte unitario', r.sumaA ? 'qu = QMH/At' : 'qu = QMH/L', c.qu, r.sumaA ? 'L/(s·ha)' : 'L/(s·m)');
}

function lluviaTramo(pasos, t, d, curva, anteriores) {
  const e = { ...d.escurrimiento, ...t.escurrimiento };
  const v = { ...t, Ap: t.area_ha, Aa: anteriores.reduce((s,a) => s + a.A, 0),
    ACa: anteriores.reduce((s,a) => s + a.AC, 0), Le: e.L, Se: e.S, rug: e.m, a: e.a,
    c: curva.c, m: curva.m, n: curva.n, Fr: t.reduccion, Qs: t.Qsanitario, Tr: d.f, F: d.factorClimatico, Ti: t.tcEntrada };
  const p = grupoPasos(pasos, 'Tramo ' + t.id + ' · última iteración (' + t.iteraciones + ')', v);
  p('Área acumulada', 'At = Ap + Aa', t.A, 'ha');
  p('Escorrentía ponderada', 'Cp = (Ap·C + ACa)/At', t.AC / t.A);
  const metodos = { FAA: '0.707·(1.1 − C)·√(Le)/Se^(1/3)', Kerby: '1.44·(Le·rug/√(Se))^0.467',
    SCS: 'Le/(60·a·√(Se))', Kirpich: '3.989·(Le/1000)^0.77·Se^(−0.385)' + (e.urbano ? '·0.6' : '') };
  p('Entrada · ' + (e.metodo ?? 'FAA'), 'Te = máx(5; ' + metodos[e.metodo ?? 'FAA'] + ')', t.te, 'min');
  anteriores.forEach((a,i) => { v['tl' + i] = a.tcLlegada; });
  p('Tiempo al inicio', anteriores.length ? 'Ti = máx(Te; ' + anteriores.map((_,i) => 'tl' + i).join('; ') + ')' :
    'Ti = máx(10; mín(20; Te))', t.tcEntrada, 'min');
  p('Viaje final', 'Tt = L/(60·v)', t.tt, 'min');
  p('Llegada', 'Tl = Ti + Tt', t.tcLlegada, 'min');
  // El tiempo empleado por IDF precede a la última actualización del viaje.
  v.Tprev = t.tc - t.tcEntrada;
  p('Concentración para IDF · viaje anterior', 'tc = Ti + Tprev', t.tc, 'min');
  p('Intensidad de diseño', 'I = c·Tr^m/tc^n·F', t.i, 'mm/h');
  p('Racional · Tabla 4.3', 'Qp = Cp·I·At·Fr/360', t.Qpluvial, 'm³/s');
  p('Diseño', t.Qsanitario > 50 * t.Qpluvial ? 'Q = Qp·1000 + Qs' : 'Q = Qp·1000', t.Q, 'L/s');
}

function seleccionColector(r, incumplen) {
  const porId = new Map(r.camaras.map(c => [c.id,c]));
  return seleccion(r.tramos, [t => -t.v, t => t.tau, t => -t.yD, t => -t.Q,
    t => t.v > t.Vc ? -t.yD : NaN, t => Math.min(porId.get(t.a).terreno - t.fondoA, porId.get(t.b).terreno - t.fondoB) - t.D], undefined, incumplen);
}

function desarrolloColector(r, curva, incumplen) {
  if (!r.tramos.length) return '';
  const pasos = [], porId = new Map(r.camaras.map(c => [c.id,c]));
  if (!curva) demandaSanitaria(pasos, r);
  const tramos = seleccionColector(r, incumplen);
  const camaras = seleccion(r.camaras, [c => -c.profundidad, c => -c.caida]);
  const detallados = new Set(tramos.filas);
  for (const t of r.tramos) {
    const completo = detallados.has(t);
    const anteriores = completo ? r.tramos.filter(a => a.b === t.a) : [];
    if (completo && curva) lluviaTramo(pasos, t, r.entrada, curva, anteriores);
    const v = { ...t, n: t.n ?? 0.013, τm: t.tauMin, za: porId.get(t.a).terreno, zb: porId.get(t.b).terreno,
      clave: Math.min(...anteriores.map(a => a.fondoCamara + a.D)) };
    const titulo = (completo ? 'Colector ' : 'Verificación · ') + t.id;
    const p = grupoPasos(pasos, titulo, v);
    if (completo && !curva) {
      Object.assign(v, { Qd: t.QdomAcum, Qe: t.QCEAcum, Qi: t.QinfAcum, Qc: t.QDCAcum });
      p('Caudal acumulado', 'Q = Qd + Qe + Qi + Qc', t.Q, 'L/s');
    }
    if (!completo || (r.tramos.length <= 8 && t !== r.tramos[0])) {
      v.R = t.RH;
      if (completo || !curva) p('Llenado', 'hD = y/D', t.yD);
      p('Velocidad parcial', 'v = R^(2/3)·√(S)/n', t.v, 'm/s');
      if (completo || curva) p('Tensión tractiva', 'τ = 9810·R·S', t.tau, 'Pa');
      if (completo && t.Vc != null) p('Velocidad crítica', 'Vc = 6·√(9.81·R)', t.Vc, 'm/s');
      continue;
    }
    p('Pendiente del terreno', 'St = (za − zb)/L', (v.za - v.zb) / t.L, 'm/m');
    if (curva) p('Pendiente mínima', 'Smin = 0.7976·1.5/(1000·D)', 0.7976 * 1.5 / (1000 * t.D), 'm/m');
    else p('Pendiente mínima', 'Smin = ' + (t.tablaInicial ? '0.7976' : '0.6684') + '·τm/(1000·D)', t.Smin, 'm/m');
    if (t.S === Math.max(v.St, v.Smin)) p('Pendiente adoptada', 'S = máx(St; Smin)', t.S, 'm/m');
    else p('Pendiente ajustada por Manning', 'Sm = 1000·S', t.S * 1000, '‰');
    p('Caudal lleno', 'Qll = 1000·0.312·D^(8/3)·√(S)/n', t.Qll, 'L/s');
    p('Velocidad llena', 'Vll = 0.397·D^(2/3)·√(S)/n', t.Vll, 'm/s');
    const { p: q } = normal(pasos, { seccion: 'circular', D: t.D, S: t.S, n: v.n, Q: t.Q }, t.y, titulo);
    q('Llenado', 'hD = y/D', t.yD);
    q('Velocidad parcial', 'v = Q/1000/A', t.v, 'm/s');
    q('Velocidad crítica', 'Vc = 6·√(g·R)', t.Vc ?? velocidadCritica(t.RH), 'm/s');
    q('Tensión tractiva', 'τ = 1000·g·R·S', t.tau, 'Pa');
    const f = grupoPasos(pasos, titulo + ' · cotas', v);
    f('Solera inicial', 'Fa = mín(' + (anteriores.length ? 'clave; ' : '') + 'za − rec; zb − rec + S·L) − D', t.fondoA, 'm');
    f('Solera final', 'Fb = Fa − S·L', t.fondoB, 'm');
    f('Fondo de llegada', 'Fc = mín(Fb; Fa − (za − zb))', t.fondoCamara, 'm');
  }
  for (const c of camaras.filas) {
    const v = { ...c }, p = grupoPasos(pasos, 'Cámara ' + c.id, v);
    const cotas = r.tramos.filter(t => t.a === c.id || t.b === c.id).map((t,i) => {
      v['z' + i] = t.a === c.id ? t.fondoA : t.fondoCamara;
      return 'z' + i;
    });
    p('Fondo', 'Z = mín(' + cotas.join('; ') + ')', c.fondo, 'm');
    p('Profundidad', 'H = terreno − Z', c.profundidad, 'm');
  }
  return tramos.nota + camaras.nota + desarrolloCanalHtml(pasos, r.entrada);
}

module.exports = { seleccionColector, desarrolloColector };
