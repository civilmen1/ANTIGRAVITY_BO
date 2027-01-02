const { motores } = require('../ui/datos');

const eje = (nombre, unidad, decimales = 2) => ({ nombre, unidad, decimales });
const k = eje('k', 'MN/m³'), h = eje('h', 'mm'), transito = eje('W18', 'millones');
const ejes = {
  transito: ['anios', 'crecimiento', eje('Periodo', 'años', 0), eje('Crecimiento', '%'), 1, .01, 1e6],
  flexible: ['W18', 'Mr', transito, eje('Mr', 'MPa'), 1e6],
  rigido: ['W18', 'Sc', transito, eje('Sc', 'MPa'), 1e6],
  pca: ['k', 'h', k, h],
  piso: ['k', 'h', k, h],
  losa: ['k', 'h', k, h, 1, .001],
  juntas: ['L', 'dT', eje('L', 'm'), eje('ΔT', '°C')],
  pasadores: ['k', 'P', k, eje('P', 'kN', 1)],
  amarre: ['W', 'h', eje('W', 'm'), h, 1, .001],
};

const mapas = {
  mecanicista: { danoMaximo: ['Daño máximo'], bulbo: ['Bulbo σz'] },
  transito: { ejes: ['W18', 'Ejes equivalentes acumulados', 'millones', r => r.W18,
    'Flota y distribución fijas. Las bandas indican el tránsito acumulado en el carril.'] },
  flexible: { numeroEstructural: ['SN', 'Número estructural requerido', '–', r => r.SN3,
    'Confiabilidad y serviciabilidad fijas. Por encima del límite se supera el SN aportado.', r => r.SNtotal] },
  rigido: { espesor: ['D', 'Espesor requerido', 'cm', r => r.Dreq,
    'Apoyo y transferencia fijos. El límite corresponde al espesor adoptado.', r => r.D] },
  pca: { consumo: ['Consumo', 'Mayor daño por fatiga o erosión', '%', r => Math.max(r.fatiga, r.erosion),
    'Espectro y materiales fijos. Un consumo superior al 100.00 % excede el límite.', () => 100] },
  losa: {
    esfuerzo: ['Esfuerzo', 'Esfuerzo máximo de la losa', 'MPa',
      r => Math.max(r.borde.sigma, r.esquina.sigma, r.interior.sigma) / 1000,
      'Carga y contacto fijos. Se muestra el mayor esfuerzo entre borde, esquina e interior.'],
    deflexion: ['Flecha', 'Deflexión de esquina', 'mm', r => r.esquina.delta,
      'Carga y contacto fijos. Las bandas más oscuras indican mayor deflexión.'],
  },
  juntas: { abertura: ['Abertura', 'Abertura de la junta', 'mm', r => r.abertura,
    'Base y retracción fijas. Compare la abertura con 1.00 mm para revisar la trabazón.', () => 1] },
  pasadores: { aplastamiento: ['Apoyo', 'Esfuerzo portante del pasador', 'MPa', r => r.esfuerzo,
    'Diámetro y separación fijos. El límite indica el esfuerzo admisible.', r => r.admisible] },
  amarre: { acero: ['Acero', 'Acero requerido por metro de junta', 'mm²/m', r => r.Ar,
    'Fricción y fluencia fijas. Lea el área necesaria por metro de junta.'] },
  piso: { uso: ['Uso', 'Uso máximo del piso', '–', r => r.relacionMaxima,
    'Cargas y materiales fijos. Un uso mayor que 1.00 excede la capacidad.', () => 1] },
};

function intervalo(x, a = x - Math.abs(x) * .3, b = x + Math.abs(x) * .3) {
  if (a === b) b = a + 5;
  const n = a === x || b === x ? 12 : 6;
  const mitad = (u, v) => Array.from({ length: n }, (_, i) => u + (v - u) * i / n);
  return [...(a < x ? mitad(a, x) : []), ...(x < b ? mitad(x, b) : []), b];
}

