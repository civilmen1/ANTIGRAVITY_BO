const { ESCALAS, ZONA, ORIGEN_VISTAS, elegirEscala, laminaA3Html } = require('../../../frava-canal/src/draw/laminaA3');
const { dxfLaminaComun } = require('../../../frava-canal/src/draw/dxfLamina');
const { datosRevision, esc } = require('../../../frava-canal/src/draw/controlDocumento');
const { CLASES_PRESION, MATERIALES } = require('../calc/tuberias');
const { formatoBO, progresiva, marcas } = require('./perfilAduccion');

const IZQUIERDA = ZONA.x + 48;
const DERECHA = ZONA.x + ZONA.w - 6;
const ANCHO = DERECHA - IZQUIERDA;
const TECHO = 34;
const BASE = 197;
const GUITARRA = 205;
const FILA = 4;
const ALTO_COTAS = BASE - TECHO - 4;
const PIE = GUITARRA + 8 * FILA;
const TITULO = 'PERFIL LONGITUDINAL DE ADUCCIÓN';
const COTAS = ['terreno', 'tubo', 'piezo', 'estatica'];
const eje = (p) => p.tubo + p.D / 2;
const TEXTO = 'C-ANNO-TEXT';
const COTA = 'C-ANNO-DIMS';
const TERRENO = 'C-TOPO-EXST';
const TUBO = 'C-CANL-SECT';
const AGUA = 'C-CANL-AGUA';
const OBRA = 'C-CANL-REVS';

function recortar(puntos, desde, hasta) {
  const borde = (x) => {
    const i = puntos.findIndex((p) => p.x > x);
    const a = puntos[i - 1], b = puntos[i];
    const fraccion = (x - a.x) / (b.x - a.x);
    return { x, D: a.D, ...Object.fromEntries([...COTAS, 'pDin', 'pEst'].map((k) =>
      [k, a[k] + fraccion * (b[k] - a[k])])) };
  };
  const dentro = puntos.filter((p) => p.x >= desde && p.x <= hasta);
  if (dentro[0]?.x !== desde) dentro.unshift(borde(desde));
  if (dentro.at(-1)?.x !== hasta) dentro.push(borde(hasta));
  return dentro;
}

function particionar(r, { escalaH } = {}) {
  const desde = r.puntos[0]?.x;
  const hasta = r.puntos.at(-1)?.x;
  const longitud = hasta - desde;
  if (!(longitud > 0)) return [];
  const horizontal = escalaH ?? elegirEscala(Math.max(1000, longitud * 1000 / (8 * ANCHO)));
  if (!ESCALAS.includes(horizontal) || horizontal < 1000) throw new RangeError('Escala horizontal inválida');
  const capacidad = ANCHO * horizontal / 1000;
  const total = Math.ceil(longitud / capacidad);
  const hojas = Array.from({ length: total }, (_, i) => {
    const a = desde + i * capacidad;
    const b = i === total - 1 ? hasta : desde + (i + 1) * capacidad;
    const puntos = recortar(r.puntos, a, b);
    const cotas = puntos.flatMap((p) => [p.terreno, p.tubo, eje(p), p.piezo]);
    if (i === 0) cotas.push(r.entrada.inicial);
    if (i === total - 1) cotas.push(r.entrada.llegada);
    const min = Math.min(...cotas);
    const max = Math.max(...cotas);
    return { numero: i + 1, desde: a, hasta: b, longitud: b - a, puntos, min, max };
  });
  // Se usa la misma escala V en todo el perfil para conservar la comparación entre hojas y la vista 3D.
  const necesaria = Math.max(...hojas.map(({ min, max }) => (max - min) * 1000 / ALTO_COTAS));
  const escalaV = elegirEscala(Math.max(necesaria, horizontal / 20));
  return hojas.map((h) => ({ ...h, escalaH: horizontal, escalaV, exageracion: horizontal / escalaV }));
}

const codigoHoja = (n) => `AD-${String(n).padStart(2, '0')}`;

function accesorios(r) {
  return [
    ...r.camaras.map((p, i) => ({ ...p, tipo: 'CRP', etiqueta: `CRP-${i + 1} · ${progresiva(p.x)} · ${formatoBO(p.cota)} m` })),
    ...r.valvulasAire.map((p) => ({ ...p, tipo: 'VA', etiqueta: `VA Ø${formatoBO(1000 * p.D)} mm · ${progresiva(p.x)}` })),
    ...r.purgas.map((p) => ({ ...p, tipo: 'VP', etiqueta: `VP Ø${formatoBO(1000 * p.D)} mm · ${progresiva(p.x)}` })),
    { x: r.puntos[0].x, cota: r.entrada.inicial, tipo: 'Extremo', etiqueta: 'Captación' },
    { x: r.puntos.at(-1).x, cota: r.entrada.llegada, tipo: 'Extremo', etiqueta: r.entrada.destino === 'red' ? 'Red' : 'Tanque' },
  ];
}

