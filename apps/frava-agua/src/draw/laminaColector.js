const { ZONA, ORIGEN_VISTAS } = require('../../../frava-canal/src/draw/laminaA3');
const { dxfLaminaComun } = require('../../../frava-canal/src/draw/dxfLamina');
const { datosRevision } = require('../../../frava-canal/src/draw/controlDocumento');
const { ROTULO } = require('../calc/sanitario');
const { colectorPrincipal } = require('./esquemasSanitario');
const { formatoBO: fmt, progresiva } = require('./perfilAduccion');
const { PROYECTO_SANITARIO } = require('./documentoAgua');
const { IZQUIERDA, DERECHA, TECHO, particionarPerfil, figuraSvg, paginasPerfil } = require('./perfilComun');

const TITULO = 'PERFIL LONGITUDINAL DEL COLECTOR SANITARIO';
const codigoColector = (n) => `AS-${String(n).padStart(2, '0')}`;
const G = 191;
const FILA = 3.4;
const ETIQUETAS = ['Cámara', 'Progresiva', 'Terreno (m)', 'Fondo llegada (m)', 'Fondo salida (m)',
  'Profundidad (m)', 'L (m)', 'D (mm)', 'S (‰)', 'Q (l/s)', 'v (m/s)', 'y/D', 'τ (Pa)'];

function caminoColector(r, inicio) {
  const salidas = new Map(r.tramos.map((t) => [t.a, t]));
  if (!salidas.has(inicio)) return colectorPrincipal(r.tramos);
  const camino = [];
  for (let tramo = salidas.get(inicio); tramo; tramo = salidas.get(tramo.b)) camino.push(tramo);
  return camino;
}

function particionarColector(r, meta = {}) {
  const camino = caminoColector(r, meta.inicio);
  if (!camino.length) return [];
  const camaras = new Map(r.camaras.map((c) => [c.id, c]));
  let x = 0;
  const tramos = camino.map((t) => {
    const desde = x;
    x += t.L;
    return { ...t, desde, hasta: x, A: camaras.get(t.a), B: camaras.get(t.b) };
  });
  const estaciones = tramos.map((t, i) => ({ ...t.A, x: t.desde, salida: t, llegada: tramos[i - 1] }));
  estaciones.push({ ...tramos.at(-1).B, x, llegada: tramos.at(-1) });
  return particionarPerfil(0, x, { ...meta, altoCotas: G - TECHO - 26 }, (desde, hasta) => {
    const segmentos = tramos.filter((t) => t.desde < hasta && t.hasta > desde).map((t) => {
      const extremos = [Math.max(desde, t.desde), Math.min(hasta, t.hasta)].map((s) => {
        const f = (s - t.desde) / (t.hasta - t.desde);
        const terreno = t.A.terreno + f * (t.B.terreno - t.A.terreno);
        const fondo = t.fondoA + f * (t.fondoB - t.fondoA);
        return { x: s, terreno, fondo, clave: fondo + t.D };
      });
      return { tramo: t, extremos };
    });
    const camarasHoja = estaciones.filter((c) => c.x >= desde && (c.x < hasta || c.x === x && hasta === x));
    const cotas = [
      ...segmentos.flatMap(({ extremos }) => extremos.flatMap(({ terreno, fondo, clave }) => [terreno, fondo, clave])),
      ...camarasHoja.flatMap((c) => [c.fondo, c.llegada?.fondoB ?? c.fondo, c.salida?.fondoA ?? c.fondo]),
    ];
    return { segmentos, camaras: camarasHoja, min: Math.min(...cotas), max: Math.max(...cotas) };
  }, (desde, hasta) => Math.min(hasta, estaciones.filter((c) => c.x >= desde)[12]?.x ?? hasta));
}

