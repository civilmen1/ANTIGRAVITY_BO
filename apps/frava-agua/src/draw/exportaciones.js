const { prepararPlant3d, listasPid, dxfPid, escribirPcf } = require('./plant3d');
const { escribirXlsx, letraColumna } = require('../calc/xlsx');
const { manning } = require('../calc/colector');
const { IDF, pendienteMinimaPluvial, MATERIALES: MATERIALES_PLUVIALES } = require('../calc/pluvial');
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

const RESULTADOS = 'Resultados SewerCAD';
const ENCABEZADOS_RESULTADOS = ['Label', 'Flow (L/s)', 'Velocity (m/s)', 'Depth/Rise', 'Tractive Stress (Pa)'];
const HIDRAULICA = [
  { campo: 'Q', nombre: 'Q', diferencia: 'Dif. Q %', limite: 5, porcentaje: true },
  { campo: 'v', nombre: 'V', diferencia: 'Dif. V %', limite: 5, porcentaje: true },
  { campo: 'yD', nombre: 'h/D', diferencia: 'Dif. h/D', limite: 0.05 },
  { campo: 'tau', nombre: 'τ', diferencia: 'Dif. τ %', limite: 10, porcentaje: true },
];

function verificacion(tubos, sanitario, entrada) {
  const encabezados = ['Tramo', 'De', 'A', 'Longitud',
    ...(sanitario ? [] : ['Área propia', 'Área acumulada', 'C', 'Te', 'Tt', 'Intensidad']),
    'Q diseño', 'Cota terreno inicial', 'Cota terreno final', 'Cota solera inicial', 'Cota solera final',
    ...(sanitario ? [] : ['Altura cámara inicial', 'Altura cámara final', 'Caída']),
    'Pendiente', 'Diámetro', 'Qll', 'Vll', 'Qp/Qll', 'Velocidad real', 'h/D', 'Tensión tractiva', 'Cumple', 'Observación'];
  const verificacionHoja = hoja('Verificacion', encabezados, tubos.map((t) => {
    const { Qll, Vll } = manning({ D: t.D, S: t.S, n: t.n, Q: 0 });
    const limiteYD = sanitario ? (t.v > t.Vc ? 0.50 : 0.75) : entrada.yDmax;
    const pendienteMin = sanitario ? t.Smin : pendienteMinimaPluvial(t.D);
    const tensionMin = sanitario ? t.tauMin : 1.5;
    const fallas = [];
    if (t.yD > limiteYD + 1e-9) fallas.push(`h/D supera ${limiteYD}`);
    if (t.v > 5 + 1e-9) fallas.push('Velocidad supera 5 m/s');
    if (!t.tablaInicial && t.tau < tensionMin - 1e-9) fallas.push(`Tensión tractiva menor que ${tensionMin} Pa`);
    if (t.S < pendienteMin - 1e-12) fallas.push('Pendiente inferior a la mínima');
    const valores = [t.label, t.inicio.label, t.fin.label, t.L,
      ...(sanitario ? [] : [t.area_ha, t.A, t.C, t.te, t.tt, t.i]),
      t.Q, t.inicio.terreno, t.fin.terreno, t.fondoA, t.fondoB,
      ...(sanitario ? [] : [t.inicio.profundidad, t.fin.profundidad,
        t.fin.caidas?.find(({ tramo }) => tramo === t.id)?.caida]),
      t.S * 1000, MM(t.D), Qll * 1000, Vll, t.Q / (Qll * 1000), t.v, t.yD, t.tau];
    const sinCalcular = encabezados.filter((_, i) => i < valores.length && valores[i] == null);
    const notas = [...fallas, ...sinCalcular.map((nombre) => `${nombre} (no calculado)`)];
    return [...valores, fallas.length ? 'No' : 'Sí', notas.join('. ')];
  }));
  const formatos = { Pendiente: '0.000', 'h/D': '0.000', 'Qp/Qll': '0.000', Diámetro: '0' };
  return { ...verificacionHoja, numFmt: encabezados.map((nombre) => formatos[nombre] ?? '0.00') };
}

