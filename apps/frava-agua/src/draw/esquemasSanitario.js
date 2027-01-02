const { texto: textoSvg } = require('./graficosPoblacion');
const { formatoBO: fmt } = require('./perfilAduccion');
const { ROTULO } = require('../calc/sanitario');

const AGUA = '#0B6AA8';
const FONDO = '#243D4C';
const TERRENO = '#835B35';
const CAIDA = '#A43826';

const texto = (x, y, valor, ancla = 'start', altura = 13) =>
  textoSvg(x, y, valor, { ancla, color: FONDO, tamano: altura });
const linea = (puntos, color = FONDO) =>
  `<polyline points="${puntos.map((p) => p.join(',')).join(' ')}" fill="none" stroke="${color}" stroke-width="1.4"/>`;
const svg = (cuerpo, alto = 250) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 ${alto}">
  ${texto(240, 16, ROTULO, 'middle', 10)}${cuerpo}</svg>`;

// Los valores completos permanecen en los cuadros de tramos. En redes densas
// se da prioridad a los identificadores de cámara sobre las cotas de tubería.
function rotulador() {
  const ocupadas = [];
  return (x, y, valor, ancla) => {
    const ancho = String(valor).length * 7.2;
    const izq = x - (ancla === 'middle' ? ancho / 2 : ancla === 'end' ? ancho : 0);
    const der = izq + ancho;
    if (izq < 2 || der > 478 || ocupadas.some(c => Math.abs(y - c.y) < 15 && izq < c.der + 2 && der > c.izq - 2)) return '';
    ocupadas.push({ y, izq, der });
    return texto(x, y, valor, ancla);
  };
}

function vistaPlantaSanitario(r) {
  const rotular = rotulador();
  if (!r.camaras.length) return '';
  const xs = r.camaras.map((c) => c.x), ys = r.camaras.map((c) => c.y);
  const x0 = Math.min(...xs), y0 = Math.min(...ys);
  const k = Math.min(370 / Math.max(1, Math.max(...xs) - x0), 146 / Math.max(1, Math.max(...ys) - y0));
  // La altura del cuadro sigue al trazado: un colector recto no deja media figura vacía.
  const base = 60 + (Math.max(...ys) - y0) * k;
  const puntos = new Map(r.camaras.map((c) => [c.id, [55 + (c.x - x0) * k, base - (c.y - y0) * k]]));
  const camaras = r.camaras.map((c) => {
    const [x, y] = puntos.get(c.id);
    return `<circle cx="${x}" cy="${y}" r="3.5" fill="${c.caida ? CAIDA : FONDO}"/>` +
      rotular(x, y - 8, c.id, 'middle') + (c.caida ? rotular(x, y + 34, c.tipoCaida, 'middle') : '');
  });
  const tramos = r.tramos.map((t) => {
    const a = puntos.get(t.a), b = puntos.get(t.b);
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const ux = d ? (b[0] - a[0]) / d : 0, uy = d ? (b[1] - a[1]) / d : 0;
    const x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2;
    return linea([a, b], AGUA) + linea([[x - 7 * ux - 3 * uy, y - 7 * uy + 3 * ux],
      [x, y], [x - 7 * ux + 3 * uy, y - 7 * uy - 3 * ux]], AGUA) +
      rotular(x - uy * 8, y + ux * 19, `Ø ${fmt(t.D * 1000, 0)} mm · ${fmt(t.S * 1000)} ‰ · ${fmt(t.L, 1)} m`,
        Math.abs(uy) > Math.abs(ux) ? (uy > 0 ? 'end' : 'start') : 'middle');
  });
  return svg(tramos.join('') + camaras.join(''), base + 45);
}

// Los tramos del cálculo llegan en orden topológico.
function colectorPrincipal(tramos) {
  const llegadas = new Map();
  let ultimo;
  for (const t of tramos) {
    const previo = llegadas.get(t.a);
    const camino = { t, previo, longitud: t.L + (previo?.longitud ?? 0) };
    if (camino.longitud > (llegadas.get(t.b)?.longitud ?? 0)) llegadas.set(t.b, camino);
    if (camino.longitud > (ultimo?.longitud ?? 0)) ultimo = camino;
  }
  const camino = [];
  for (let p = ultimo; p; p = p.previo) camino.push(p.t);
  return camino.reverse();
}

function vistaPerfilSanitario(r) {
  const rotular = rotulador();
  const camino = colectorPrincipal(r.tramos);
  if (!camino.length || !r.camaras.length) return '';
  const camaras = new Map(r.camaras.map((c) => [c.id, c]));
  const nodos = [camaras.get(camino[0].a), ...camino.map((t) => camaras.get(t.b))];
  const max = Math.max(...nodos.map((c) => c.terreno));
  const min = Math.min(...nodos.map((c) => c.fondo));
  const y = (z) => 60 + 144 * (max - z) / (max - min);
  const k = 392 / camino.reduce((sum, t) => sum + t.L, 0);
  let x = 44;
  const partes = [texto(44, 34, 'Terreno', 'start'), linea([[12, 31], [38, 31]], TERRENO),
    texto(140, 34, 'Clave', 'start'), linea([[108, 31], [134, 31]], AGUA),
    texto(236, 34, 'Fondo', 'start'), linea([[204, 31], [230, 31]]),
    texto(332, 34, 'Caída', 'start'), linea([[300, 31], [326, 31]], CAIDA)];
  for (const t of camino) {
    const a = camaras.get(t.a), b = camaras.get(t.b), fin = x + t.L * k;
    partes.push(linea([[x, y(a.terreno)], [fin, y(b.terreno)]], TERRENO),
      linea([[x, y(t.fondoA + t.D)], [fin, y(t.fondoB + t.D)]], AGUA),
      linea([[x, y(t.fondoA)], [fin, y(t.fondoB)]]),
      linea([[x, y(a.terreno)], [x, y(a.fondo)]]), rotular(x, y(a.terreno) - 5, a.id, 'middle'));
    const caida = b.caidas.find((c) => c.tramo === t.id);
    if (caida?.caida) {
      partes.push(linea([[fin, y(t.fondoB)], [fin, y(t.fondoB - caida.caida)]], CAIDA),
        rotular(fin, y(b.fondo) + 13, `${fmt(caida.caida)} m · ${caida.tipoCaida}`, 'end'));
    }
    x = fin;
  }
  const salida = nodos.at(-1);
  partes.push(linea([[x, y(salida.terreno)], [x, y(salida.fondo)]]), rotular(x, y(salida.terreno) - 5, salida.id, 'middle'));
  return svg(partes.join(''));
}

function vistaSeccionSanitario(t) {
  if (!t) return '';
  const x = 240, y = 131, radio = 61, fondo = y + radio;
  const nivel = fondo - 2 * radio * t.yD;
  const semiancho = Math.sqrt(Math.max(0, radio ** 2 - (nivel - y) ** 2));
  return svg(texto(x, 45, `Tramo ${t.id} · Ø ${fmt(t.D * 1000, 0)} mm`, 'middle', 12) +
    `<circle cx="${x}" cy="${y}" r="${radio}" fill="none" stroke="${FONDO}" stroke-width="2"/>
    <path d="M ${x - semiancho} ${nivel} H ${x + semiancho}
       A ${radio} ${radio} 0 ${t.yD > 0.5 ? 1 : 0} 1 ${x - semiancho} ${nivel} Z" fill="#9EDAF5" stroke="${AGUA}"/>` +
    texto(x, 221, `y/D = ${fmt(t.yD, 3)} · τ = ${fmt(t.tau, 3)} Pa`, 'middle', 12));
}

module.exports = { vistaPlantaSanitario, vistaPerfilSanitario, vistaSeccionSanitario, colectorPrincipal };
