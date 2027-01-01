const { numero, filasTexto } = require('../../../frava-agua/src/calc/tablaPuntos');
const { nombreColumna, completarLosa, calcularLosaCimentacion } = require('../calc/losaCimentacion');

const baseLosa = {
  sx: [5, 5],
  sy: [4.5, 4.5],
  vx: 0.8,
  vy: 0.8,
  h: 0.55,
  cx: 0.4,
  cy: 0.4,
  k: 20000,
  qadm: 120,
  sobrecarga: 5,
  Df: 1,
  PD: [
    [300, 450, 300],
    [450, 700, 450],
    [300, 450, 300],
  ],
  PL: [
    [100, 160, 100],
    [160, 250, 160],
    [100, 160, 100],
  ],
  fc: 21,
  fy: 420,
  recubrimiento: 75,
  recubrimientoSuperior: 50,
  diametro: 16,
  diametroSuperior: 16,
  diametroPasador: 16,
  largoBarra: 12,
  malla: 0.5,
};

function calcularEntradaLosa(datos) {
  const convertir = (v) => (Array.isArray(v) ? v.map(convertir) : numero(v));
  const entrada = Object.fromEntries(Object.entries(completarLosa(datos)).map(([k, v]) => [k, convertir(v)]));
  return { entrada, ...calcularLosaCimentacion(entrada) };
}

function ajustarEjes(d, clave, luces) {
  const nuevo = { ...d, [clave]: luces };
  for (const carga of ['PD', 'PL'])
    nuevo[carga] = Array.from({ length: nuevo.sy.length + 1 }, (_, j) =>
      Array.from({ length: nuevo.sx.length + 1 }, (_, i) => d[carga][j]?.[i] ?? '')
    );
  return nuevo;
}

function pegarCargas(texto, d) {
  const destino = ajustarEjes(d, 'sx', d.sx),
    faltan = new Map();
  destino.PD.forEach((fila, j) => fila.forEach((_, i) => faltan.set(nombreColumna(i, j), [i, j])));
  const filas = texto
    .replace(/^\uFEFF/, '')
    .replace(/[\r\n]+$/, '')
    .split(/\r\n?|\n/);
  for (const [n, linea] of filas.entries()) {
    const normalizada = /[;\t]/.test(linea) ? linea : linea.trim().replace(/ {2,}/g, '\t');
    const partes = (filasTexto(normalizada)[0] ?? []).map((v) => v.toUpperCase());
    if (!n && partes.join('|') === 'COLUMNA|PD|PL') continue;
    const [id, a, b] = partes,
      PD = numero(a),
      PL = numero(b),
      error = 'Fila ' + (n + 1) + ' · ';
    if (!/[;\t]/.test(normalizada) || partes.length !== 3) throw Error(error + 'Se esperan Columna, PD y PL.');
    if (!faltan.has(id)) throw Error(error + 'Columna repetida o fuera de la cuadrícula: ' + id);
    if (!Number.isFinite(PD) || !Number.isFinite(PL) || PD <= 0 || PL < 0)
      throw Error(error + 'Indique PD positiva y PL no negativa.');
    const [i, j] = faltan.get(id);
    destino.PD[j][i] = PD;
    destino.PL[j][i] = PL;
    faltan.delete(id);
  }
  if (faltan.size) throw Error('Fila ' + (filas.length + 1) + ' · Falta ' + faltan.keys().next().value);
  return destino;
}
module.exports = { baseLosa, calcularEntradaLosa, ajustarEjes, pegarCargas };
