const { BASE, EXTRAS, LISTA_MATERIALES, encabezadosTabla, esColumnaNumerica, numero, tablaCsv } = require('./tablaPuntos');
const { escribirXlsx, letraColumna } = require('./xlsx');

const LINEA = [
  ['1', '8175000.25', '590000.50', '100', 'Captación'],
  ['2', '8175000.25', '590100.50', '98', '', '1'],
  ['3', '8175000.25', '590200.50', '96', '', '2'],
  ['4', '8175000.25', '590300.50', '94', '', '3'],
  ['5', '8175000.25', '590400.50', '92', 'Llegada', '4'],
];
const EJEMPLOS = {
  aduccion: LINEA,
  sanitario: LINEA.map((fila) => [...fila, ...Array(BASE.length + EXTRAS.sanitario.length - fila.length).fill('')]),
  pluvial: LINEA.map((fila, i) => i < LINEA.length - 1
    ? [...fila, ...Array(BASE.length - fila.length).fill(''), '0,3', '0,6', '', '', '', i === 0 ? '0,013' : ''] : fila),
  red: [
    ['R', '8175000.25', '589900.50', '100', 'Reservorio'],
    ['A', '8175000.25', '590000.50', '80', '', 'R', 'D', '', '', '0,5'],
    ['B', '8175000.25', '590100.50', '80', '', 'A', '', '', '', '0,75', 'PEAD', '150'],
    ['C', '8175100.25', '590100.50', '80', '', 'B', '', '', '', '1'],
    ['D', '8175100.25', '590000.50', '80', '', 'C', '', '', '', '0,5'],
  ],
};

const DESCRIPCIONES_BASE = [
  'Identificador único del punto.',
  'Coordenada norte.',
  'Coordenada este.',
  'Cota del terreno. En el reservorio de la red, nivel mínimo de agua.',
  'Nombre del punto o indicación de reservorio en la red de distribución.',
  ...[1, 2, 3, 4].map((k) => `Identificador del punto anterior ${k}, desde el que llega un tramo.`),
];
const DESCRIPCIONES_EXTRAS = {
  demanda: 'Demanda del nudo. Si se deja vacía, la red usa el reparto por longitud con el Caudal de diseño.',
  material: 'Material de los tramos que llegan. En blanco usa el material general de la pantalla.',
  descarga: 'Caudal concentrado en la cámara. Si se deja en blanco, no se agrega caudal local.',
  via: 'P para vía peatonal y V para vía vehicular. El sanitario usa V si se deja en blanco.',
  diametro: 'Diámetro interior impuesto al tramo. En blanco se dimensiona automáticamente.',
  area_ha: 'Área directa tributaria. En blanco usa Área directa por defecto de la pantalla.',
  Qsanitario: 'Caudal sanitario que se suma al pluvial. En blanco no se agrega caudal sanitario.',
  n: 'Rugosidad de Manning. En blanco usa el n general del material seleccionado en la pantalla.',
  Lesc: 'Longitud para el tiempo de entrada. En blanco usa Longitud de escurrimiento superficial de la pantalla.',
  Sesc: 'Pendiente para el tiempo de entrada. En blanco usa Pendiente de escurrimiento superficial de la pantalla.',
};
const DESCRIPCIONES_C = {
  red: 'Coeficiente de Hazen–Williams del tramo. Con MATERIAL usa el C de MATERIALES (tuberias.js) si no se indica C H-W. Sin ambos usa el C general de la pantalla o el C del material general.',
  pluvial: 'Coeficiente de escorrentía. En blanco usa C por defecto de la pantalla.',
};
const ALCANCES = { punto: 'punto', saliente: 'tramo que sale', entrantes: 'tramos que llegan' };
const CAMPOS_PANTALLA = {
  red: 'Población de diseño, Caudal de diseño, Conexiones, material general y Coeficiente de Hazen–Williams C.',
  sanitario: 'Población de diseño, Dotación futura, Retorno C, Conexiones erradas, Descargas sin cámara asignada, Diámetro mínimo, método de cálculo, Coeficiente diario k1, Coeficiente horario k2, nivel freático, unión y limpieza.',
  pluvial: 'Estación IDF o Ecuación propia (Coeficiente c, Exponente m y Exponente n), Período de retorno, Factor de mayoración de la intensidad por cambio climático y Referencia del factor propio, Área directa por defecto, C por defecto y zona, método de Tiempo de entrada, Longitud y Pendiente de escurrimiento superficial, Tirante relativo máximo, material (n general) y Justificación de Ø 150 mm en tramos iniciales.',
  aduccion: 'Nivel de agua en la captación, Cota de llegada, destino, Presión residual en la red, Caudal Q, Qmáx.d para verificar el estiaje, Caudal de la fuente en estiaje, material, método de pérdidas, Temperatura del agua, diámetros interiores y Longitud del primer tramo, Presión de trabajo, recubrimiento y datos para celeridad.',
};

