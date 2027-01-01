const { calcularZapata } = require('../calc/zapata');
const { calcularCombinada } = require('../calc/combinada');
const { calcularCabezal } = require('../calc/cabezal');
const { calcularPilote, leerPerfil } = require('../calc/pilote');
const { bulbo, profundidadDiez } = require('../calc/bulbo');
const { reticulaPilotes } = require('./planoCabezal');

const eje = nombre => ({ nombre, unidad: 'm', decimales: 2 });
const diseno = (x, y) => ({ x, y, texto: 'Diseño' });
const serie = (a, b, n = 24) => Array.from({ length: n + 1 }, (_, i) => i === n ? b : a + (b - a) * i / n);
const rango = (x, n = 16) => [...serie(.7 * x, x, n / 2), ...serie(x, 1.3 * x, n / 2).slice(1)];
const momento = (d, k) => (d[k + 'D'] ?? 0) + (d[k + 'L'] ?? 0);
const columna = (x, b, l) => [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]].map(([i, j]) => [x + i * b / 2, j * l / 2]);

function campo(xs, ys, f, datos) {
  const valores = ys.map(y => xs.map(x => f(x, y)));
  return { xs, ys, valores, ejeX: eje('x'), ejeY: eje('y'), decimales: 1, ...datos };
}

function presion(d, r) {
  const { B, L } = d, combinada = r.longitudinalInferior;
  const ancho = combinada ? L : B, fondo = combinada ? B : L;
  const ex = momento(d, 'Mx') / r.Ptotal, ey = momento(d, 'My') / r.Ptotal;
  function q(x, y) {
    if (combinada) return (r.qmax + r.qmin) / 2 + Math.sign(r.excentricidad) * (r.qmax - r.qmin) * x / L;
    if (r.contactoTotal) return r.Ptotal / (B * L) * (1 + 12 * ex * x / B ** 2 + 12 * ey * y / L ** 2);
    const [u, a, e] = ex ? [x, B, ex] : [y, L, ey];
    return r.qmax * Math.max(0, 1 - (a / 2 - Math.sign(e) * u) / (3 * (a / 2 - Math.abs(e))));
  }
  return campo(serie(-ancho / 2, ancho / 2), serie(-fondo / 2, fondo / 2), q, {
    id: 'presion',
    titulo: 'Presión bruta de servicio',
    magnitud: 'q',
    unidad: 'kPa',
    igual: true,
    limite: d.qadm >= r.qmin && d.qadm <= r.qmax ? { valor: d.qadm, texto: 'qadm' } : undefined,
    contorno: combinada ? [columna(d.a1 - L / 2, d.c1x, d.c1y), columna(d.a1 + d.s - L / 2, d.c2x, d.c2y)] :
                          [columna(0, d.cx, d.cy)],
    nota: 'Geometría y cargas de servicio fijas. El origen está en el centro. Compare el máximo con qadm de ' +
        d.qadm.toFixed(1) + ' kPa.',
  });
}

function influencia({ B, L }) {
  const z = profundidadDiez(B, L);
  return campo(serie(-1.5 * B, 1.5 * B, 48), serie(.05 * B, 3 * B, 48), (x, y) => bulbo(B, L, x, y), {
    id: 'bulbo',
    titulo: 'Bulbo de esfuerzos en y = 0.00 m',
    magnitud: 'Δσz/q0',
    unidad: '–',
    decimales: 2,
    ejeY: eje('z'),
    ejeYAbajo: true,
    igual: true,
    niveles: serie(.1, .9, 8),
    limite: { valor: .1, texto: 'Eje · z = ' + z.toFixed(2) + ' m ·' },
    nota:
        'Boussinesq integrado por Newmark para B y L fijos. Semiespacio elástico, homogéneo e isótropo con carga uniforme q0 = P/(B·L). En el eje, Δσz/q0 = 0.10 a ' +
        z.toFixed(2) + ' m bajo la base. Es orientativo y no reemplaza el cálculo de asentamientos.',
  });
}

