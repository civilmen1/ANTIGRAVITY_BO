const { num: numeroVisible } = require('./numero');
const { calcularCanal } = require('../calc/canal');
const { metodoDirecto, metodoTramosFijos } = require('../calc/remanso');
const { calcularInfiltracion } = require('../calc/infiltracion');
const { calcularToma } = require('../calc/tomas');
const { calcularRapida, calcularEscalonada, calcularCaidaVertical } = require('../calc/rapidas');
const { calcularResalto } = require('../calc/resalto');
const { calcularAforo } = require('../calc/aforos');
const { GARGANTAS, entradaAforo } = require('../ui/herramientas');
const { calcularTransicion } = require('../calc/transiciones');
const { calcularDesarenador } = require('../calc/desarenador');
const { calcularPuenteCanal } = require('../calc/puenteCanal');
const { calcularSifon } = require('../calc/sifon');
const { calcularAlcantarilla } = require('../calc/alcantarilla');
const { calcularTomaCanal } = require('../calc/tomaCanal');

const eje = (clave, nombre, unidad = 'm', decimales = 2, escala = 1) => ({ clave, nombre, unidad, decimales, escala });
const caudal = (clave = 'Q') => eje(clave, 'Caudal', 'm³/s', 3);
const pendiente = clave => eje(clave, 'Pendiente', '‰', 2, .001);
const ancho = eje('b', 'Ancho');
const longitud = eje('L', 'Longitud');
const salida = (etiqueta, titulo, magnitud, valor, unidad = 'm', limite, decimales = unidad === 'm³/s' ? 4 : 2) =>
  ({ etiqueta, titulo, magnitud, valor, unidad, decimales, limite });
const conjugado = salida('Conjugado', 'Tirante conjugado', 'y₂', r => r.y2);
const obras = {
  canal: [calcularCanal, pendiente('S'), caudal(), {
    velocidad: salida('Velocidad', 'Velocidad media', 'V', r => r.V, 'm/s',
      (d, r) => [r.revestimiento.vMax, 'Velocidad máxima del revestimiento']),
    tirante: salida('Tirante', 'Tirante normal', 'y', r => r.y),
  }],
  remanso: [metodoDirecto, pendiente('S0'), caudal(), {
    longitud: salida('Longitud', 'Longitud del perfil', 'L', r => Math.abs(r.L)),
  }],
  // Con tramos fijos la longitud es un dato: lo que varía es el tirante al final del perfil.
  'remanso-tramos': [metodoTramosFijos, pendiente('S0'), caudal(), {
    tirante: salida('Tirante final', 'Tirante al final del perfil', 'y', r => (r.filas.length > r.entrada.tramos ? r.filas.at(-1).y : null), 'm', undefined, 3),
  }],
  infiltracion: [calcularInfiltracion, eje('L', 'Longitud', 'km'), caudal('Q0'), {
    perdida: salida('Pérdida', 'Pérdida por infiltración', 'Pérdida', r => 100 * (1 - r.eficiencia), '%'),
  }],
  tomas: [calcularToma, eje('H', 'Carga'), caudal(), { ancho: salida('Ancho', 'Ancho de toma', 'b', r => r.b) }],
  'tomas-tirolesa': [calcularToma, ancho, longitud, {
    captado: salida('Captado', 'Caudal captado', 'Qcap', r => r.Qcap, 'm³/s', d => [d.Qdis, 'Caudal mínimo solicitado']),
  }],
  'tomas-galeria': [calcularToma, eje('Lgaleria', 'Longitud'), eje('H', 'Altura H'), {
    captado: salida('Captado', 'Caudal captado', 'Q', r => r.Q, 'm³/s'),
  }],
  rapidas: [calcularRapida, ancho, caudal(), { conjugado }],
  'rapidas-escalonada': [calcularEscalonada, ancho, caudal(), {
    energia: salida('Energía', 'Energía residual', 'Hres', r => r.Hres),
  }],
  'rapidas-caida': [calcularCaidaVertical, eje('dz', 'Caída'), caudal(), {
    longitud: salida('Longitud', 'Longitud total', 'Lt', r => r.Lt),
  }],
  resalto: [calcularResalto, caudal(), eje('y1', 'Tirante inicial'), {
    energia: salida('Energía', 'Energía disipada', 'ΔE', r => r.dE), conjugado,
  }],
  transiciones: [calcularTransicion, eje('bf', 'Ancho bf'), caudal(), {
    tirante: salida('Tirante', 'Tirante en el conducto', 'yf', r => r.yf),
  }],
  desarenador: [calcularDesarenador, eje('d', 'Diámetro', 'mm'), eje('h', 'Profundidad'), {
    longitud: salida('Longitud', 'Longitud de cámara', 'L', r => r.L),
  }],
  puenteCanal: [calcularPuenteCanal, ancho, caudal(), {
    remanso: salida('Remanso', 'Remanso de entrada', 'Δy', r => r.remanso, 'm', undefined, 3),
  }],
  sifon: [calcularSifon, eje('D', 'Diámetro', 'm', 3), caudal(), {
    perdidas: salida('Pérdidas', 'Pérdidas totales', 'hT', r => r.hT, 'm', (d, r) => [r.deltaZ, 'Desnivel disponible']),
  }],
  alcantarilla: [calcularAlcantarilla, eje('anchoCamino', 'Ancho del camino'), caudal(), {
    desnivel: salida('Desnivel', 'Desnivel requerido', 'ΔZ', r => r.deltaZ, 'm', undefined, 3),
  }],
  tomaCanal: [calcularTomaCanal, longitud, caudal('lateral.Q'), {
    carga: salida('Carga', 'Carga requerida', 'Δh', r => r.dh, 'm', undefined, 3),
  }],
};