function instrucciones(tipo, etiquetas) {
  const extras = EXTRAS[tipo];
  return [
    ['COLUMNA', 'UNIDAD', 'OBLIGATORIA', 'SE APLICA A', 'DESCRIPCIÓN'],
    ...etiquetas.map((etiqueta, i) => {
      const [campo, , { aplica }] = extras[i - BASE.length] ?? ['', '', { aplica: i >= 5 ? 'entrantes' : 'punto' }];
      const unidad = esColumnaNumerica(i, extras) ? etiqueta.match(/\(([^)]+)\)/)?.[1] ?? '—' : '—';
      return [etiqueta, unidad, i < 4 ? 'Sí' : 'No', ALCANCES[aplica],
        campo === 'area_ha' && tipo === 'sanitario'
          ? 'Área tributaria del tramo saliente. Llena todos los tramos para repartir por área o deja todos en blanco para repartir por longitud.'
          : campo === 'C' ? DESCRIPCIONES_C[tipo] : DESCRIPCIONES_EXTRAS[campo] ?? DESCRIPCIONES_BASE[i]];
    }),
    [],
    ['Cómo importar', '', '', '', 'Llena la hoja PUNTOS, guarda como .xlsx o CSV y usa Importar archivo; o copia las filas y usa Pegar del portapapeles. Puedes cambiar el orden de las columnas o borrar las opcionales: se leen por su encabezado.'],
    ['Cómo se arman los tramos', '', '', '', 'Indica en ANT. 1–4 los identificadores de los puntos anteriores en el sentido del flujo. Cada anterior forma un tramo que llega al PUNTO de la fila.'
      + (tipo === 'red' ? ' Es reservorio el punto cuya DESCRIPCIÓN empieza con «Reservorio» o «Tanque», o es «R».' : '')],
    ['Datos en la pantalla', '', '', '', CAMPOS_PANTALLA[tipo]],
  ];
}

function plantillaXlsx(tipo) {
  const extras = EXTRAS[tipo];
  const encabezados = encabezadosTabla(extras);
  const anchos = encabezados.map((etiqueta, i) => i === 4 ? 26 : Math.max(12, etiqueta.length + 3));
  const validaciones = extras.flatMap(([, , { tipo: tipoCelda }], i) => {
    const opciones = tipoCelda === 'via' ? ['P', 'V'] : tipoCelda === 'material' ? LISTA_MATERIALES : null;
    const letra = letraColumna(BASE.length + i);
    return opciones ? [{ rango: `${letra}2:${letra}1000`, opciones }] : [];
  });
  const ejemplo = EJEMPLOS[tipo].map((fila) => fila.map((valor, i) =>
    valor !== '' && esColumnaNumerica(i, extras) ? numero(valor) : valor));
  return escribirXlsx([
    { nombre: 'PUNTOS', filas: [encabezados], anchos, congelarFila1: true, validaciones },
    { nombre: 'EJEMPLO', filas: [encabezados, ...ejemplo], anchos },
    { nombre: 'INSTRUCCIONES', filas: instrucciones(tipo, encabezados), anchos: [30, 12, 16, 22, 100] },
  ]);
}

const plantillaCsv = (tipo) => tablaCsv([], EXTRAS[tipo]) + '\r\n';

module.exports = { EJEMPLOS, plantillaXlsx, plantillaCsv };
