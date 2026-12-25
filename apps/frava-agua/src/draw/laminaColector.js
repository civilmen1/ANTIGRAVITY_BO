const { PROYECTO_PLUVIAL } = require('./esquemasPluvial');
const { ROTULO: ROTULO_PLUVIAL } = require('../calc/pluvial');
const { ZONA, ORIGEN_VISTAS } = require('../../../frava-canal/src/draw/laminaA3');
const { dxfLaminaComun } = require('../../../frava-canal/src/draw/dxfLamina');
const { datosRevision } = require('../../../frava-canal/src/draw/controlDocumento');
const { ROTULO } = require('../calc/sanitario');
const { colectorPrincipal } = require('./esquemasSanitario');
const { formatoBO: fmt, progresiva } = require('./perfilAduccion');
const { PROYECTO_SANITARIO } = require('./documentoAgua');
const { IZQUIERDA, DERECHA, TECHO, particionarPerfil, componerPerfil, paginasPerfil, cuadriculaPerfil, trazarCuadricula } = require('./perfilComun');

const TITULO = 'PERFIL LONGITUDINAL DEL COLECTOR SANITARIO';
const codigoColector = (n) => `AS-${String(n).padStart(2, '0')}`;
const G = 181;
const FILA = 4;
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
  return particionarPerfil(0, x, { ...meta, altoCotas: G - TECHO - 18 }, (desde, hasta) => {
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
  }, (desde, hasta) => {
    const siguientes = estaciones.filter((c) => c.x > desde);
    const limite = Math.min(hasta, siguientes[estaciones.some((c) => c.x === desde) ? 11 : 12]?.x ?? hasta);
    const primeraSiguiente = siguientes.find((c) => c.x >= limite);
    const ultimaInterior = siguientes.findLast((c) => c.x < limite);
    const separacion = (meta.escalaH ?? 1000) * 12 / 1000;
    return limite < x && primeraSiguiente && primeraSiguiente.x > limite &&
      primeraSiguiente.x - limite < separacion && ultimaInterior ? ultimaInterior.x : limite;
  });
}

