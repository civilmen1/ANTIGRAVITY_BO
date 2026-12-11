const { escribirXlsx } = require('../calc/xlsx');
const { IDF, MATERIALES: MATERIALES_PLUVIALES } = require('../calc/pluvial');
const { UNIONES } = require('../calc/sanitario');
const { MATERIALES, viscosidad } = require('../calc/tuberias');
const { version } = require('../../package.json');
const { redEpanetInp } = require('./epanet');
const { redSwmmInp } = require('./swmm');

const MM = (m) => Number((m * 1000).toPrecision(12));
const RECUBRIMIENTO_RED = 1;

function etiquetas(caracteresInvalidos = /[^A-Za-z0-9_.-]/g) {
  const usados = new Set();
  const cambios = [];
  const asignar = (id) => {
    const base = String(id).replace(caracteresInvalidos, '_') || 'ID';
    let label = base.slice(0, 31);
    for (let i = 2; usados.has(label.toUpperCase()); i++) {
      const sufijo = `_${i}`;
      label = base.slice(0, 31 - sufijo.length) + sufijo;
    }
    usados.add(label.toUpperCase());
    if (label !== id) cambios.push([id, label]);
    return label;
  };
  return { asignar, cambios };
}

function redEtiquetada(nudos, tramos) {
  const { asignar, cambios } = etiquetas();
  const nodos = new Map(nudos.map((n) => [n.id, { ...n, label: asignar(n.id) }]));
  const tubos = tramos.map((t) => ({
    ...t, label: asignar(t.id), inicio: nodos.get(t.a), fin: nodos.get(t.b),
  }));
  return { nodos: [...nodos.values()], tubos, cambios, asignar };
}

const hoja = (nombre, encabezados, filas) => ({ nombre, filas: [encabezados, ...filas] });

function parametros(datos, pasos, unidades, cambios) {
  return hoja('Parametros', ['Parámetro', 'Valor'], [
    ...Object.entries(datos).filter(([, v]) => typeof v === 'string' || Number.isFinite(v)),
    ...Object.entries(unidades),
    ...pasos.map((paso, i) => [`Importación ${i + 1}`, paso]),
    ...cambios.map(([id, label]) => [`Label original: ${id}`, label]),
  ]);
}

const XY = ['Label', 'X', 'Y'];
const ENLACE = ['Label', 'Start Node', 'Stop Node', 'Length', 'Diameter'];
const COORDENADAS = { X: 'm (Este UTM)', Y: 'm (Norte UTM)', Length: 'm', Diameter: 'mm' };
const PASOS = [
  'Abre ModelBuilder y crea una conexión «Excel 2007».',
  'Mapea las columnas por nombre y fija las unidades indicadas en esta hoja.',
  'Key field: Label.',
];

