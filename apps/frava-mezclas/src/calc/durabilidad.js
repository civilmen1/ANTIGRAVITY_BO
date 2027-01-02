const { exigir } = require('../../../frava-muro/src/calc/empujes');
const { enRango } = require('../../../frava-agua/src/calc/tanque');
const { durabilidad: T, aire, tmn } = require('./tablas');

const tipos = [...new Set([...T.portland, 'IP', 'IS', 'GU', ...T.moderada, ...T.alta])];
const componentes = { cemento: 5, agua: 100000, arena: 5, grava: 5, aditivo: 20 };

function intervaloAire(F, diametro, fc) {
  const aireMinimo = F === 'F0' ? null : F === 'F1' ? 'moderada' : 'extrema';
  const aireRequerido = aireMinimo ? aire[aireMinimo][tmn.indexOf(diametro)] : null;
  const aireLimites = aireMinimo ? [aireRequerido - T.tolerancia - (fc > 35 ? 1 : 0), aireRequerido + T.tolerancia] : null;
  return { aireMinimo, aireRequerido, aireLimites };
}

const dentroAire = (v, rango) => !rango || enRango(v, rango[0] - 1e-9, rango[1] + 1e-9);

function curvaPruebas({ pruebas, ensayo, asentamiento }, rango) {
  if (pruebas == null) return null;
  exigir(Array.isArray(pruebas), 'Las mezclas de prueba deben formar una tabla.');
  if (!pruebas.length) return null;
  exigir(pruebas.length >= 2, 'Fila 1 · Solo hay una mezcla de prueba. Ingrese al menos dos.');
  exigir(ensayo.ac == null, 'Fila 1 · Quite la a/c de ensayo (' + ensayo.ac + ') para usar la curva.');
  const limites = asentamiento.split('-').map(Number);
  const filas = pruebas.map((p, i) => {
    const revisar = (ok, k, requisito) => exigir(ok,
      'Fila ' + (i + 1) + ' · ' + k + ' (' + (p?.[k] ?? 'vacío') + ') · ' + requisito + '.');
    revisar(enRango(p?.ac, 0.25, 1), 'ac', 'a/c entre 0.25 y 1');
    revisar(enRango(p.resistencia, 0, 120) && p.resistencia > 0, 'resistencia', 'más de 0 y hasta 120 MPa');
    revisar(enRango(p.asentamiento, ...limites), 'asentamiento', asentamiento + ' mm');
    revisar([100, 150].includes(p.diametro), 'diametro', '100 o 150 mm');
    const n = T.probetas[p.diametro];
    revisar(Number.isInteger(p.probetas) && p.probetas >= n, 'probetas', 'mínimo ' + n + ' cilindros');
    revisar((p.aire == null || enRango(p.aire, 0, 10)) && dentroAire(p.aire, rango),
      'aire', (rango ?? [0, 10]).join('–') + ' %');
    return { ...p, fila: i + 1 };
  }).sort((a, b) => b.ac - a.ac);
  for (let i = 1; i < filas.length; i++) {
    const a = filas[i - 1], b = filas[i];
    exigir(a.ac > b.ac && a.resistencia < b.resistencia,
      `Fila ${b.fila} (${b.ac}, ${b.resistencia} MPa) y fila ${a.fila} (${a.ac}, ${a.resistencia} MPa) · ` +
      'Use a/c distintas y resistencia decreciente al aumentar la a/c.');
  }
  return filas.map(p => [p.resistencia, p.ac]);
}

function verificarCementante(c, S, ac) {
  const { tipo, c3a } = c;
  if (S === 'S0') return true;
  if (S !== 'S1' && c.cloruroCalcio) return false;
  if (Object.entries(T.expansion[S]).some(([k, max]) => c[k] != null && c[k] <= max)) return true;
  if (tipo == null) return null;
  if (S === 'S3') return T.alta.includes(tipo) && c.adicionEnObra === true;
  if (T.alta.includes(tipo) || S === 'S1' && T.moderada.includes(tipo)) return true;
  if (!T.portland.includes(tipo)) return false;
  if (c3a == null) return null;
  return c3a < T.c3a[S] || (S === 'S1' && !!c.aguaMarina && c3a <= 10 && ac != null && ac <= .40 + 1e-9);
}

