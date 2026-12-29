const { grupoPasos } = require('../../../frava-canal/src/draw/desarrolloHidraulico');
const { desarrolloHtml } = require('../../../frava-canal/src/draw/controlDocumento');
const { base, exposicionBase } = require('../calc/mezcla');
const { reglas, nombres, interpolar } = require('../calc/resistenciaMedia');
const T = require('../calc/tablas');

function entrePuntos(p, v, concepto, tabla, x, y, valor, cita) {
  const i = Math.max(1, tabla.findIndex(([limite]) => v[x] <= limite));
  [v.xa, v.ya] = tabla[i - 1];
  [v.xb, v.yb] = tabla[i];
  p(concepto, y + ' = ya + (yb − ya)·(' + x + ' − xa)/(xb − xa)', valor, '', cita);
}

function materiales(pasos, d, r, v, tipo, i) {
  const nivel = d.aireIncorporado;
  const grupo = 'Materiales · TMN ' + d.tmn + ' mm · ' + (nivel ? 'aire ' + nivel : 'sin aire incorporado');
  const p = grupoPasos(pasos, grupo, v);
  if (d.ensayo.agua == null) {
    v.Wt = T.agua[tipo][d.asentamiento][i];
    v.descuento = d.formaGrava === 'rodada' ? (nivel ? 15 : 18) : 0;
    p('Agua · asentamiento ' + d.asentamiento + ' mm', 'W = (Wt − descuento)·(1 − Rw/100)', r.agua,
      'kg/m³', nivel ? 'Videla, tabla 30' : 'ACI 211.1-91, tabla 3');
  }
  p('Volumen de aire', 'Va = aire·1000/100', r.aire * 10, 'L', d.ensayo.aire == null ? T.fuentes.aire : 'Ensayo');
  if (r.aireLimites) {
    v.requerido = r.aireRequerido;
    v.rebaja = d.fc > 35 ? 1 : 0;
    v.tol = T.durabilidad.tolerancia;
    p('Aire mínimo', 'amin = requerido − tol − rebaja', r.aireLimites[0], '%', 'NSR-10 C.4.4.1, p. 77');
    p('Aire máximo', 'amax = requerido + tol', r.aireLimites[1], '%', 'NSR-10 C.4.4.1, p. 77');
  }
  if (d.exposicion.F === 'F3' && r.cumpleAdiciones != null) {
    Object.assign(v, { puz: d.cementante.puzolana ?? 0, esc: d.cementante.escoria ?? 0, humo: d.cementante.humo ?? 0 });
    p('Suma de adiciones', 'suma = puz + esc + humo', v.puz + v.esc + v.humo, '%', 'NSR-10 C.4.4.2, p. 78');
    p('Puzolana y humo', 'ph = puz + humo', v.puz + v.humo, '%', 'NSR-10 C.4.4.2, p. 78');
  }
  const clases = Object.values({ ...exposicionBase, ...d.exposicion });
  const topes = clases.filter(k => T.exposicion[k][0]);
  if (topes.length) {
    for (const k of topes) v[k] = T.exposicion[k][0];
    p('Durabilidad', 'acMax = mín(' + topes.join('; ') + ')', r.acMaximo, '', 'NSR-10 C.4.3.1');
  }
  if (r.fcMinimo) {
    for (const k of clases) v[k] = T.exposicion[k][1];
    p('Resistencia mínima', 'fmin = máx(' + clases.join('; ') + ')', r.fcMinimo, 'MPa', 'NSR-10 C.4.3.1');
  }
  if (r.tmnMaximo != null) {
    const limites = [d.dimensionMinima != null && 'b/5', d.separacionLibre != null && '3·sl/4',
      d.espesorLosa != null && 'hl/3'].filter(Boolean);
    p('Tamaño máximo', 'Dmax = mín(' + limites.join('; ') + ')', r.tmnMaximo, 'mm', 'ACI 318-08 §3.3.2');
  }
  if (d.ensayo.volumenGrava == null) {
    const pares = T.mf.map((m,j) => [m, T.volumenGrueso[i][j]]);
    entrePuntos(p, v, 'Grava por finura', pares, 'MF', 'Vt', interpolar(pares,d.moduloFinura), T.fuentes.volumenGrueso);
    p('Grava compactada', 'Vg = Vt·(1 + Rg/100)', r.volumenGrava, 'm³/m³');
  }
  const mezcla = Object.values(r.dosificaciones).find(Boolean);
  if (mezcla) {
    p('Masa seca de grava', 'G = Vg·compactado', mezcla.gravaSeca, 'kg/m³');
    p('Agua libre de la grava', 'Wg = G·(hg − ag)/100', mezcla.gravaSeca * (v.hg - v.ag) / 100, 'L/m³');
  }
  if (d.desviacion != null && d.ensayos >= 15) {
    v.N = Math.min(30, d.ensayos);
    const factor = interpolar(T.factorEnsayos, v.N);
    entrePuntos(p, v, 'Factor de ensayos', T.factorEnsayos, 'N', 'k', factor, 'NSR-10 C.5.3.1.2');
    p('Desviación corregida', 's = desviacion·k', d.desviacion * factor, 'MPa');
  }
}