function colectorXlsx(tipo, r) {
  const sanitario = tipo === 'sanitario';
  const { nodos, tubos, cambios, asignar } = redEtiquetada(r.camaras, r.tramos);
  const salientes = new Map(tubos.map((t) => [t.a, t]));
  const entrantes = new Map();
  for (const t of tubos) entrantes.set(t.b, (entrantes.get(t.b) ?? 0) + t.Q);
  const camaras = [], salidas = [], cargas = [];
  for (const c of nodos) {
    const fila = [c.label, c.x, c.y, c.terreno];
    const salida = salientes.get(c.id);
    if (salida) camaras.push([...fila, c.terreno, c.fondo]);
    else salidas.push([...fila, c.fondo]);
    if (sanitario) {
      const caudal = salida ? salida.Q - (entrantes.get(c.id) ?? 0) : c.descarga ?? 0;
      cargas.push([c.label, 'Known Flow', caudal]);
    }
  }
  const nombreCargas = sanitario ? 'Sanitary Loads' : 'Catchments';
  const entrada = r.entrada;
  const idf = sanitario ? {} : entrada.estacion === 'propia' ? entrada.ecuacion :
    IDF.find(({ id }) => id === entrada.estacion);
  return escribirXlsx([
    hoja('Manholes', [...XY, 'Ground Elevation', 'Rim Elevation', 'Invert Elevation'], camaras),
    hoja('Outfalls', [...XY, 'Ground Elevation', 'Invert Elevation'], salidas),
    hoja('Conduits', [...ENLACE, 'Manning n', 'Start Invert Elevation', 'Stop Invert Elevation'],
      tubos.map((t) => [t.label, t.inicio.label, t.fin.label, t.L, MM(t.D), t.n ?? 0.013, t.fondoA, t.fondoB])),
    sanitario ? hoja(nombreCargas, ['Label', 'Load Type', 'Base Flow'], cargas)
      : hoja(nombreCargas, ['Label', 'Outflow Node', 'Area', 'Runoff Coefficient'],
        tubos.filter((t) => t.area_ha > 0).map((t) => [asignar(`A-${t.label}`), t.inicio.label, t.area_ha, t.C])),
    parametros(sanitario ? { ...r.caudales, 'Qsalida (L/s)': r.Qsalida, n: 0.013 }
      : { f: entrada.f, estacion: entrada.estacion, factorClimatico: entrada.factorClimatico,
        n: entrada.n, yDmax: entrada.yDmax, 'IDF c': idf?.c, 'IDF m': idf?.m, 'IDF n': idf?.n,
        ...entrada.escurrimiento }, [
      PASOS[0], `Importa en orden Manholes, Outfalls y Conduits; después ${nombreCargas}.`,
      PASOS[1], PASOS[2],
      ...(sanitario ? ['Alternativa: SewerGEMS/SewerCAD › File › Import › SWMM (.inp).'] : []),
    ], {
      ...COORDENADAS, 'Ground Elevation': 'm', 'Rim Elevation': 'm', 'Invert Elevation': 'm',
      'Start Invert Elevation': 'm', 'Stop Invert Elevation': 'm', 'Manning n': 's/m^(1/3)',
      ...(sanitario ? { 'Base Flow': 'L/s' } : { Area: 'ha', 'Runoff Coefficient': 'adimensional' }),
    }, cambios),
  ]);
}

const xml = (s) => String(s).replace(/[<>&"']/g, (c) =>
  ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c]);