function mapasPavimento(tipo, caso, id) {
  if (!caso?.ok || !caso.entrada || !caso.resultado || !mapas[tipo]) return [];
  const { entrada, resultado: r } = caso;
  if (tipo === 'mecanicista') return mapasMecanicista(entrada, r, id);
  const [cx, cy, ejeX, ejeY, ex = 1, ey = 1, ev = 1] = ejes[tipo];
  const espesor = tipo === 'pca' || tipo === 'piso';
  const d = espesor ? { ...entrada, modo: 'verificar', h: r.h } : entrada;
  // La malla varía W18 y el módulo de diseño independientemente del aforo.
  const variante = tipo === 'flexible' ? { ...d, transito: undefined, estaciones: undefined, CBR: undefined }
    : tipo === 'rigido' ? { ...d, transito: undefined, MR: undefined } : d;
  const x = d[cx] / ex, y = (d[cy] ?? r[cy] ?? 0) / ey;
  let xs = intervalo(x), ys = intervalo(y);
  if (tipo === 'transito') {
    const paso = Math.max(1, Math.round(x * .05));
    const inicio = Math.max(1, x - 6 * paso);
    xs = Array.from({ length: 13 }, (_, i) => inicio + i * paso);
    if (!xs.includes(x)) xs = xs.concat(x).sort((a, b) => a - b);
    if (!y) ys = intervalo(y, -3, 3);
  }
  if (tipo === 'flexible') ys = intervalo(y, .35 * y, 1.3 * y);
  if (tipo === 'pasadores' && r.esfuerzo > 0)
    ys = intervalo(y, Math.min(.7, .9 * r.admisible / r.esfuerzo) * y, Math.max(1.3, 1.1 * r.admisible / r.esfuerzo) * y);
  if (espesor) {
    const pca = tipo === 'pca';
    const centro = r.h ?? r.curva.filter(p => pca || p.relacion != null).at(-1)?.h ?? r.curva.at(-1).h;
    const cruce = r.curva.find(p => p.cumple)?.h ?? centro;
    ys = pca ? intervalo(centro, Math.max(101.6, Math.min(centro, cruce) - 15), Math.min(355.6, Math.max(centro, cruce) + 20))
      : intervalo(centro, Math.max(150, centro * .7), Math.min(400, Math.max(centro * 1.3, cruce + 10)));
  }
  const seleccion = Object.entries(mapas[tipo]).filter(([clave]) => !id || clave === id);
  // Guardar únicamente las magnitudes, sin retener las curvas de cada cálculo.
  const malla = ys.map(b => xs.map(a => {
    const s = motores[tipo]({ ...variante, [cx]: a * ex, [cy]: b * ey });
    return seleccion.map(([, datos]) => {
      const v = s.ok ? datos[3](s.resultado) / ev : null;
      return Number.isFinite(v) ? v : null;
    });
  }));
  return seleccion.map(([clave, datos], i) => {
    const [magnitud, titulo, unidad, , nota, limite] = datos;
    const valores = malla.map(fila => fila.map(celda => celda[i]));
    return { id: clave, titulo, magnitud, unidad, ejeX, ejeY, xs, ys, valores, decimales: 2,
      niveles: tipo === 'pca' ? [25, 50, 75, 100, 150, 200] : undefined,
      escala: { x: ex, y: ey, valor: ev }, limite: limite && { valor: limite(r), texto: 'Límite' },
      punto: espesor && r.h == null ? undefined : { x, y, texto: 'Diseño' }, nota };
  });
}

module.exports = { mapasPavimento, mapas, intervalo };

function mapasMecanicista(d, r, id) {
  const { modelo } = require('../calc/mecanicista');
  const { respuestasMulticapa } = require('../calc/multicapa');
  const mapas = [];
  if (!id || id === 'danoMaximo') {
    const x = d.carpeta.h, y = d.subrasante.E;
    const xs = intervalo(x, .7 * x, Math.max(40, 1.3 * x)), ys = intervalo(y);
    const valores = ys.map(E => xs.map(h => {
      const s = motores.mecanicista({ ...d, carpeta: { ...d.carpeta, h }, subrasante: { ...d.subrasante, E } }).resultado;
      return s ? Math.max(s.carpeta.dano, s.base?.dano ?? 0, s.subrasante.dano) : null;
    }));
    mapas.push({ id: 'danoMaximo', titulo: 'Mayor daño de diseño', magnitud: 'Daño', unidad: '–', decimales: 2,
      ejeX: eje('Carpeta', 'cm'), ejeY: eje('E de subrasante', 'MPa'), xs, ys, valores,
      punto: { x, y, texto: 'Diseño' }, limite: { valor: 1, texto: 'Límite' },
      nota: 'Con la misma carga, tránsito y base, los daños superiores a 1.00 no cumplen.' });
  }
  if (!id || id === 'bulbo') {
    const m = modelo(d), mitad = m.D / 2;
    const limites = m.caras.filter(f => f.cara === 'superior').map(f => f.z);
    const H = limites.at(-1);
    const xs = Array.from({ length: 33 }, (_, i) => (i - 16) * mitad / 8);
    const ys = limites.flatMap((z, i) => Array.from({ length: 5 }, (_, j) =>
      z + ((limites[i + 1] ?? H * 1.6) - z) * j / 5)).concat(H * 1.6);
    const valores = ys.map(z => {
      const capa = limites.findLastIndex(t => t <= z);
      // Simetría respecto a C. Las dos ruedas comparten los mismos radios.
      const s = respuestasMulticapa(m.capas, m, Array.from({ length: 25 }, (_, i) => ({ z, capa, r: i * mitad / 8 })));
      return xs.map((_, i) => {
        const sz = s[Math.abs(i - 8)].sz + s[Math.abs(i - 24)].sz;
        return Math.abs(sz) < .005 ? 0 : sz; // Residuo de la integración; se vería como 0.00 negativo.
      });
    });
    const punto = r.interfaces.at(-1).puntoSz;
    mapas.push({ id: 'bulbo', titulo: 'Bulbo de presión vertical', magnitud: 'σz', unidad: 'kPa', decimales: 2,
      ejeX: eje('Distancia a C', 'm'), ejeY: eje('Profundidad', 'm'), ejeYAbajo: true, xs, ys, valores,
      contorno: limites.slice(1).map(z => [[xs[0], z], [xs.at(-1), z]]),
      punto: { x: punto === 'C' ? 0 : mitad, y: H, texto: punto },
      nota: 'Corte por la rueda doble de diseño. Las líneas horizontales separan '+m.caras.filter(f => f.cara === 'superior').map(f => f.nombre).join(', ') + '.' });
  }
  return mapas;
}
