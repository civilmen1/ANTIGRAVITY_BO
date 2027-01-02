const { valoresNumericos } = require('../../../frava-agua/src/ui/datosPoblacion');
const { REVESTIMIENTOS } = require('../../../frava-canal/src/calc/canal');
const { ENTRADAS_CAJON, calcularCajonHidraulica } = require('../calc/cajonHidraulica');
const { calcularCuneta } = require('../calc/cuneta');

// HDS-5 DG 1.4 (5 × 5 pies) y HEC-22, ejemplo 5.3, paso 2, en SI.
const DG14 = { Q: 8.4950539776, B: 1.524, D: 1.524, nCeldas: 1, L: 76.2, S: 0.02,
  n: 0.012, entrada: '8-2', TW: 1.2192, cotaEntrada: 30.48, fClima: 1 };
const EJ53 = { Q: 0.05, z1: 4, z2: 25, SL: 0.01, n: 0.016, h: 0.3, fClima: 1 };
const LLUVIA = { C: 0.8, i: 90, anchoTributario: 10, longitud: 500 };

const { revisarCuantias } = require('../draw/cuantiasCajon');
const { calcularCajonEstructura, defecto, recubrimientos } = require('../calc/cajonEstructura');
const TESA = { luz: 1.5, altura: 1.5, espesorLosaSuperior: 0.25, espesorLosaInferior: 0.25,
  espesorMuro: 0.25, relleno: 2.5, gammaSuelo: 21.6, phiSuelo: 29, fc: 21, fy: 420 };

const CAMPOS = {
  luz: ['Luz libre por celda S', 'm'], altura: ['Altura libre H', 'm'], celdas: ['Número de celdas', '', { ayuda: 'De 1 a 6' }],
  espesorLosaSuperior: ['Espesor de losa superior', 'm'], espesorLosaInferior: ['Espesor de losa inferior', 'm'],
  espesorMuro: ['Espesor de muros', 'm'], relleno: ['Relleno Hf', 'm', { ayuda: 'Desde la rasante hasta la losa, incluido el pavimento' }],
  gammaConcreto: ['Peso unitario del hormigón', 'kN/m³'], gammaSuelo: ['Peso unitario del suelo', 'kN/m³'],
  phiSuelo: ['Ángulo de fricción del suelo', '°'], k: ['Coeficiente de empuje k', '', { ayuda: 'Vacío para usar el empuje activo de Rankine' }],
  fc: ["Resistencia del hormigón f’c", 'MPa'], fy: ['Fluencia del acero fy', 'MPa'],
  heq: ['Altura equivalente de sobrecarga LS', 'm'], qadm: ['Presión admisible del suelo', 'kPa', { ayuda: 'Opcional para verificar la capacidad del suelo' }],
  compactado: ['Relleno compactado junto a los muros'], rellenoGranular: ['Relleno granular seleccionado'],
  gammaE: ['Exposición γe'], losaSuperior: ['Recubrimiento de losa superior', 'mm'], muros: ['Recubrimiento de muros', 'mm'],
  losaInferiorInterior: ['Recubrimiento interior de losa inferior', 'mm'],
  losaInferiorExterior: ['Recubrimiento exterior de losa inferior', 'mm'],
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

// Evita que el motor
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

const inicialEstructura = textos({ ...defecto, ...TESA, ...recubrimientos, k: '', qadm: '' });
const opcionesEstructura = {
  compactado: [['true', 'Sí'], ['false', 'No']],
  rellenoGranular: [['true', 'Sí'], ['false', 'No']],
  gammaE: [['1', 'Clase 1'], ['0.75', 'Clase 2']],
};

function formularioEstructura(d) {
  const campos = Object.keys(inicialEstructura).filter(k => !['compactado', 'rellenoGranular', 'k', 'qadm'].includes(k));
  const entrada = datosViales(d, campos);
  Object.assign(entrada, valoresNumericos(d, ['k', 'qadm']));
  for (const k of ['compactado', 'rellenoGranular']) entrada[k] = d[k] === 'true';
  entrada.recubrimientos = {};
  for (const k of Object.keys(recubrimientos)) {
    entrada.recubrimientos[k] = entrada[k];
    delete entrada[k];
  }
  const caso = calcularCajonEstructura(entrada);
  if (!caso.ok) return { entrada, ...caso };
  const resultado = revisarCuantias(entrada, caso.resultado);
  return { entrada, ...caso, resultado, avisos: resultado.avisos };
}

function filasEntrada(datos, origen) {
  if (datos.luz != null) datos = { ...datos, ...datos.recubrimientos };
  return Object.entries(CAMPOS).filter(([k]) => datos[k] != null).map(([k, [nombre, unidad]]) => {
    let valor = datos[k];
    if (typeof valor === 'boolean') valor = valor ? 'Sí' : 'No';
    if (k === 'entrada') valor = `${valor} · ${ENTRADAS_CAJON[valor].nombre}`;
    if (k === 'revestimiento') valor = REVESTIMIENTOS[valor].nombre;
    const fila = [nombre, valor, unidad];
    if (origen) fila.push(origen(k));
    return fila;
  });
}

module.exports = { TESA, inicialEstructura, formularioEstructura, opcionesEstructura, DG14, EJ53, LLUVIA, CAMPOS, inicialCajon, inicialCuneta, corona,
  formularioCajon, formularioCuneta, filasEntrada };