function colectorLandXml(tipo, r, meta) {
  const { nodos, tubos, cambios } = redEtiquetada(r.camaras, r.tramos);
  const sanitario = tipo === 'sanitario';
  const nombre = sanitario ? 'Sanitario' : 'Pluvial';
  const [fecha, hora] = new Date().toISOString().slice(0, 19).split('T');
  const invert = new Map(nodos.map((n) => [n.id, []]));
  for (const t of tubos) {
    invert.get(t.a).push(`<Invert elev="${t.fondoA}" flowDir="out" refPipe="${t.label}"/>`);
    invert.get(t.b).push(`<Invert elev="${t.fondoB}" flowDir="in" refPipe="${t.label}"/>`);
  }
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<LandXML xmlns="http://www.landxml.org/schema/LandXML-1.2" version="1.2" date="${fecha}" time="${hora}">`,
    '<Units><Metric areaUnit="squareMeter" linearUnit="meter" volumeUnit="cubicMeter" temperatureUnit="celsius" pressureUnit="kiloPascals" diameterUnit="millimeter"/></Units>',
    `<Project name="${xml(meta.proyecto || nombre)}"/>`,
    `<Application name="FRAVA Agua" version="${xml(meta.version || version)}"/>`,
    ...cambios.map(([id, label]) => `<!-- ID ${xml(id).replace(/-/g, '&#45;')} → ${label.replace(/-/g, '&#45;')} -->`),
    `<PipeNetworks><PipeNetwork name="${nombre}" pipeNetType="${sanitario ? 'sanitary' : 'storm'}"><Structs>`,
    ...nodos.map((c) => `<Struct name="${c.label}" elevRim="${c.terreno}" elevSump="${c.fondo}">`
      + `<Center>${c.y} ${c.x}</Center><CircStruct diameter="1200"/>${invert.get(c.id).join('')}</Struct>`),
    '</Structs><Pipes>',
    ...tubos.map((t) => {
      const material = sanitario ? UNIONES.find(([id]) => id === r.caudales.union)?.[1].split(' · ')[0]
        : MATERIALES_PLUVIALES.find(([, n]) => n === t.n)?.[0];
      return `<Pipe name="${t.label}" refStart="${t.inicio.label}" refEnd="${t.fin.label}" length="${t.L}" slope="${t.S}">`
        + `<CircPipe diameter="${MM(t.D)}"${material ? ` material="${xml(material)}"` : ''}/></Pipe>`;
    }),
    '</Pipes></PipeNetwork></PipeNetworks></LandXML>', '',
  ].join('\n');
}

function puntosPnezd(puntos) {
  const campo = (valor) => {
    const texto = String(valor).replace(/[\r\n]+/g, ' ');
    return /[",]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
  };
  const numeros = puntos.map(({ id }) => /^\d+$/.test(id) && Number(id) <= 4294967295 ? Number(id) : 0);
  const reservados = new Set(numeros);
  const usados = new Set();
  let siguiente = 1;
  return puntos.map((p, i) => {
    let numero = numeros[i];
    if (!numero || usados.has(numero)) {
      while (reservados.has(siguiente)) siguiente++;
      numero = siguiente++;
    }
    usados.add(numero);
    return [numero, p.y, p.x, p.z, p.descripcion || p.id].map(campo).join(',');
  }).join('\n') + '\n';
}

function modeloAduccion(r, tabla, incluirCamaras) {
  const { perfil, inicial, Q, material } = r.entrada;
  const puntos = new Map(tabla.puntos.map((p) => [p.id, p]));
  const salientes = new Map(tabla.tramos.map((t) => [t.a, t.b]));
  const topografia = new Map();
  let punto = tabla.puntos.find((p) => !p.anteriores.length);
  for (const [progresiva] of perfil) {
    topografia.set(progresiva, punto);
    punto = puntos.get(salientes.get(punto.id));
  }
  const { asignar, cambios } = etiquetas();
  const labels = new Map([...topografia].map(([x, p]) => [x, asignar(p.id)]));
  const camaras = new Set(incluirCamaras ? r.camaras.map((c) => c.x) : []);
  const estaciones = [...new Set([...topografia.keys(), ...r.tramos.map((t) => t.desde), ...camaras])].sort((a, b) => a - b);
  const hidraulica = new Map();
  for (const p of r.puntos) {
    if (!hidraulica.has(p.x)) hidraulica.set(p.x, []);
    hidraulica.get(p.x).push(p);
  }
  const { C, k_mm } = MATERIALES[material];
  const nodos = [], tubos = [], valvulas = [];
  let intervalo = 0;
  let anterior;
  for (const [i, x] of estaciones.entries()) {
    while (x > perfil[intervalo + 1][0]) intervalo++;
    const [x0] = perfil[intervalo], [x1] = perfil[intervalo + 1];
    const a = topografia.get(x0), b = topografia.get(x1);
    const f = (x - x0) / (x1 - x0);
    const terreno = a.z + (b.z - a.z) * f;
    const posicion = { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, terreno };
    const [antes, ...resto] = hidraulica.get(x);
    const despues = resto.at(-1) ?? antes;
    const reservorio = i === 0;
    const label = labels.get(x) ?? asignar(`P-${i + 1}`);
    const nodo = { ...posicion, label, reservorio, demanda: i === estaciones.length - 1 ? Q : 0,
      cota: reservorio ? inicial : incluirCamaras ? antes.tubo : terreno,
      presion: reservorio ? 0 : antes.pDin };
    nodos.push(nodo);
    if (anterior) {
      const tramo = r.tramos.find((t) => x > t.desde && x <= t.hasta);
      tubos.push({
        label: asignar(`${anterior.nodo.label}-${label}`), inicio: anterior.nodo, fin: nodo,
        L: x - anterior.x, D: tramo.D, material, C, k_mm,
      });
    }
    anterior = { x, nodo };
    if (camaras.has(x)) {
      const salida = { ...nodo, label: asignar(`${label}-salida`), cota: despues.tubo, presion: despues.pDin };
      nodos.push(salida);
      valvulas.push({ label: asignar(`PBV-${label}`), inicio: nodo, fin: salida,
        D: antes.D, perdida: antes.piezo - despues.piezo });
      anterior.nodo = salida;
    }
  }
  return { nodos, tubos, valvulas, cambios };
}

function aduccionEpanet(r, tabla, meta = {}) {
  const { nodos, tubos, valvulas, cambios } = modeloAduccion(r, tabla, true);
  const dw = r.entrada.metodo === 'dw';
  const secciones = {
    TITLE: [String(meta.proyecto || 'Aducción').replace(/[\r\n;\[\]]/g, ' '),
      ...cambios.map(([id, label]) => `; ID ${JSON.stringify(id)} → ${label}`)],
    JUNCTIONS: nodos.slice(1).map((n) => `${n.label} ${n.cota} ${n.demanda}`),
    RESERVOIRS: [`${nodos[0].label} ${nodos[0].cota}`],
    PIPES: tubos.map((t) => [t.label, t.inicio.label, t.fin.label, t.L, MM(t.D), dw ? t.k_mm : t.C, 0, 'Open'].join(' ')),
    VALVES: valvulas.map((v) => [v.label, v.inicio.label, v.fin.label, MM(v.D), 'PBV', v.perdida, 0].join(' ')),
    OPTIONS: ['Units LPS', `Headloss ${dw ? 'D-W' : 'H-W'}`, 'Accuracy 0.00001', 'Demand Model DDA'],
    COORDINATES: nodos.map((n) => `${n.label} ${n.x} ${n.y}`),
    END: [],
  };
  if (dw) secciones.OPTIONS.push(`Viscosity ${viscosidadRelativa(r.entrada.temperatura)}`);
  return {
    inp: Object.entries(secciones).map(([nombre, filas]) => [`[${nombre}]`, ...filas, ''].join('\n')).join('\n'),
    presiones: Object.fromEntries(nodos.map((n) => [n.label, n.presion])),
  };
}

function viscosidadRelativa(temperatura) {
  // EPANET 2.2 expresa la viscosidad como múltiplo de 1.1e-5 ft²/s.
  return viscosidad(temperatura) / (1.1e-5 * 0.3048 ** 2);
}

function presionXlsx(tipo, r, modelo) {
  const { nodos, tubos, cambios } = modelo;
  const red = tipo === 'red';
  const uniones = [], reservorios = [];
  for (const n of nodos) {
    const fila = [n.label, n.x, n.y, n.cota];
    if (n.reservorio) reservorios.push(fila);
    else uniones.push([...fila, n.demanda]);
  }
  const datos = red ? { Pf: r.Pf, conexiones: r.conexiones, 'Caudal de diseño (L/s)': r.Qdis,
    'Demanda (L/s)': r.Qdemanda, 'Recubrimiento DXF (m)': RECUBRIMIENTO_RED }
    : { 'Demanda (L/s)': r.entrada.Q, 'Nivel inicial (m)': r.entrada.inicial, metodo: r.entrada.metodo,
      'Temperatura (°C)': r.entrada.temperatura, 'Recubrimiento DXF (m)': r.entrada.recubrimiento,
      'Rugosidad Darcy–Weisbach (mm)': r.entrada.metodo === 'dw' ? MATERIALES[r.entrada.material].k_mm : undefined };
  return escribirXlsx([
    hoja('Junctions', [...XY, 'Elevation', 'Demand'], uniones),
    hoja('Reservoirs', [...XY, 'Elevation'], reservorios),
    hoja('Pipes', [...ENLACE, 'Material', 'Hazen-Williams C'],
      tubos.map((t) => [t.label, t.inicio.label, t.fin.label, t.L, MM(t.D), MATERIALES[t.material].nombre, t.C])),
    parametros(datos, [
      PASOS[0], 'Importa Reservoirs y Junctions antes que Pipes.', PASOS[1], PASOS[2],
      'Alternativa: WaterCAD › File › Import › EPANET (.inp).',
    ], { ...COORDENADAS, Elevation: 'm (nivel de agua en Reservoirs)', Demand: 'L/s', 'Hazen-Williams C': 'adimensional' }, cambios),
  ]);
}

function tuberiasDxf(tubos, recubrimiento) {
  const dxf = [];
  const agregar = (...pares) => { dxf.push(...pares); };
  const seccion = (nombre) => agregar(0, 'SECTION', 2, nombre);
  const capas = new Set(tubos.map((t) => `TUB-${MM(t.D)}`));
  let siguiente = 256;
  const handle = () => (siguiente++).toString(16).toUpperCase();
  seccion('HEADER');
  agregar(9, '$ACADVER', 1, 'AC1024', 9, '$INSUNITS', 70, 6, 0, 'ENDSEC');
  seccion('TABLES');
  agregar(0, 'TABLE', 2, 'LAYER', 5, handle(), 100, 'AcDbSymbolTable', 70, capas.size);
  for (const capa of capas) {
    agregar(0, 'LAYER', 5, handle(), 100, 'AcDbSymbolTableRecord', 100, 'AcDbLayerTableRecord',
      2, capa, 70, 0, 62, 7, 6, 'Continuous');
  }
  agregar(0, 'ENDTAB', 0, 'ENDSEC');
  seccion('ENTITIES');
  for (const t of tubos) {
    const capa = `TUB-${MM(t.D)}`;
    const polilinea = handle();
    agregar(0, 'POLYLINE', 5, polilinea, 100, 'AcDbEntity', 8, capa, 100, 'AcDb3dPolyline',
      66, 1, 10, 0, 20, 0, 30, 0, 70, 8);
    for (const n of [t.inicio, t.fin]) {
      agregar(0, 'VERTEX', 5, handle(), 330, polilinea, 100, 'AcDbEntity', 8, capa, 100, 'AcDbVertex',
        100, 'AcDb3dPolylineVertex', 10, n.x, 20, n.y, 30, (n.terreno ?? n.cota) - recubrimiento, 70, 32);
    }
    agregar(0, 'SEQEND', 5, handle(), 330, polilinea, 100, 'AcDbEntity', 8, capa);
  }
  agregar(0, 'ENDSEC', 0, 'EOF', '');
  return dxf.join('\n');
}

function sanitarioSwmm(r, meta) {
  // El escritor SWMM existente admite un subconjunto de los caracteres de EPANET.
  const { asignar, cambios } = etiquetas(/[^A-Za-z0-9_-]/g);
  const ids = new Map(r.camaras.map((c) => [c.id, asignar(c.id)]));
  const camaras = r.camaras.map((c) => ({ ...c, id: ids.get(c.id) }));
  const tramos = r.tramos.map((t) => ({ ...t, id: asignar(t.id), a: ids.get(t.a), b: ids.get(t.b) }));
  const inp = redSwmmInp({ ...r, camaras, tramos }, meta);
  const comentarios = cambios.map(([id, label]) => `; ID ${JSON.stringify(id)} → ${label}\n`).join('');
  return inp.replace('[TITLE]\n', '[TITLE]\n' + comentarios);
}

function exportarAgua(tipo, formato, r, tabla, meta = {}) {
  if (!r.ok) throw new RangeError('Se requiere un cálculo válido para exportar.');
  switch (formato) {
    case 'pnezd': return puntosPnezd(tabla.puntos);
    case 'landxml': return colectorLandXml(tipo, r, meta);
    case 'swmm': return sanitarioSwmm(r, meta);
    case 'epanet': return tipo === 'red' ? redEpanetInp(r, meta) : aduccionEpanet(r, tabla, meta).inp;
    case 'sewercad': return colectorXlsx(tipo, r);
    case 'watercad':
    case 'dxf': {
      const modelo = tipo === 'red' ? redEtiquetada(r.nudos, r.tramos) : modeloAduccion(r, tabla, false);
      return formato === 'dxf'
        ? tuberiasDxf(modelo.tubos, tipo === 'red' ? RECUBRIMIENTO_RED : r.entrada.recubrimiento)
        : presionXlsx(tipo, r, modelo);
    }
    default: throw new RangeError(`Formato de exportación desconocido: ${formato}`);
  }
}

module.exports = { exportarAgua, aduccionEpanet };
