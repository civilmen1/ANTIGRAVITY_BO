const assert = require('node:assert/strict');
const { test } = require('node:test');
const { execFileSync, spawnSync } = require('node:child_process');
const { mkdtempSync, readFileSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { zipSync, unzipSync, strFromU8 } = require('fflate');
const { leerXlsx, escribirXlsx } = require('../src/calc/xlsx');
const { manning } = require('../src/calc/colector');
const { calcularAduccion } = require('../src/calc/aduccion');
const { calcularSanitario } = require('../src/calc/sanitario');
const { leerTablaPuntos } = require('../src/calc/tablaPuntos');
const { exportarAgua, aduccionEpanet } = require('../src/draw/exportaciones');
const { calcularCasos } = require('../tools/exportaciones_agua');
const { casosAduccionTabla, casosColectorTabla, ESTE, NORTE } = require('../tools/casos_agua');

const casos = calcularCasos();
const XY = 'Label,X,Y';
const TUBOS = 'Label,Start Node,Stop Node,Length,Diameter';
const COLECTOR = {
  Manholes: XY + ',Ground Elevation,Rim Elevation,Invert Elevation',
  Outfalls: XY + ',Ground Elevation,Invert Elevation',
  Conduits: TUBOS + ',Manning n,Start Invert Elevation,Stop Invert Elevation',
};
const PRESION = {
  Junctions: XY + ',Elevation,Demand', Reservoirs: XY + ',Elevation',
  Pipes: TUBOS + ',Material,Hazen-Williams C',
};

const RESULTADOS = 'Resultados SewerCAD';
const CAB_RESULTADOS = 'Label,Flow (L/s),Velocity (m/s),Depth/Rise,Tractive Stress (Pa)';
const CAB_COMPARACION = 'Tramo,Q app,Q SewerCAD,Dif. Q %,V app,V SewerCAD,Dif. V %,h/D app,h/D SewerCAD,Dif. h/D,τ app,τ SewerCAD,Dif. τ %';
function cabecerasVerificacion(tipo) {
  const lluvia = tipo === 'pluvial' ? 'Área propia,Área acumulada,C,Te,Tt,Intensidad,' : '';
  const camaras = tipo === 'pluvial' ? 'Altura cámara inicial,Altura cámara final,Caída,' : '';
  return 'Tramo,De,A,Longitud,' + lluvia +
    'Q diseño,Cota terreno inicial,Cota terreno final,Cota solera inicial,Cota solera final,' + camaras +
    'Pendiente,Diámetro,Qll,Vll,Qp/Qll,Velocidad real,h/D,Tensión tractiva,Cumple,Observación';
}

function libro(tipo, archivo, encabezados) {
  const { r, tabla } = casos[tipo];
  const bytes = exportarAgua(tipo, archivo, r, tabla);
  const esperadas = { ...encabezados, Parametros: 'Parámetro,Valor' };
  if (archivo === 'sewercad') Object.assign(esperadas, {
    Verificacion: cabecerasVerificacion(tipo), Comparacion: CAB_COMPARACION, [RESULTADOS]: CAB_RESULTADOS,
  });
  const xml = strFromU8(unzipSync(bytes)['xl/workbook.xml']);
  assert.deepEqual([...xml.matchAll(/<sheet name="([^"]+)"/g)].map((m) => m[1]), archivo === 'sewercad' ? [...Object.keys(esperadas), 'Instrucciones'] : Object.keys(esperadas));
  return Object.fromEntries(Object.entries(esperadas).map(([nombre, cabecera]) => {
    const { hoja, filas } = leerXlsx(bytes, nombre);
    assert.equal(hoja, nombre);
    assert.deepEqual(filas[0], cabecera.split(','));
    return [nombre, filas.slice(1)];
  }));
}

test('Excel sanitario: encabezados, descarga, cargas y soleras', () => {
  const hojas = libro('sanitario', 'sewercad', { ...COLECTOR, 'Sanitary Loads': 'Label,Load Type,Base Flow' });
  assert.equal(hojas.Outfalls.length, 1);
  assert.ok(hojas['Sanitary Loads'].every((fila) => fila[1] === 'Known Flow'));
  assert.ok(Math.abs(hojas['Sanitary Loads'].reduce((s, fila) => s + Number(fila[2]), 0) - casos.sanitario.r.Qsalida) < 1e-9);
  assert.deepEqual(hojas.Conduits.map((fila) => fila.slice(6).map(Number)), casos.sanitario.r.tramos.map((t) => [t.fondoA, t.fondoB]));
  const r = calcularSanitario(casosColectorTabla.colector_caidas);
  const bytes = exportarAgua('sanitario', 'sewercad', r);
  const fondos = new Map(['Manholes', 'Outfalls'].flatMap((nombre) => leerXlsx(bytes, nombre).filas.slice(1)
    .map((fila) => [fila[0], fila.at(-1)])));
  assert.ok(leerXlsx(bytes, 'Conduits').filas.slice(1).some((fila) => Number(fila[7]) > Number(fondos.get(fila[2]))));
});

test('Excel pluvial: encabezados, áreas y cámaras de inicio', () => {
  const { Catchments, 'Known Flows': caudales } = libro('pluvial', 'sewercad', {
    ...COLECTOR, Catchments: 'Label,Outflow Node,Area,Runoff Coefficient,Time of Concentration,Intensity',
    'Known Flows': 'Label,Known Flow',
  });
  const tramos = casos.pluvial.r.tramos;
  assert.equal(Catchments.reduce((s, fila) => s + Number(fila[2]), 0), tramos.reduce((s, t) => s + t.area_ha, 0));
  assert.deepEqual(Catchments.map((fila) => fila[1]), tramos.map((t) => t.a));
  for (const [i, t] of tramos.entries()) {
    assert.ok(Math.abs(Number(Catchments[i][4]) - t.te) < 1e-9);
    assert.ok(Math.abs(Number(Catchments[i][5]) - t.i) < 1e-9);
    const caudalLocal = Number(caudales.find(([label]) => label === t.a)[1]);
    const caudalEntrante = tramos.filter((afluente) => afluente.b === t.a).reduce((q, afluente) => q + afluente.Q, 0);
    assert.ok(Math.abs(caudalLocal + caudalEntrante - t.Q) < 1e-9);
  }
  assert.ok(Math.abs(caudales.reduce((s, fila) => s + Number(fila[1]), 0) - tramos.at(-1).Q) < 1e-9);
});

test('Excel WaterCAD: encabezados y demandas de red y aducción', () => {
  for (const tipo of ['red', 'aduccion']) {
    const { Junctions, Reservoirs, Pipes } = libro(tipo, 'watercad', PRESION);
    const { r } = casos[tipo];
    assert.equal(Reservoirs.length, 1);
    assert.ok(Pipes.length > 0);
    assert.equal(Junctions.reduce((s, fila) => s + Number(fila[4]), 0), tipo === 'red' ? r.Qdemanda : r.entrada.Q);
  }
});

test('LandXML: orden Norte Este, XML bien formado y soleras por tubo', () => {
  for (const tipo of ['sanitario', 'pluvial']) {
    const { r, tabla } = casos[tipo];
    const xml = exportarAgua(tipo, 'landxml', r, tabla, { proyecto: 'Agua & <Saneamiento>' });
    const abiertos = [];
    for (const [, cierre, etiqueta, vacia] of xml.matchAll(/<(\/?)([A-Za-z]+)(?: [^<>]*?)?(\/?)>/g)) {
      if (cierre) assert.equal(abiertos.pop(), etiqueta);
      else if (!vacia) abiertos.push(etiqueta);
    }
    assert.deepEqual(abiertos, []);
    assert.match(xml, /Agua &amp; &lt;Saneamiento&gt;/);
    assert.deepEqual([...xml.matchAll(/<Center>([^ ]+) ([^<]+)<\/Center>/g)]
      .map(([, n, e]) => [Number(n), Number(e)]), r.camaras.map((c) => [c.y, c.x]));
    const invert = [...xml.matchAll(/<Invert elev="([^"]+)" flowDir="(out|in)" refPipe="([^"]+)"/g)];
    for (const t of r.tramos) {
      assert.deepEqual(invert.filter((i) => i[3] === t.id).map((i) => [i[2], Number(i[1])]).sort(),
        [['in', t.fondoB], ['out', t.fondoA]]);
    }
  }
});

test('Labels con espacios: se registran las sustituciones y las colisiones', () => {
  const { r } = casos.sanitario;
  const reemplazar = (id) => ({ C1: 'C 1', C2: 'C_1' })[id] ?? id;
  const renombrado = {
    ...r, camaras: r.camaras.map((c) => ({ ...c, id: reemplazar(c.id) })),
    tramos: r.tramos.map((t) => ({ ...t, a: reemplazar(t.a), b: reemplazar(t.b) })),
  };
  const bytes = exportarAgua('sanitario', 'sewercad', renombrado);
  const filas = leerXlsx(bytes, 'Parametros').filas;
  assert.deepEqual(filas.filter(([k]) => k.startsWith('Label original')), [
    ['Label original: C 1', 'C_1'], ['Label original: C_1', 'C_1_2'],
  ]);
  assert.deepEqual(leerXlsx(bytes, 'Conduits').filas[1].slice(1, 3), ['C_1', 'C_1_2']);
  assert.match(exportarAgua('sanitario', 'swmm', renombrado), /; ID "C 1" → C_1/);
});

test('PNEZD: una fila por punto, orden P,N,E,Z,D y números únicos', () => {
  for (const [tipo, { r, tabla }] of Object.entries(casos)) {
    const csv = exportarAgua(tipo, 'pnezd', r, tabla);
    assert.deepEqual(csv.trimEnd().split('\n').map((fila) => fila.split(',')), tabla.puntos.map((p, i) =>
      [i + 1, p.y, p.x, p.z, p.descripcion || p.id].map(String)));
  }
  const { r } = casos.red;
  const tabla = { puntos: [
    { id: 'C1', y: NORTE, x: ESTE, z: 100, descripcion: 'Pozo, "principal"' },
    { id: '1', y: NORTE, x: ESTE, z: 101 },
  ] };
  assert.equal(exportarAgua('red', 'pnezd', r, tabla),
    `2,${NORTE},${ESTE},100,"Pozo, ""principal"""\n1,${NORTE},${ESTE},101,1\n`);
});

test('EPANET: PBV por cámara y división en cambios de diámetro', () => {
  const largo = casos.aduccion;
  const { inp, presiones } = aduccionEpanet(largo.r, largo.tabla);
  const pbv = [...inp.matchAll(/^(\S+) (\S+) (\S+) \S+ PBV (\S+) 0$/gm)];
  assert.equal(pbv.length, largo.r.camaras.length);
  for (const [, , antes, despues, perdida] of pbv) {
    assert.ok(Number(perdida) > 0);
    assert.ok(Math.abs(presiones[antes] - Number(perdida)) < 1e-9);
    assert.equal(presiones[despues], 0);
  }
  const entrada = casosAduccionTabla.diametros;
  const tabla = leerTablaPuntos(entrada.perfil.map(([x, z], i) =>
    [String(i + 1), NORTE, ESTE + x, z, '', i ? String(i) : '']));
  const combinado = calcularAduccion(entrada);
  const salida = aduccionEpanet(combinado, tabla);
  assert.match(salida.inp, /^P-3 \S+ 0$/m);
  assert.match(salida.inp, new RegExp(`^P-3 ${ESTE + entrada.L1} ${NORTE}$`, 'm'));
  assert.match(salida.inp, /^\S+ 2 P-3 110 101\.6 /m);
  assert.match(salida.inp, /^\S+ P-3 3 30 76\.2 /m);
});

test('EPANET Darcy–Weisbach conserva el método y la rugosidad del material en mm', () => {
  const { r, tabla } = casos.aduccion;
  const dw = calcularAduccion({ ...r.entrada, metodo: 'dw' });
  assert.ok(dw.ok);
  const { inp } = aduccionEpanet(dw, tabla);
  assert.match(inp, /^Headloss D-W$/m);
  assert.match(inp, /^Viscosity [0-9.]+$/m);
  const tubos = inp.split('[PIPES]\n')[1].split('\n\n')[0].split('\n');
  assert.ok(tubos.every((linea) => linea.split(' ')[5] === '0.01'));
});

function rutaHoja(libroXml, nombre) {
  const hojas = [...libroXml.matchAll(/<sheet name="([^"]+)" sheetId="(\d+)"/g)];
  const hoja = hojas.find(([, label]) => label === nombre);
  assert.ok(hoja, nombre);
  return { ruta: `xl/worksheets/sheet${hoja[2]}.xml`, indice: Number(hoja[2]) };
}

test('Verificación por tramo y fórmulas de comparación en ambos colectores', () => {
  for (const tipo of ['sanitario', 'pluvial']) {
    const { r } = casos[tipo];
    const bytes = exportarAgua(tipo, 'sewercad', r);
    const [encabezados, ...verificacion] = leerXlsx(bytes, 'Verificacion').filas;
    const conduits = leerXlsx(bytes, 'Conduits').filas.slice(1);
    assert.equal(verificacion.length, r.tramos.length);
    assert.equal(leerXlsx(bytes, RESULTADOS).filas.length, 1);
    assert.match(leerXlsx(bytes, 'Instrucciones').filas.flat().join(' '), /ModelBuilder.*Analysis.*FlexTable/);
    for (const [i, t] of r.tramos.entries()) {
      const fila = Object.fromEntries(encabezados.map((nombre, j) => [nombre, verificacion[i][j]]));
      const { Qll, Vll } = manning({ D: t.D, S: t.S, n: t.n, Q: 0 });
      for (const [nombre, valor] of Object.entries({
        'Q diseño': t.Q, 'Velocidad real': t.v, 'h/D': t.yD, 'Tensión tractiva': t.tau,
        Pendiente: t.S * 1000, Diámetro: t.D * 1000, 'Cota solera inicial': t.fondoA,
        'Cota solera final': t.fondoB, Qll: Qll * 1000, Vll, 'Qp/Qll': t.Q / (Qll * 1000),
      })) assert.ok(Math.abs(Number(fila[nombre]) - valor) < 1e-9, `${tipo} ${t.id} ${nombre}`);
      assert.equal(fila.Tramo, conduits[i][0]);
      assert.equal(fila.Cumple, 'Sí');
    }
    const partes = unzipSync(bytes);
    const libroXml = strFromU8(partes['xl/workbook.xml']);
    assert.match(libroXml, /<calcPr fullCalcOnLoad="1"\/>/);
    const xml = strFromU8(partes[rutaHoja(libroXml, 'Comparacion').ruta]);
    assert.equal([...xml.matchAll(/<f>IFERROR\(IF\(COUNT\(INDEX\(.*?MATCH\(/g)].length, 4 * r.tramos.length);
    assert.match(xml, /Resultados SewerCAD/);
    assert.equal([...xml.matchAll(/<conditionalFormatting /g)].length, 4);
  }
});

const soffice = ['soffice', 'libreoffice'].find((bin) => spawnSync(bin, ['--version']).status === 0);
test('LibreOffice recalcula las diferencias tras pegar la FlexTable en orden inverso', {
  skip: soffice ? false : 'LibreOffice no está instalado',
}, () => {
  for (const tipo of ['sanitario', 'pluvial']) {
    const { r } = casos[tipo];
    const bytes = exportarAgua(tipo, 'sewercad', r);
    const partes = unzipSync(bytes);
    const libroXml = strFromU8(partes['xl/workbook.xml']);
    const labels = leerXlsx(bytes, 'Conduits').filas.slice(1).map(([label]) => label);
    const filas = r.tramos.map((t, i) => [labels[i], t.Q, t.v, t.yD, t.tau]).reverse();
    const pegado = escribirXlsx([{ nombre: RESULTADOS, filas: [CAB_RESULTADOS.split(','), ...filas] }]);
    partes[rutaHoja(libroXml, RESULTADOS).ruta] = unzipSync(pegado)['xl/worksheets/sheet1.xml'];
    const carpeta = mkdtempSync(join(tmpdir(), 'frava-verificacion-'));
    try {
      const entrada = join(carpeta, 'pegado.xlsx');
      writeFileSync(entrada, zipSync(partes));
      const { indice } = rutaHoja(libroXml, 'Comparacion');
      const filtro = `csv:Text - txt - csv (StarCalc):44,34,76,1,,0,false,true,false,false,false,${indice}`;
      execFileSync(soffice, [
        `-env:UserInstallation=file://${join(carpeta, 'perfil')}`, '--headless',
        '--convert-to', filtro, '--outdir', carpeta, entrada,
      ], { timeout: 120000 });
      const csv = readFileSync(join(carpeta, 'pegado-Comparacion.csv'), 'utf8').trimEnd().split(/\r?\n/);
      assert.equal(csv[0], CAB_COMPARACION);
      for (const [i, label] of labels.entries()) {
        const celdas = csv[i + 1].split(',');
        assert.equal(celdas[0], label);
        for (const j of [3, 6, 9, 12]) {
          assert.ok(celdas[j] && Math.abs(Number(celdas[j])) < 1e-9, csv[i + 1]);
        }
      }
    } finally {
      rmSync(carpeta, { recursive: true, force: true });
    }
  }
});
