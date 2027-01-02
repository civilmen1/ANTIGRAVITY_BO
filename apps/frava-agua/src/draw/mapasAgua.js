const { num: numeroVisible } = require('../../../frava-canal/src/draw/numero');
const { mapaIsovalores } = require('../../../frava-canal/src/draw/isovalores');
const { habitantes } = require('./graficosPoblacion');
const { calcularVertiente, DIAMETROS } = require('../calc/captacion');
const { DIAMETROS_PVC } = require('../calc/tuberias');
const { calcularPoblacion } = require('../calc/poblacion');
const { hidraulica } = require('../calc/bombeo');
const { calcularAduccion } = require('../calc/aduccion');
const { calcularTanque, maximoRegulacion } = require('../calc/tanque');
const { calcularRompePresion } = require('../calc/rompePresion');
const { calcularCamarasPurga } = require('../calc/camarasPurga');
const { calcularSumidero } = require('../calc/sumideros');
const { manning } = require('../calc/colector');
const { intensidadIDF } = require('../calc/pluvial');

const eje = (nombre, unidad, decimales = 2) => ({ nombre, unidad, decimales });
const serie = (a, b, n = 12) => Array.from({ length: n + 1 }, (_, i) => i === n ? b : a + (b - a) * i / n);
function rango(v, min, max, n = 6) {
  const margen = Math.abs(v) * .3 || 1;
  const a = Math.max(min ?? -Infinity, v - margen), b = Math.min(max ?? Infinity, v + margen);
  if (a === v || b === v) return serie(a, b, 2 * n);
  return [...serie(a, v, n), ...serie(v, b, n).slice(1)];
}

function campo(xs, ys, evaluar, datos) {
  const valores = ys.map(y => xs.map(x => {
    try {
      const v = evaluar(x, y);
      return Number.isFinite(v) ? v : null;
    } catch (error) {
      if (error instanceof RangeError) return null;
      throw error;
    }
  }));
  return { xs, ys, valores, decimales: 2, ...datos };
}

const caudal = eje('Caudal', 'L/s');
const pendiente = eje('Pendiente', '‰');
const diametro = eje('Diámetro', 'mm');
const volumen = { titulo: 'Volumen de diseño', magnitud: 'V', unidad: 'm³', decimales: 3, valor: r => r.volumen };
const velocidad = { magnitud: 'v', unidad: 'm/s' };
const conduccion = { motor: calcularAduccion, x: 'D', y: 'Q', ejeX: diametro, ejeY: caudal, ex: .001,
  nota: 'Perfil, material y accesorios fijos. Compare el punto de diseño con las bandas contiguas.' };