function cruzaCaja(a, b, { izq, der, arriba, abajo }) {
  let desde = 0, hasta = 1;
  for (const [i, min, max] of [[0, izq, der], [1, arriba, abajo]]) {
    const cambio = b[i] - a[i];
    if (cambio === 0) {
      if (a[i] < min || a[i] > max) return false;
      continue;
    }
    const t1 = (min - a[i]) / cambio, t2 = (max - a[i]) / cambio;
    desde = Math.max(desde, Math.min(t1, t2));
    hasta = Math.min(hasta, Math.max(t1, t2));
  }
  return desde <= hasta;
}

function dibujoHoja(r, hoja, total) {
  const { desde, hasta, escalaH, escalaV, puntos, min, max } = hoja;
  const x = (v) => IZQUIERDA + (v - desde) * 1000 / escalaH;
  const rango = ALTO_COTAS * escalaV / 1000;
  const centroCotas = Math.min(min + rango / 2, Math.max((min + max) / 2,
    Math.max(...puntos.map((p) => p.estatica)) - rango / 2));
  const z = (v) => (BASE + TECHO) / 2 - (v - centroCotas) * 1000 / escalaV;
  const aLocal = ([u, v]) => [u - ORIGEN_VISTAS[0], ORIGEN_VISTAS[1] - v];
  const inicio = x(desde), fin = x(hasta);
  const trazos = [], rotulos = [], guitarra = [];
  const linea = (puntos, capa = COTA, contorno = '#87969B', trazo, linetype) =>
    trazos.push({ puntos: puntos.map(aLocal), capa, contorno, trazo, linetype });
  const texto = (u, v, valor, { giro = 0, alineacion = 0, h = 2 } = {}) =>
    rotulos.push({ p: aLocal([u, v]), valor: String(valor), h, capa: TEXTO, giro, alineacion });
  const cuadricula = [];
  const paso = escalaV <= 250 ? 10 : 20;
  for (const cota of marcas(centroCotas - rango / 2, centroCotas + rango / 2, paso)) {
    cuadricula.push([[inicio, z(cota)], [fin, z(cota)]]);
    texto(inicio - 3, z(cota) + 0.7, formatoBO(cota, 0), { alineacion: 2 });
  }
  for (const prog of marcas(desde, hasta, 100)) {
    cuadricula.push([[x(prog), TECHO], [x(prog), BASE + 2]]);
    texto(x(prog), BASE + 6, progresiva(prog, 0), { alineacion: 1 });
  }
  for (const [valor, capa, color, trazo, tipo] of [
    [(p) => p.terreno, TERRENO, '#866342'],
    [eje, TUBO, '#0E1B26'],
    [(p) => p.piezo, AGUA, '#0B6AA8', [4, 2], 'DASHED'],
  ]) linea(puntos.map((p) => [x(p.x), z(valor(p))]), capa, color, trazo, tipo);


  // La carga estática es constante entre cámaras y cambia en saltos verticales.
  // Se dibujan solo las partes visibles, conservando la cota real en el rótulo.
  const estatica = (puntos) => linea(puntos, AGUA, '#6D4B91', [5, 1.5, 0.6, 1.5], 'CENTER');
  let comienzo = puntos[0];
  for (let i = 1; i <= puntos.length; i++) {
    const siguiente = puntos[i];
    if (siguiente?.estatica === comienzo.estatica) continue;
    const u = x(comienzo.x);
    const v = x(puntos[i - 1].x);
    const y = z(comienzo.estatica);
    if (v > u) {
      if (y >= TECHO && y <= BASE) estatica([[u, y], [v, y]]);
      else {
        const borde = y < TECHO ? TECHO : BASE;
        const medio = (u + v) / 2;
        linea([[medio, borde], [medio, borde + (y < TECHO ? 1.5 : -1.5)]], AGUA, '#6D4B91');
        texto(Math.min(medio, DERECHA - 22), borde + (y < TECHO ? 4 : -2),
          `estática = ${formatoBO(comienzo.estatica)} m`, { alineacion: 1 });
      }
    }
    if (siguiente) {
      const arriba = Math.max(TECHO, Math.min(y, z(siguiente.estatica)));
      const abajo = Math.min(BASE, Math.max(y, z(siguiente.estatica)));
      if (abajo > arriba) estatica([[x(siguiente.x), arriba], [x(siguiente.x), abajo]]);
      comienzo = siguiente;
    }
  }

  const singulares = accesorios(r).filter((p) => p.x >= desde && (p.x < hasta || (p.x === hasta && hoja.numero === total)));
  const cajas = [];
  const guias = singulares.map((p) => [[x(p.x), z(p.cota) - 1], [x(p.x), z(p.cota) - 4]]);
  const perfiles = trazos.filter(({ capa }) => [TERRENO, TUBO, AGUA].includes(capa))
    .map(({ puntos: vertices }) => vertices.map(([u, v]) => [u + ORIGEN_VISTAS[0], ORIGEN_VISTAS[1] - v]));
  const libreDePerfil = (c) => {
    const margen = 0.8;
    const caja = { izq: c.izq - margen, der: c.der + margen, arriba: c.arriba - margen, abajo: c.abajo + margen };
    return perfiles.every((vertices) => vertices.slice(1).every((b, i) => !cruzaCaja(vertices[i], b, caja)));
  };
  const libreDeGuias = (c) => guias.every(([a, b]) => !cruzaCaja(a, b, c));
  const anchoRotulo = (valor) => [...valor].reduce((ancho, letra) =>
    ancho + (/[., ]/.test(letra) ? 0.65 : 1.6), 0);
  const encaja = ({ izq, der, arriba, abajo }) => izq >= ZONA.x + 1 && der <= DERECHA + 3
    && arriba >= TECHO - 1 && abajo < GUITARRA - 2
    && cajas.every((c) => der + 1 <= c.izq || izq >= c.der + 1
      || abajo + 1 <= c.arriba || arriba >= c.abajo + 1);
  for (const p of singulares.sort((a, b) => a.x - b.x)) {
    const u = x(p.x), v = z(p.cota);
    const cuadrado = [[u - 1, v - 1], [u + 1, v - 1], [u + 1, v + 1], [u - 1, v + 1], [u - 1, v - 1]];
    const signo = p.tipo === 'VA' ? -1 : 1;
    const triangulo = [[u - 1.4, v], [u, v + signo * 2], [u + 1.4, v], [u - 1.4, v]];
    linea(p.D ? triangulo : cuadrado, OBRA, '#A8571B');
    const ancho = anchoRotulo(p.etiqueta);
    const ubicaciones = [];
    const horizontal = (cx, y) => ({ cx, y, giro: 0, alineacion: 1, izq: cx - ancho / 2, der: cx + ancho / 2,
      arriba: y - 2.5, abajo: y + 0.6 });
    ubicaciones.push(horizontal(u, v - 5));
    for (const dy of [5, 10, 15, 20, 30, 40, 50]) {
      for (const dx of [0, -4, 4, -8, 8, -12, 12, -16, 16]) {
        const cx = u + dx, y = v - dy;
        ubicaciones.push({ cx, y, giro: 90, alineacion: 0, izq: cx - 3, der: cx + 1,
          arriba: y - ancho * 1.2, abajo: y + 0.6 });
      }
      for (const dx of [0, -5, 5, -10, 10, -20, 20]) ubicaciones.push(horizontal(u + dx, v - dy));
    }
    const sinGuias = ubicaciones.filter(libreDeGuias);
    const elegida = sinGuias.find((c) => encaja(c) && libreDePerfil(c))
      ?? sinGuias.find(encaja) ?? sinGuias[0] ?? ubicaciones[0];
    cajas.push(elegida);
    texto(elegida.cx, elegida.y, p.etiqueta, elegida);
  }
  for (const guia of guias) linea(guia, OBRA, '#A8571B');
  const antesDeCuadricula = trazos.length;
  for (const [a, b] of cuadricula) {
    const vertical = a[0] === b[0];
    const fijo = a[vertical ? 0 : 1];
    const eje = vertical ? 1 : 0;
    const huecos = cajas.filter((c) => vertical
      ? fijo >= c.izq - 1 && fijo <= c.der + 1
      : fijo >= c.arriba - 1 && fijo <= c.abajo + 1)
      .map((c) => vertical ? [c.arriba - 1, c.abajo + 1] : [c.izq - 1, c.der + 1])
      .sort(([inicioA], [inicioB]) => inicioA - inicioB);
    const punto = (valor) => vertical ? [fijo, valor] : [valor, fijo];
    let inicioTramo = a[eje];
    for (const [izq, der] of huecos) {
      const finTramo = Math.min(izq, b[eje]);
      if (finTramo > inicioTramo) linea([punto(inicioTramo), punto(finTramo)]);
      inicioTramo = Math.max(inicioTramo, der);
    }
    if (b[eje] > inicioTramo) linea([punto(inicioTramo), b]);
  }
  trazos.unshift(...trazos.splice(antesDeCuadricula));

  const nombres = ['Progresiva', 'Cota de terreno (m)', 'Cota del eje (m)', 'Cota piezométrica (m)',
    'Presión dinámica (m.c.a.)', 'Presión estática (m.c.a.)', 'Tramo (D / material / clase)', 'Pendiente local del eje (%)'];
  nombres.forEach((nombre, i) => {
    const y = GUITARRA + i * FILA;
    linea([[ZONA.x + 1, y], [DERECHA + 4, y]]);
    texto(ZONA.x + 3, y + 2.8, nombre);
  });
  linea([[ZONA.x + 1, PIE], [DERECHA + 4, PIE]]);
  linea([[IZQUIERDA - 5, GUITARRA], [IZQUIERDA - 5, PIE]]);
  const especiales = new Set([desde, hasta, ...singulares.map((p) => p.x), ...r.tramos.map((t) => t.desde)]);
  const estaciones = [...new Set(puntos.map((p) => p.x))];
  const columnas = [];
  for (const prog of [...estaciones.filter((p) => especiales.has(p)), ...estaciones.filter((p) => !especiales.has(p))]) {
    const centro = Math.max(IZQUIERDA + 4, Math.min(DERECHA - 2, x(prog)));
    const offsets = especiales.has(prog) ? [0, 6, -6, 12, -12, 20, -20, 40, -40, 60, -60] : [0];
    const anchoProgresiva = anchoRotulo(progresiva(prog)) + 5;
    const u = offsets.map((dx) => centro + dx).find((v) => v >= IZQUIERDA + 4 && v <= DERECHA - 2
      && columnas.every((c) => Math.abs(c.u - v) >= Math.max(19, (c.anchoProgresiva + anchoProgresiva) / 2)));
    if (u !== undefined) columnas.push({ prog, u, anchoProgresiva });
  }
  const clase = CLASES_PRESION.find(([, presion]) => presion === r.entrada.presionTrabajo)?.[0];
  for (const { prog, u } of columnas) {
    const indice = puntos.findIndex((p) => p.x === prog);
    const p = puntos[indice];
    const siguiente = puntos.find((q) => q.x > prog);
    const anterior = puntos.slice(0, indice).reverse().find((q) => q.x < prog);
    const salida = puntos.slice(indice).reverse().find((q) => q.x === prog);
    const pendiente = siguiente ? (eje(siguiente) - eje(salida)) / (siguiente.x - prog)
      : anterior ? (eje(p) - eje(anterior)) / (prog - anterior.x) : 0;
    const t = r.tramos.findIndex((tramo) => prog < tramo.hasta);
    const n = t < 0 ? r.tramos.length : t + 1;
    linea([[x(prog), GUITARRA - 1], [u, GUITARRA]]);
    const valores = [progresiva(prog), formatoBO(p.terreno), formatoBO(eje(p)), formatoBO(p.piezo),
      formatoBO(p.pDin), formatoBO(p.pEst), `T${n}`, formatoBO(pendiente * 100)];
    valores.forEach((valor, i) => {
      const y = GUITARRA + i * FILA;
      const base = y + 2.8;
      const ancho = [...valor].reduce((suma, letra) => suma + (/[.,]/.test(letra) ? 0.7 : 1.45), 0);
      const h = Math.min(2, 30 / ancho);
      texto(u, base, valor, { alineacion: 1, h });
      const semiancho = ancho * h / 4;
      guitarra.push({ valor, prog, izquierda: u - semiancho, derecha: u + semiancho,
        arriba: base - h, abajo: base + h / 4 });
    });
  }
  const filas = r.tramos.flatMap((t, i) => {
    if (t.hasta <= desde || t.desde >= hasta) return [];
    const material = MATERIALES[t.material].nombre;
    const maxima = Math.max(...r.puntos.filter((p) => p.x >= t.desde && p.x <= t.hasta && p.D === t.D).map((p) => p.pEst));
    return [
      [`T${i + 1} · ${material}`, clase ? `Clase ${clase}` : `${formatoBO(r.entrada.presionTrabajo)} m.c.a.`, true],
      ['D interior (mm) · L (m)', `${formatoBO(t.D * 1000)} · ${formatoBO(t.hasta - t.desde)}`],
      ['hf (m) · v (m/s)', `${formatoBO(t.hf)} · ${formatoBO(t.v)}`],
      ['Presión estática máxima (m.c.a.)', formatoBO(maxima)],
    ];
  });
  const arriba = TECHO - 2;
  const abajo = PIE + 0.5;
  const centro = aLocal([ZONA.x + ZONA.w / 2, (arriba + abajo) / 2]);
  return { guitarra, filas, grupo: { centro, ancho: ZONA.w, alto: abajo - arriba, factor: escalaH / 1000, trazos, rotulos } };
}

