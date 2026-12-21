const { valoresNumericos } = require('../../../frava-agua/src/ui/datosPoblacion');
const { REVESTIMIENTOS } = require('../../../frava-canal/src/calc/canal');
const { ENTRADAS_CAJON, calcularCajonHidraulica } = require('../calc/cajonHidraulica');
const { calcularCuneta } = require('../calc/cuneta');

// HDS-5 DG 1.4 (5 × 5 pies) y HEC-22, ejemplo 5.3, paso 2, en SI.
const DG14 = { Q: 8.4950539776, B: 1.524, D: 1.524, nCeldas: 1, L: 76.2, S: 0.02,
  n: 0.012, entrada: '8-2', TW: 1.2192, cotaEntrada: 30.48, fClima: 1 };
const EJ53 = { Q: 0.05, z1: 4, z2: 25, SL: 0.01, n: 0.016, h: 0.3, fClima: 1 };
const LLUVIA = { C: 0.8, i: 90, anchoTributario: 10, longitud: 500 };

const CAMPOS = {
  Q: ['Caudal Q', 'm³/s'], fClima: ['Multiplicador climático', '', {
    ayuda: 'criterio del proyectista; no hay factor reglamentario',
  }],
  B: ['Ancho por celda B', 'm'], D: ['Altura libre D', 'm'], nCeldas: ['Número de celdas'],
  L: ['Longitud del cajón L', 'm'], S: ['Pendiente S', 'm/m'], n: ['Rugosidad de Manning n'],
  entrada: ['Tipo de entrada'], TW: ['Tirante aguas abajo TW', 'm'], cotaEntrada: ['Cota de entrada', 'm'],
  HWadm: ['Carga admisible HWadm (opcional)', 'm'], vAdm: ['Velocidad admisible (opcional)', 'm/s'],
  cotaCorona: ['Cota de corona (opcional)', 'm'], longitudCorona: ['Longitud de corona', 'm'],
  Cr: ['Coeficiente Cr (Fig. 3.11)'], kt: ['Factor de sumergencia kt'],
  C: ['Coeficiente de escorrentía C'], i: ['Intensidad de lluvia', 'mm/h'],
  anchoTributario: ['Ancho tributario', 'm'], longitud: ['Longitud tributaria', 'm'],
  z1: ['Talud izquierdo z₁', 'H:1V'], z2: ['Talud derecho z₂', 'H:1V'],
  SL: ['Pendiente longitudinal SL', 'm/m'], h: ['Profundidad disponible h', 'm'],
  revestimiento: ['Revestimiento'],
};

const textos = datos => Object.fromEntries(Object.entries(datos).map(([k, v]) => [k, String(v)]));
const inicialCajon = textos({ ...DG14, cotaCorona: '', longitudCorona: '', Cr: 3, kt: 1, HWadm: '', vAdm: '' });
const inicialCuneta = textos({ ...EJ53, ...LLUVIA, metodo: 'directo', revestimiento: '' });
const corona = ['longitudCorona', 'Cr', 'kt'];

// Solo los tres campos opcionales pueden quedar vacíos. Evita que el motor
// sustituya un dato borrado por un valor que no figura en la memoria.
function datosViales(d, campos) {
  const entrada = valoresNumericos(d, campos);
  for (const k of campos) {
    if (entrada[k] == null && !['cotaCorona', 'HWadm', 'vAdm'].includes(k)) entrada[k] = NaN;
  }
  return entrada;
}

function formularioCajon(d) {
  const campos = Object.keys(inicialCajon).filter(k => k !== 'entrada' && (d.cotaCorona.trim() || !corona.includes(k)));
  const entrada = { ...datosViales(d, campos), entrada: d.entrada };
  return { entrada, ...calcularCajonHidraulica(entrada) };
}

function formularioCuneta(d) {
  const caudal = d.metodo === 'directo' ? ['Q'] : Object.keys(LLUVIA);
  const entrada = datosViales(d, [...caudal, 'z1', 'z2', 'SL', 'h', 'fClima', 'n']);
  if (d.revestimiento) entrada.revestimiento = d.revestimiento;
  return { entrada, ...calcularCuneta(entrada) };
}

function filasEntrada(datos) {
  return Object.entries(CAMPOS).filter(([k]) => datos[k] != null).map(([k, [nombre, unidad]]) => {
    let valor = datos[k];
    if (k === 'entrada') valor = `${valor} · ${ENTRADAS_CAJON[valor].nombre}`;
    if (k === 'revestimiento') valor = REVESTIMIENTOS[valor].nombre;
    return [nombre, valor, unidad];
  });
}

module.exports = { DG14, EJ53, LLUVIA, CAMPOS, inicialCajon, inicialCuneta, corona,
  formularioCajon, formularioCuneta, filasEntrada };