function comparacion(tubos) {
  const encabezados = ['Tramo', ...HIDRAULICA.flatMap(({ nombre, diferencia }) =>
    [`${nombre} app`, `${nombre} SewerCAD`, diferencia])];
  const filas = tubos.map((t, i) => {
    const fila = i + 2;
    return [t.label, ...HIDRAULICA.flatMap(({ campo, porcentaje }, j) => {
      const columna = letraColumna(j + 1);
      const rango = `'${RESULTADOS}'!${columna}$2:${columna}$1048576`;
      const indice = `INDEX(${rango},MATCH($A${fila},'${RESULTADOS}'!$A$2:$A$1048576,0))`;
      const app = letraColumna(1 + 3 * j) + fila;
      const externo = letraColumna(2 + 3 * j) + fila;
      const diferencia = porcentaje ? `IF(${externo}=${app},0,(${externo}-${app})/${app}*100)` : `${externo}-${app}`;
      return [
        t[campo],
        { formula: `IFERROR(IF(COUNT(${indice})=0,"",${indice}),"")`, entrada: true },
        { formula: `IFERROR(IF(COUNT(${app},${externo})<2,"",${diferencia}),"")` },
      ];
    })];
  });
  const resaltados = HIDRAULICA.map(({ limite }, j) => {
    const columna = letraColumna(3 + 3 * j);
    return { rango: `${columna}2:${columna}${tubos.length + 1}`,
      formula: `IF(ISNUMBER(${columna}2),ABS(${columna}2)>${limite},FALSE)` };
  });
  return {
    ...hoja('Comparacion', encabezados, [...filas,
      ['', 'Tolerancias de comparación entre programas (criterios de diseño en Verificacion).'],
      ['', 'Q y V ±5 %, h/D ±0,05 y τ ±10 %. Pega los datos en Resultados SewerCAD.'],
      ['', 'Si el valor de la app es cero y el de SewerCAD difiere, el porcentaje queda vacío.']]),
    anchos: encabezados.map(() => 19), congelarFila1: true, resaltados,
    numFmt: [null, ...HIDRAULICA.flatMap(({ campo }) => {
      const formato = campo === 'yD' ? '0.000' : '0.00';
      return [formato, formato, '0.00'];
    })],
  };
}

const instrucciones = {
  nombre: 'Instrucciones', anchos: [115],
  filas: [
    ['Importa con ModelBuilder y usa la geometría y las cargas de la planilla.'],
    ['En Calculation Options elige Analysis para conservar diámetros y soleras.'],
    ['Calcula.'],
    ['Abre la FlexTable de Conduits con Label, Flow, Velocity, Depth/Rise y Tractive Stress.'],
    ['Pega esas columnas en Resultados SewerCAD a partir de A2, en L/s, m/s, fracción y Pa.'],
    ['Consulta las diferencias por Label en Comparacion.'],
  ],
};

