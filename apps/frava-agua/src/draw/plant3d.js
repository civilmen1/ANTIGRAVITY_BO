const { escribirXlsx } = require('../calc/xlsx');
const { dxfLaminaComun } = require('../../../frava-canal/src/draw/dxfLamina');
const { ZONA } = require('../../../frava-canal/src/draw/laminaA3');
const { datosRevision, codigoDocumento } = require('./documentoAgua');
const { version } = require('../../package.json');

const sigla = (valor) => String(valor ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '') || 'ND';
const secuencia = (numero, ancho = 2) => String(numero).padStart(ancho, '0');
const dn = (D) => Number((D * 1000).toPrecision(12));
const grupos = (elementos, clave) => {
  const mapa = new Map();
  for (const elemento of elementos) {
    const k = clave(elemento);
    if (!mapa.has(k)) mapa.set(k, []);
    mapa.get(k).push(elemento);
  }
  return mapa;
};

function prepararPlant3d(casos, modeloAduccion, cotaEje) {
  const aduccion = casos.aduccion?.r;
  const red = casos.red?.r;
  const sanitario = casos.sanitario?.r;
  const captacion = casos.captacion?.r;
  const tanque = casos.tanque?.r;
  const lineas = [], equipos = [], valvulas = [];
  const tubos = { aduccion: [], red: [] };
  const puntos = { aduccion: Object.create(null), red: Object.create(null) };
  const crearLinea = (tipo, servicio, D, material, desde, hasta, L, Q, estatica, v) => {
    const spec = sigla(material);
    const tag = `${servicio}-${Math.round(dn(D))}-${spec}-${secuencia(lineas.length + 1, 3)}`;
    const linea = { tipo, tag, spec, fila: [tag, servicio, dn(D), spec, material?.toUpperCase(),
      desde, hasta, L, Q, estatica, v] };
    lineas.push(linea);
    return linea;
  };
  const equipo = (tag, tipo, descripcion, z, n, capacidad, estacion) => {
    equipos.push({ tipo, tag, estacion, fila: [tag, tipo, descripcion, z, n?.x, n?.y, capacidad] });
  };
  const valvula = (prefijo, tipo, i, D, linea, estacion, z, nodo) => {
    const tag = prefijo + '-' + secuencia(i + 1);
    valvulas.push({ tag, tipo, D, linea, nodo, estacion, fila: [tag, tipo, dn(D), linea.tag, estacion, z] });
  };
  const registrar = (tipo, nodo, id) => {
    const xyz = [nodo.x, nodo.y, cotaEje[tipo](nodo)];
    puntos[tipo][id] = xyz;
    return xyz;
  };

  if (captacion?.ok) equipo('CAP-01', 'Captación', captacion.requisitos?.tipo ?? captacion.tipo,
    captacion.entrada?.cota ?? aduccion?.entrada.inicial, modeloAduccion?.nodos[0],
    captacion.Qcaptado ?? captacion.entrada?.Qdis);
  if (tanque?.ok) equipo('TK-01', 'Tanque', tanque.entrada.forma, tanque.entrada.cotaFondo,
    aduccion?.entrada.destino === 'tanque' ? modeloAduccion?.nodos.at(-1) : undefined, tanque.volumen);

  if (modeloAduccion) {
    const { nodos } = modeloAduccion;
    const porEstacion = new Map(nodos.map((n) => [n.estacion, n]));
    const coordenadas = new Map(nodos.map((n) => [n, registrar('aduccion', n, n.label)]));
    const referencia = (x) => {
      if (x === nodos[0].estacion) return captacion?.ok ? 'CAP-01' : 'Captación';
      if (x === nodos.at(-1).estacion) return aduccion.entrada.destino === 'red'
        ? 'Red' : tanque?.ok ? 'TK-01' : 'Tanque';
      return porEstacion.get(x).label;
    };
    const lineasAduccion = aduccion.tramos.map((t, i) => {
      const presiones = aduccion.puntos.filter((p) => p.x >= t.desde && p.x <= t.hasta);
      return crearLinea('aduccion', 'AP', t.D, t.material, referencia(t.desde), referencia(t.hasta),
        t.hasta - t.desde, aduccion.entrada.Q, Math.max(...presiones.map((p) => p.pEst)), t.v);
    });
    const lineaEn = (x) => lineasAduccion[aduccion.tramos.findIndex((t) => x <= t.hasta)];
    for (const t of modeloAduccion.tubos) {
      tubos.aduccion.push({ ...t, a: t.inicio.label, b: t.fin.label,
        inicio: coordenadas.get(t.inicio), fin: coordenadas.get(t.fin), linea: lineaEn(t.fin.estacion) });
    }
    aduccion.camaras.forEach(({ x, cota }, i) =>
      equipo('CRP-' + secuencia(i + 1), 'CRP', 'Cámara rompe presión', cota, porEstacion.get(x), null, x));
    for (const [lista, prefijo, tipo] of [[aduccion.valvulasAire, 'VA', 'Aire'], [aduccion.purgas, 'VP', 'Purga']]) {
      lista.forEach(({ x, cota, D }, i) => valvula(prefijo, tipo, i, D, lineaEn(x), x, cota, porEstacion.get(x).label));
    }
  }

  if (red?.ok) {
    const nodos = new Map(red.nudos.map((n) => [n.id, n]));
    const coordenadas = new Map(red.nudos.map((n) => [n.id, registrar('red', n, n.id)]));
    for (const tramos of grupos(red.tramos, (t) => `${t.D}:${t.material}`).values()) {
      const { D, material } = tramos[0];
      const linea = crearLinea('red', 'AP', D, material, tanque?.ok ? 'TK-01' : 'Alimentación', 'Distribución',
        tramos.reduce((s, t) => s + t.L, 0), Math.max(...tramos.map((t) => Math.abs(t.Q))),
        Math.max(...tramos.flatMap((t) => [nodos.get(t.a).estatica, nodos.get(t.b).estatica])),
        Math.max(...tramos.map((t) => t.v)));
      for (const t of tramos) tubos.red.push({ ...t, inicio: coordenadas.get(t.a), fin: coordenadas.get(t.b), linea });
    }
    const porTramo = new Map(tubos.red.map((t) => [t.id, t]));
    (red.valvulas ?? []).filter((v) => v.tipo === 'compuerta').forEach((v, i) => {
      const t = porTramo.get(v.tramo);
      if (t) valvula('VC', 'Compuerta', i, v.D ?? t.D, t.linea, v.estacion, v.cota, t.id);
    });
  }

  if (sanitario?.ok) {
    const salientes = new Set(sanitario.tramos.map((t) => t.a));
    const salidas = sanitario.camaras.filter((c) => !salientes.has(c.id));
    for (const c of salidas) equipo('DS-' + secuencia(equipos.filter((e) => e.tipo === 'Descarga').length + 1),
      'Descarga', c.id, c.fondo, c);
    for (const tramos of grupos(sanitario.tramos, (t) => `${t.D}:${t.material ?? ''}`).values()) {
      const { D, material } = tramos[0];
      crearLinea('sanitario', 'AS', D, material, 'Colector',
        salidas.length === 1 ? 'DS-01' : 'Descargas',
        tramos.reduce((s, t) => s + t.L, 0), Math.max(...tramos.map((t) => t.Q)), null,
        Math.max(...tramos.map((t) => t.v)));
    }
  }

  const coordenadas = [...Object.values(puntos.aduccion), ...Object.values(puntos.red)];
  const origen = [0, 1].map((i) =>
    coordenadas.length ? Math.floor(Math.min(...coordenadas.map((p) => p[i])) / 1000) * 1000 : 0);
  return { puntos, origen, tubos, lineas, equipos, valvulas };
}