function figuraSvg({ trazos, rotulos }, P) {
  return trazos.map(({ puntos, capa, contorno, trazo }) => {
    const grosor = capa === TUBO ? 0.7 : capa === OBRA ? 0.35 : 0.18;
    return `<polyline points="${puntos.map((p) => P(...p).join(',')).join(' ')}" fill="none" stroke="${contorno}" stroke-width="${grosor}"${trazo ? ` stroke-dasharray="${trazo.join(' ')}"` : ''}/>`;
  }).join('') + rotulos.map(({ p, valor, h, alineacion, giro }) => {
    const [x, y] = P(...p);
    return `<text x="${x}" y="${y}" font-size="${h}" text-anchor="${['start', 'middle', 'end'][alineacion]}"${giro ? ` transform="rotate(${-giro} ${x} ${y})"` : ''}>${esc(valor)}</text>`;
  }).join('');
}

function datosHoja(r, meta, hoja, total) {
  const { grupo, filas, guitarra } = dibujoHoja(r, hoja, total);
  const exageracion = hoja.exageracion;
  const lamina = codigoHoja(hoja.numero);
  return {
    titulo: TITULO,
    subtitulo: `${progresiva(hoja.desde)} – ${progresiva(hoja.hasta)}`,
    escala: { escalaH: hoja.escalaH, escalaV: hoja.escalaV },
    grupos: [grupo], filas, guitarra,
    figura: (P) => figuraSvg(grupo, P),
    notas: [
      `A3 por tramos · Exageración vertical ≈ ${formatoBO(exageracion, 1)}×.`,
      'Perfil ampliado sobre la guitarra. La carga estática fuera de la ventana se acota en el borde.',
      'Terreno: fino · Eje: grueso · Piezométrica: guiones · Estática: trazo y punto. Grosores ISO 128.',
      'La fila Tramo remite al cuadro de tramos. Las cotas y presiones en cámaras se tabulan aguas arriba.',
      `Presiones y cámaras: ${r.citas.presion}. Válvulas: ${r.citas.valvulas}.`,
      `Pérdidas: ${r.citas[r.entrada.metodo]}.`,
    ],
    cajetin: { proyecto: meta.proyecto || 'Sistema de agua potable', elaborado: meta.usuario,
      fecha: meta.fecha, lamina, contenido: TITULO, ...datosRevision({ ...meta, hoja: hoja.numero, hojas: total }) },
  };
}

function laminaAduccionHtml(r, meta = {}) {
  const hojas = particionar(r, meta);
  const paginas = hojas.map((hoja) => laminaA3Html(datosHoja(r, meta, hoja, hojas.length)).html
    .match(/<body>([\s\S]+)<\/body>/)[1].replace('FRAVA Canal v', 'FRAVA Agua v'));
  return { hojas, html: `<!doctype html><html lang="es"><head><meta charset="utf-8"><style>
    @page{size:A3 landscape;margin:0}html,body{margin:0}svg{display:block;width:420mm;height:297mm}
    section+section{break-before:page;page-break-before:always}
    </style></head><body>${paginas.map((p) => `<section>${p}</section>`).join('')}</body></html>` };
}

function dxfAduccion(r, meta = {}, hoja = 1) {
  const hojas = particionar(r, meta);
  const seleccion = hojas[hoja - 1];
  if (!seleccion) throw new RangeError('Hoja de aducción inexistente');
  return dxfLaminaComun(datosHoja(r, meta, seleccion, hojas.length)).dxf.replace('FRAVA Canal v', 'FRAVA Agua v');
}

module.exports = { particionar, laminaAduccionHtml, dxfAduccion, codigoHoja, dibujoHoja };
