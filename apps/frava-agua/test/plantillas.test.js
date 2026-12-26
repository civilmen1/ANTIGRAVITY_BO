const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const { zipSync, unzipSync, strToU8, strFromU8 } = require('fflate');
const { BASE, EXTRAS, filasTexto, pegarFilas, ordenarColumnas, tablaCsv, tablaTsv, leerTablaPuntos, aPluvial } = require('../src/calc/tablaPuntos');
const { EJEMPLOS, plantillaCsv, plantillaXlsx } = require('../src/calc/plantillas');
const { escribirXlsx, leerXlsx } = require('../src/calc/xlsx');

for (const [tipo, extras] of Object.entries(EXTRAS)) {
  test(`plantilla ${tipo}, hoja vacía y ejemplo equivalentes a la tabla de la pantalla`, () => {
    const bytes = plantillaXlsx(tipo);
    const encabezados = [...BASE, ...extras.map(([, etiqueta]) => etiqueta)];
    assert.deepEqual(leerXlsx(bytes), { hoja: 'PUNTOS', filas: [encabezados], avisos: [] });
    const ejemplo = leerXlsx(bytes, 'EJEMPLO');
    assert.equal(ejemplo.hoja, 'EJEMPLO');
    assert.deepEqual(ejemplo.filas[0], encabezados);
    const orden = ordenarColumnas(ejemplo.filas, tipo);
    assert.deepEqual(orden.errores, []);
    assert.deepEqual(orden.avisos, []);
    const importado = leerTablaPuntos(orden.filas, { extras });
    assert.deepEqual(importado.errores, []);
    assert.deepEqual(importado, leerTablaPuntos(EJEMPLOS[tipo], { extras }));
    assert.equal(plantillaCsv(tipo), '\uFEFF' + encabezados.join(';') + '\r\n');
  });
}

test('LibreOffice e inlineStr producen los mismos tramos pluviales desde la hoja PUNTOS', () => {
  const leidos = ['pluvial_excel.xlsx', 'pluvial_inline.xlsx'].map((archivo) => {
    const { filas, hoja, avisos } = leerXlsx(readFileSync(join(__dirname, 'fixtures', archivo)));
    assert.equal(hoja, 'PUNTOS');
    assert.deepEqual(avisos, []);
    assert.deepEqual(filas[0], ['Este', 'Norte', 'Punto', 'Cota', 'Descripcion', 'Anterior 1', 'Area (ha)',
      'C', 'n Manning', 'OBSERVACION']);
    const orden = ordenarColumnas(filas, 'pluvial');
    assert.deepEqual(orden.errores, []);
    assert.deepEqual(orden.avisos, ['Se ignora la columna OBSERVACION.']);
    const red = aPluvial(leerTablaPuntos(orden.filas, { extras: EXTRAS.pluvial }));
    assert.deepEqual(red.errores, []);
    assert.equal(red.camaras[0].terreno, 3802.4);
    assert.deepEqual(red.tramos.map(({ id, L, area_ha, C, n }) => [id, L, area_ha, C, n]), [
      ['C1-C2', 80, 0.30, 0.60, 0.013], ['C2-C3', 80, 0.25, 0.55, undefined], ['C3-C4', 80, 0.20, 0.60, 0.015],
    ]);
    assert.ok(!Object.hasOwn(red.tramos[1], 'n'));
    return red;
  });
  assert.deepEqual(leidos[0], leidos[1]);
});

test('normaliza y reordena sinónimos de todas las columnas base', () => {
  const origen = ['Coordenada Este (m)', 'CÁMARA', 'Coörd N', 'COTA TERRENO', 'DETALLE',
    'ANTERIOR', 'Punto anterior 2', 'Pto Ant 3', 'Ant4', 'mánning', 'Longitud escurrimiento', 'S ESC'];
  const datos = ['20', 'B', '30', '40', 'Cruce', 'A', 'C', 'D', 'E', '0,013', '50', '0,02'];
  const orden = ordenarColumnas([[], origen, datos], 'pluvial');
  assert.deepEqual(orden, {
    filas: [['B', '30', '20', '40', 'Cruce', 'A', 'C', 'D', 'E', '', '', '', '', '', '0,013', '50', '0,02']],
    errores: [], avisos: [],
  });
});