function listasPid({ lineas, equipos, valvulas, origen }) {
  const hoja = (nombre, encabezados, datos) => ({
    nombre, filas: [encabezados, ...datos.map(({ fila }) => fila)],
    anchos: encabezados.map((h) => Math.max(h.length + 2, 16)), congelarFila1: true,
  });
  return escribirXlsx([
    hoja('Lines', ['Tag', 'Service', 'Size (mm)', 'Spec', 'Material', 'From', 'To', 'Length (m)',
      'Design Flow (L/s)', 'Max Static Pressure (m)', 'Velocity (m/s)'], lineas),
    hoja('Equipment', ['Tag', 'Type', 'Description', 'Elevation (m)', 'Easting', 'Northing', 'Capacity'], equipos),
    hoja('Valves', ['Tag', 'Type', 'Size (mm)', 'Line Tag', 'Station (m)', 'Elevation (m)'], valvulas),
    { nombre: 'Instrucciones', anchos: [115], filas: [
      ['Data Manager solo actualiza propiedades de objetos existentes.'],
      ['Dibuja primero los símbolos inteligentes con los Tags de estas listas.'],
      ['Exporta desde Data Manager, copia las columnas por Tag y reimporta conservando los PnPID.'],
      ['Conserva los nombres de las hojas exportadas por Data Manager.'],
      ['Capacity se expresa en m³ para tanques y en L/s para captaciones.'],
      ['En los resúmenes por diámetro y material, el caudal y la velocidad corresponden a los máximos por tramo.'],
    ] },
    { nombre: 'Parametros', anchos: [28, 20], filas: [
      ['Parámetro', 'Valor'], ['Origen Este UTM (m)', origen[0]], ['Origen Norte UTM (m)', origen[1]],
    ] },
  ]);
}