function dosificacion(pasos, d, r, k, comun, tipo, catalogo) {
  const f = r.resistenciaMedia[k], q = r.dosificaciones[k];
  if (f == null) return;
  const v = { ...comun, fc: d.fc, G: q?.gravaSeca };
  const titulo = 'H-' + d.fc + ' · ' + nombres[k] + (k === d.regla && !catalogo ? ' · elegida' : '');
  const p = grupoPasos(pasos, titulo, v);
  [v.alfa,v.beta] = T.cbh[d.ejecucion];
  let regla = d.fc < 21 ? 'fc + 7' : d.fc <= 35 ? 'fc + 8.3' : '1.1·fc + 5';
  if (k === 'cbh') regla = 'alfa·fc + beta';
  else if (v.s != null) regla = 'máx(fc + 1.34·s; ' + (d.fc <= 35 ? 'fc − 3.5' : '0.9·fc') + ' + 2.33·s)';
  else if (k === 'apnb') regla = 'fc + 8.5';
  p('Resistencia media f′cr', 'fcr = ' + regla, f, 'MPa');
  if (!q) return;
  v.acr = q.acResistencia;
  if (r.curvaPruebas) {
    entrePuntos(p, v, 'a/c de laboratorio', r.curvaPruebas, 'fcr', 'acr', q.acResistencia, 'NSR-10 C.5.3.3.2, pp. 85–86');
  } else if (d.ensayo.ac == null && f >= T.ac[tipo][0][0]) {
    entrePuntos(p, v, 'a/c por resistencia', T.ac[tipo], 'fcr', 'acr', q.acResistencia, T.fuentes.ac);
  }
  const limite = r.acMaximo == null ? 'acr' : 'mín(acr; acMax)';
  p('Cemento · rige ' + q.rige, 'C = máx(W/' + limite + '; Cmin)', q.cemento, 'kg/m³',
    d.ensayo.ac != null ? 'a/c de ensayo' : !r.curvaPruebas && f < 14 ? 'a/c de 14 MPa · ' + T.fuentes.ac : '');
  p('a/c adoptada', 'ac = W/C', q.ac);
  if (d.metodoArena === 'peso') p('Arena por peso', 'A = fresca − W − C − G', q.arenaSeca, 'kg/m³', T.fuentes.densidadFresca);
  else p('Arena por volumen', 'A = (1 − W/1000 − C/ρc − G/ρg − aire/100)·ρa', q.arenaSeca, 'kg/m³');
  if (k !== d.regla) return;
  if (!catalogo) {
    p('Volumen de cemento', 'Vc = 1000·C/ρc', 1000 * q.cemento / v.ρc, 'L');
    p('Volumen de grava', 'Vgr = 1000·G/ρg', 1000 * q.gravaSeca / v.ρg, 'L');
    p('Volumen de arena', 'Var = 1000·A/ρa', 1000 * q.volumenArena, 'L');
    p(d.metodoArena === 'peso' ? 'Rendimiento por peso · referencia 1000 L' : 'Volumen absoluto · 1000 L', 'V = W + Vc + Vgr + Var + Va', v.W + v.Vc + v.Vgr + v.Var + v.Va, 'L');
  }
  if (catalogo) {
    p('Agua por añadir tras corregir la humedad', 'Wa = W − Wg − A·(ha − aa)/100', q.aguaCorregida, 'L/m³');
  } else {
    p('Agua libre de la arena', 'War = A·(ha − aa)/100', q.arenaSeca * (v.ha - v.aa) / 100, 'L/m³');
    p('Agua por añadir tras corregir la humedad', 'Wa = W − Wg − War', q.aguaCorregida, 'L/m³');
  }
  if (r.cloruros.origen === 'componentes') {
    const cl = d.cloruros;
    Object.assign(v, { cc: cl.cemento, car: cl.arena, cg: cl.grava, ppm: cl.agua, ad: cl.aditivo ?? 0 });
    const masa = r.cloruros.valor * q.cemento / 100;
    p('Cloruros de los componentes', 'Mcl = (cc·C + car·A + cg·G)/100 + ppm·máx(0; Wa)/1000000 + ad',
      masa, 'kg/m³', 'NSR-10 CR4.3.1, p. 76');
    p('Porcentaje de cloruros respecto al cemento', 'Cl = 100·Mcl/C', r.cloruros.valor, '%', 'NSR-10 C.4.3.1, p. 74');
  }
  if (catalogo) return;
  const b = grupoPasos(pasos, titulo + ' · dosificación en obra', v);
  b('Masa húmeda de grava', 'Gh = G·(1 + hg/100)', q.gravaHumeda, 'kg/m³');
  b('Masa húmeda de arena', 'Ah = A·(1 + ha/100)', q.arenaHumeda, 'kg/m³');
  b('Bolsas', 'B = C/50', q.bolsas, 'ud./m³');
  b('Volumen con desperdicio', 'Vt = volumen·(1 + desperdicio/100)', d.volumen * (1 + d.desperdicio / 100), 'm³');
  for (const [id, simbolo, unidad] of [['grava','Gh','kg'],['arena','Ah','kg'],['agua','Wa','L']]) {
    b('Por bolsa · ' + id, simbolo + 'b = ' + simbolo + '·50/C', q.porBolsa[id], unidad);
    if (q.porBolsa[id + 'Litros'] != null) {
      v.suelto = d[id].pesoSuelto;
      b('Volumen suelto · ' + id, 'Vs = ' + simbolo[0] + '·50/C/suelto·1000', q.porBolsa[id + 'Litros'], 'L');
    }
    b('Total · ' + id, simbolo + 't = ' + simbolo + '·Vt', q.total[id], unidad);
  }
  b('Cemento total', 'Ct = C·Vt', q.total.cemento, 'kg');
  b('Compra de bolsas', 'Bt = ⌈Ct/50⌉', q.total.bolsas, 'ud.', undefined, f => Math.ceil(f(q.total.cemento) / 50));
}

