const { enCm } = require('../../../frava-canal/src/draw/numero');
const { valoresNumericos } = require('../../../frava-agua/src/ui/datosPoblacion');
const { calcularPanel } = require('../calc/panel');
const { calcularDirecto } = require('../calc/directo');
const { calcularUnaDireccion } = require('../calc/unaDireccion');
const { calcularNervada } = require('../calc/nervada');

const { calcularVigueta } = require('../calc/vigueta');
const { series } = require('../calc/catalogoSobopret');

const { calcularSinVigas } = require('../calc/sinVigas');
const { camposEstribo } = require('../calc/estribosSinVigas');
const motores = { sinVigas: calcularSinVigas, vigueta: calcularVigueta, panel: calcularPanel, directo: calcularDirecto, unaDireccion: calcularUnaDireccion, nervada: calcularNervada };
const tramoInicial = { tramo: 'simple', vanos: 3, apoyoExterior: 'viga', fc: 21, fy: 420, recubrimiento: 20,
  cargaMuerta: 1.5, cargaViva: 2, pesoHormigon: 24, factorMuerta: 1.2, factorViva: 1.6 };

const inicial = {
  sinVigas: { estribos: 'no', diametroEstribo: 10, fyEstribo: 420, ramasEstribo: 4, separacionRamas: 120, sEstribo: 80,
    abaco: 'no', hAbaco: 80, lAbaco1: 2.2, lAbaco2: 2, l1: 6, l2: 5.5, c1: 450, c2: 450, h: 220, vano1: 'extremo', vano2: 'interior',
    vanos1: 3, vanos2: 3, fc: 25, fy: 420, recubrimiento: 20, diametro: 12,
    cargaMuerta: 1.5, cargaViva: 2, pesoHormigon: 24, factorMuerta: 1.2, factorViva: 1.6 },
  vigueta: { paso: 500, h: 200, ln: 4.5, apoyo: 100, fc: 21, cargaMuerta: 1.5, cargaViva: 2,
    factorMuerta: 1.2, factorViva: 1.6 },
  unaDireccion: { ...tramoInicial, ln: 3.6, h: 180, diametro: 10 },
  nervada: { ...tramoInicial, ln: 4, h: 250, hf: 50, bw: 100, s: 600, diametro: 12,
    aligeramiento: 'permanente', pesoAligeramiento: 0.6 },
  panel: { la: 4, lb: 5, caso: 2, h: 150, fc: 25, fy: 420, recubrimiento: 20, diametro: 10,
    cargaMuerta: 1.5, cargaViva: 3, pesoHormigon: 24, factorMuerta: 1.2, factorViva: 1.6 },
  directo: { qu: 12, l1: 6, l2: 5, ln: 5.5, vano: 'extremo', bordeExterior: 'sinVigaDeBorde', betaT: 0 },
};