function dxfPid({ lineas, equipos, valvulas }, meta = {}) {
  const trazos = [], rotulos = [];
  const trazo = (capa, puntos) => trazos.push({ capa, puntos });
  const texto = (x, y, valor, h = 2.2) => rotulos.push({ capa: 'PID-TEXTO', p: [x, y], valor, h });
  const simbolo = (x, y, etiqueta, capa, ancho = 24) => {
    const a = ancho / 2;
    trazo(capa, [[x - a, y - 3], [x + a, y - 3], [x + a, y + 3], [x - a, y + 3], [x - a, y - 3]]);
    texto(x, y - 0.8, etiqueta);
  };
  const flecha = (a, b, y) => {
    trazo('PID-LINEA', [[a, y], [b, y]]);
    trazo('PID-LINEA', [[b - 3, y + 1.5], [b, y], [b - 3, y - 1.5]]);
  };
  const principal = lineas.filter((l) => l.tipo === 'aduccion');
  const destino = principal.at(-1)?.fila[6] ?? 'Red';
  const inicio = principal[0]?.fila[5] ?? 'Alimentación';
  const estaciones = [
    { tag: inicio },
    ...equipos.filter((e) => e.tipo === 'CRP').concat(valvulas.filter((v) => v.linea.tipo === 'aduccion'))
      .sort((a, b) => a.estacion - b.estacion),
    { tag: destino },
  ];
  const ancho = ZONA.w;
  const filas = Math.ceil(estaciones.length / 8);
  const margenContinuacion = ancho / 2 - 1;
  const xInicio = -ancho / 2 + 17;
  const xFin = ancho / 2 - 17;
  texto(0, 71, 'Captación y aducción', 3);
  for (let i = 0; i < filas; i++) {
    const estacionesFila = estaciones.slice(i * 8, i * 8 + 8);
    const y = 60 - 13 * i;
    const paso = (xFin - xInicio) / Math.max(1, estacionesFila.length - 1);
    estacionesFila.forEach((estacion, j) => {
      const x = xInicio + j * paso;
      const ramal = estacion.tipo === 'Aire' || estacion.tipo === 'Purga';
      if (ramal) {
        const offset = estacion.tipo === 'Aire' ? 5.5 : -5.5;
        trazo('PID-LINEA', [[x - 12, y], [x + 12, y]]);
        trazo('PID-LINEA', [[x, y], [x, y + offset - Math.sign(offset) * 3]]);
        simbolo(x, y + offset, estacion.tag, 'PID-VALVULA');
      } else simbolo(x, y, estacion.tag, 'PID-EQUIPO');
      if (j) flecha(x - paso + 12, x - 12, y);
      if (!j && i) flecha(-margenContinuacion, x - 12, y);
    });
    if (i + 1 < filas) {
      trazo('PID-LINEA', [[xFin + 12, y], [margenContinuacion, y], [margenContinuacion, y - 6.5],
        [-margenContinuacion, y - 6.5], [-margenContinuacion, y - 13]]);
    }
  }
  const dibujarResumen = (items, y) => {
    items.forEach((item, i) => texto(xInicio + 10 + (i % 7) * 34, y - Math.floor(i / 7) * 4, item));
    return y - Math.ceil(items.length / 7) * 4;
  };
  let y = dibujarResumen(principal.map((l) => l.tag), 62 - filas * 13);
  const cabeceras = [
    ['red', 'Red de distribución', equipos.filter((e) => e.tag === 'TK-01' && destino !== 'TK-01')],
    ['sanitario', 'Colector sanitario y descarga', equipos.filter((e) => e.tipo === 'Descarga')],
  ];
  for (const [tipo, titulo, simbolos] of cabeceras) {
    const seccion = lineas.filter((l) => l.tipo === tipo);
    if (!seccion.length && !simbolos.length) continue;
    texto(0, y - 5, titulo, 3);
    flecha(xInicio, xFin, y - 10);
    y = dibujarResumen(seccion.map((l) => l.tag), y - 16);
    simbolos.forEach((e, i) => simbolo(xInicio + i % 8 * 32, y - 4 - Math.floor(i / 8) * 8, e.tag, 'PID-EQUIPO'));
    y -= 8 * Math.ceil(simbolos.length / 8);
    const propias = valvulas.filter((v) => v.linea.tipo === tipo);
    propias.forEach((v, i) => simbolo(xInicio + i % 8 * 32, y - 4 - Math.floor(i / 8) * 8, v.tag, 'PID-VALVULA'));
    y -= 8 * Math.ceil(propias.length / 8);
  }
  const alto = ZONA.h;
  const escala = Math.min(1, (alto - 4) / (73 - y));
  const ajustar = ([x, py]) => [x, 72 - (72 - py) * escala];
  const titulo = 'P&ID esquemático del sistema';
  const dxf = dxfLaminaComun({
    titulo, subtitulo: 'Diagrama de flujo', escala: 'S/E', filas: [],
    notas: ['Símbolos esquemáticos. Dibuja los objetos inteligentes en Plant 3D y usa las listas del Data Manager.'],
    grupos: [{ centro: [0, 0], ancho, alto, factor: 1,
      trazos: trazos.map((t) => ({ ...t, puntos: t.puntos.map(ajustar) })),
      rotulos: rotulos.map((r) => ({ ...r, p: ajustar(r.p), h: r.h * escala })) }],
    cajetin: { proyecto: meta.proyecto || 'Sistema de agua potable', elaborado: meta.usuario,
      fecha: meta.fecha, lamina: codigoDocumento('PID', meta), contenido: titulo, ...datosRevision({ version, ...meta }) },
  }).dxf;
  // Capas del cajetín que el esquema no utiliza, con grosores ISO 128 de la plantilla.
  return dxf.replaceAll('C-CANL-REVS', 'PID-LINEA').replaceAll('C-ANNO-MURO', 'PID-EQUIPO')
    .replaceAll('C-CANL-AGUA', 'PID-VALVULA').replaceAll('C-ANNO-ISOM', 'PID-TEXTO')
    .replace('FRAVA Canal v', 'FRAVA Agua v');
}