function verificarCloruros(c, uso, C, q) {
  const limite = uso === 'simple' ? null : T.cloruros[uso === 'preesforzado' ? uso : C];
  const hay = Object.keys(componentes).some(k => c[k] != null);
  exigir(!hay || c.ensayo == null, 'Cloruros · elija ensayo o componentes.');
  for (const [k, max] of Object.entries({ ensayo: 5, ...componentes })) {
    exigir(!hay || ['ensayo', 'aditivo'].includes(k) || c[k] != null, 'Cloruros · falta ' + k + '.');
    exigir(c[k] == null || enRango(c[k], 0, max), 'Cloruros · ' + k + ' debe estar entre 0 y ' + max + '.');
  }
  let valor = c.ensayo ?? null, origen = valor == null ? null : 'ensayo';
  if (hay && q) {
    const masa = (c.cemento * q.cemento + c.arena * q.arenaSeca + c.grava * q.gravaSeca) / 100 +
      c.agua * Math.max(0, q.aguaCorregida) / 1e6 + (c.aditivo ?? 0);
    valor = 100 * masa / q.cemento;
    origen = 'componentes';
  }
  const cumpleCloruros = limite == null || (valor != null && valor <= limite + 1e-9) ? true :
    origen === 'ensayo' ? false : null;
  return { cloruros: { limite, valor, origen }, cumpleCloruros };
}

function durabilidad(d, q, avisos) {
  const c = d.cementante ?? {}, cl = d.cloruros ?? {};
  const { F, S = 'S0', C = 'C0' } = d.exposicion;
  for (const obj of [c, cl]) exigir(typeof obj === 'object' && !Array.isArray(obj), 'Revise cementante y cloruros.');
  exigir(c.tipo == null || tipos.includes(c.tipo), 'Tipo de cemento inválido · ' + c.tipo);
  for (const k of ['aguaMarina', 'adicionEnObra', 'cloruroCalcio'])
    exigir(c[k] == null || typeof c[k] === 'boolean', 'Indique sí o no para ' + k + '.');
  for (const k of ['c3a', 'puzolana', 'escoria', 'humo', 'expansion6', 'expansion12', 'expansion18']) {
    const max = k.startsWith('expansion') ? 5 : 100;
    exigir(c[k] == null || enRango(c[k], 0, max), k + ' debe estar entre 0 y ' + max + ' %.');
  }
  const p = c.puzolana ?? 0, e = c.escoria ?? 0, h = c.humo ?? 0, t = T.adiciones;
  exigir(p + e + h <= 100, 'Las adiciones superan el 100 % del cementante.');
  const cumpleAdiciones = F !== 'F3' ? true : [c.puzolana, c.escoria, c.humo].every(v => v == null) ? null :
    p <= t.puzolana && e <= t.escoria && h <= t.humo && p + e + h <= t.total && p + h <= t.puzolanaHumo;
  const cumpleCementante = verificarCementante(c, S, q?.ac);
  const resultado = verificarCloruros(cl, d.uso, C, q);
  if (cumpleCementante == null) avisos.push('Cemento no verificado · indique ' +
    (c.tipo ? 'el C3A' : 'el tipo') + ' o la expansión para ' + S + '.');
  if (cumpleAdiciones == null) avisos.push('Contenido de adiciones no verificado · indique puzolana, escoria y humo en %.');
  if (resultado.cumpleCloruros == null && (C !== 'C0' || resultado.cloruros.origen))
    avisos.push('Contenido de cloruros ' + (C === 'C0' ? 'sobre el límite' : 'no verificado') +
      ' · aporte el ensayo soluble a 28–42 días' + (resultado.cloruros.origen ? ' porque el total estimado supera el límite.' : '.'));
  return { cumpleAdiciones, cumpleCementante, ...resultado };
}

module.exports = { tipos, intervaloAire, dentroAire, curvaPruebas, durabilidad };