function colectorXlsx(tipo, r) {
  const sanitario = tipo === 'sanitario';
  const { nodos, tubos, cambios, asignar } = redEtiquetada(r.camaras, r.tramos);
  const salientes = new Map(tubos.map((t) => [t.a, t]));
  const entrantes = new Map();
  for (const t of tubos) entrantes.set(t.b, (entrantes.get(t.b) ?? 0) + t.Q);
  const camaras = [], salidas = [], cargas = [], caudalesConocidos = [];
  for (const c of nodos) {
    const fila = [c.label, c.x, c.y, c.terreno];
    const salida = salientes.get(c.id);
    if (salida) camaras.push([...fila, c.terreno, c.fondo]);
    else salidas.push([...fila, c.fondo]);
    // El balance reproduce el Q de cada tramo, incluso cuando la lluvia de diseño cambia aguas abajo.
    const caudal = salida ? salida.Q - (entrantes.get(c.id) ?? 0) : sanitario ? c.descarga ?? 0 : 0;
    if (sanitario) cargas.push([c.label, 'Known Flow', caudal]);
    else caudalesConocidos.push([c.label, caudal]);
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
      : hoja(nombreCargas, ['Label', 'Outflow Node', 'Area', 'Runoff Coefficient', 'Time of Concentration', 'Intensity'],
        tubos.filter((t) => t.area_ha > 0).map((t) => [asignar(`A-${t.label}`), t.inicio.label, t.area_ha, t.C, t.te, t.i])),
    ...(!sanitario ? [hoja('Known Flows', ['Label', 'Known Flow'], caudalesConocidos)] : []),
    parametros(sanitario ? { ...r.caudales, 'Qsalida (L/s)': r.Qsalida, n: 0.013 }
      : { f: entrada.f, estacion: entrada.estacion, factorClimatico: entrada.factorClimatico,
        n: entrada.n, yDmax: entrada.yDmax, 'IDF c': idf?.c, 'IDF m': idf?.m, 'IDF n': idf?.n,
        ...entrada.escurrimiento,
        ...Object.fromEntries(tubos.flatMap((t) => [
          [`Intensidad ${t.label} (mm/h)`, t.i], [`Tiempo de entrada ${t.label} (min)`, t.te],
        ])) }, [
      PASOS[0], `Importa en orden Manholes, Outfalls y Conduits; después ${nombreCargas}.`,
      PASOS[1], PASOS[2],
      ...(sanitario ? [
        'Las cargas ya incluyen coeficiente de punta, infiltración y conexiones erradas: no asignes Unit Loads ni Extreme Flow Factors',
        'Alternativa: SewerGEMS/SewerCAD › File › Import › SWMM (.inp).',
      ] : [
        'Usa Catchments para el método racional o Known Flows para reproducir los caudales de diseño. Importa una sola opción.',
        'Cada Known Flow es el caudal de diseño saliente menos el entrante. Puede ser negativo si la intensidad baja aguas abajo.',
      ]),
    ], {
      ...COORDENADAS, 'Ground Elevation': 'm', 'Rim Elevation': 'm', 'Invert Elevation': 'm',
      'Start Invert Elevation': 'm', 'Stop Invert Elevation': 'm', 'Manning n': 's/m^(1/3)',
      ...(sanitario ? { 'Base Flow': 'L/s' } : { Area: 'ha', 'Runoff Coefficient': 'adimensional',
        'Time of Concentration': 'min', Intensity: 'mm/h', 'Known Flow': 'L/s', 'Período de retorno (f)': 'años' }),
    }, cambios),
    verificacion(tubos, sanitario, entrada),
    comparacion(tubos),
    { ...hoja(RESULTADOS, ENCABEZADOS_RESULTADOS, []), anchos: [23, 18, 18, 18, 23],
      columnasEntrada: [0, 1, 2, 3, 4], congelarFila1: true },
    instrucciones,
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

function modeloAduccion(r, tabla, incluirCamaras, adicionales = []) {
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
  const estaciones = [...new Set([...topografia.keys(), ...r.tramos.map((t) => t.desde), ...camaras, ...adicionales])].sort((a, b) => a - b);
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
    const nodo = { ...posicion, label, estacion: x, reservorio, demanda: i === estaciones.length - 1 ? Q : 0,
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

const cotaEje = (n, recubrimiento) => (n.terreno ?? n.cota) - recubrimiento;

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
        100, 'AcDb3dPolylineVertex', 10, n.x, 20, n.y, 30, cotaEje(n, recubrimiento), 70, 32);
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

function modeloPlant3d(casos) {
  const { aduccion, red } = casos;
  const r = aduccion?.r;
  const aduccionModelo = r?.ok ? modeloAduccion(r, aduccion.tabla, false, [
    ...r.camaras, ...r.valvulasAire, ...r.purgas,
  ].map(({ x }) => x)) : null;
  return prepararPlant3d(casos, aduccionModelo, {
    aduccion: (n) => cotaEje(n, r.entrada.recubrimiento),
    red: (n) => cotaEje(n, RECUBRIMIENTO_RED),
  });
}

function exportarAgua(tipo, formato, r, tabla, meta = {}, sistema = {}) {
  if (!r.ok) throw new RangeError('Se requiere un cálculo válido para exportar.');
  switch (formato) {
    case 'pid':
    case 'listas-pid':
    case 'pcf': {
      const modelo = modeloPlant3d({ ...sistema, [tipo]: { r, tabla } });
      if (formato === 'pid') return dxfPid(modelo, meta);
      if (formato === 'listas-pid') return listasPid(modelo);
      return escribirPcf(modelo, tipo);
    }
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

module.exports = { exportarAgua, aduccionEpanet, modeloPlant3d };