const corte = c => c.Vu / c.phiVc;
const usoApoyo = (s, n = '') => s['Pu' + n] / s['aplastamiento' + n].resistencia;

function uso(d, r) {
  const cabezal = Boolean(r.pilotes), combinada = Boolean(r.longitudinalInferior);
  const ejeX = cabezal ? (d.nx > 1 ? 'sx' : 'sy') : 'B';
  const inicial = d[ejeX];
  function evaluar(x, h) {
    if (cabezal) {
      const escala = x / inicial;
      const { resultado: s, ok } = calcularCabezal({...d, h, sx: (d.sx ?? 0) * escala, sy: (d.sy ?? 0) * escala });
      if (!ok) return null;
      const media = (s.Rmax + s.Rmin) / 2;
      return Math.max(
          s.Rmax / d.Radm, (s.Rmax - media) / media, s.Rmax / s.pilote.limiteServicio,
          s.RuMax / s.pilote.limiteMayorado, corte(s.cortanteX), corte(s.cortanteY), corte(s.punzonamientoColumna),
          corte(s.punzonamientoPilote), usoApoyo(s));
    }
    const L = combinada ? d.L : x * d.L / d.B;
    const motor = combinada ? calcularCombinada : calcularZapata;
    const { resultado: s, ok } = motor({...d, B: x, L, h, Df: Math.max(d.Df ?? h, h) });
    if (!ok) return null;
    if (combinada)
      return Math.max(s.qmax / d.qadm, corte(s.cortante), corte(s.punzonamiento1), corte(s.punzonamiento2), usoApoyo(s, 1), usoApoyo(s, 2));
    return Math.max(
        s.qmax / d.qadm, 6 * (s.ex / x + s.ey / L), corte(s.cortanteX), corte(s.cortanteY), corte(s.punzonamiento),
        usoApoyo(s));
  }
  const fijo = cabezal ? 'Se conservan la retícula, la proporción entre separaciones y el borde.' :
                         (combinada ? 'L y los ejes de las columnas quedan fijos.' : 'Se mantiene L/B.') +
          ' Df se eleva a h si es necesario.';
  return campo(rango(inicial), rango(d.h), evaluar, {
    id: 'uso',
    titulo: 'Uso máximo de diseño',
    magnitud: 'Uso',
    unidad: '–',
    decimales: 2,
    ejeX: eje(ejeX),
    ejeY: eje('h'),
    limite: { valor: 1, texto: 'Límite' },
    punto: diseno(inicial, d.h),
    nota: fijo +
        ' Cargas y materiales fijos. Un uso ≤ 1.00 satisface los controles de servicio, cortante, punzonamiento y aplastamiento' +
        (cabezal ? ', incluida la resistencia axial del pilote' : '') +
        '. Flexión y detalles se revisan aparte.',
  });
}

function capacidad(d) {
  const c = leerPerfil(d);
  const fin = Math.min(c.L * 1.3, c.total - c.cabeza);
  const ys = serie(.7 * c.L, fin, 12);
  if (!ys.includes(c.L)) ys.push(c.L);
  return campo(rango(c.d, 12), ys.sort((a, b) => a - b), (diametro, L) => {
    const s = calcularPilote({...d, d: diametro, L });
    return s.ok ? s.resultado.Qadm : null;
  }, {
    id: 'capacidad',
    titulo: 'Capacidad admisible del pilote aislado',
    magnitud: 'Qadm',
    unidad: 'kN',
    ejeX: eje('d'),
    ejeY: eje('L'),
    punto: diseno(c.d, c.L),
    limite: { valor: c.N, texto: 'N' },
    nota:
        'Perfil, cabeza, instalación y factores fijos. Compare Qadm con N. El arrastre y la acción de grupo se verifican por separado.',
  });
}