const cuneta = { motor: calcularSumidero, x: 'I', ejeX: pendiente, ex: .001 };
const parametros = {
  captacion: { velocidad: { ...velocidad, motor: calcularVertiente, x: 'Dc', y: 'Qdis', ejeX: diametro, ejeY: caudal,
    titulo: 'Velocidad de salida', valor: r => r.v, limite: { valor: .6, texto: 'Máx' },
    nota: 'Aforos y accesorios fijos. Por encima de 0.60 m/s se supera el límite. Solo se admiten diámetros del catálogo de vertientes.' } },
  poblacion: { poblacion: { motor: calcularPoblacion, x: 't', y: 'i', ejeX: eje('Horizonte', 'años'), ejeY: eje('Crecimiento', '%'),
    titulo: 'Población futura', magnitud: 'Pf', unidad: 'hab', decimales: 0, valor: r => r.Pf,
    nota: 'Población inicial y método fijos. Cada curva reúne proyecciones con la misma población final.' } },
  aduccion: {
    presion: { ...conduccion, titulo: 'Presión dinámica de llegada', magnitud: 'P', unidad: 'm.c.a.', decimales: 1,
      valor: r => r.puntos.at(-1).pDin },
    velocidad: { ...conduccion, ...velocidad, titulo: 'Velocidad máxima', valor: r => Math.max(...r.tramos.map(t => t.v)) },
  },
  tanque: { volumen: { ...volumen, motor: calcularTanque, x: 'Qmaxd', y: 'C', ejeX: eje('Caudal máximo diario', 'L/s'),
    ejeY: eje('Regulación', '%'), nota: 'Alimentación, incendio y horas de reserva fijos. Las curvas indican igual volumen total.' } },
  rompePresion: { volumen: { ...volumen, motor: calcularRompePresion, x: 'Q', y: 'tiempo', ejeX: caudal,
    ejeY: eje('Retención', 'min'), nota: 'Altura y tuberías fijas. Cada línea identifica un mismo volumen de cámara.' } },
  camarasPurga: { vaciado: { motor: calcularCamarasPurga, x: 'D', y: 'L1', ejeX: diametro, ejeY: eje('Longitud del ramal 1', 'm'),
    ex: .001, titulo: 'Tiempo de vaciado', magnitud: 't', unidad: 'min', valor: r => r.vaciado.tiempo / 60,
    limite: { valor: 30, texto: 'Máx' }, nota: 'Desniveles, descarga y espesor de pared fijos. De varía con D para conservar De − D. Con válvula automática, el tiempo baja donde su diámetro comercial aumenta. Los tiempos mayores de 30.00 min exceden el límite.' } },
  sumidero: {
    captacion: { ...cuneta, y: 'y', ejeY: eje('Tirante', 'cm'), ey: .01, titulo: 'Captación admisible',
      magnitud: 'Q', unidad: 'L/s', valor: r => 1000 * r.captacion, nota: 'Sección y rugosidad fijas. Lea el caudal captado para cada tirante.' },
    distancia: { ...cuneta, y: 'i', ejeY: eje('Intensidad', 'mm/h'), titulo: 'Distancia por captación',
      magnitud: 'L', unidad: 'm', valor: r => r.distanciaCaptacion, nota: 'Tirante y ancho tributario fijos. Lea la separación por capacidad de captación.' },
  },
};

function sensibilidad(tipo, id, d, r) {
  const { motor, x, y, ex = 1, ey = 1, valor, ...datos } = parametros[tipo][id];
  const u = (d[x] ?? r.entrada[x] ?? r.D) / ex, v = (d[y] ?? r.entrada[y]) / ey;
  let xs = rango(u), ys = rango(v);
  if (tipo === 'captacion') {
    // Seis diámetros admitidos. El comercial inferior delimita la zona sin solución.
    xs = [DIAMETROS_PVC.filter(([, mm]) => mm < DIAMETROS[0]).at(-1)[1], ...DIAMETROS];
    ys = rango(v, 0, d.QminFuente);
  }
  if (tipo === 'tanque') ys = rango(v, 15, maximoRegulacion(r.entrada.alimentacion));
  if (tipo === 'rompePresion') ys = rango(v, 5, 10);
  if (tipo === 'camarasPurga') {
    xs = rango(u, 0, undefined, 3);
    ys = rango(v, 0, undefined, 3);
  }
  return campo(xs, ys, (a, b) => {
    const entrada = { ...d, [x]: a * ex, [y]: b * ey };
    if (tipo === 'camarasPurga') entrada.De = entrada.D + (r.entrada.De - r.entrada.D);
    if (tipo === 'camarasPurga' && d.ramales) {
      const [primero, ...otros] = d.ramales;
      entrada.ramales = [primero.map(([l, z]) => [l * b / primero.at(-1)[0], z]), ...otros];
    }
    const s = motor(entrada);
    return s.ok ? valor(s) : null;
  }, { ...datos, id, escala: { x: ex, y: ey, valor: 1 }, punto: { x: u, y: v, texto: 'Diseño' } });
}