function tipoObra(obra, r) {
  if (obra === 'remanso' && r.entrada.dx != null) return 'remanso-tramos';
  if ((obra === 'tomas' && r.tipo !== 'lateral') || (obra === 'rapidas' && r.tipo !== 'rapida')) return obra + '-' + r.tipo;
  return obra;
}

function ejesAforo(d) {
  switch (d.tipo) {
    case 'orificio': return [d.diametro ? eje('diametro', 'Diámetro') : eje('ancho', 'Ancho'), eje('h', 'Carga')];
    case 'compuerta': return [eje('a', 'Abertura'), eje('y1', 'Tirante inicial')];
    case 'parshall': return [eje('W', 'Garganta', 'm', 4), eje('Ha', 'Carga Ha')];
    case 'lateral':
    case 'lateralVillon': return [longitud, d.y0 != null ? eje('y0', 'Tirante y₀') : eje('y1', 'Tirante y₁')];
    case 'crestaAncha': return [ancho, eje('h', 'Carga')];
    // Thomson tiene ángulo fijo. Se refiere el nivel a la cota de diseño del vértice.
    case 'thomson': return [eje('vertice', 'Cota del vértice'), eje('h', 'Nivel de agua')];
    default: return [longitud, eje('h', 'Carga')];
  }
}

function configuracion(tipo, d) {
  if (tipo === 'tomas-galeria' && d.H == null) {
    const [motor, largo, , mapas] = obras[tipo];
    const altura = d.caso === 'lecho' ? eje('z', 'Profundidad z') : eje('s', 'Abatimiento');
    return [motor, largo, altura, mapas];
  }
  return tipo === 'caudales' ? [calcularAforo, ...ejesAforo(d), {
    caudal: salida('Caudal', 'Caudal de aforo', 'Q', r => r.Q, 'm³/s'),
  }] : obras[tipo];
}

function casoCanal(obra, r) {
  const entrada = { ...r.entrada };
  if (['caudales', 'tomas'].includes(obra)) entrada.tipo = r.tipo;
  if (obra === 'resalto' && entrada.y1 == null) {
    delete entrada.y2;
    entrada.y1 = r.y1;
  }
  return { ok: r.ok, errores: r.errores, entrada, resultado: r };
}

function rango(x, amplitud = .3) {
  return Array.from({ length: 13 }, (_, i) => x + (Math.abs(x) || 1) * amplitud * (i - 6) / 6);
}