test('informa columnas obligatorias ausentes y letras de encabezados repetidos', () => {
  assert.deepEqual(ordenarColumnas([['ID', 'N', 'X', 'Cota']], 'pluvial').errores, ['Falta la columna NORTE.']);
  assert.deepEqual(ordenarColumnas([['Punto', 'Norte', 'Este', 'Z', 'Desc', 'Y']], 'red').errores, [
    'Columna repetida: NORTE (columnas B y F).',
  ]);
});

test('conserva el orden posicional y reconoce una fila de datos aunque tenga textos de encabezado', () => {
  for (const filas of [[['1', '8000', '2500', '34']], [['PUNTO', '8000', '2500', '34', 'NOMBRE']]]) {
    assert.deepEqual(ordenarColumnas(filas, 'aduccion'), { filas, errores: [], avisos: [] });
  }
});

test('CSV con BOM y directiva sep, y copia por tabulaciones con coma decimal', () => {
  const datos = [['A', '8175000.25', '590000.5', '42', 'Vía; sector A']];
  for (const separador of [';', ',']) {
    const contenido = `\uFEFFsep=${separador}\r\n${['X', 'Norte', 'Punto', 'Cota'].join(separador)}\r\n10${separador}20${separador}A${separador}30`;
    assert.equal(filasTexto(contenido)[0][0], 'X');
    assert.deepEqual(pegarFilas(contenido, 'red')[0].slice(0, 4), ['A', '20', '10', '30']);
  }
  const csv = tablaCsv(datos, []);
  assert.ok(csv.startsWith('\uFEFFPUNTO;'));
  assert.deepEqual(pegarFilas(csv)[0].slice(0, 5), ['A', '8175000,25', '590000,5', '42', 'Vía; sector A']);
  assert.match(tablaTsv(datos, []), /A\t8175000,25\t590000,5\t42\tVía; sector A/);
});

test('rechaza archivos inválidos y ZIP ajenos a Excel', () => {
  const error = { message: 'El archivo no es un libro de Excel (.xlsx). Si es .xls, guárdalo como .xlsx o CSV.' };
  assert.throws(() => leerXlsx(strToU8('texto')), error);
  assert.throws(() => leerXlsx(zipSync({ 'archivo.txt': strToU8('texto') })), error);
});

test('lee decimales, entidades, booleanos y fórmulas sin caché con referencias dispersas', () => {
  const bytes = escribirXlsx([{ nombre: 'Primera', filas: [[8175000.25, 0.1 + 0.2, 8175000.1, 1e-8, 'A&<Ñ>']] }]);
  assert.deepEqual(leerXlsx(bytes).filas[0], ['8175000.25', '0.3', '8175000.1', '0.00000001', 'A&<Ñ>']);
  const zip = unzipSync(bytes);
  const ruta = 'xl/worksheets/sheet1.xml';
  const xml = strFromU8(zip[ruta]).replace(/<sheetData>[\s\S]*?<\/sheetData>/, `<sheetData>
    <row r="2"><c r="B2" t="b"><v>1</v></c><c t="str"><v>&#209;</v></c><c r="D2"><f>1+2</f><v/></c>
      <c r="G2" t="inlineStr"><is><r><t>Texto </t></r><r><t>rico</t></r></is></c></row>
  </sheetData>`);
  zip[ruta] = strToU8(xml);
  assert.deepEqual(leerXlsx(zipSync(zip)), {
    hoja: 'Primera', filas: [['', 'TRUE', 'Ñ', '', '', '', 'Texto rico']],
    avisos: ['La celda D2 tiene una fórmula sin valor calculado: abre y guarda el archivo en Excel.'],
  });
});

test('sanitario agrega el área al final y la deja vacía en el ejemplo', () => {
  const { filas } = leerXlsx(plantillaXlsx('sanitario'), 'EJEMPLO');
  assert.equal(filas[0].at(-1), 'ÁREA (ha)');
  const i = filas[0].length - 1;
  assert.ok(filas.slice(1).every((fila) => !fila[i]));
});