const campos = {
  diametroEstribo: ['Diámetro del estribo', 'mm'], fyEstribo: ['Fluencia del estribo fy', 'MPa'],
  ramasEstribo: ['Ramas por fila'], separacionRamas: ['Separación entre ramas', 'cm'], sEstribo: ['Separación entre filas', 'cm'],
  hAbaco: ['Proyección bajo la losa', 'mm'], lAbaco1: ['Lado del ábaco en 1', 'm'], lAbaco2: ['Lado del ábaco en 2', 'm'],
  c1: ['Columna c1', 'mm'], c2: ['Columna c2', 'mm'],
  vano1: ['Vano en dirección 1'], vano2: ['Vano en dirección 2'],
  vanos1: ['Vanos continuos en 1'], vanos2: ['Vanos continuos en 2'],
  paso: ['Paso', 'mm'], apoyo: ['Entrega en cada apoyo', 'mm'], serie: ['Serie solicitada'],
  tramo: ['Tipo de tramo'], vanos: ['Número de vanos'], apoyoExterior: ['Apoyo exterior'],
  hf: ['Espesor de la loseta hf', 'mm'], bw: ['Ancho del nervio bw', 'mm'], s: ['Separación entre ejes s', 'mm'],
  aligeramiento: ['Aligeramiento'], pesoAligeramiento: ['Peso del aligeramiento', 'kN/m²'],
  la: ['Luz libre corta la', 'm'], lb: ['Luz libre larga lb', 'm'], caso: ['Caso de bordes'],
  h: ['Espesor h', 'mm'], fc: ["Resistencia del hormigón f’c", 'MPa'], fy: ['Fluencia del acero fy', 'MPa'],
  recubrimiento: ['Recubrimiento', 'mm'], diametro: ['Diámetro de barra', 'mm'],
  cargaMuerta: ['Carga muerta adicional', 'kN/m²'], cargaViva: ['Carga viva', 'kN/m²'],
  pesoHormigon: ['Peso del hormigón · dato editable', 'kN/m³'], factorMuerta: ['Factor de carga muerta'],
  factorViva: ['Factor de carga viva'], qu: ['Carga mayorada qu', 'kN/m²'],
  l1: ['Luz entre ejes l1', 'm'], l2: ['Luz transversal l2', 'm'], ln: ['Luz libre ln', 'm'],
  vano: ['Tipo de vano'], bordeExterior: ['Borde exterior'], betaT: ['Rigidez torsional βt'],
};

const opciones = {
  estribos: { no: 'Sin estribos', si: 'Con estribos' },
  abaco: { no: 'Sin ábaco', si: 'Con ábaco' },
  serie: Object.fromEntries(series.map(s => [s, s])),
  tramo: { simple: 'Simple', extremo: 'Extremo', interior: 'Interior', voladizo: 'Voladizo' },
  apoyoExterior: { libre: 'Libre', viga: 'Viga', columna: 'Columna' },
  aligeramiento: { permanente: 'Permanente', removible: 'Removible' },
  vano: { interior: 'Interior', extremo: 'Extremo' },
  bordeExterior: { noRestringido: 'No restringido', sinVigaDeBorde: 'Sin viga de borde',
    conVigaDeBorde: 'Con viga de borde', restringido: 'Totalmente restringido' },
};

opciones.vano1 = opciones.vano2 = opciones.vano;

function calcular(tipo, datos) {
  if (tipo === 'costos') return require('./configCostos').calcular(datos);
  const claves = Object.keys(datos).filter(k => !opciones[k]);
  const entrada = { ...datos, ...valoresNumericos(datos, claves) };
  // Un campo borrado debe dar error aunque tenga un valor por defecto en el motor.
  for (const k of claves) if (entrada[k] == null) entrada[k] = NaN;
  if (entrada.tramo !== 'extremo') delete entrada.apoyoExterior;
  if (!['extremo', 'interior'].includes(entrada.tramo)) delete entrada.vanos;
  if (tipo === 'vigueta' && !entrada.serie) delete entrada.serie;
  if (tipo === 'sinVigas') {
    if (entrada.abaco !== 'si') {
      delete entrada.hAbaco;
      delete entrada.lAbaco1;
      delete entrada.lAbaco2;
    } else if (!entrada.hAbaco) entrada.hAbaco = NaN;
    if (entrada.abaco === 'si' || entrada.estribos !== 'si') {
      for (const k of camposEstribo) delete entrada[k];
    }
    delete entrada.estribos;
    delete entrada.abaco;
  }
  const salida = motores[tipo](entrada);
  if (!salida.ok && tipo === 'sinVigas') {
    salida.errores = salida.errores.map(m => /separación entre (ramas|filas)/.test(m)
      ? m.replace(/([0-9.]+) mm/, (_, mm) => enCm(mm) + ' cm') : m);
  }
  if (salida.ok) Object.assign(salida.resultado, { avisos: salida.avisos, notas: salida.notas });
  return { entrada, ...salida };
}

module.exports = { motores, inicial, campos, opciones, calcular };