function mapasCanal(tipo, caso, solo) {
  if (!caso?.ok || !caso.entrada || !caso.resultado) return [];
  // La ventana de velocidad se amplía hasta el límite. El tirante conserva su escala local.
  if (tipo === 'canal' && !solo) return Object.keys(obras.canal[3]).flatMap(id => mapasCanal(tipo, caso, id));
  const { entrada: d, resultado: r } = caso;
  const config = configuracion(tipo, d);
  if (!config) return [];
  const [motor, ejeX, ejeY, salidas] = config;
  const x = (tipo === 'puenteCanal' ? r.b : tipo === 'sifon' ? r.D :
    ejeX.clave === 'vertice' ? 0 : d[ejeX.clave]) / ejeX.escala;
  const y = (tipo === 'tomaCanal' ? d.lateral.Q : d[ejeY.clave]) / ejeY.escala;
  if (![x, y].every(Number.isFinite)) return [];
  const xs = ejeX.clave === 'W' ? GARGANTAS.map(W => entradaAforo({ tipo: 'parshall', modo: 'Q', W }).W)
    : rango(x, ejeX.clave === 'vertice' ? .3 * y : .3);
  const ys = rango(y);
  const ids = Object.keys(salidas).filter(id => !solo || solo === id);
  if (!ids.length) return [];
  // Ampliar hacia la velocidad límite solo si el motor admite esas pendientes.
  if (tipo === 'canal' && solo === 'velocidad' && Number.isFinite(r.revestimiento?.vMax)) {
    const aumentar = r.V < r.revestimiento.vMax;
    while (xs.length < 21) {
      const extremo = aumentar ? xs.at(-1) : xs[0];
      const s = motor({ ...d, S: extremo * ejeX.escala });
      if (!s.ok || (s.V < r.revestimiento.vMax) !== aumentar) break;
      const siguiente = extremo * (aumentar ? 1.55 : 1 / 1.55);
      if (!motor({ ...d, S: siguiente * ejeX.escala }).ok) break;
      if (aumentar) xs.push(siguiente);
      else xs.unshift(siguiente);
    }
  }
  // Conservar únicamente las magnitudes solicitadas, no los perfiles de toda la malla.
  const matrices = Object.fromEntries(ids.map(id => [id, ys.map(() => [])]));
  ys.forEach((v, j) => xs.forEach(u => {
    const datos = { ...d, [ejeX.clave]: u * ejeX.escala };
    if (tipo === 'tomaCanal') datos.lateral = { ...d.lateral, Q: v };
    else datos[ejeY.clave] = ejeX.clave === 'vertice' ? v - u : v * ejeY.escala;
    let s;
    try {
      s = motor(datos);
    } catch (error) {
      if (!tipo.startsWith('remanso') || !(error instanceof RangeError)) throw error;
    }
    for (const id of ids) {
      const valor = s && s.ok !== false ? salidas[id].valor(s) : null;
      matrices[id][j].push(Number.isFinite(valor) ? valor : null);
    }
  }));
  return ids.map(id => {
    const { valor, limite, ...info } = salidas[id];
    const [tope, texto] = limite?.(d, r) ?? [];
    const valores = matrices[id];
    const particular = ejeX.clave === 'W' ? 'Solo son comerciales las gargantas tabuladas. ' :
      ejeX.clave === 'vertice' ? 'La carga es el nivel menos la cota del vértice, con origen en el vértice de diseño. ' : '';
    const nota = particular + 'Solo varían ' + ejeX.nombre.toLowerCase() + ' y ' + ejeY.nombre.toLowerCase() +
      '. Los demás datos de entrada quedan fijos. ' + (Number.isFinite(tope)
        ? texto + ' · ' + numeroVisible(tope, info.decimales) + ' ' + info.unidad + '. La línea gruesa marca ese límite si se alcanza.'
        : 'Cada línea une puntos de igual ' + info.titulo.toLowerCase() + '.');
    return { id, ...info, xs, ys, valores, ejeX, ejeY, nota, punto: { x, y, texto: 'Diseño' },
      escala: { x: ejeX.escala, y: ejeY.escala, valor: 1 },
      limite: Number.isFinite(tope) ? { valor: tope, texto: 'Límite' } : undefined };
  });
}

function pestanasMapas(tipo, entrada) {
  return Object.entries(configuracion(tipo, entrada)?.[3] ?? {}).map(([id, { etiqueta }]) => ({ id, etiqueta }));
}

module.exports = { mapasCanal, tipoObra, casoCanal, pestanasMapas, ejesAforo };