function reacciones(d, r) {
  const { pilotes } = reticulaPilotes(d.nx, d.ny, d.sx ?? 0, d.sy ?? 0);
  const pendiente = (k, i) => momento(d, k) / (pilotes.reduce((s, p) => s + p[i] ** 2, 0) || 1);
  const a = pendiente('Mx', 0), b = pendiente('My', 1);
  const reaccion = (x, y) => (r.Rmax + r.Rmin) / 2 + a * x + b * y;
  const lista = pilotes.map(([x, y]) => '(' + x.toFixed(2) + ' / ' + y.toFixed(2) + ') ' + reaccion(x, y).toFixed(1));
  return campo(serie(-r.B / 2, r.B / 2), serie(-r.L / 2, r.L / 2), reaccion, {
    id: 'reacciones',
    titulo: 'Plano de reacciones de servicio',
    magnitud: 'R',
    unidad: 'kN',
    igual: true,
    contorno: pilotes.map(
        ([x, y]) => serie(0, 2 * Math.PI).map(t => [x + d.dp * Math.cos(t) / 2, y + d.dp * Math.sin(t) / 2])),
    nota:
        'Cargas y retícula fijas. Lea el plano en los centros de los pilotes. Reacciones en kN por posición (x / y) en m · ' +
        lista.join(' · '),
  });
}

// Se mantiene el armado elegido para que el cruce por 1 represente su límite resistente.
function mapaMedianera(d, r, id) {
  const { calcularMedianera } = require('../calc/medianera');
  const { momentoNominal } = require('../../../frava-viga/src/calc/flexion');
  const { resistenciaCortante } = require('../../../frava-viga/src/calc/cortante');
  const presion = id === 'presion', y = presion ? 'L1' : 'hv';
  return campo(rango(d.B1), rango(d[y]), (B1, valor) => {
    const { resultado: t } = calcularMedianera({ ...d, B1, [y]: valor });
    if (!t) return null;
    if (presion) return t.q1;
    const c = t.viga.cortante;
    const { phiVn } = resistenciaCortante(c, 420, r.viga.cortante.s, c.VsMax);
    const usos = [c.Vu / phiVn];
    for (const lado of ['superior', 'inferior']) {
      const f = t.viga[lado], As = r.viga[lado].AsProvisto;
      if (!As) return null;
      const { phiMn } = momentoNominal({ ...f.entrada, d: f.d }, As);
      if (phiMn <= 0) return null;
      usos.push(f.Mu / phiMn);
    }
    return Math.max(...usos);
  }, {
    id, titulo: presion ? 'Presión exterior de servicio' : 'Uso de la viga de enlace',
    magnitud: presion ? 'q1' : 'Uso', unidad: presion ? 'kPa' : '–', decimales: 2,
    ejeX: eje('B1'), ejeY: eje(y), punto: diseno(d.B1, d[y]),
    limite: presion ? { valor: d.qadm, texto: 'qadm' } : { valor: 1, texto: 'Límite' },
    nota: presion ? 'Cargas y ejes fijos. Compare la presión bruta con qadm del estudio geotécnico.' :
      'Máximo de Mu/φMn en ambas caras y Vu/φVn con el armado de diseño fijo. Revise el detalle por separado.',
  });
}