const CABECERA_PCF = [
  'ISOGEN-FILES ISOGEN.FLS', 'UNITS-BORE MM', 'UNITS-CO-ORDS MM', 'UNITS-WEIGHT KGS',
  'UNITS-BOLT-DIA MM', 'UNITS-BOLT-LENGTH MM',
];

const vector = (a, b) => b.map((valor, i) => valor - a[i]);
const producto = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
function orientar(punto, extremo, distancia, limite = 0.2) {
  const delta = vector(punto, extremo);
  const largo = Math.hypot(...delta);
  return punto.map((v, i) => v + delta[i] * Math.min(distancia / largo, limite));
}

function escribirPcf(modelo, tipo) {
  const [E, N] = modelo.origen;
  const texto = [...CABECERA_PCF, `    ORIGEN UTM (m) ESTE ${E} NORTE ${N}`];
  const tubos = modelo.tubos[tipo];
  const coordenada = (p) => p.map((v, i) => ((v - (modelo.origen[i] ?? 0)) * 1000).toFixed(3)).join(' ');
  const puerto = (nombre, p, D) => `${nombre} ${coordenada(p)} ${dn(D)}`;
  const componente = (clase, atributos) => [clase, ...atributos.map((a) => '    ' + a)];
  const puertoTubo = (t, lado) => ({ t, lado, D: t.D, centro: t[lado],
    otro: t[lado === 'inicio' ? 'fin' : 'inicio'] });
  const vecinos = grupos(tubos.flatMap((t) => [
    { ...puertoTubo(t, 'inicio'), id: t.a },
    { ...puertoTubo(t, 'fin'), id: t.b },
  ]), (extremo) => extremo.id);
  const accesorios = grupos(modelo.valvulas.filter((v) => v.linea.tipo === tipo), (v) => v.nodo);
  const piezas = new Map();
  const puertos = new Map(tubos.map((t) => [t, { inicio: t.inicio, fin: t.fin }]));
  const agregar = (t, clase, atributos) => {
    if (!piezas.has(t)) piezas.set(t, []);
    piezas.get(t).push(...componente(clase, atributos));
  };
  const end = (p, D) => puerto('END-POINT', p, D);
  const entre = (p, a, b) => {
    const va = vector(p, a), vb = vector(p, b);
    return producto(va, vb) / (Math.hypot(...va) * Math.hypot(...vb));
  };

  for (const [id, extremos] of vecinos) {
    if (extremos.length !== 2 && extremos.length !== 3) continue;
    const centro = extremos[0].centro;
    const valvulas = accesorios.get(id) ?? [];
    const codo = extremos.length === 2 &&
      entre(centro, extremos[0].otro, extremos[1].otro) > -Math.cos(5 * Math.PI / 180);
    if (extremos.length === 2 && !codo && !valvulas.length) continue;
    // Los puertos delimitan los accesorios. El vértice topográfico se conserva como CENTRE-POINT.
    for (const e of extremos) {
      e.puerto = orientar(centro, e.otro, e.D);
      puertos.get(e.t)[e.lado] = e.puerto;
    }
    if (extremos.length === 3) {
      const pares = [[0, 1, 2], [0, 2, 1], [1, 2, 0]];
      pares.sort(([a, b], [c, d]) => entre(centro, extremos[a].otro, extremos[b].otro)
        - entre(centro, extremos[c].otro, extremos[d].otro));
      const [a, b, rama] = pares[0].map((i) => extremos[i]);
      agregar(a.t, 'TEE', [end(a.puerto, a.D), end(b.puerto, b.D), puerto('BRANCH1-POINT', rama.puerto, rama.D),
        `CENTRE-POINT ${coordenada(centro)}`, 'SKEY TEBW']);
    } else {
      const [a, b] = extremos;
      if (codo) agregar(a.t, 'ELBOW', [end(a.puerto, a.D), end(b.puerto, b.D),
        `CENTRE-POINT ${coordenada(centro)}`, 'SKEY ELBW']);
      let extremoInterior = codo ? a.puerto : b.puerto;
      for (const [i, v] of valvulas.entries()) {
        const extremoExterior = orientar(centro, a.otro, a.D * (3 + 2 * i), 0.4);
        const centroTee = extremoInterior.map((valor, eje) => (valor + extremoExterior[eje]) / 2);
        const signo = v.tipo === 'Aire' ? 1 : -1;
        const rama = [centroTee[0], centroTee[1], centroTee[2] + signo * v.D];
        const salida = [rama[0], rama[1], rama[2] + signo * v.D];
        agregar(a.t, 'TEE', [end(extremoExterior, a.D), end(extremoInterior, a.D),
          puerto('BRANCH1-POINT', rama, v.D), `CENTRE-POINT ${coordenada(codo || i ? centroTee : centro)}`, 'SKEY TEBW']);
        agregar(a.t, 'VALVE', [end(rama, v.D), end(salida, v.D), 'SKEY VVFL', `TAG ${v.tag}`,
          signo > 0 ? 'END-POSITION-VENT' : 'END-POSITION-DRAIN']);
        extremoInterior = extremoExterior;
      }
      if (valvulas.length) puertos.get(a.t)[a.lado] = extremoInterior;
    }
  }

  for (const [linea, tramos] of grupos(tubos, (t) => t.linea)) {
    texto.push(`PIPELINE-REFERENCE ${linea.tag}`, `    PIPING-SPEC ${linea.spec}`);
    for (const t of tramos) {
      const { inicio, fin } = puertos.get(t);
      const vc = accesorios.get(t.id)?.find((v) => v.tipo === 'Compuerta');
      const espec = `PIPING-SPEC ${linea.spec}`;
      if (vc) {
        const f = Math.max(0.25, Math.min(0.75, (vc.estacion ?? t.L / 2) / t.L));
        const centro = inicio.map((v, i) => v + f * (fin[i] - v));
        const a = orientar(centro, inicio, vc.D / 2), b = orientar(centro, fin, vc.D / 2);
        texto.push(...componente('PIPE', [end(inicio, t.D), end(a, t.D), espec]),
          ...componente('VALVE', [end(a, vc.D), end(b, vc.D), 'SKEY VVFL', `TAG ${vc.tag}`, espec]),
          ...componente('PIPE', [end(b, t.D), end(fin, t.D), espec]));
      } else texto.push(...componente('PIPE', [end(inicio, t.D), end(fin, t.D), espec]));
      texto.push(...(piezas.get(t) ?? []));
    }
  }
  return texto.join('\n') + '\n';
}

module.exports = { prepararPlant3d, listasPid, dxfPid, escribirPcf };