const limiteLlenado = (t, r) => r.entrada?.yDmax ?? (t.v > t.Vc ? .50 : .75);
function colector(id, r) {
  const t = r.tramos.reduce((a, b) => a.yD >= b.yD ? a : b);
  if (id === 'intensidad') {
    const { f, estacion } = r.entrada;
    const curva = intensidadIDF({ ...r.entrada, t: t.tc }).curva;
    return campo(rango(t.tc), rango(f), (duracion, retorno) =>
      intensidadIDF({ ...r.entrada, t: duracion, f: retorno }).i, {
      id, titulo: 'Intensidad IDF', magnitud: 'i', unidad: 'mm/h', ejeX: eje('Duración', 'min'), ejeY: eje('Retorno', 'años'),
      punto: { x: t.tc, y: f, texto: 'Diseño' },
      nota: 'Estación ' + (curva.nombre ?? estacion) + ' y factor climático fijos. Diseño del tramo ' + t.id + '. ' + (curva.rango ?? ''),
    });
  }
  const limite = limiteLlenado(t, r);
  return campo(rango(t.S * 1000), rango(t.Q), (s, q) => manning({ D: t.D, n: t.n, S: s * .001, Q: q * .001 }).yD, {
    id, tramo: t.id, titulo: 'Llenado del tramo ' + t.id, magnitud: 'y/D', unidad: '–', decimales: 3,
    ejeX: pendiente, ejeY: caudal, escala: { x: .001, y: 1, valor: 1 }, punto: { x: t.S * 1000, y: t.Q, texto: 'Diseño' },
    limite: { valor: limite, texto: 'Máx' }, nota: 'Manning con Ø ' + (1000 * t.D).toFixed(2) + ' mm y rugosidad fija. Por encima de ' +
      numeroVisible(limite) + ' se supera el llenado admisible del diseño.',
  });
}

// Al insertar de izquierda a derecha, el nuevo punto queda fuera del casco.
// Cada arista visible genera un triángulo y deja de pertenecer al borde.
const area = (a, b, p) => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
function triangular(nudos) {
  const orden = [...nudos].sort((a, b) => a.x - b.x || a.y - b.y);
  const triangulos = [];
  for (const sentido of [1, -1]) {
    const borde = [];
    for (const p of orden) {
      while (borde.length > 1 && sentido * area(borde.at(-2), borde.at(-1), p) > 0) {
        const b = borde.pop();
        triangulos.push([borde.at(-1), b, p]);
      }
      borde.push(p);
    }
  }
  return triangulos;
}

function red(id, r) {
  const puntos = r.nudos.filter(n => !n.reservorio);
  const x0 = Math.min(...puntos.map(n => n.x)), y0 = Math.min(...puntos.map(n => n.y));
  const nudos = puntos.map(n => ({ ...n, x: n.x - x0, y: n.y - y0 }));
  const triangulos = triangular(nudos);
  if (!triangulos.length) return null;
  const posiciones = new Map(nudos.map(n => [n.id, [n.x, n.y]]));
  const contorno = r.tramos.map(t => [posiciones.get(t.a), posiciones.get(t.b)]).filter(par => par.every(Boolean));
  const radio = Math.max(...nudos.map(n => Math.max(n.x, n.y))) / 80;
  for (const [x, y] of posiciones.values()) {
    contorno.push([[x - radio, y], [x, y + radio], [x + radio, y], [x, y - radio], [x - radio, y]]);
  }
  const critica = nudos.reduce((a, b) => id === 'estatica' ?
    (a.estatica > b.estatica ? a : b) : (a.presion < b.presion ? a : b));
  const datos = {
    presion: ['Presión dinámica', 'P', { valor: r.presionMin, texto: 'Mín' }],
    estatica: ['Presión estática', 'Pe', { valor: 70, texto: 'Máx' }],
    piezo: ['Cota piezométrica', 'H'],
  };
  const [titulo, magnitud, limite] = datos[id];
  // Una celda sin extrapolar alrededor del casco deja visibles los nudos extremos.
  const malla = k => {
    const fin = Math.max(...nudos.map(n => n[k]));
    const eje = serie(0, fin, 18);
    // Incluir el nudo crítico exactamente incluso si cae sobre una arista oblicua.
    if (!eje.includes(critica[k])) eje[Math.max(1, Math.min(17, Math.round(18 * critica[k] / fin)))] = critica[k];
    return [-fin / 18, ...eje, fin + fin / 18];
  };
  return campo(malla('x'), malla('y'), (x, y) => {
    for (const [a, b, c] of triangulos) {
      const total = area(a, b, c), u = area(b, c, { x, y }) / total, v = area(c, a, { x, y }) / total;
      if (u >= -1e-12 && v >= -1e-12 && u + v <= 1 + 1e-12)
        return u * a[id] + v * b[id] + (1 - u - v) * c[id];
    }
    return null;
  }, { id, titulo, magnitud, limite, origen: [x0, y0], igual: true, nudos, contorno,
    ejeX: eje('Este local', 'm'), ejeY: eje('Norte local', 'm'), unidad: limite ? 'm.c.a.' : 'm', decimales: limite ? 1 : 2,
    punto: { x: critica.x, y: critica.y, texto: critica.id },
    nota: 'Red y demandas fijas. Interpolación lineal por triángulos sin reservorio. Origen (' + x0.toFixed(2) + ', ' +
      y0.toFixed(2) + ') m. ' + (limite ? limite.texto + '. ' + limite.valor.toFixed(1) + ' m.c.a.' : 'Las curvas unen cotas iguales.') +
      ' Nudos · ' + nudos.map(n => n.id + ' ' + n[id].toFixed(limite ? 1 : 2)).join(' · '),
  });
}