function dibujoHojaColector(hoja) {
  const x = (s) => IZQUIERDA + (s - hoja.desde) * 1000 / hoja.escalaH;
  const base = G - 8;
  const techo = TECHO + 8;
  const centroCotas = (hoja.min + hoja.max) / 2;
  const escala = hoja.escalaV / 1000;
  const z = (cota) => (base + techo) / 2 - (cota - centroCotas) / escala;
  const local = (u, v) => [u - ORIGEN_VISTAS[0], ORIGEN_VISTAS[1] - v];
  const trazos = [], rotulos = [], guitarra = [];
  const linea = (vertices, capa = 'C-ANNO-DIMS', contorno = '#87969B') =>
    trazos.push({ puntos: vertices.map(([u, v]) => local(u, v)), capa, contorno });
  const texto = (u, v, valor, alineacion = 1, h = 2) =>
    rotulos.push({ p: local(u, v), valor: String(valor), h, capa: 'C-ANNO-TEXT', alineacion });
  const rango = (base - techo) * escala;
  const magnitud = 10 ** Math.floor(Math.log10(rango / 6));
  const paso = [1, 2, 5, 10].map((m) => m * magnitud).find((n) => n >= rango / 6);
  const cuadricula = cuadriculaPerfil({ ...hoja, x, z, centroCotas, rango, paso,
    techo, base, decimales: Math.max(0, -Math.floor(Math.log10(paso))) }, texto);
  cuadricula.push([[x(hoja.desde), techo], [x(hoja.desde), base]]);
  texto(x(hoja.desde) - 5, techo - 2, 'Cota (m)', 2);

  const filas = [['Cámara', 'Profundidad · caída', true]];
  for (const [campo, capa, color] of [
    ['terreno', 'C-TOPO-EXST', '#866342'], ['clave', 'C-CANL-AGUA', '#0B6AA8'], ['fondo', 'C-CANL-SECT', '#243D4C'],
  ]) {
    for (const { extremos } of hoja.segmentos) linea(extremos.map((p) => [x(p.x), z(p[campo])]), capa, color);
  }
  const divisor = IZQUIERDA - 14;
  const tramoContinuado = hoja.segmentos[0].tramo;
  const continuacion = tramoContinuado.desde < hoja.desde ? tramoContinuado : null;
  const centros = [...(continuacion ? [IZQUIERDA] : []), ...hoja.camaras.map((c) => x(c.x))];
  const cajas = [];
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

  const datosTramo = (t) => t ? [fmt(t.L), fmt(t.D * 1000, 0), fmt(t.S * 1000),
    fmt(t.Q), fmt(t.v), fmt(t.yD, 3), fmt(t.tau, 3)] : Array(7).fill('—');
  const columna = (i, valores) => {
    const centro = centros[i];
    const ancho = Math.min(2 * (centro - divisor), 2 * (DERECHA + 4 - centro),
      centro - (centros[i - 1] ?? -Infinity), (centros[i + 1] ?? Infinity) - centro);
    valores.forEach((valor, j) => {
      const y = G + j * FILA + 2.5;
      const anchoPorAltura = valor === '—' ? 1.5 : 0.85 * valor.length;
      const h = Math.min(2, 0.90 * ancho / anchoPorAltura);
      texto(centro, y, valor, 1, h);
      const semi = anchoPorAltura * h / 2;
      guitarra.push({ valor, centro, fila: j, izquierda: centro - semi, derecha: centro + semi, arriba: y - h, abajo: y + h / 4 });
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
    const entrada = c.llegada;
    const salida = c.salida;
    const caida = c.caidas.find((a) => a.tramo === entrada?.id);
    const tipo = caida?.caida ? caida.tipoCaida : '';
    const arriba = z(c.terreno);
    const abajo = z(c.fondo);
    linea([[u - 0.7, arriba], [u + 0.7, arriba], [u + 0.7, abajo], [u - 0.7, abajo], [u - 0.7, arriba]],
      'C-CANL-REVS', '#243D4C');
    const h = 2;
    const semi = 0.85 * c.id.length * h / 2;
    let y = arriba - 5;
    while (cajas.some((caja) => Math.abs(caja.x - u) < caja.semi + semi + 1 && Math.abs(caja.y - y) < 3)) y -= 3;
    cajas.push({ x: u, y, semi });
    linea([[u, arriba], [u, y + 0.7]], 'C-ANNO-DIMS', '#50626D');
    texto(u, y, c.id, 1, h);
    if (tipo) linea([[u, z(entrada.fondoB)], [u, z(entrada.fondoB - caida.caida)]], 'C-CANL-REVS', '#A43826');
    if (entrada && salida && entrada.D !== salida.D) {
      linea([[u - 1.5, z(entrada.fondoB + entrada.D)], [u + 1.5, z(salida.fondoA + salida.D)]], 'C-CANL-REVS', '#A43826');
    }
    filas.push([c.id, `${fmt(c.profundidad)} m · ${c.tipoCaida || '—'}`]);
    columna(indice, [c.id, progresiva(c.x), fmt(c.terreno), entrada ? fmt(entrada.fondoB) : '—',
      salida ? fmt(salida.fondoA) : '—', fmt(c.profundidad), ...datosTramo(salida)]);
  });
  trazarCuadricula(cuadricula, cajas.map(({ x, y, semi }) => ({
    izq: x - semi, der: x + semi, arriba: y - 3, abajo: y + 1,
  })), linea);
  return { guitarra, filas, grupo: { centro: local(ZONA.x + ZONA.w / 2, (TECHO + pie) / 2),
    ancho: ZONA.w, alto: pie - TECHO + 2, factor: hoja.escalaH / 1000, trazos, rotulos } };
}

function datosHoja(meta, hoja, total) {
  const { grupo, filas } = dibujoHojaColector(hoja);
  return componerPerfil({
    titulo: meta.titulo ?? TITULO,
    subtitulo: `${progresiva(hoja.desde)} – ${progresiva(hoja.hasta)}`,
    escala: { escalaH: hoja.escalaH, escalaV: hoja.escalaV },
    grupos: [grupo], filas,
    notas: [meta.rotulo ?? ROTULO, `Exageración vertical ${fmt(hoja.exageracion, 1)}×.`,
      meta.fuente ?? 'NB 688:2007, 2.3.8 (QDT), 2.4 (hidráulica), 2.5.8 (cámaras) y 2.5.10 (caídas).',
      'Terreno: ocre · clave: azul · fondo: negro · caídas y empalmes: rojo.'],
    cajetin: { proyecto: meta.proyecto || PROYECTO_SANITARIO, elaborado: meta.usuario, fecha: meta.fecha,
      lamina: (meta.codigo ?? codigoColector)(hoja.numero), contenido: meta.titulo ?? TITULO,
      ...datosRevision({ ...meta, hoja: hoja.numero, hojas: total }) },
  }, hoja.segmentos[0].tramo.D);
}

function metaColector(r, meta) {
  if (!r.entrada?.estacion) return meta;
  return { codigo: (hoja) => `DP-${String(hoja).padStart(2, '0')}`,
    titulo: 'PERFIL LONGITUDINAL DEL COLECTOR PLUVIAL', proyecto: PROYECTO_PLUVIAL, rotulo: ROTULO_PLUVIAL,
    fuente: 'NB 688:2007, 4.4–4.6 y Reglamento de Drenaje 2010, 4.4–4.5.', ...meta };
}

function laminaColectorHtml(r, meta = {}) {
  meta = metaColector(r, meta);
  const hojas = particionarColector(r, meta);
  return paginasPerfil(hojas, (hoja) => datosHoja(meta, hoja, hojas.length));
}

function dxfColector(r, meta = {}, hoja = 1) {
  meta = metaColector(r, meta);
  const hojas = particionarColector(r, meta);
  if (!hojas[hoja - 1]) throw new RangeError('Hoja del colector inexistente');
  return dxfLaminaComun(datosHoja(meta, hojas[hoja - 1], hojas.length)).dxf.replace('FRAVA Canal v', 'FRAVA Agua v');
}

module.exports = { caminoColector, particionarColector, dibujoHojaColector, codigoColector, laminaColectorHtml, dxfColector };