function dibujoHojaColector(hoja) {
  const x = (s) => IZQUIERDA + (s - hoja.desde) * 1000 / hoja.escalaH;
  const z = (cota) => TECHO + 22 + (hoja.max - cota) * 1000 / hoja.escalaV;
  const local = (u, v) => [u - ORIGEN_VISTAS[0], ORIGEN_VISTAS[1] - v];
  const trazos = [], rotulos = [], guitarra = [];
  const linea = (vertices, capa = 'C-ANNO-DIMS', contorno = '#87969B') =>
    trazos.push({ puntos: vertices.map(([u, v]) => local(u, v)), capa, contorno });
  const texto = (u, v, valor, alineacion = 1, h = 2) =>
    rotulos.push({ p: local(u, v), valor: String(valor), h, capa: 'C-ANNO-TEXT', alineacion });
  const filas = [['Cámara', 'Profundidad · caída', true]];
  for (const [campo, capa, color] of [
    ['terreno', 'C-TOPO-EXST', '#866342'], ['clave', 'C-CANL-AGUA', '#0B6AA8'], ['fondo', 'C-CANL-SECT', '#243D4C'],
  ]) {
    for (const { extremos } of hoja.segmentos) linea(extremos.map((p) => [x(p.x), z(p[campo])]), capa, color);
  }
  const divisor = IZQUIERDA - 6;
  const tramoContinuado = hoja.segmentos[0].tramo;
  const continuacion = tramoContinuado.desde < hoja.desde ? tramoContinuado : null;
  const paso = (DERECHA - divisor) / Math.max(1, hoja.camaras.length + Number(Boolean(continuacion)));
  const pie = G + ETIQUETAS.length * FILA;
  // Las filas secundarias conservan la separación dentro de cada grupo de la guitarra.
  const secundarias = new Set([2, 4, 7, 10, 12]);
  for (let i = 0; i <= ETIQUETAS.length; i++) {
    const y = G + i * FILA;
    if (secundarias.has(i)) {
      linea([[ZONA.x + 1, y], [divisor, y]]);
      linea([[divisor, y], [DERECHA + 4, y]]);
    } else linea([[ZONA.x + 1, y], [DERECHA + 4, y]]);
    if (i < ETIQUETAS.length) texto(ZONA.x + 3, y + 2.5, ETIQUETAS[i], 0);
  }
  linea([[divisor, G], [divisor, pie]]);
  const altura = (valor) => Math.min(2, (paso - 1) / (0.85 * valor.length));
  const datosTramo = (t) => t ? [fmt(t.L), fmt(t.D * 1000, 0), fmt(t.S * 1000),
    fmt(t.Q), fmt(t.v), fmt(t.yD, 3), fmt(t.tau, 3)] : Array(7).fill('—');
  const columna = (i, valores) => {
    const centro = divisor + (i + 0.5) * paso;
    valores.forEach((valor, j) => {
      const y = G + j * FILA + 2.5;
      const h = altura(valor);
      texto(centro, y, valor, 1, h);
      const semi = 0.85 * valor.length * h / 2;
      guitarra.push({ valor, izquierda: centro - semi, derecha: centro + semi, arriba: y - h, abajo: y + h / 4 });
    });
  };
  if (continuacion) {
    const { terreno, fondo } = hoja.segmentos[0].extremos[0];
    columna(0, [`${continuacion.id} (cont.)`, progresiva(hoja.desde), fmt(terreno), '—', fmt(fondo),
      fmt(terreno - fondo), ...datosTramo(continuacion)]);
  }
  hoja.camaras.forEach((c, i) => {
    const u = x(c.x);
    const indice = i + Number(Boolean(continuacion));
    const centro = divisor + (indice + 0.5) * paso;
    const entrada = c.llegada;
    const salida = c.salida;
    const caida = c.caidas.find((a) => a.tramo === entrada?.id);
    const tipo = caida?.caida ? caida.tipoCaida : '';
    const arriba = z(c.terreno);
    const abajo = z(c.fondo);
    linea([[u - 0.7, arriba], [u + 0.7, arriba], [u + 0.7, abajo], [u - 0.7, abajo], [u - 0.7, arriba]],
      'C-CANL-REVS', '#243D4C');
    linea([[u, arriba], [centro, TECHO + 17]]);
    texto(centro, TECHO + 9, c.id, 1, altura(c.id));
    if (tipo) texto(centro, TECHO + 15, tipo, 1, altura(tipo));
    if (tipo) linea([[u, z(entrada.fondoB)], [u, z(entrada.fondoB - caida.caida)]], 'C-CANL-REVS', '#A43826');
    if (entrada && salida && entrada.D !== salida.D) {
      linea([[u - 1.5, z(entrada.fondoB + entrada.D)], [u + 1.5, z(salida.fondoA + salida.D)]], 'C-CANL-REVS', '#A43826');
    }
    filas.push([c.id, `${fmt(c.profundidad)} m · ${c.tipoCaida || '—'}`]);
    columna(indice, [c.id, progresiva(c.x), fmt(c.terreno), entrada ? fmt(entrada.fondoB) : '—',
      salida ? fmt(salida.fondoA) : '—', fmt(c.profundidad), ...datosTramo(salida)]);
  });
  return { guitarra, filas, grupo: { centro: local(ZONA.x + ZONA.w / 2, (TECHO + pie) / 2),
    ancho: ZONA.w, alto: pie - TECHO + 2, factor: hoja.escalaH / 1000, trazos, rotulos } };
}

function datosHoja(meta, hoja, total) {
  const { grupo, filas } = dibujoHojaColector(hoja);
  return {
    titulo: TITULO,
    subtitulo: `${progresiva(hoja.desde)} – ${progresiva(hoja.hasta)}`,
    escala: { escalaH: hoja.escalaH, escalaV: hoja.escalaV },
    grupos: [grupo], filas, figura: (P) => figuraSvg(grupo, P),
    notas: [ROTULO, `Exageración vertical ${fmt(hoja.exageracion, 1)}×.`,
      'NB 688:2007, 2.3.8 (QDT), 2.4 (hidráulica), 2.5.8 (cámaras) y 2.5.10 (caídas).',
      'Terreno: ocre · clave: azul · fondo: negro · caídas y empalmes: rojo.'],
    cajetin: { proyecto: meta.proyecto || PROYECTO_SANITARIO, elaborado: meta.usuario, fecha: meta.fecha,
      lamina: codigoColector(hoja.numero), contenido: TITULO,
      ...datosRevision({ ...meta, hoja: hoja.numero, hojas: total }) },
  };
}

function laminaColectorHtml(r, meta = {}) {
  const hojas = particionarColector(r, meta);
  return paginasPerfil(hojas, (hoja) => datosHoja(meta, hoja, hojas.length));
}

function dxfColector(r, meta = {}, hoja = 1) {
  const hojas = particionarColector(r, meta);
  if (!hojas[hoja - 1]) throw new RangeError('Hoja del colector inexistente');
  return dxfLaminaComun(datosHoja(meta, hojas[hoja - 1], hojas.length)).dxf.replace('FRAVA Canal v', 'FRAVA Agua v');
}

module.exports = { caminoColector, particionarColector, dibujoHojaColector, codigoColector, laminaColectorHtml, dxfColector };