function mapaCorrida(d, r, id) {
  const { calcularCorrida } = require('../calc/corrida');
  const { momentoNominal } = require('../../../frava-viga/src/calc/flexion');
  const presion = id === 'presion', As = r.anclaje?.colocado;
  // Incluir cantos menores para que se vea la transición de uso en la parrilla de diseño.
  const minimo = r.secundario ? ((d.recubrimiento ?? 75) + 1.5 * (d.diametro ?? 16)) / 1000 : .05;
  const alturas = presion || !r.secundario ? rango(d.h) : [...serie(minimo + .12 * (d.h - minimo), d.h, 12),
    ...serie(d.h, 1.3 * d.h, 6).slice(1)];
  return campo(rango(d.B), alturas, (B, h) => {
    const { resultado: s } = calcularCorrida({ ...d, B, h });
    if (!s) return null;
    if (presion) return s.qmax;
    let resistencia = s.flexion.phiMn;
    if (s.secundario) {
      if (!As) return null;
      const { Mn } = momentoNominal({ fc: d.fc ?? 21, fy: d.fy ?? 420, b: d.L * 1000, d: s.d }, As);
      resistencia = .9 * Mn;
    }
    return resistencia > 0 ? Math.max(corte(s.cortante), s.flexion.Mu / resistencia) : null;
  }, {
    id, titulo: presion ? 'Presión máxima de servicio' : 'Uso de la sección',
    magnitud: presion ? 'qmáx' : 'Uso', unidad: presion ? 'kPa' : '–', decimales: 2,
    ejeX: eje('B'), ejeY: eje('h'), punto: diseno(d.B, d.h),
    limite: presion ? { valor: d.qadm, texto: 'qadm' } : { valor: 1, texto: 'Límite' },
    nota: presion ? 'Cargas por metro y profundidad fijas. Compare con qadm del estudio geotécnico.' :
      'Mayor de Mu/φMn y Vu/φVc.' + (r.secundario ? As ? ' Se conserva la parrilla de diseño.' : ' Aumente h para obtener un armado viable.' : ''),
  });
}

const generadores = {
  presion,
  bulbo: influencia,
  uso,
  capacidad,
  reacciones
};
const mapasLosa = {
  presion: ['Presión de servicio', 'kPa', 'q'], asiento: ['Asiento', 'mm', 'asiento'],
  inferiorX: ['Momento inferior X', 'kN·m/m'], inferiorY: ['Momento inferior Y', 'kN·m/m'],
  superiorX: ['Momento superior X', 'kN·m/m'], superiorY: ['Momento superior Y', 'kN·m/m'],
};
function idsMapas(tipo) {
  if (tipo === 'losaCimentacion') return Object.keys(mapasLosa);
  return {
    verificar: ['presion', 'bulbo', 'uso'],
    dimensionar: ['presion', 'bulbo', 'uso'],
    combinada: ['presion', 'uso'],
    corrida: ['presion', 'uso'],
    medianera: ['presion', 'uso'],
    cabezal: ['reacciones', 'uso'],
    pilote: ['capacidad']
  }[tipo] ??
      [];
}

function mapasZapata(tipo, caso, id) {
  if (!caso?.ok || !caso.entrada || !caso.resultado) return [];
  const { entrada: d, resultado: r } = caso;
  if (tipo === 'losaCimentacion') return idsMapas(tipo).filter(k => !id || k === id).map(k => {
    const [titulo, unidad, clave = k] = mapasLosa[k];
    return { id:k, titulo, unidad, magnitud:k === 'asiento' ? 's' : k === 'presion' ? 'q' : 'M' + k.at(-1), igual:true, decimales:2, ejeX:eje('X'), ejeY:eje('Y'),
      xs:r.mapa.xs, ys:r.mapa.ys, valores:r.mapa[clave],
      contorno:r.columnas.map(c=>columna(c.x,d.cx,d.cy).map(([x,y])=>[x,y+c.y])),
      limite:k==='presion'?{valor:d.qadm,texto:'qadm'}:undefined,
      nota:k==='presion'?'Presión bruta con peso propio y sobrecarga.':k==='asiento'?'Asiento elástico de Winkler.':'Envolvente nodal con torsión. El armado usa el promedio de cada faja fuera de las columnas.' };
  });
  if (tipo === 'corrida') return idsMapas(tipo).filter(k => !id || k === id).map(k => mapaCorrida(d, r, k));
  if (tipo === 'medianera') return idsMapas(tipo).filter(k => !id || k === id).map(k => mapaMedianera(d,r,k));
  const datos = {...d, B: r.B ?? d.B, L: r.L ?? d.L, h: r.h ?? d.h };
  return idsMapas(tipo).filter(k => !id || id === k).map(k => generadores[k](datos, r));
}

module.exports = {
  mapasLosa, mapasZapata,
  idsMapas
};
