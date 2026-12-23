const { valoresNumericos } = require('../../../frava-agua/src/ui/datosPoblacion');
const { base, exposicionBase, calcularMezcla } = require('../calc/mezcla');
const { nombres } = require('../calc/resistenciaMedia');
const T = require('../calc/tablas');

const ejemplo = { ...base, exposicion: exposicionBase, fc: 21, tmn: 19, asentamiento: '75-100', moduloFinura: 2.7,
  grava: { pesoEspecifico: 2680, pesoCompactado: 1580, humedad: 2, absorcion: 0.8, pesoSuelto: 1480 },
  arena: { pesoEspecifico: 2640, humedad: 4, absorcion: 1.2, pesoSuelto: 1500 } };

const clases = {
  F: ['Sin congelamiento', 'Hielo con humedad ocasional', 'Hielo con humedad continua', 'Hielo con humedad continua y descongelantes'],
  S: ['Sulfatos en suelo < 0.10 % o en agua < 150 ppm',
    'Suelo de 0.10 a menos de 0.20 %, agua de 150 a menos de 1500 ppm o agua marina',
    'Suelo de 0.20 a 2.00 % o agua de 1500 a 10000 ppm', 'Suelo > 2.00 % o agua > 10000 ppm'],
  P: ['Sin requisito de baja permeabilidad', 'Se exige baja permeabilidad'],
  C: ['Seco o protegido', 'Humedad sin cloruros externos', 'Humedad y cloruros externos'],
};
const opciones = lista => lista.map(v => [v, String(v)]);
const arido = nombre => [
  [nombre + '.pesoEspecifico', 'Peso específico seco de ' + nombre, 'kg/m³'],
  [nombre + '.humedad', 'Humedad de ' + nombre, '%'],
  [nombre + '.absorcion', 'Absorción de ' + nombre, '%'],
];
const grupos = [
  ['Hormigón', [
    ['fc', 'Resistencia especificada', 'MPa'], ['uso', 'Uso', '', opciones(['estructural', 'simple'])],
    ['regla', 'Regla que decide', '', Object.entries(nombres)],
    ['ejecucion', 'Ejecución CBH-87', '', [['medias', 'Medias'], ['buenas', 'Buenas'], ['muyBuenas', 'Muy buenas']]],
  ]],
  ['Mezcla fresca', [
    ['tmn', 'Tamaño máximo nominal', 'mm', opciones(T.tmn)],
    ['asentamiento', 'Asentamiento', 'mm', opciones(Object.keys(T.agua.sinAire))],
    ['aireIncorporado', 'Aire incorporado', '', [[null, 'Sin incorporar'], ...opciones(['suave', 'moderada', 'extrema'])]],
    ['formaGrava', 'Forma de la grava', '', opciones(['triturada', 'rodada'])],
    ['reduccionAgua', 'Reducción de agua por aditivo', '%'],
  ]],
  ['Áridos y cemento', [
    ['pesoEspecificoCemento', 'Peso específico del cemento', 'kg/m³'],
    ...arido('grava'), ['grava.pesoCompactado', 'Peso compactado de grava', 'kg/m³'], ...arido('arena'),
    ['moduloFinura', 'Módulo de finura de la arena', ''],
    ['metodoArena', 'Cálculo de arena', '', opciones(['volumen', 'peso'])],
  ]],
  ['Exposición', ['Congelamiento', 'Sulfatos', 'Permeabilidad', 'Corrosión'].map((nombre, i) => {
    const k = 'FSPC'[i];
    return ['exposicion.' + k, nombre, '', clases[k].map((_, j) => [k + j, k + j])];
  })],
  ['Cantidad', [['volumen', 'Volumen de obra', 'm³'], ['desperdicio', 'Desperdicio', '%']]],
];
const opcionales = [
  ['Geometría', [['dimensionMinima', 'Dimensión mínima', 'mm'], ['separacionLibre', 'Separación libre', 'mm'],
    ['espesorLosa', 'Espesor de losa', 'mm']]],
  ['Datos opcionales', [['desviacion', 'Desviación estándar', 'MPa'], ['ensayos', 'Número de ensayos', ''],
    ['grava.pesoSuelto', 'Peso suelto de grava', 'kg/m³'], ['arena.pesoSuelto', 'Peso suelto de arena', 'kg/m³'],
    ['ajusteGrava', 'Ajuste de grava (−10 a 10)', '%'], ['cementoMinimo', 'Cemento mínimo', 'kg/m³']]],
  ['Laboratorio', [['ensayo.agua', 'Agua de ensayo', 'kg/m³'], ['ensayo.aire', 'Aire de ensayo', '%'],
    ['ensayo.ac', 'Relación a/c de ensayo', ''], ['ensayo.volumenGrava', 'Grava compactada de ensayo', 'm³/m³']]],
];
const campos = [...grupos, ...opcionales].flatMap(([, lista]) => lista);
const omitibles = new Set(opcionales.flatMap(([, lista]) => lista.map(([k]) => k)));
const numericos = campos.filter(c => !c[3]).map(c => c[0]);
const valor = (obj, ruta) => ruta.split('.').reduce((o, k) => o?.[k], obj);
const inicial = Object.fromEntries(campos.map(([k, , , lista]) =>
  [k, lista ? valor(ejemplo, k) : String(valor(ejemplo, k) ?? '')]));

function entradaFormulario(form) {
  const datos = {};
  const numeros = valoresNumericos(form, numericos);
  for (const [ruta, , , lista] of campos) {
    const v = lista ? form[ruta] : numeros[ruta];
    if (v === undefined && omitibles.has(ruta)) continue;
    const [k, sub] = ruta.split('.');
    if (sub) (datos[k] ??= {})[sub] = v ?? NaN;
    else datos[k] = v === undefined ? NaN : v;
  }
  return datos;
}

const grados = [10, 15, 17, 20, 21, 25, 28, 30, 35];
function calcularObra(tipo, d) {
  const entradas = tipo === 'catalogo' ? grados.map(fc => ({ ...d, fc, uso: fc < 17 ? 'simple' : 'estructural' })) : [d];
  const casos = entradas.map(entrada => ({ entrada, ...calcularMezcla(entrada) }));
  const errores = casos.find(c => !c.ok)?.errores || [];
  return { casos, errores, ok: !errores.length };
}
module.exports = { grupos, opcionales, clases, campos, ejemplo, inicial, entradaFormulario, valor, calcularObra };
