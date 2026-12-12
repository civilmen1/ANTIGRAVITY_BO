const { escribirXlsx } = require('../calc/xlsx');
const { dxfLaminaComun } = require('../../../frava-canal/src/draw/dxfLamina');
const { ZONA, ORIGEN_VISTAS } = require('../../../frava-canal/src/draw/laminaA3');
const { datosRevision } = require('./documentoAgua');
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
    const lineasAduccion = aduccion.tramos.map((t) => {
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
    for (const e of equipos.filter((e) => e.tipo === 'CRP')) e.linea = lineaEn(e.estacion);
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
  const texto = (x, y, valor, h = 2.5) => rotulos.push({ capa: 'PID-TEXTO', p: [x, y], valor, h });
  const proceso = (puntos) => trazo('PID-LINEA', puntos);
  const flecha = (x, y, sentido) =>
    proceso([[x - sentido * 3, y + 1.5], [x, y], [x - sentido * 3, y - 1.5]]);
  const equipo = (tag) => ({ tag, equipo: true });
  const elementos = (l) => [l, ...valvulas.filter((v) => v.linea === l)];
  const aduccion = lineas.filter((l) => l.tipo === 'aduccion');
  const red = lineas.filter((l) => l.tipo === 'red');
  const sanitario = lineas.filter((l) => l.tipo === 'sanitario');
  const tanque = equipos.find((e) => e.tag === 'TK-01');
  const captacion = equipos.find((e) => e.tag === 'CAP-01');
  const potable = [
    ...(captacion || aduccion.length ? [equipo(captacion?.tag ?? 'Captación')] : []),
    ...aduccion.flatMap((l) => [l, ...equipos.filter((e) => e.tipo === 'CRP' && e.linea === l)
      .concat(valvulas.filter((v) => v.linea === l)).sort((a, b) => a.estacion - b.estacion)
      .map((e) => e.tipo === 'CRP' ? equipo(e.tag) : e)]),
    ...(tanque ? [equipo(tanque.tag)] : []),
    ...red.flatMap(elementos),
    ...(red.length ? [equipo('Distribución')] : aduccion.length && !tanque ? [equipo(aduccion.at(-1).fila[6])] : []),
  ];
  const descargas = equipos.filter((e) => e.tipo === 'Descarga');
  const colector = sanitario.length ? [equipo('Colector'), ...sanitario.flatMap(elementos)] : [];
  const secciones = [
    ['Sistema de agua potable', potable, []],
    ['Colector sanitario y descarga', colector, descargas],
  ].filter(([, items]) => items.length);

  // Las filas alternan de sentido. El retorno queda en el margen lateral.
  const borde = ZONA.w / 2 - 3;
  const porFila = 6;
  const filas = secciones.reduce((n, [, items]) => n + Math.ceil(items.length / porFila), 0);
  const pasoY = Math.min(54, (ZONA.h - 14 * secciones.length - 22) / Math.max(1, filas - 1));
  let y = ZONA.h / 2 - 5;
  const mono = (x, py, vertical) => {
    const forma = [[-4, -2.5], [-4, 2.5], [0, 0], [4, -2.5], [4, 2.5], [0, 0], [-4, -2.5]];
    trazo('PID-VALVULA', forma.map(([dx, dy]) => vertical ? [x + dy, py + dx] : [x + dx, py + dy]));
  };
  const rectangulo = (x, py, tag) => {
    trazo('PID-EQUIPO', [[x - 13, py - 3.5], [x + 13, py - 3.5],
      [x + 13, py + 3.5], [x - 13, py + 3.5], [x - 13, py - 3.5]]);
    texto(x, py - 0.9, tag);
  };
  for (const [titulo, items, salidas] of secciones) {
    texto(0, y, titulo, 3.5);
    y -= 14;
    let salidaAnterior;
    for (let i = 0; i < items.length; i += porFila) {
      const fila = items.slice(i, i + porFila);
      const sentido = i / porFila % 2 ? -1 : 1;
      const pasoX = 2 * (borde - 22) / Math.max(2, fila.length + (salidas.length ? 1 : 0) - 1);
      const margen = sentido * -borde;
      let salida = margen;
      if (salidaAnterior) proceso([salidaAnterior, [margen, salidaAnterior[1]], [margen, y]]);
      fila.forEach((item, j) => {
        const x = margen + sentido * (22 + j * pasoX);
        const ancho = item.equipo ? 13 : item.tipo === 'Compuerta' ? 4 : 0;
        const entrada = x - sentido * ancho;
        if (j || i) proceso([[salida, y], [entrada, y]]);
        if (item.equipo) rectangulo(x, y, item.tag);
        else if (item.tipo === 'Compuerta') {
          mono(x, y, false);
          texto(x, y + 4, item.tag);
        } else if (item.tipo === 'Aire' || item.tipo === 'Purga') {
          const signo = item.tipo === 'Aire' ? 1 : -1;
          mono(x, y + signo * 6, true);
          proceso([[x, y], [x, y + signo * 2]]);
          texto(x + 8, y + signo * 6 - 1, item.tag);
        } else texto(x, y + 4, item.tag);
        salida = x + sentido * ancho;
      });
      salidaAnterior = [salida, y];
      if (i + porFila >= items.length && salidas.length) {
        const x = sentido * (borde - 16);
        const entrada = x - sentido * 13;
        const xRamal = entrada - sentido * 5;
        proceso([[salida, y], [xRamal, y]]);
        salidas.forEach(({ tag }, j) => {
          const py = y - j * 9;
          rectangulo(x, py, tag);
          proceso([[xRamal, py], [entrada, py]]);
          flecha(entrada, py, sentido);
        });
        if (salidas.length > 1) proceso([[xRamal, y], [xRamal, y - (salidas.length - 1) * 9]]);
      }
      y -= pasoY;
    }
  }

  const titulo = 'P&ID esquemático del sistema';
  const vistas = [{ centro: [0, 0], ancho: ZONA.w, alto: ZONA.h, factor: 1, trazos, rotulos }];
  if (lineas.length) {
    const centro = 348 - ORIGEN_VISTAS[0];
    const columnas = [-41, -12, 11, 31, 51];
    const datos = [['Tag', 'DN (mm)', 'L (m)', 'Q (L/s)', 'v (m/s)'],
      ...lineas.map(({ fila }) => [fila[0], ...[2, 7, 8, 10].map((i) => fila[i].toFixed(2))])];
    const rotulosTabla = [{ capa: 'PID-TEXTO', p: [0, 70], valor: 'CUADRO DE DATOS HIDRÁULICOS', h: 3.5 }];
    datos.forEach((fila, i) => fila.forEach((valor, j) =>
      rotulosTabla.push({ capa: 'PID-TEXTO', p: [columnas[j], 62 - i * 4], valor, h: 2.5 })));
    vistas.push({ centro: [centro, 0], ancho: 120, alto: ZONA.h, factor: 1,
      trazos: [], rotulos: rotulosTabla.map((r) => ({ ...r, p: [r.p[0] + centro, r.p[1]] })) });
  }
  const dxf = dxfLaminaComun({
    titulo, subtitulo: 'Diagrama de flujo', escala: 'S/E', filas: [],
    notas: ['Símbolos esquemáticos. Dibuja los objetos inteligentes en Plant 3D y usa las listas del Data Manager.'],
    grupos: vistas,
    cajetin: { proyecto: meta.proyecto || 'Sistema de agua potable', elaborado: meta.usuario,
      fecha: meta.fecha, lamina: 'PID-01', contenido: titulo, ...datosRevision({ version, ...meta }) },
  }).dxf;
  // Retira el título fijo de la plantilla y conserva sus capas y grosores.
  return dxf.replace(/^  0\nTEXT\n(?:(?!^  0\n)[\s\S])*?\nCUADRO DE DATOS HIDRÁULICOS\n(?:(?!^  0\n)[\s\S])*/gm,
    (registro) => registro.includes(' 67\n1\n') ? '' : registro)
    .replaceAll('C-CANL-REVS', 'PID-LINEA').replaceAll('C-ANNO-MURO', 'PID-EQUIPO')
    .replaceAll('C-CANL-AGUA', 'PID-VALVULA').replaceAll('C-ANNO-ISOM', 'PID-TEXTO')
    .replace('FRAVA Canal v', 'FRAVA Agua v');
}

const CABECERA_PCF = [
  'ISOGEN-FILES ISOGEN.FLS', 'UNITS-BORE MM', 'UNITS-CO-ORDS MM', 'UNITS-WEIGHT KGS',
  'UNITS-BOLT-DIA MM', 'UNITS-BOLT-LENGTH MM',
];

const vector = (a, b) => b.map((valor, i) => valor - a[i]);
const producto = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const distancia3d = (a, b) => Math.hypot(...vector(a, b));
function orientar(punto, extremo, distancia) {
  const delta = vector(punto, extremo);
  const largo = Math.hypot(...delta);
  return punto.map((v, i) => v + delta[i] * distancia / largo);
}

function escribirPcf(modelo, tipo) {
  const [E, N] = modelo.origen;
  const texto = [...CABECERA_PCF, `    ORIGEN UTM (m) ESTE ${E} NORTE ${N}`,
    '    Geometria esquematica. Plant 3D sustituye cada pieza por la de su spec al mapearla.'];
  const tubos = modelo.tubos[tipo];
  const coordenada = (p) => p.map((v, i) => ((v - (modelo.origen[i] ?? 0)) * 1000).toFixed(3)).join(' ');
  const puerto = (nombre, p, D) => `${nombre} ${coordenada(p)} ${dn(D)}`;
  const componente = (clase, atributos) => [clase, ...atributos.map((a) => '    ' + a)];
  const minimo = 0.001;
  // Margen para que el redondeo a milésimas de mm conserve 1 mm.
  const retiroMinimo = 0.001002;
  const ejes = new Map(tubos.map((t) => [t, { inicio: t.inicio, fin: t.fin }]));
  const puertoTubo = (t, lado, opuesto) => {
    const largo = distancia3d(t.inicio, t.fin);
    return { t, lado, D: t.D, centro: t[lado], otro: t[opuesto],
      limite: Math.min(0.4 * largo, (largo - retiroMinimo) / 2) };
  };
  const vecinos = grupos(tubos.flatMap((t) => [
    { ...puertoTubo(t, 'inicio', 'fin'), id: t.a },
    { ...puertoTubo(t, 'fin', 'inicio'), id: t.b },
  ]), (extremo) => extremo.id);
  const accesorios = grupos(modelo.valvulas.filter((v) => v.linea.tipo === tipo), (v) => v.nodo);
  const piezas = new Map();
  const agregar = (t, clase, atributos) => {
    if (!piezas.has(t)) piezas.set(t, []);
    piezas.get(t).push(...componente(clase, atributos));
  };
  const end = (p, D) => puerto('END-POINT', p, D);
  const entre = (p, a, b) => {
    const va = vector(p, a), vb = vector(p, b);
    return producto(va, vb) / (Math.hypot(...va) * Math.hypot(...vb));
  };

  const centroPcf = (p) => `CENTRE-POINT ${coordenada(p)}`;
  const ajustar = (e, punto) => { ejes.get(e.t)[e.lado] = punto; };
  const angulo = (centro, a, b) => Math.acos(Math.max(-1, Math.min(1, -entre(centro, a, b))));
  const retiroCodo = (D, theta) => 1.5 * D * Math.tan(theta / 2);
  // PCF serializa ANGLE en centésimas de grado.
  const codo = (t, centro, a, b, A, B, theta) => agregar(t, 'ELBOW', [
    end(a, A), end(b, B), centroPcf(centro), `ANGLE ${Math.round(theta * 18000 / Math.PI)}`, 'SKEY ELBW',
  ]);
  const quiebre = 5 * Math.PI / 180;

  for (const [id, extremos] of vecinos) {
    if (extremos.length !== 2 && extremos.length !== 3) continue;
    const centro = extremos[0].centro;
    if (extremos.length === 3) {
      const pares = [[0, 1, 2], [0, 2, 1], [1, 2, 0]];
      pares.sort(([a, b], [c, d]) => entre(centro, extremos[a].otro, extremos[b].otro)
        - entre(centro, extremos[c].otro, extremos[d].otro));
      const [a, b, rama] = pares[0].map((i) => extremos[i]);
      const c = Math.min(a.D, a.limite, b.limite, rama.limite);
      if (c < retiroMinimo) continue;
      const [pa, pb, pr] = [a, b, rama].map((e) => {
        const p = orientar(centro, e.otro, c);
        ajustar(e, p);
        return p;
      });
      agregar(a.t, 'TEE', [end(pa, a.D), end(pb, b.D),
        puerto('BRANCH1-POINT', pr, rama.D), centroPcf(centro), 'SKEY TEBW']);
      continue;
    }

    // En aducción el tramo con inicio en el nudo es el tramo siguiente.
    const [a, b] = extremos[0].lado === 'fin' ? extremos : [...extremos].reverse();
    const D = a.D;
    const limite = Math.min(a.limite, b.limite);
    const theta = angulo(centro, a.otro, b.otro);
    const v = accesorios.get(id)?.find((v) => v.tipo === 'Aire' || v.tipo === 'Purga');
    if (!v) {
      const c = Math.min(retiroCodo(D, theta), limite);
      if (!(theta > quiebre && c >= retiroMinimo)) continue;
      const pa = orientar(centro, a.otro, c), pb = orientar(centro, b.otro, c);
      ajustar(a, pa);
      ajustar(b, pb);
      codo(a.t, centro, pa, pb, a.D, b.D, theta);
      continue;
    }

    const c = Math.min(D, limite);
    if (c < retiroMinimo) continue;
    const pa = orientar(centro, a.otro, c);
    let pb = orientar(centro, b.otro, c);
    let puertoSiguiente = pb;
    const signo = v.tipo === 'Aire' ? 1 : -1;
    const vertical = (d) => [centro[0], centro[1], centro[2] + signo * d];
    if (theta > quiebre) {
      // Prolonga el eje de paso de la tee hasta un codo que apunta al siguiente nudo.
      const separacion = c + D + retiroCodo(D, theta);
      const vertice = orientar(centro, a.otro, -separacion);
      const giro = angulo(vertice, centro, b.otro);
      const retiro = retiroCodo(D, giro);
      if (retiro >= retiroMinimo && separacion - c - retiro >= minimo
          && separacion + retiro <= b.limite) {
        pb = orientar(centro, a.otro, -c);
        const entrada = orientar(vertice, centro, retiro);
        const salida = orientar(vertice, b.otro, retiro);
        agregar(b.t, 'PIPE', [end(pb, b.D), end(entrada, b.D), `PIPING-SPEC ${b.t.linea.spec}`]);
        codo(b.t, vertice, entrada, salida, b.D, b.D, giro);
        puertoSiguiente = salida;
      }
    }
    ajustar(a, pa);
    ajustar(b, puertoSiguiente);
    agregar(a.t, 'TEE', [end(pa, a.D), end(pb, b.D),
      puerto('BRANCH1-POINT', vertical(D), v.D), centroPcf(centro), 'SKEY TEBW']);
    agregar(a.t, 'VALVE', [end(vertical(D), v.D), end(vertical(2 * D), v.D), 'SKEY VVFL', `TAG ${v.tag}`]);
  }

  for (const [linea, tramos] of grupos(tubos, (t) => t.linea)) {
    texto.push(`PIPELINE-REFERENCE ${linea.tag}`, `    PIPING-SPEC ${linea.spec}`);
    for (const t of tramos) {
      const { inicio, fin } = ejes.get(t);
      const vc = accesorios.get(t.id)?.find((v) => v.tipo === 'Compuerta');
      const espec = `PIPING-SPEC ${linea.spec}`;
      if (distancia3d(inicio, fin) < minimo) continue;
      if (vc && distancia3d(inicio, fin) >= 3 * retiroMinimo && vc.D >= retiroMinimo) {
        const f = Math.max(0.25, Math.min(0.75, (vc.estacion ?? t.L / 2) / t.L));
        const largo = distancia3d(inicio, fin);
        const desdeInicio = f * distancia3d(t.inicio, t.fin) - distancia3d(t.inicio, inicio);
        const margen = Math.min(vc.D / 2 + retiroMinimo, largo / 2);
        const centro = Math.max(margen, Math.min(largo - margen, desdeInicio));
        const mitad = Math.min(vc.D / 2, centro - retiroMinimo, largo - centro - retiroMinimo);
        const a = orientar(inicio, fin, centro - mitad), b = orientar(inicio, fin, centro + mitad);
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