function idsMapas(tipo, r) {
  if (tipo === 'bombeo') return ['Hb'];
  if (tipo === 'red') return ['presion', 'estatica', 'piezo'];
  if (tipo === 'pluvial') return ['intensidad', 'llenado'];
  if (tipo === 'sanitario') return ['llenado'];
  if (tipo === 'poblacion' && r && !Number.isFinite(r.entrada?.i)) return [];
  if (tipo === 'captacion' && r && !r.entrada?.Dc) return [];
  if (tipo === 'camarasPurga' && r && !r.vaciado) return [];
  return Object.keys(parametros[tipo] ?? {});
}

function mapasAgua(tipo, caso, id) {
  if (!caso?.ok || !caso.entrada || !caso.resultado) return [];
  const r = caso.resultado;
  return idsMapas(tipo, r).filter(k => !id || id === k).map(k => {
    if (tipo === 'bombeo') {
      const x = r.entrada.D * 1000;
      return campo(rango(x), rango(r.Qb), (mm, Q) => hidraulica(r, Q, mm / 1000).Hb, {
        id: k, titulo: 'Altura de bombeo', magnitud: 'Hb', unidad: 'm', ejeX: diametro, ejeY: eje('Caudal Qb', 'L/s'),
        punto: { x, y: r.Qb, texto: 'Diseño' }, escala: { x: .001, y: 1, valor: 1 },
        nota: 'Con cotas, succión, material y accesorios fijos, cada curva une combinaciones de D y Qb de igual altura total.',
      });
    }
    if (tipo === 'red') return red(k, r);
    if (tipo === 'sanitario' || tipo === 'pluvial') return colector(k, r);
    return sensibilidad(tipo, k, caso.entrada, r);
  }).filter(Boolean);
}

function casoAgua(r) {
  const entrada = { ...r.entrada };
  if (r.vaciado) entrada.L1 = entrada.ramales[0].at(-1)[0];
  return { ok: r.ok, errores: r.errores, entrada, resultado: r };
}

// Conservar la malla cruda para cálculo. La memoria presenta habitantes enteros por exceso.
function dibujarMapa(m) {
  if (m.id !== 'poblacion') return mapaIsovalores(m);
  return mapaIsovalores({ ...m, valores: m.valores.map(fila =>
    fila.map(v => v == null ? null : Number(habitantes(v)))) });
}

module.exports = { dibujarMapa, casoAgua, mapasAgua, idsMapas, limiteLlenado, rango };