function desarrolloMezclas(casos) {
  const pasos = [], catalogo = casos.length > 1;
  const d = { ...base, ...casos[0].entrada }, r = casos[0].resultado;
  const tipo = d.aireIncorporado ? 'conAire' : 'sinAire', i = T.tmn.indexOf(d.tmn);
  const v = { ...d, Rw: d.reduccionAgua, MF: d.moduloFinura, Rg: d.ajusteGrava, Cmin: d.cementoMinimo,
    b: d.dimensionMinima, sl: d.separacionLibre, hl: d.espesorLosa, W: r.agua, aire: r.aire, Vg: r.volumenGrava, compactado: d.grava.pesoCompactado,
    fresca: T.densidadFresca[tipo][i], ρc: d.pesoEspecificoCemento, ρg: d.grava.pesoEspecifico, ρa: d.arena.pesoEspecifico,
    hg: d.grava.humedad ?? 0, ag: d.grava.absorcion ?? 0, ha: d.arena.humedad ?? 0, aa: d.arena.absorcion ?? 0 };
  materiales(pasos, d, r, v, tipo, i);
  for (const caso of casos) {
    for (const k of catalogo ? [d.regla] : reglas) {
      dosificacion(pasos, { ...base, ...caso.entrada }, caso.resultado, k, v, tipo, catalogo);
    }
  }
  return desarrolloHtml(pasos, { maxDecimales: 6 });
}

module.exports = { desarrolloMezclas };
