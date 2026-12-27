const { bordoLibreUSBR } = require('../calc/canal');
const { ANGULO_HINDS } = require('../calc/tomaCanal');
const { perfilCreager } = require('../calc/aforos');
const { svgGrupo, seccionInfiltracion, cara, escena, escenaDatos, extruir, geometriaCaidaVillon, perfilCimacio, perfilCrestaAncha, perfilLateral, perfilesPozaIII, posicionesBloquesPoza, estacionesParshall, geometriaGaleria } = require('./vista3d');
const { esc, num, datosRevision } = require('./controlDocumento');
const { NOMBRES_SECCION, geometria, anotarSeccion, notasLamina, filasLamina, contenidoLamina, nombreCanal } = require('./seccion');
const { geometriaRapidaVillon, vista3dCanal, vista3dResalto, vista3dRemanso, vista3dAforo, vista3dToma, vista3dRapida, vista3dTransicion } = require('./vista3d');
const { geometriaTomaCanal, vista3dTomaCanal, vista3dAlcantarilla, rasanteAlcantarilla, vista3dSifon, vista3dPuenteCanal, pilasPuenteCanal, vista3dDesarenador, arcoDesarenador, fondoDesarenador } = require('./vista3d');
const { limitar, cruzaCaja } = require('./encuadre');
const { ORIGEN_VISTAS, componerLamina, ZONA, elegirEscala, laminaA3Html, textoEscala } = require('./laminaA3');
const { dxfLaminaComun } = require('./dxfLamina');

const AGUA_CLARA = '#D8EAF6';
const AZUD_RELLENO = '#CED4D9';
const FONDO = 'C-TOPO-EXST';
const AGUA = 'C-CANL-AGUA';
const OBRA = 'C-CANL-REVS';
const SECCION = 'C-CANL-SECT';
const MURO = 'C-ANNO-MURO';
const JUNTA = 'C-CANL-JNTA';
const GROSORES = { [SECCION]: 0.70, [OBRA]: 0.35, [MURO]: 0.35,
  [FONDO]: 0.18, [AGUA]: 0.18, 'C-ANNO-ISOM': 0.13, [JUNTA]: 0.13 };
const COTA = 'C-ANNO-DIMS';
const TEXTO = 'C-ANNO-TEXT';
const ISOM = 'C-ANNO-ISOM';
const ZONA_ISOMETRICA = {
  ancho: ZONA.w / 2 - 16, alto: 84,
};
const ESPESOR_ESQUEMATICO = 0.20;
const NOTA_ESPESOR = 'Espesor de muro en planta: 0.20 m esquemático.';
const COLORES = { [FONDO]: '#A8571B', [AGUA]: '#0B6AA8' };
const metros = (x) => Number.isFinite(x) ? `${num(x)} m` : '—';
const caudal = (x) => `${num(x)} m³/s`;

// Cada vista conserva sus coordenadas en metros. Los rótulos y separaciones
// entre vistas se desplazan en mm de papel, independientemente de la escala.
function vista(titulo) {
  const trazos = [];
  const rotulos = [];
  const linea = (capa, puntos, trazo, id, linetype) => trazos.push({ capa, puntos, trazo, id, linetype });
  const agua = (puntos, id) => trazos.push({ capa: AGUA, puntos, id, relleno: true });
  const nivelAgua = (p, dx = 0) => trazos.push({ capa: AGUA, puntos: [p], nivel: true, dx });
  const texto = (p, valor, { dx = 0, dy = 3, h = 2, capa = TEXTO, directriz = false, giro = 0, alineacion = 1, negrita = false } = {}) =>
    rotulos.push({ p, valor, directriz, dx, dy, h: Math.max(2, Math.min(h, 2.5)), capa, giro, alineacion, negrita });
  const cota = (a, b, valor, { dx = 0, dy = 0, rotuloX = 0, rotuloY = 2, giro = 0, id, negrita = false, auxiliares = true } = {}) => {
    // Los desplazamientos de la línea de cota se aplican en papel.
    const capa = negrita ? MURO : COTA;
    const dimension = { a, b, dx, dy, numero: trazos.length };
    trazos.push({ capa, puntos: [a, b], dx, dy, cota: dimension, auxiliares, id, medida: valor?.startsWith('b =') ? Math.hypot(b[0] - a[0], b[1] - a[1]) : undefined });
    texto([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], valor,
      { dx: dx + rotuloX, dy: dy + rotuloY, capa, giro, negrita });
    rotulos.at(-1).dimension = dimension;
  };
  return { titulo, trazos, rotulos, linea, agua, nivelAgua, texto, cota };
}

function limites(trazos) {
  let xmin = Infinity, ymin = Infinity, xmax = -Infinity, ymax = -Infinity;
  for (const { puntos } of trazos) for (const [x, y] of puntos) {
    xmin = Math.min(xmin, x); xmax = Math.max(xmax, x);
    ymin = Math.min(ymin, y); ymax = Math.max(ymax, y);
  }
  return { xmin, ymin, w: xmax - xmin, h: ymax - ymin };
}

function escalaVentana(v, caja) {
  const horizontal = caja.w * 1000 / v.anchoVentana;
  const vertical = caja.h * 1000 / v.altoVentana;
  const escalaV = elegirEscala(vertical);
  const escalaH = elegirEscala(Math.max(horizontal, v.exagerarVertical ? escalaV : vertical));
  return { escalaH, escalaV: v.exagerarVertical ? escalaV : escalaH };
}

// Distancia al segmento finito, también para cotas contiguas sobre el mismo eje.
function distanciaCota([x, y], [[a, b], [c, d]]) {
  const u = c - a, v = d - b;
  const t = limitar(((x - a) * u + (y - b) * v) / (u * u + v * v || 1), 0, 1);
  return Math.hypot(x - a - t * u, y - b - t * v);
}

// En papel, considerar el ancho del DXF y la caja de la fuente del SVG.
function ajustarRotulo(rotulo, ventana, ocupadas = [], segmentos = [], cotas = []) {
  const { p: [x, y], valor, h, giro, alineacion } = rotulo;
  const ancho = [...valor].reduce((s, c) => s + h * (
    /[ ilI.,:!'·]/.test(c) ? .36 : /[MW@%]/.test(c) ? 1 : /[A-ZÁÉÍÓÚÑ]/.test(c) ? .81 : .66), 0);
  const a = alineacion === 0 ? 0 : alineacion === 2 ? -ancho : -ancho / 2;
  const rad = (giro ?? 0) * Math.PI / 180;
  const caja = limites([{ puntos: [a, a + ancho].flatMap(u => [-.42 * h, 1.3 * h].map(v =>
    [u * Math.cos(rad) - v * Math.sin(rad), u * Math.sin(rad) + v * Math.cos(rad)])) }]);
  const { xmin, xmax, ymin, ymax } = ventana;
  const punto = (dx, dy) => [
    limitar(x + dx, xmin + 1.2 - caja.xmin, xmax - 1.2 - caja.xmin - caja.w),
    limitar(y + dy, ymin + .5 - caja.ymin, ymax - .5 - caja.ymin - caja.h),
  ];
  const p = punto(0, 0);
  const propia = cotas.find(t => t.cota === rotulo.dimension);
  const paralelas = propia ? cotas.filter(t => {
    const [[x, y], [a, b]] = propia.puntos, [[u, v], [c, d]] = t.puntos;
    return t !== propia && Math.abs((a - x) * (d - v) - (b - y) * (c - u)) < 1e-7;
  }) : [];
  // Buscar primero junto a la cota, en anillos de 1 mm.
  for (let radio = 0; radio <= Math.max(xmax - xmin, ymax - ymin); radio++) {
    for (let i = 0; i <= radio; i++) for (const signo of i ? [-1, 1] : [1]) {
      for (const lado of [-1, 1]) for (const [dx, dy] of [[i * signo, radio * lado], [radio * lado, i * signo]]) {
        const q = punto(dx, dy);
        const izq = q[0] + caja.xmin, arriba = q[1] + caja.ymin;
        const b = { izq, arriba, der: izq + caja.w, abajo: arriba + caja.h };
        if (ocupadas.some(c => c.izq < b.der && c.der > izq && c.arriba < b.abajo && c.abajo > arriba)
          || segmentos.some(([u, v]) => cruzaCaja(u, v, b))) continue;
        if (paralelas.length) {
          const centro = [izq + caja.w / 2, arriba + caja.h / 2];
          if ([q, centro].some(p => {
            const distancia = distanciaCota(p, propia.puntos);
            return paralelas.some(t => distanciaCota(p, t.puntos) <= distancia);
          })) continue;
        }
        ocupadas.push(b);
        return { ...rotulo, p: q };
      }
    }
  }
  return { ...rotulo, p };
}

// Los extremos se calculan sobre la caja definitiva del texto, en mm de papel.
function directrizRotulo(inicio, b, forzar, ocupadas, segmentos) {
  const [x, y] = inicio;
  const fin = [limitar(x, b.izq, b.der), limitar(y, b.arriba, b.abajo)];
  // Cuando se llega por arriba o abajo, apuntar bajo una letra, no al margen tipográfico.
  if (y !== fin[1]) {
    const margen = (b.der - b.izq) * .2;
    fin[0] = limitar(x, b.izq + margen, b.der - margen);
  }
  const distancia = Math.hypot(x - fin[0], y - fin[1]);
  if (distancia <= (forzar ? 1 : 6)) return;
  const lado = ([a, b], [c, d], [u, v]) => (c - a) * (v - b) - (d - b) * (u - a);
  const libre = (a, b) => !ocupadas.some(c => cruzaCaja(a, b, c)) &&
    !segmentos.some(([u, v]) => lado(a, b, u) * lado(a, b, v) < -1e-7 &&
      lado(u, v, a) * lado(u, v, b) < -1e-7);
  if (libre(inicio, fin)) return [inicio, fin];
  for (const codo of [[x, fin[1]], [fin[0], y], [x + 4, (y + fin[1]) / 2], [x - 4, (y + fin[1]) / 2]]) {
    if (!cruzaCaja(codo, codo, b) && libre(inicio, codo) && libre(codo, fin)) return [inicio, codo, fin];
  }
}

function componer(vistas, { panel = false } = {}) {
  const trazos = [], rotulos = [], grupos = [];
  for (const v of vistas) {
    const inicioTrazos = trazos.length, inicioRotulos = rotulos.length;
    const caja = v.marco && v.sinEscala ? v.marco : limites([
      ...v.trazos, ...(v.marco ? [{ puntos: [[v.marco.xmin, v.marco.ymin],
        [v.marco.xmin + v.marco.w, v.marco.ymin + v.marco.h]] }] : []),
    ]);
    const { xmin, ymin, w, h } = caja;
    const [centro, centroY] = v.centroPapel;
    const { anchoCaja, altoCaja } = v;
    const ventana = { xmin: centro - anchoCaja / 2, xmax: centro + anchoCaja / 2,
      ymin: centroY - altoCaja / 2, ymax: centroY + altoCaja / 2 };
    const local = v.escalaFija ?? escalaVentana(v, caja);
    const kx = v.sinEscala ? Math.min(v.factorPapel ?? 1, v.anchoVentana / (w || 1),
      v.altoVentana / (h || 1)) : 1000 / local.escalaH;
    const ky = v.sinEscala ? kx : 1000 / local.escalaV;
    if (v.sinEscala) v.factorPapel = kx;
    const P = ([x, y], dx = 0, dy = 0) => [
      centro + (v.desplazamientoX ?? 0) + (x - xmin - w / 2) * kx + dx,
      centroY - (panel ? 0 : 6) + (v.desplazamientoY ?? 0) + (y - ymin - h / 2) * ky + dy,
    ];
    v.anotar?.(local);
    const exageracion = ky / kx;
    const escalaVista = !v.rotularEjes && local.escalaV === local.escalaH ? local.escalaH : local;
    if (!panel) {
      const rotuloEscala = v.sinEscala ? 'Sin escala' : `Esc. ${textoEscala(escalaVista)}`;
      const tituloY = ventana.ymax - 5;
      rotulos.push({ p: [centro, tituloY], valor: v.titulo, h: 2.5, capa: TEXTO });
      rotulos.push({ p: [centro, tituloY - 4.5],
        valor: exageracion > 1 ? `${rotuloEscala} · Ordenadas exageradas ×${Number(exageracion.toFixed(3))} en el modelo` : rotuloEscala,
        h: 2, capa: TEXTO });
    }
    for (const { puntos, capa, trazo, dx, dy, cota, auxiliares, relleno, id, nivel, color, contorno, opacidad, hueco, marcaCorte, linetype, medida, corte, directriz } of v.trazos) {
      if (panel && marcaCorte) continue;
      const papel = puntos.map((p) => P(p, dx, dy));
      if (marcaCorte) {
        const [[x, y]] = papel;
        const { tx, ty, signo } = marcaCorte;
        const a = [x + tx * signo * 3, y + ty * signo * 3];
        const b = [a[0] - 4 * ty, a[1] + 4 * tx];
        const P = (avance, lateral) => [b[0] + avance * ty + lateral * tx, b[1] - avance * tx + lateral * ty];
        trazos.push({ capa, puntos: [a, b] }, { capa, puntos: [P(1.8, -0.8), b, P(1.8, 0.8)] });
        continue;
      }
      if (nivel) {
        const [[x, y]] = papel;
        trazos.push({ capa, puntos: [[x, y], [x - 1.25, y + 2.5], [x + 1.25, y + 2.5], [x, y]] });
        rotulos.push({ p: [x + 2.5, y + 0.5], valor: 'N.A.', h: 2, capa, alineacion: 0 });
        continue;
      }
      trazos.push({ puntos: papel, capa: corte ? SECCION : capa, trazo, relleno, id, color, contorno, opacidad,
        linetype, medida, directriz, cota, abreviada: v.abreviada, hueco: hueco?.map((p) => P(p)) });
      if (cota) for (const [j, [x, y]] of papel.entries()) {
        trazos.push({ puntos: [[x - 0.8, y - 0.8], [x + 0.8, y + 0.8]], capa });
        if (auxiliares && (dx || dy)) trazos.push({ puntos: [P(puntos[j]), [x, y]], capa });
      }
    }
    const ocupadas = [];
    // Las auxiliares se trazan en milímetros después de elegir la escala.
    // Corregir el centrado sin deformar la geometría del modelo.
    const lineas = trazos.slice(inicioTrazos);
    const cotas = panel ? [] : lineas.filter(t => t.cota);
    const ext = limites(lineas);
    const moverX = panel ? 0 : limitar(0, ventana.xmin + .5 - ext.xmin, ventana.xmax - .5 - ext.xmin - ext.w);
    const moverY = panel ? 0 : limitar(0, ventana.ymin + .5 - ext.ymin, ventana.ymax - 13 - ext.ymin - ext.h);
    if (moverX || moverY) {
      // Una flecha y su directriz pueden compartir el mismo vértice.
      const vertices = new Set(lineas.flatMap(t => [...t.puntos, ...(t.hueco ?? [])]));
      for (const p of vertices) {
        p[0] += moverX;
        p[1] += moverY;
      }
      for (const t of rotulos.slice(inicioRotulos + 2)) {
        t.p[0] += moverX;
        t.p[1] += moverY;
      }
    }
    const segmentos = panel || v.titulo === 'VISTA ISOMÉTRICA' ? [] : lineas
      .filter(t => !t.relleno).flatMap(t => t.puntos.slice(1).map((b, i) => [t.puntos[i], b]));
    const area = { ...ventana, ymax: ventana.ymax - (panel ? 0 : 13) };
    for (let i = inicioRotulos + 2; i < rotulos.length; i++) {
      rotulos[i] = ajustarRotulo({ ...rotulos[i], h: 2.5 }, area, ocupadas, segmentos);
    }
    // Reservar primero el espacio de los textos ligados a líneas de cota.
    const orden = panel ? v.rotulos : [...v.rotulos].sort((a, b) =>
      Number(Boolean(b.dimension)) - Number(Boolean(a.dimension)));
    for (const { p, dx, dy, ...rotulo } of orden) {
      // El panel muestra la planta sin los llamados a otras vistas de la lámina.
      if (panel && (
        (rotulo.capa === COTA && /^[A-Z]–[A-Z](?: \/ [A-Z]–[A-Z])*$/.test(rotulo.valor))
        || /^(Flujo →|← Flujo)$/.test(rotulo.valor)
      )) continue;
      const { dimension } = rotulo;
      const inicio = P(p, moverX + (dimension?.dx ?? 0), moverY + (dimension?.dy ?? 0));
      let origen = P(p, dx + moverX, dy + moverY);
      if (!panel && dimension) {
        const { a, b } = dimension;
        if (a[0] === b[0] && rotulo.giro === 90) {
          const lado = dx > dimension.dx ? 1 : -1;
          if (Math.abs(b[1] - a[1]) * ky < rotulo.valor.length * 1.65) {
            rotulo.giro = 0;
            rotulo.alineacion = lado > 0 ? 0 : 2;
            origen = [inicio[0] + lado * 2, inicio[1] - .8];
          } else origen = [inicio[0] + (lado > 0 ? 4 : -1.7), inicio[1]];
        } else if (a[1] === b[1]) origen = [inicio[0], inicio[1] + (dy < dimension.dy ? -3.6 : 2)];
      }
      rotulo.valor = rotulo.valor.replace(/_(?=[A-Za-z])/g, '');
      const previas = ocupadas.length;
      const t = ajustarRotulo({ ...rotulo, h: panel ? rotulo.h : 2.5, p: origen }, area,
        panel ? [] : ocupadas, segmentos, cotas);
      rotulos.push(t);
      if (!panel && !v.sinEscala && !dimension && ocupadas.length > previas && !/^[A-Z]–[A-Z]|^\d+\+/.test(t.valor)) {
        const b = ocupadas.at(-1);
        const puntos = directrizRotulo(inicio, b, rotulo.directriz, ocupadas.slice(0, -1), segmentos);
        if (puntos) {
          trazos.push({ capa: COTA, puntos, directriz: true });
          puntos.slice(1).forEach((q, j) => segmentos.push([puntos[j], q]));
        }
      }
    }
    grupos.push({ titulo: v.titulo, ventana, centro: [centro, centroY], ancho: anchoCaja, alto: altoCaja,
      escala: v.sinEscala ? 'S/E' : local, factor: v.sinEscala ? (v.metrosPorUnidad ?? 0.001 * kx) / kx : 1 / kx, exageracion,
      trazos: trazos.slice(inicioTrazos), rotulos: rotulos.slice(inicioRotulos) });
  }
  return grupos;
}

function figuraSvg({ trazos, rotulos }, P) {
  // El papel se compone una vez para ambos destinos. P fija el origen de la vista.
  const [ox, oy] = P(0, 0);
  const puntosSvg = (puntos) => puntos.map(([x, y]) => `${ox + x},${oy - y}`).join(' ');
  return trazos.map(({ puntos, capa, trazo, relleno, id, color, contorno, opacidad, hueco, directriz, cota, abreviada }) => {
    const attrs = `${directriz ? 'data-directriz="true" ' : ''}points="${puntosSvg(puntos)}"${id ? ` id="${id}"` : ''}`;
    if (relleno) {
      const fill = color ?? (capa === OBRA ? AZUD_RELLENO : AGUA_CLARA);
      if (hueco) return `<path d="M ${puntosSvg(puntos)} Z M ${puntosSvg(hueco)} Z" fill="${fill}" fill-rule="evenodd"/>`;
      return `<polygon ${attrs} fill="${fill}"${opacidad === undefined ? '' : ` fill-opacity="${opacidad}"`}/>`;
    }
    const referencia = cota ? ` data-cota="${cota.numero}"${abreviada ? ' data-abreviada="true"' : ''}` : '';
    return `<polyline ${attrs}${referencia} fill="none" stroke="${contorno ?? COLORES[capa] ?? '#0E1B26'}" stroke-width="${GROSORES[capa] ?? 0.18}"${trazo ? ` stroke-dasharray="${trazo.join(' ')}"` : ''}/>`;
  }).join('') + rotulos.map(({ p: [x, y], valor, h, giro, alineacion, negrita, dimension }) => {
    const px = ox + x, py = oy - y;
    const transform = giro ? ` transform="rotate(${-giro} ${px} ${py})"` : '';
    return `<text x="${px}" y="${py}" text-anchor="${alineacion === 0 ? 'start' : alineacion === 2 ? 'end' : 'middle'}" font-size="${h}"${negrita ? ' font-weight="700"' : ''}${dimension ? ` data-cota="${dimension.numero}"` : ''}${transform}>${esc(valor)}</text>`;
  }).join('');
}

function datosLamina({ titulo, lamina, vistas, filas, notas, cajetin, puntos, conJunta, junta, subtitulo: descripcion }, meta) {
  if (conJunta) vistas.push(vistaJunta(junta));
  const grupos = componer(vistas);
  const referencia = vistas.findIndex((v) => v.referencia);
  const principal = grupos[referencia];
  const escala = principal.escala === 'S/E' ? principal.escala :
    principal.escala.escalaH === principal.escala.escalaV ? principal.escala.escalaH : principal.escala;
  const claveNota = n => n.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const unicas = new Map(notas.map(n => [claveNota(n), n.replace(/muroAire/g, 'La altura del muro')
    .replace(/eghiazaroff/g, 'Eghiazaroff').replace(/(\d),(?=\d)/g, '$1.').trim()]));
  const claves = [...unicas.keys()];
  const limpiar = texto => String(texto).replace(/\s*[·(]?\s*(SELECCIONADO|DERIVADO|VERIFICADO)\)?/g, '').replace(/_(?=[a-zA-Z])/g, '');
  const datos = filas.map(([nombre, valor, destacado]) => [
    limpiar(nombre), limpiar(valor), destacado,
  ]).filter(([, valor]) => valor);
  const hoja = componerLamina({
    titulo, subtitulo: descripcion && !descripcion.includes('Escalas') ? descripcion :
      ({
        'RE-01': 'Tirantes conjugados, disipación de energía y longitud del resalto',
        'RM-01': 'Evolución del tirante y altura de muros a lo largo del canal',
        'TR-01': 'Geometría alabeada y recta entre secciones rectangular y trapezoidal',
        'DS-01': 'Cámara de sedimentación, vertedero y compuerta de lavado',
        'PC-01': 'Transiciones de entrada y salida y conducto sobre apoyos',
        'SI-01': 'Cruce bajo cauce, perfil de energía y cotas de solera',
        'AL-01': 'Cruce bajo camino y transiciones de entrada y salida',
        'TC-01': 'Regulador de cabecera y conducción al canal lateral',
        'TO-01': 'Captación y conducción de agua',
        'RA-01': 'Perfil hidráulico y secciones de control',
        'AF-01': 'Geometría de la estructura y niveles de flujo',
      })[lamina],
    escala, filas: datos, grupos,
    notas: ['Grosores de línea según serie ISO 128 (0.18 / 0.35 / 0.70 mm)',
      'Origen de cada criterio: ver memoria de cálculo', ...[...unicas].filter(([clave]) =>
        !claves.some(otra => otra !== clave && otra.includes(clave))).map(([, n]) => n)],
    cajetin: { proyecto: meta.proyecto, contenido: titulo,
      elaborado: meta.usuario, lamina, fecha: meta.fecha, ...cajetin, ...datosRevision(meta) },
  }, (grupo, P) => `<g aria-label="${esc(grupo.titulo)}">${figuraSvg(grupo, P)}</g>`);
  if (puntos) {
    const { textos, lineas } = hoja.complemento;
    [['Punto', 'Cota (m)', 'Descripción'], ...puntos].forEach(([id, z, nombre], i) => {
      const y = 44 + i * 7;
      [id, i ? num(z) : z, nombre].forEach((valor, j) =>
        textos.push({ p: [[20, 37, 60][j], y], valor: String(valor), h: 2.5, alineacion: 0 }));
      lineas.push([[18, y + 2], [102, y + 2]]);
    });
  }
  return hoja;
}

function ubicar(v, anchoCaja, altoCaja, centroPapel, anchoVentana, altoVentana) {
  return Object.assign(v, { anchoCaja, altoCaja, centroPapel, anchoVentana, altoVentana });
}

function vistaJunta(junta) {
  const v = vista('DETALLE DE JUNTA');
  v.sinEscala = true;
  for (const x of [0, 52]) {
    const puntos = [[x, 0], [x + 50, 0], [x + 50, -12], [x, -12]];
    v.trazos.push({ capa: JUNTA, puntos, relleno: true, color: '#C5D1CF' });
    v.linea(JUNTA, [...puntos, puntos[0]]);
  }
  v.trazos.push({ capa: JUNTA, puntos: [[50, 0], [52, 0], [52, -4], [50, -4]], relleno: true, color: '#0E1B26' });
  v.linea(JUNTA, [[51, -4], [51, -12]], [0.8, 0.6]);
  v.trazos.push({ capa: JUNTA, puntos: [[51, -2], [64, 3]], directriz: true });
  v.texto([65, 3], 'sello elastomérico 1 cm', { alineacion: 0, capa: JUNTA });
  v.texto([0, -12], junta, { dy: -6, alineacion: 0, capa: JUNTA });
  return ubicar(v, 116, 46, [75, -2], 102, 15);
}

function vistaIsometrica(datos3d, ancho = ZONA_ISOMETRICA.ancho, alto = ZONA_ISOMETRICA.alto) {
  const v = vista('VISTA ISOMÉTRICA');
  v.sinEscala = true;
  const papel = ([x, y]) => [x, datos3d.alto - y];
  const poligono = ({ puntos, relleno, trazo, opacidad, guiones }) => {
    const vertices = puntos.map(papel);
    if (relleno && vertices.length >= 3) v.trazos.push({ capa: ISOM, puntos: vertices, relleno: true, color: relleno, opacidad });
    if (!trazo || trazo === 'none') return;
    v.trazos.push({ capa: ISOM, puntos: relleno ? [...vertices, vertices[0]] : vertices,
      contorno: trazo, trazo: guiones?.split(' ').map(Number) });
  };
  for (const p of datos3d.poligonos) poligono(p);
  const caja = limites(v.trazos);
  const pasoRotulo = 4.5;
  const cabecera = datos3d.rotulos.length * pasoRotulo;
  const altoFigura = alto - cabecera;
  v.factorPapel = Math.min(ancho / (caja.w || 1), altoFigura / (caja.h || 1));
  // Centra la geometría en el espacio libre bajo los rótulos.
  const altoModelo = alto / v.factorPapel;
  v.marco = { ...caja, ymin: caja.ymin - (altoFigura / v.factorPapel - caja.h) / 2, h: altoModelo };
  datos3d.rotulos.forEach(({ texto }, i) => v.texto([caja.xmin, v.marco.ymin + v.marco.h],
    texto.startsWith('Esc. V =') ? 'Isométrica deformada para que se lea' : texto,
    { dy: -(i + 1) * pasoRotulo + 1, h: 2, alineacion: 0, capa: ISOM }));
  if (datos3d.flecha) {
    const { puntos } = datos3d.flecha;
    poligono({ puntos, relleno: '#FFFFFF', trazo: '#0E1B26' });
  }
  return v;
}

function quiebre(v, [x, y], semialto, semiancho) {
  v.abreviada = true;
  v.linea(COTA, [[x, y - semialto], [x, y - semialto / 3], [x - semiancho, y - semialto / 6],
    [x + semiancho, y + semialto / 6], [x, y + semialto / 3], [x, y + semialto]]);
}

function lineaCorte(v, p1, p2, letra, { marcas = [true, true] } = {}) {
  const rotulo = letra.split('/').map((l) => `${l}–${l}`).join(' / ');
  v.linea(COTA, [p1, p2], [5, 1.2], undefined, 'DASHED');
  const [x, y] = p1;
  const dx = p2[0] - x, dy = p2[1] - y;
  const longitud = Math.hypot(dx, dy);
  if (!longitud) return;
  for (const [i, [p, signo]] of [[p1, -1], [p2, 1]].entries()) {
    if (!marcas[i]) continue;
    const tx = dx / longitud, ty = dy / longitud;
    v.trazos.push({ capa: COTA, puntos: [p], marcaCorte: { tx, ty, signo } });
    v.texto(p, rotulo, { dx: 7 * signo * tx - 4 * ty, dy: 6 * signo * ty + 4 * tx - 1,
      h: 2.3, capa: COTA });
  }
}

function motivoSinMuro(r) {
  return r.avisos?.find((aviso) => /no se calcula el muro|fuera del rango para calcular el muro|no tiene muros/i.test(aviso))
    ?? ({ orificio: 'Abertura en pared delgada', parshall: 'Aforador de geometría normalizada',
      circular: 'Conducto circular' }[r.tipo ?? r.seccion] ?? 'Sin criterio de muro');
}

const ETIQUETAS_MURO_OBRA = {
  'Muro de encauzamiento aguas arriba': 'entrada',
  'Muro del canal de toma': 'toma',
  'Muro de la rápida (inicio)': 'inicio',
  'Muro de la rápida (pie)': 'pie',
  'Muro de la rápida escalonada': 'escalones',
  'Muro del canal de llegada': 'llegada',
};

function filasMuros(r, etiquetas = {}) {
  return r.muros?.length ? r.muros.map(({ nombre, altura }) => {
    const etiqueta = etiquetas[nombre] ?? (nombre === 'Muro de encauzamiento aguas arriba'
      ? 'aguas arriba' : nombre.replace(/^Muro (?:de la |del )?/i, ''));
    return [`Altura de muro · ${etiqueta}`, `${num(altura, 2)} m`, true];
  })
    : [['Altura de muro', 'No aplica', true], ['Motivo', motivoSinMuro(r)]];
}

function notaMuros(r) {
  if (!r.muros?.length) return `Altura de muro: no aplica. ${motivoSinMuro(r)}.`;

  const avisos = r.avisos?.filter((aviso) => /bordo libre|altura de muro/i.test(aviso)) ?? [];
  const fuentes = [...new Set(r.muros.map(m => m.fuente).filter(f => f?.includes('verificar')))];
  return [...fuentes, ...avisos].join(' ');
}

function geometriaCorte(seccion, dims, y, altura) {
  return geometria({ seccion, b: dims.b ?? 0, H: dims.D ?? altura, y, diametro: dims.D, p: dims.p,
    entrada: { z: dims.z ?? 0, revestimiento: 'tierra' } });
}

function corteCanal(g, letra, lugar, muro, completo = false, { desplazamientoTirante = [0, 0], nombreTirante = 'y', nombreBase = 'b', alturaDerecha } = {}) {
  const v = vista(`CORTE ${letra}–${letra} · ${lugar}`);
  if (g.e) {
    const contorno = g.circular ? g.exterior : g.anillo;
    v.trazos.push({ capa: 'C-CANL-HTCH', puntos: g.circular ? contorno.slice(0, -1) : contorno, relleno: true,
      color: g.material.relleno, hueco: g.circular ? g.interior.slice(0, -1) : undefined });
    v.linea(OBRA, [...contorno, contorno[0]], g.material.discontinuo ? [3, 1.5] : undefined);
  }
  v.agua(g.mojada, letra === 'C' ? 'corte-agua' : undefined);
  const interior = alturaDerecha === undefined ? g.interior
    : [...g.interior.slice(0, -1), [g.xi(alturaDerecha), alturaDerecha]];
  v.linea(g.material.linea && !g.perfilMembrana.length && (completo || !muro) ? FONDO : OBRA, g.perfilMembrana.length ? g.perfilMembrana : interior);
  v.linea(AGUA, g.agua);
  const [izq, der] = g.corona;
  const y = g.y;
  const extension = ({ escalaH, escalaV }) => {
    const kx = escalaH / 1000, ky = escalaV / 1000;
    const [izqAgua, derAgua] = g.agua;
    const anchoAgua = (derAgua[0] - izqAgua[0]) / kx;
    v.nivelAgua([(izqAgua[0] + derAgua[0]) / 2, y], anchoAgua < 14 ? -3 : 0);
    if (completo) {
      // Conserva los detalles del canal, con sus desplazamientos en papel.
      anotarSeccion(g, kx, (a, b, off, valor, vertical, lado) => {
        if (/^(?:H|y|BL) =/.test(valor)) return;
        v.cota(a, b, valor, vertical ? { dx: off / kx, giro: 90, rotuloX: -1.5, rotuloY: 0 }
          : { dy: off / ky, rotuloY: lado === 'abajo' ? -3 : 1.5 });
      }, (p, valor, { factor, anchor }) => {
        if (valor === g.rotulo) {
          const borde = (g.exterior.length ? g.exterior : g.interior).reduce((a, b) => a[1] < b[1] ? a : b);
          v.texto(borde, valor, { dx: 10, dy: -9, alineacion: 0, directriz: true, capa: COTA });
        } else v.texto(p, valor, { dy: 0, h: 2.6 * factor, capa: COTA, alineacion: anchor === 'end' ? 2 : 1 });
      });
    } else if (g.b > 0) {
      v.cota([-g.b / 2, 0], [g.b / 2, 0], `${nombreBase} = ${num(g.b, 2)} m`, { dy: -6, rotuloY: 2, auxiliares: false });
    }
    const pie = g.b / 2;
    const { xmin, w } = limites(v.trazos);
    const ax = xmin - (g.circular && completo ? 14 : 8) * kx;
    const bx = xmin + w + (completo ? 6 : 4) * kx;
    if (muro) {
      v.linea(COTA, [[-pie, 0], [ax, 0]]);
      const referencia = g.circular ? [0, muro.altura] : izq;
      v.linea(COTA, [referencia, [ax, muro.altura]], g.circular ? [2, 1] : undefined);
      cotaMuro(v, ax, 0, muro.altura, 0);
    }
    v.linea(COTA, [[pie, 0], [bx, 0]]);
    v.linea(COTA, [g.agua[1], [bx, y]]);
    const cotarDerecha = (base, h, nombre, dx, rotuloY = 0, extraX = 0) => v.cota([bx, base], [bx, base + h],
      `${nombre} = ${num(h, 2)} m`, { dx, giro: 90, rotuloX: (completo ? 6 : 4) + extraX, rotuloY });
    const [dxTirante, dyTirante] = desplazamientoTirante;
    cotarDerecha(0, y, nombreTirante, 0, Math.min(0, y / ky / 2 - 7) + dyTirante, dxTirante);
    const altura = muro?.altura ?? g.H;
    if (alturaDerecha === undefined && (muro || g.circular) && altura > y) {
      const referencia = g.circular ? [0, altura] : der;
      v.linea(COTA, [referencia, [bx, altura]], g.circular && muro ? [2, 1] : undefined);
      cotarDerecha(y, altura - y, 'BL', completo ? 8 : 0);
    }
  };
  if (completo) {
    v.linea(FONDO, g.terrenoIzq);
    v.linea(FONDO, g.terrenoDer);
  }
  v.anotar = extension;
  return v;
}

function progresiva(x, decimales = 0) {
  const distancia = Number(Math.abs(x).toFixed(decimales));
  const tramo = (distancia % 1000).toFixed(decimales).padStart(decimales ? 4 + decimales : 3, '0');
  return `${Math.floor(distancia / 1000)}+${tramo}`;
}

function coronaMuro(v, puntos, rotulo = puntos[0], { id, ...opciones } = {}) {
  v.linea(MURO, puntos, undefined, id);
  v.texto(rotulo, 'Corona de muro', { dy: 2.5, capa: MURO, negrita: true, ...opciones });
}

function plantaCanal(estaciones, cortes, espesor, { existente, circular, discontinuidad, decimales = 0 } = {}) {
  const v = existente ?? vista('PLANTA');
  const inicio = estaciones[0], fin = estaciones.at(-1);
  const eje = inicio.eje ?? 0;
  if (!existente) {
    const tramos = discontinuidad ? [estaciones.slice(0, 2), estaciones.slice(2)] : [estaciones];
    for (const tramo of tramos) for (const lado of [-1, 1]) {
      const muro = tramo.map(({ x, corona }) => [x, eje + lado * corona / 2]);
      const exterior = muro.map(([x, y]) => [x, y + lado * espesor]);
      v.linea(OBRA, [...muro, ...exterior.reverse(), muro[0]]);
      if (tramo.some(({ b, corona }) => b !== corona && b > 0)) {
        v.linea(COTA, tramo.map(({ x, b }) => [x, eje + lado * b / 2]), [2, 1], undefined, 'HIDDEN');
      }
    }
    if (discontinuidad) {
      for (const e of estaciones.slice(1, 3)) quiebre(v, [e.x, eje], e.corona / 2 + espesor, e.corona / 6);
    }
  }
  const corona = Math.max(...estaciones.map(({ corona }) => corona)) / 2;
  if (discontinuidad) {
    lineaCorte(v, [inicio.x, eje], [estaciones[1].x, eje], 'A', { marcas: [true, false] });
    lineaCorte(v, [estaciones[2].x, eje], [fin.x, eje], 'A', { marcas: [false, true] });
  } else lineaCorte(v, [inicio.x, eje], [fin.x, eje], 'A');
  const porEstacion = new Map();
  for (const [x, letra, distancia] of cortes) {
    const grupo = porEstacion.get(x);
    porEstacion.set(x, grupo ? [`${grupo[0]}/${letra}`, distancia] : [letra, distancia]);
  }
  const marcas = [...porEstacion.entries()].sort(([a], [b]) => a - b);
  const anotar = (escala) => {
    const k = v.sinEscala ? v.factorPapel : 1000 / escala.escalaH;
    const inferior = v.marco.ymin, superior = inferior + v.marco.h;
    let borde = -Infinity;
    const posiciones = marcas.map(([x, [letra]]) => {
      const ancho = letra.includes('/') ? 21 : 15;
      const centro = Math.max(x * k, borde + ancho / 2);
      borde = centro + ancho / 2;
      return centro;
    });
    // Centra el grupo de rótulos sobre sus estaciones, con las flechas en el lugar del corte.
    const ajuste = posiciones.length ? (posiciones.at(-1) - marcas.at(-1)[0] * k) / 2 : 0;
    for (const [i, [x, [letra, distancia]]] of marcas.entries()) {
      const desplazamiento = posiciones[i] - ajuste - x * k;
      lineaCorte(v, [x, inferior], [x, superior], letra);
      v.texto([x, inferior], typeof distancia === 'string' ? distancia : progresiva(distancia, decimales),
        { dy: -11, dx: desplazamiento, h: 2 });
    }
    if (!existente) {
      const centro = (inicio.x + fin.x) / 2;
      const y = inferior - 18 / k;
      flecha(v, [centro - 10 / k, y], [centro + 10 / k, y], 'Flujo', [centro, y], -5);
    }
  };
  const anotarExistente = v.anotar;
  v.anotar = (escala) => {
    anotar(escala);
    anotarExistente?.(escala);
  };
  // Reserva el espacio de los extremos de los cortes al fijar la escala de la planta.
  v.marco = limites([...v.trazos, { puntos: [[inicio.x, eje - corona - espesor], [fin.x, eje + corona + espesor]] }]);
  if (!existente && corona > 0 && !circular) {
    v.cota([fin.x, eje - fin.corona / 2], [fin.x, eje + fin.corona / 2],
      `Tc = ${num(fin.corona, 2)} m`, { dx: 14, giro: 90, rotuloX: 4, rotuloY: 0 });
  }
  if (inicio.b > 0 && !circular) {
    v.cota([inicio.x, eje - inicio.b / 2], [inicio.x, eje + inicio.b / 2],
      `b = ${num(inicio.b, 2)} m`, { dx: -14, giro: 90, rotuloX: -2.5, rotuloY: 0 });
  }
  return v;
}

function estacionCanal(x, g) {
  const [izq, der] = g.corona;
  return { x, b: g.b, corona: g.circular ? g.H : der[0] - izq[0] };
}

function laminaCompleta(r, datos, escena, planta, longitudinal, cortes, notaEspesor, detalle) {
  const cruce = ['SI-01', 'AL-01'].includes(datos.lamina);
  const isometrica = vistaIsometrica(escena(r, { datos: true, ancho: 440, alto: 160 }), 115, cruce ? 62 : 84);
  const descripcion = longitudinal.titulo?.replace(/^CORTE /, '');
  longitudinal.titulo = descripcion ? `CORTE A–A · ${descripcion}` : 'CORTE A–A';
  const esObra = ['TO-01', 'RA-01'].includes(datos.lamina);
  longitudinal.referencia = true;
  longitudinal.exagerarVertical = !longitudinal.sinEscala && r.tipo !== 'parshall';
  const fila = (vistas, y, alto, x = 15, ancho = 270) => {
    const paso = ancho / vistas.length;
    vistas.forEach((v, i) => {
      const planta = v.titulo.startsWith('PLANTA');
      const margen = planta ? 46 : v === longitudinal ? 50 : 36;
      ubicar(v, paso - 2, alto - 1, [x + paso * (i + .5) - ORIGEN_VISTAS[0], ORIGEN_VISTAS[1] - y - alto / 2],
        paso - margen, alto - (planta && v.marco ? 47 : 32));
      if (planta && v.marco) v.desplazamientoY = 6;
    });
  };
  const filas = [...(datos.filasMuros ?? filasMuros(r, esObra ? ETIQUETAS_MURO_OBRA : undefined)), ...datos.filas];
  const inicioIso = limitar(40 + filas.length * 6.2, 98, 124);
  fila([isometrica], inicioIso, 234 - inicioIso, 287, 121);
  isometrica.anchoVentana = ZONA_ISOMETRICA.ancho;
  isometrica.altoVentana = ZONA_ISOMETRICA.alto;
  if (datos.lamina === 'CR-01') {
    longitudinal.referencia = false;
    cortes[0].referencia = true;
    fila(cortes, 34, datos.conJunta ? 78 : 80);
    fila([planta], datos.conJunta ? 112 : 114, datos.conJunta ? 57 : 68, 15, datos.conJunta ? 150 : 270);
    planta.altoVentana = 15;
    fila([longitudinal], datos.conJunta ? 169 : 182, datos.conJunta ? 65 : 52);
    longitudinal.altoVentana = 30;
  } else if (cruce) {
    fila([planta], 34, 61, 105, 180);
    fila(cortes, 95, 74);
    fila([longitudinal], 169, 65, 15, 393);
    if (datos.lamina === 'SI-01') longitudinal.anchoVentana = 362;
    if (datos.lamina === 'AL-01') cortes[0].altoVentana = 36;
    fila([isometrica], 89, 80, 287, 121);
    isometrica.anchoVentana = 115;
    isometrica.altoVentana = 62;
  } else if (datos.lamina === 'RM-01') {
    fila([isometrica], 34, 103, 15, 121);
    isometrica.anchoVentana = 115;
    isometrica.altoVentana = 84;
    fila([planta], 34, 70, 136, 149);
    planta.altoVentana = 31;
    fila(cortes.slice(0, 1), 104, 53, 136, 149);
    fila(cortes.slice(1), 110, 47, 287, 121);
    fila([longitudinal], 157, 77, 15, 393);
    longitudinal.altoVentana = 35;
    longitudinal.desplazamientoY = 8;
  } else if (datos.lamina === 'TR-01') {
    fila([planta, detalle], 34, 72);
    planta.altoVentana = detalle.altoVentana = 48;
    fila([longitudinal, cortes[2]], 106, 64);
    fila(cortes.slice(0, 2), 170, 64);
    for (const v of cortes) {
      v.anchoVentana = 95;
      v.altoVentana = 39;
      v.desplazamientoX = -4;
    }
  } else if (datos.lamina === 'AF-01' || r.tipo === 'escalonada') {
    fila([planta, cortes[0]], 34, 101);
    fila([longitudinal, ...cortes.slice(1)], 135, 99);
    if (cortes.length === 1) {
      if (r.tipo === 'escalonada') {
        fila([planta], 34, 91, 15, 91);
        fila([longitudinal], 34, 200, 106, 179);
        longitudinal.anchoVentana = 169;
        fila(cortes, 125, 109, 15, 91);
        planta.anchoVentana = 55;
        cortes[0].anchoVentana = 60;
        longitudinal.exagerarVertical = false;
      }
      else longitudinal.anchoVentana = 194;
    }
  } else if (detalle && datos.lamina === 'RA-01') {
    fila([planta, detalle], 34, 63);
    detalle.anchoVentana = 112;
    planta.altoVentana = 22;
    fila([longitudinal], 97, 76);
    longitudinal.altoVentana = 53;
    longitudinal.anchoVentana = 211;
    fila(cortes, 173, 61);
  } else if (detalle && datos.lamina === 'TO-01') {
    if (r.tipo === 'tirolesa') {
      fila([planta], 34, 79, 15, 160);
      fila([detalle], 34, 79, 175, 110);
      fila([longitudinal], 113, 56);
      longitudinal.anchoVentana = 221;
      longitudinal.altoVentana = 29;
      fila(cortes, 169, 65);
      cortes.forEach(v => { v.altoVentana = 41; });
    } else {
      fila([planta], 34, 86, 15, 148);
      fila([detalle], 34, 86, 163, 122);
      planta.altoVentana = 69;
      detalle.altoVentana = 63;
      fila([longitudinal], 120, 66, 15, 153);
      longitudinal.anchoVentana = 112;
      longitudinal.altoVentana = 44;
      fila(cortes.slice(0, 1), 120, 66, 168, 117);
      fila(cortes.slice(1), 186, 48);
      cortes.slice(1).forEach(v => { v.altoVentana = 25; });
    }
  } else if (datos.lamina === 'DS-01') {
    fila([planta], 34, 68);
    planta.altoVentana = 48;
    planta.anchoVentana = 216;
    planta.desplazamientoX = -9;
    fila([longitudinal], 102, 54);
    longitudinal.anchoVentana = 190;
    longitudinal.altoVentana = 31;
    longitudinal.desplazamientoX = -15;
    fila([...cortes, detalle], 156, 78);
    cortes[0].altoVentana = detalle.altoVentana = 51;
  } else if (r.tipo === 'caida' && !r.transiciones) {
    fila([planta], 34, 61);
    planta.altoVentana = 29;
    fila([longitudinal], 95, 77);
    longitudinal.desplazamientoY = 8;
    longitudinal.altoVentana = 43;
    fila(cortes, 172, 62);
    cortes.forEach(v => { v.altoVentana = 42; });
  } else {
    fila([planta], 34, 66);
    fila([longitudinal], 100, 70);
    if (r.obstaculos) longitudinal.altoVentana = 30;
    if (datos.lamina === 'TC-01') planta.altoVentana = 53;
    if (datos.lamina === 'RE-01') {
      longitudinal.desplazamientoY = 5;
      longitudinal.anchoVentana = 210;
      planta.altoVentana = 25;
    }
    if (datos.lamina === 'PC-01') longitudinal.desplazamientoY = 6;
    fila(detalle ? [...cortes, detalle] : cortes, 170, 64);
  }
  for (const v of [planta, longitudinal, ...cortes, ...(detalle ? [detalle] : [])]) {
    for (const trazo of v.trazos) {
      trazo.corte = trazo.capa === OBRA && !trazo.relleno && !trazo.trazo
        && v !== planta && v !== detalle && !v.titulo.includes('ELEVACIÓN')
        && !['bloques-poza', 'umbral-poza', 'amortiguadores-poza'].includes(trazo.id);
    }
  }
  const nota = notaMuros(r);
  const circular = r.entrada?.seccion === 'circular' && r.muros?.length;
  return { ...datos, vistas: [isometrica, planta, ...(detalle ? [detalle] : []), longitudinal, ...cortes],
    filas,
    notas: [nota, circular && 'En conducto circular, H muro se acota como referencia del criterio sobre la solera.',
      notaEspesor, ...datos.notas].filter(Boolean) };
}

function resalto(r, soloPlanta = false) {
  if (!r.ok) throw new RangeError('Se requiere un resalto calculado.');
  const { seccion, dims, Q } = r.entrada;
  const L = r.L ?? 10 * (r.y2 - r.y1);
  const antes = -0.12 * L, despues = 1.12 * L;
  const perfil = vista('PERFIL LONGITUDINAL');
  const curva = Array.from({ length: 33 }, (_, i) => {
    const t = i / 32;
    return [t * L, r.y1 + (r.y2 - r.y1) * t ** 2 * (3 - 2 * t)];
  });
  perfil.linea(FONDO, [[antes, 0], [despues, 0]]);
  perfil.linea(AGUA, [[antes, r.y1], ...curva, [despues, r.y2]]);
  perfil.linea(TEXTO, [[antes, r.E1], [0, r.E1], [L, r.E2], [despues, r.E2]], [6, 3]);
  perfil.texto([L / 2, r.E1], 'Línea de energía');
  perfil.texto(curva[22], 'Superficie esquemática', { dy: -5 });
  perfil.cota([antes, 0], [antes, r.y1], `y₁ = ${metros(r.y1)}`, { dx: -6, rotuloX: -11 });
  perfil.cota([despues, 0], [despues, r.y2], `y₂ = ${metros(r.y2)}`, { dx: 7, rotuloX: 12 });
  perfil.cota([despues, r.E2], [despues, r.E1], `ΔE = ${metros(r.dE)}`, { dx: 7, rotuloX: 12, rotuloY: 0 });
  perfil.cota([0, 0], [L, 0], r.L == null ? 'L no calculada' : `L = ${metros(L)}`, { dy: -12 });
  const [muro1, muro2] = r.muros;
  const g1 = geometriaCorte(seccion, dims, r.y1, muro1.altura);
  const g2 = geometriaCorte(seccion, dims, r.y2, muro2.altura);
  const estaciones = [estacionCanal(antes, g1), estacionCanal(0, g1), estacionCanal(L, g2), estacionCanal(despues, g2)];
  const planta = plantaCanal(estaciones, [[0, 'B', -antes], [L, 'C', L - antes]], ESPESOR_ESQUEMATICO);
  if (soloPlanta) return planta;
  coronaMuro(perfil, [[antes, muro1.altura], [0, muro1.altura], [L, muro2.altura], [despues, muro2.altura]],
    [L * 0.85, muro2.altura]);
  perfil.texto([antes, 0], '0+000', { dy: -7, h: 2 });
  perfil.texto([despues, 0], progresiva(despues - antes), { dy: -7, h: 2 });
  return laminaCompleta(r, {
    titulo: 'RESALTO HIDRÁULICO', lamina: 'RE-01',
    filas: [['Sección', NOMBRES_SECCION[seccion]], ['Caudal Q', caudal(Q)],
      ['Tirante y₁', metros(r.y1)], ['Tirante y₂', metros(r.y2)], ['Tirante crítico yc', metros(r.yc)],
      ['Froude Fr₁', num(r.Fr1)], ['Froude Fr₂', num(r.Fr2)], ['Pérdida ΔE', metros(r.dE)],
      ['Eficiencia E₂/E₁', num(r.eficiencia)], ['Longitud L', metros(r.L)], ['Tipo de resalto', r.tipo],
      ['Estado de L', r.estadoL ?? 'No calculada']],
    notas: ['Superficie del resalto representada por una curva esquemática.',
      'M = Q²/(g·A) + A·ȳ. Villón, HCanales 3.0, ecuación general del resalto.',
      r.fuenteL ? `${r.fuenteL} · verificar.` : 'Extensión gráfica = 10·(y₂ − y₁).',
      ...r.avisos],
  }, vista3dResalto, planta, perfil,
  [corteCanal(g1, 'B', 'LLEGADA (y₁)', muro1), corteCanal(g2, 'C', 'POZA (y₂)', muro2)], NOTA_ESPESOR);
}

function remanso(r, soloPlanta = false) {
  const { entrada: e, filas, yn, yc, L } = r;
  const final = filas.at(-1);
  const directo = r.metodo === 'directo';
  const perfil = vista('PERFIL DE REMANSO');
  const fondo = (x) => -e.S0 * x;
  const nivel = ({ x, y }) => [x, fondo(x) + y];
  const xs = filas.map(({ x }) => x);
  const minX = xs.reduce((a, b) => Math.min(a, b));
  const maxX = xs.reduce((a, b) => Math.max(a, b));
  const extremos = [minX, maxX];
  if (L) perfil.agua([[minX, fondo(minX)], ...[...filas].sort((a, b) => a.x - b.x).map(nivel), [maxX, fondo(maxX)]]);
  perfil.linea(FONDO, extremos.map((x) => [x, fondo(x)]));
  perfil.linea(AGUA, L ? filas.map(nivel) : [[0, 0], nivel(final)]);
  for (const [y, trazo] of [[yn, [6, 3]], [yc, [1, 3]]]) {
    if (Number.isFinite(y) && minX !== maxX) perfil.linea(TEXTO, extremos.map((x) => nivel({ x, y })), trazo);
  }
  const estaciones = filas.filter((_, i) => i % 5 === 0 || i === filas.length - 1)
    .sort((a, b) => b.x - a.x);
  const maximo = filas.find(({ x }) => x === r.muros[0].x);
  const perfilMuro = [...filas].sort((a, b) => a.x - b.x)
    .map(({ x, muro }) => [x, fondo(x) + muro.altura]);
  if (L) {
    coronaMuro(perfil, perfilMuro, perfilMuro[Math.floor(filas.length / 2)]);
    for (const p of [perfilMuro[0], perfilMuro.at(-1)]) {
      perfil.linea(OBRA, [[p[0], fondo(p[0])], p]);
    }
    const lado = maximo.x < minX + (maxX - minX) / 2 ? -1 : 1;
    cotaMuro(perfil, maximo.x, fondo(maximo.x), maximo.muro.altura, 8 * lado);
  }
  const cajas = limites(perfil.trazos);
  const { escalaH } = escalaVentana({ centroPapel: true, anchoVentana: 185, altoVentana: 30, exagerarVertical: true }, cajas, true);
  const seleccion = [];
  for (const f of estaciones) {
    const anterior = seleccion.at(-1);
    if (!anterior || (anterior.x - f.x) * 1000 / escalaH >= 13.6) seleccion.push(f);
  }
  for (const [nombre, y, fraccion, dy] of [['yn', yn, .64, 1.6], ['yc', yc, .36, -3.6]]) {
    const x = minX + fraccion * (maxX - minX);
    if (Number.isFinite(y) && L) perfil.texto(nivel({ x, y }), nombre, { dy });
  }
  perfil.anotar = ({ escalaH, escalaV }) => {
    const unidad = escalaH / 1000;
    const base = cajas.ymin;
    const izquierda = minX - 12 * unidad, derecha = maxX + 12 * unidad;
    for (const dy of [-5, -11, -17]) {
      const y = base + dy * escalaV / 1000;
      perfil.linea(COTA, [[izquierda, y], [derecha, y]]);
    }
    for (const f of seleccion) {
      const p = [f.x, base];
      perfil.linea(COTA, [[f.x, fondo(f.x)], nivel(f)]);
      perfil.texto(p, progresiva(maxX - f.x), { dy: -9 });
      perfil.texto(p, `y = ${num(f.y, 2)} m`, { dy: -15 });
    }
    perfil.texto([(minX + maxX) / 2, base], 'Progresivas desde la sección de control (aguas abajo)', { dy: -22 });
  };
  const geometrias = new Map(filas.map((f) => [f, geometriaCorte(e.seccion, e.dims, f.y, f.muro.altura)]));
  const inicio = filas[0];
  const secciones = [[inicio, 'B', maximo === inicio ? 'INICIO · MURO MÁXIMO' : 'INICIO']];
  if (maximo !== inicio && maximo !== final) secciones.push([maximo, 'C', 'MURO MÁXIMO']);
  if (final !== inicio) secciones.push([final, 'D', maximo === final ? 'FINAL · MURO MÁXIMO' : 'FINAL']);
  const estacionesPlanta = [...geometrias].map(([f, g]) => estacionCanal(f.x, g)).sort((a, b) => a.x - b.x);
  const cortes = secciones.map(([f, letra]) => [f.x, letra, maxX - f.x]);
  const ancho = Math.max(...estacionesPlanta.map(e => e.corona));
  const abreviar = !soloPlanta && maxX - minX > 6 * ancho;
  const tramo = 1.25 * ancho;
  const extremo = estacionesPlanta.at(-1);
  const fin = minX + 3 * tramo;
  const planta = abreviar ? plantaCanal([estacionesPlanta[0], { ...estacionesPlanta[0], x: minX + tramo },
    { ...extremo, x: fin - tramo }, { ...extremo, x: fin }],
    cortes.map(([x, letra, d]) => [minX + (x - minX) / (maxX - minX) * 3 * tramo, letra, d]),
    ESPESOR_ESQUEMATICO, { discontinuidad: true }) : plantaCanal(estacionesPlanta, cortes, ESPESOR_ESQUEMATICO);
  if (soloPlanta) return planta;
  if (abreviar) planta.titulo = 'PLANTA · TRAMO ABREVIADO';
  return laminaCompleta(r, {
    titulo: 'PERFIL DE FLUJO GRADUALMENTE VARIADO', lamina: 'RM-01',
    filas: [['Perfil', `${r.perfil.tipo}${r.perfil.zona}`],
      ['Método', directo ? 'Directo por tramos' : 'Tramos fijos'], ['Caudal Q', caudal(e.Q)],
      ['Rugosidad n', num(e.n, 5)], ['Pendiente S₀', `${num(e.S0, 6)} m/m`],
      ['Tirante normal yn', metros(yn)], ['Tirante crítico yc', metros(yc)], ['Tirante inicial y₁', metros(e.y1)],
      ['Tirante final', metros(final.y)], ['Longitud L', metros(L)], ['Tramos calculados', filas.length - 1]],
    notas: [directo ? 'Δx = (E₂ − E₁)/(S₀ − S̄f).' : 'E₂ + Δx·Sf₂/2 = S₀·Δx + E₁ − Δx·Sf₁/2.',
      'Fuentes: Villón, Hidráulica de canales. Chow, Open-Channel Hydraulics, cap. 10.',
      'yn discontinua (si existe) · yc punteada · estaciones y tirantes en m.',
      'Las ordenadas del modelo DXF se representan con la exageración de la lámina.',
      ...(r.aviso ? [r.aviso] : [])],
  }, vista3dRemanso, planta, perfil,
  secciones.map(([f, letra, lugar]) => corteCanal(geometrias.get(f), letra, lugar, f.muro)), NOTA_ESPESOR);
}

const TITULOS_AFORO = {
  francis: 'VERTEDERO RECTANGULAR FRANCIS',
  thomson: 'VERTEDERO TRIANGULAR THOMSON',
  compuerta: 'COMPUERTA DE FONDO',
  orificio: 'ORIFICIO DE PARED DELGADA',
  parshall: 'AFORADOR PARSHALL',
  creager: 'VERTEDERO DE CIMACIO CREAGER (PERFIL WES)',
  crestaAncha: 'VERTEDERO DE CRESTA ANCHA',
  lateral: 'VERTEDERO LATERAL',
  lateralVillon: 'VERTEDERO LATERAL (VILLÓN)',
};

function vertedero(r) {
  const { h, entrada: { L } } = r;
  const thomson = r.tipo === 'thomson';
  const semi = thomson ? h : L / 2;
  const borde = semi + Math.max(h, semi) * 0.35;
  const arriba = h * 1.25;
  const elevacion = vista('ELEVACIÓN DE PLACA');
  const cresta = thomson ? [[-arriba, arriba], [0, 0], [arriba, arriba]]
    : [[-semi, arriba], [-semi, 0], [semi, 0], [semi, arriba]];
  const ancho = thomson ? arriba + h * 0.35 : borde;
  elevacion.linea(OBRA, [[-ancho, arriba], ...cresta, [ancho, arriba], [ancho, -h / 2],
    [-ancho, -h / 2], [-ancho, arriba]]);
  const semilamina = thomson ? semi : r.Le / 2;
  const superficie = [[-semilamina, h], [semilamina, h]];
  elevacion.agua(thomson ? [...superficie, [0, 0]] : [...superficie, [semilamina, 0], [-semilamina, 0]]);
  elevacion.linea(AGUA, superficie);
  elevacion.nivelAgua([0, h]);
  cotaVertical(elevacion, ancho, 0, h, 'h', 7, 0, 4);
  if (thomson) elevacion.texto([0, 0], '90°', { dy: -5 });
  else elevacion.cota([-semi, 0], [semi, 0], `L = ${metros(L)}`, { dy: -13 });
  if (!thomson && r.Le < L) {
    elevacion.cota([-semilamina, h], [semilamina, h], `L′ = ${metros(r.Le)}`, { dy: 5 });
  }
  const corte = vista('CORTE LONGITUDINAL');
  const alcance = Math.max(h * 2, semi / 2);
  corte.linea(OBRA, [[0, -h / 2], [0, 0]]);
  corte.linea(AGUA, [[-alcance, h], [0, h], [h, h * 0.45]]);
  corte.nivelAgua([-alcance / 2, h]);
  corte.cota([-alcance, 0], [-alcance, h], `h = ${metros(h)}`, { dx: -4, rotuloX: -11 });
  return [elevacion, corte];
}

function compuerta(r) {
  const { entrada: { y1, a }, y2, Cc } = r;
  const corte = vista('CORTE LONGITUDINAL');
  const arriba = Math.max(y1, y2) * 1.12;
  const espesor = 0.04 * y1;
  const vena = espesor + a / Cc;
  const salida = Math.max(y1, vena + espesor);
  corte.linea(FONDO, [[-y1, 0], [salida, 0]]);
  corte.linea(OBRA, [[0, a], [0, arriba], [espesor, arriba], [espesor, a], [0, a]]);
  corte.linea(AGUA, [[-y1, y1], [0, y1]], undefined, 'superficie-arriba');
  corte.nivelAgua([-y1 / 2, y1]);
  corte.linea(AGUA, [[0, a], [espesor, a], [vena, y2], [salida, y2]]);
  corte.cota([-y1, 0], [-y1, y1], `y₁ = ${metros(y1)}`, { dx: -6, rotuloX: -11 });
  corte.cota([0, 0], [0, a], `a = ${metros(a)}`, { dx: -3, rotuloX: -12, rotuloY: 2 });
  corte.cota([salida, 0], [salida, y2], `Cc·a = ${metros(y2)}`, { dx: 6, rotuloX: 13 });

  return [corte];
}

function orificio(r) {
  const { h, entrada: { diametro, ancho, alto } } = r;
  const w = (diametro ?? ancho) / 2, v = (diametro ?? alto) / 2;
  const elevacion = vista('ELEVACIÓN DEL MURO');
  const hueco = diametro ? Array.from({ length: 65 }, (_, i) => {
    const a = i * Math.PI / 32;
    return [w * Math.cos(a), v * Math.sin(a)];
  }) : [[-w, -v], [w, -v], [w, v], [-w, v], [-w, -v]];
  elevacion.linea(OBRA, hueco);
  elevacion.linea(OBRA, [[-1.5 * w, -1.5 * v], [1.5 * w, -1.5 * v], [1.5 * w, h + v / 2],
    [-1.5 * w, h + v / 2], [-1.5 * w, -1.5 * v]]);
  elevacion.linea(AGUA, [[-1.5 * w, h], [1.5 * w, h]]);
  elevacion.nivelAgua([0, h]);
  cotaVertical(elevacion, -1.5 * w, 0, h, 'h', -6);
  const corte = vista('CORTE POR EL ORIFICIO');
  corte.linea(OBRA, [[0, -1.5 * v], [0, -v]]);
  corte.linea(OBRA, [[0, v], [0, h + v / 2]]);
  corte.linea(AGUA, [[-h, h], [0, h]]);
  corte.nivelAgua([-h / 2, h]);
  corte.linea(TEXTO, [[-h, 0], [h / 2, 0]], [6, 3]);
  corte.cota([-h, 0], [-h, h], `h = ${metros(h)}`, { dx: -5, rotuloX: -11 });
  return [elevacion, corte];
}

function parshall(r) {
  const { entrada: { W, Hb }, dimensiones: { A, dosTerciosA, B, C, D, E, T, G, X, Y, N }, Ha } = r;
  const estaciones = estacionesParshall(r);
  const inicio = estaciones[0][0];
  const fin = T + G;
  const xHa = -B * dosTerciosA / A;
  const wHa = W + (D - W) * dosTerciosA / A;
  const xHb = T - X;
  const zHb = -N * xHb / T;
  const planta = vista('PLANTA');
  for (const lado of [-1, 1]) planta.linea(OBRA, estaciones.map(([x, w]) => [x, lado * w / 2]));
  lineaCorte(planta, [inicio, 0], [fin, 0], 'A');
  lineaCorte(planta, [xHb, -W / 2], [xHb, W / 2], 'C');
  planta.linea(AGUA, [[xHa, -wHa / 2], [xHa, wHa / 2]], [2, 1]);
  planta.texto([xHa, -wHa / 2], 'Ha', { dy: -5 });
  planta.texto([xHb, W / 2], 'Hb', { dx: 19, dy: 7 });
  flecha(planta, [T + G * 0.22, -W / 4], [T + G * 0.75, -W / 4],
    'Flujo', [T + G / 2, -Math.max(C, W) / 2], -5, 3);

  const baseCotas = -Math.max(D, C, W) / 2;
  for (const [x0, x1, nombre, medida, rotuloX] of [[-B, 0, 'B', B, -5], [0, T, 'T', T, 0], [T, fin, 'G', G, 5]]) {
    planta.cota([x0, baseCotas], [x1, baseCotas], `${nombre} = ${metros(medida)}`,
      { dy: -14, rotuloY: nombre === 'G' ? -8 : -3, rotuloX });
  }
  // A y 2/3A se miden sobre la pared convergente.
  const cresta = [0, W / 2];
  const giro = Math.atan2(W - D, 2 * B) * 180 / Math.PI;
  // A es la longitud nominal tabulada. B y D vienen redondeadas por separado.
  const sobrePared = largo => [-largo * Math.cos(giro * Math.PI / 180), W / 2 - largo * Math.sin(giro * Math.PI / 180)];
  planta.cota(sobrePared(A), cresta, `A = ${metros(A)}`, { dy: 20, giro, rotuloY: 3 });
  planta.cota(sobrePared(dosTerciosA), cresta, `2/3A = ${metros(dosTerciosA)}`, { dy: 9, giro, rotuloY: 2 });
  for (const [x, ancho, nombre, dx] of [[-B, D, 'D', -15], [fin, C, 'C', 9]]) {
    cotaVertical(planta, x, -ancho / 2, ancho, nombre, dx, 0, dx < 0 ? -2 : 4);
  }
  cotaVertical(planta, T / 4, -W / 2, W, 'W', 0);

  const longitudinal = perfilParshall(r, estaciones, xHa, xHb, zHb);
  const corte = vista('CORTE C–C · GARGANTA');
  const mitad = W / 2;
  const tirante = Hb === undefined ? Ha - zHb : Y + Hb;
  corte.agua([[-mitad, 0], [mitad, 0], [mitad, tirante], [-mitad, tirante]], 'corte-agua');
  corte.linea(OBRA, [[-mitad, E], [-mitad, 0], [mitad, 0], [mitad, E]]);
  corte.linea(AGUA, [[-mitad, tirante], [mitad, tirante]], [2, 1]);
  corte.nivelAgua([0, tirante]);
  corte.cota([-mitad, 0], [mitad, 0], `W = ${metros(W)}`, { dy: -6, rotuloY: -4 });
  cotaMuro(corte, -mitad, 0, E, -10);
  cotaVertical(corte, mitad, 0, tirante, Hb === undefined ? 'y ref.' : 'y', 13, 0, 5);
  return { planta, longitudinal, corte };
}

function perfilParshall(r, estaciones, xHa, xHb, zHb) {
  const { dimensiones: { E, T, G, K, M, N, X, Y }, Ha, entrada: { Hb } } = r;
  const v = vista('CORTE LONGITUDINAL');
  const [inicio, , zInicio] = estaciones[0];
  const piso = estaciones.map(([x, , z]) => [x, z]);
  const corona = piso.map(([x, z]) => [x, z + E]);
  v.linea(OBRA, [[inicio, zInicio + E], ...piso, [T + G, K + E]]);
  v.linea(FONDO, piso);
  coronaMuro(v, corona, [0, E], { dy: 5 });
  v.linea(COTA, [[0, 0], [T + G, 0]], [3, 2], undefined, 'DASHED');
  v.linea(AGUA, [[inicio, Ha], [xHa, Ha], [0, Ha]]);
  v.nivelAgua([xHa, Ha]);
  if (Hb !== undefined) v.nivelAgua([xHb, zHb + Y + Hb]);
  v.cota([xHa, 0], [xHa, Ha], `Ha = ${metros(Ha)}`,
    r.recomendada ? { dx: -6, rotuloX: 11, rotuloY: -1 } : { dx: -6, rotuloY: 10 });
  if (r.recomendada) cotaVertical(v, T + G, K, E, 'E', 21, 0, 5);
  else cotaVertical(v, inicio, zInicio, E, 'E', -9);
  v.cota([T, -N], [T, 0], `N = ${metros(N)}`, { dx: 10, rotuloX: 9, rotuloY: -11 });
  if (r.recomendada) {
    v.cota([T + G, 0], [T + G, K], `K = ${metros(K)}`, { dx: 8, rotuloX: 3, rotuloY: 5 });
  } else cotaVertical(v, T + G, 0, K, 'K', 8, 0, 4);
  v.cota([xHb, zHb], [xHb, zHb + Y], `Y = ${metros(Y)}`, { dx: -8, rotuloX: -9, rotuloY: -11 });
  v.cota([xHb, -N], [T, -N], `X = ${metros(X)}`, { dy: -7, rotuloY: -4 });
  if (M) {
    v.linea(COTA, [[inicio + M, 0], [inicio + M, zInicio]]);
    v.cota([inicio, zInicio], [inicio + M, zInicio], `M = ${metros(M)} · 1/4`,
      { dy: -6, rotuloY: -5 });
  }
  if (r.recomendada) {
    const { X: alturaCresta, y_arriba, BL } = r.recomendada;
    const { E1, E2 } = r.cotas;
    const { H } = r.canal;
    const base = -alturaCresta;
    const antes = inicio - Math.max(1.8, H);
    const despues = T + G + 1.8;
    v.linea(FONDO, [[antes, base], [inicio, base]]);
    v.linea(FONDO, [[T + G, base], [despues, base]]);
    v.linea(AGUA, [[antes, Ha], [inicio, Ha]]);
    v.linea(OBRA, [[antes, base + H], [inicio, base + H]]);
    v.texto([antes, base], `Fondo E1 = ${metros(E1)}`, { dy: -6, alineacion: 0, capa: COTA });
    v.texto([0, 0], `Cresta E2 = ${metros(E2)}`, { dx: -6, dy: -8, capa: COTA });
    if (alturaCresta > 0) cotaVertical(v, despues, base, alturaCresta, 'X cresta', -3);
    else v.texto([despues, base], `X cresta = ${metros(alturaCresta)}`, { dy: -5 });
    cotaVertical(v, antes, base, H, 'H canal', -28);
    cotaVertical(v, antes, base, y_arriba, 'y arriba', -18);
    cotaVertical(v, antes, Ha, BL, 'BL', -8);
  }
  return v;
}

function cotaVertical(v, x, base, altura, nombre, dx, rotuloY = 0, rotuloX = -2, negrita = false) {
  v.cota([x, base], [x, base + altura], `${nombre} = ${negrita ? `${num(altura, 2)} m` : metros(altura)}`,
    { dx, rotuloX, rotuloY, giro: 90, negrita });
}

function cotaMuro(v, x, base, altura, dx = -5) {
  cotaVertical(v, x, base, altura, 'H muro', dx, 0, -1.6, true);
}

function cimacio(r) {
  const { L, N } = r.entrada;
  const { h, He, Hd, Le } = r;
  const { P, cresta, pie, talud } = perfilCimacio(r);
  const antes = -Math.max(P / 2, Hd, h);
  const despues = pie[0] + Math.max(P / 3, Hd);
  const corte = vista('CORTE LONGITUDINAL');
  corte.linea(FONDO, [[antes, 0], [0, 0], pie, [despues, pie[1]]]);
  corte.linea(OBRA, [[0, 0], ...cresta]);
  if (talud) {
    corte.linea(OBRA, [cresta.at(-1), pie], [3, 1.5]);
    corte.texto([pie[0], pie[1]], 'Talud 0.7H:1V esquemático', { dy: 4, dx: 32, alineacion: 0, h: 2 });
  }
  corte.linea(AGUA, [[antes, P + h], [0, P + h], ...cresta.slice(0, 1)]);
  const finEnergia = pie[0] || despues;
  corte.linea(TEXTO, [[0, P + He], [finEnergia, P + He]], [5, 2]);
  corte.texto([finEnergia / 2, P + He], `Energía He = ${metros(He)}`);
  corte.linea(COTA, [[antes, P], [0, P]]);
  cotaVertical(corte, antes, P, h, 'h', -7);
  cotaVertical(corte, 0, P - Hd, Hd, 'Hd', -23);
  cotaVertical(corte, despues, 0, P, 'P', 9, 0, 5);

  const elevacion = vista('ELEVACIÓN AGUAS ABAJO');
  elevacion.linea(OBRA, [[0, 0], [0, P], [L, P], [L, 0], [0, 0]]);
  const semipila = Math.min(L / (N + 1) * 0.12, Hd * 0.1);
  for (let i = 1; i <= N; i++) {
    const x = L * i / (N + 1);
    elevacion.linea(OBRA, [[x - semipila, 0], [x - semipila, P + h],
      [x + semipila, P + h], [x + semipila, 0]]);
  }
  if (!N) elevacion.texto([L / 2, 0], 'Sin pilas (N = 0)', { dy: -15 });
  const inicio = (L - Le) / 2;
  elevacion.cota([0, 0], [L, 0], `L = ${metros(L)}`, { dy: -11 });
  elevacion.linea(AGUA, [[0, P + h], [L, P + h]]);
  elevacion.nivelAgua([L * 0.10, P + h]);
  cotaVertical(elevacion, L, P, h, 'h', 7);
  const nivelCota = N ? P + h : P;
  elevacion.anotar = ({ escalaH }) => {
    const hastaAgua = (P + h - nivelCota) * 1000 / escalaH;
    elevacion.cota([inicio, nivelCota], [inicio + Le, nivelCota], `L′ = ${metros(Le)}`,
      { dy: hastaAgua + 6 });
  };

  const fuente = r.coeficientes.find(({ nombre }) => nombre.startsWith('Perfil WES')).fuente;
  return {
    vistas: [corte, elevacion],
    filas: [['Longitud L', metros(L)], ['Carga h', metros(h)], ['Energía He', metros(He)],
      ['Carga de diseño Hd', metros(Hd)], ['Altura P', metros(r.entrada.P)], ['Pilas N', String(N)],
      ['Longitud efectiva Le', metros(Le)]],
    notas: ['Perfil WES: x^1.85 = 2*Hd^0.85*y.', fuente,
      'Paramento vertical aguas arriba esquemático. Perfil WES dibujado aguas abajo.',
      ...(r.entrada.P === undefined ? ['P no indicado: altura esquemática'] : []),
      ...(N ? ['Dimensiones y ubicación de pilas esquemáticas.'] : [])],
  };
}

function crestaAncha(r) {
  const { b, Lc, h2 } = r.entrada;
  const { P, nariz, radio, yc, antes, despues, agua } = perfilCrestaAncha(r);
  const corte = vista('CORTE LONGITUDINAL');
  corte.linea(FONDO, [[antes, 0], [despues, 0]]);
  corte.linea(OBRA, [[0, 0], ...nariz, [Lc, P], [Lc, 0]]);
  corte.linea(AGUA, agua);
  if (h2 !== undefined) corte.linea(AGUA, [[Lc, P + h2], [despues, P + h2]]);
  cotaVertical(corte, antes / 2, P, r.h, 'h', -6, -6);
  cotaVertical(corte, 0, 0, P, 'P', -8);
  cotaVertical(corte, Lc, P, yc, 'yc', 32, 0, 5);
  corte.cota([0, 0], [Lc, 0], `Lc = ${metros(Lc)}`, { dy: -10, rotuloY: -4 });
  corte.texto(nariz[Math.floor(nariz.length / 2)], `Radio de nariz: ${metros(radio)}`, { dx: 8, dy: 4, alineacion: 0, directriz: true });

  const elevacion = vista('ELEVACIÓN AGUAS ABAJO');
  elevacion.linea(OBRA, [[0, 0], [0, P], [b, P], [b, 0], [0, 0]]);
  elevacion.agua([[0, P], [b, P], [b, P + yc], [0, P + yc]]);
  elevacion.linea(AGUA, [[0, P + yc], [b, P + yc]]);
  elevacion.nivelAgua([b / 2, P + yc]);
  cotaVertical(elevacion, b, P, yc, 'yc', 6, 0, 4);
  elevacion.cota([0, 0], [b, 0], `b = ${metros(b)}`, { dy: -11 });
  return {
    vistas: [corte, elevacion],
    filas: [['Ancho b', metros(b)], ['Longitud Lc', metros(Lc)], ['Carga h', metros(r.h)],
      ['Energía H', metros(r.H)], ['H/Lc', num(r.relacionHL)], ['Cv', num(r.Cv)]],
    notas: [`Cd · ${r.coeficientes.find(({ nombre }) => nombre === 'Cd').fuente}.`,
      'Tirante sobre la cresta representado esquemáticamente con yc = 2H/3.',
      ...(r.entrada.P === undefined ? ['P no indicado: altura esquemática'] : [])],
  };
}

function flecha(v, inicio, fin, etiqueta, rotulo, dyRotulo = 3, dxRotulo = 0) {
  const [x, y] = fin;
  const dx = (x - inicio[0]) * 0.25, dy = (y - inicio[1]) * 0.25;
  v.linea(AGUA, [inicio, fin]);
  if (etiqueta.startsWith('Flujo') || etiqueta === 'Q₁') v.trazoFlujo = v.trazos.at(-1);
  v.linea(AGUA, [[x - dx + dy / 2, y - dy - dx / 2], fin, [x - dx - dy / 2, y - dy + dx / 2]]);
  v.texto(rotulo, etiqueta, { dy: dyRotulo, dx: dxRotulo });
}

function lateral(r) {
  const { B, P } = r.entrada;
  const { L, E, y1, y2 } = r;
  const planta = vista('PLANTA DEL CANAL');
  planta.linea(OBRA, [[-B, B], [L + B, B]]);
  planta.linea(OBRA, [[-B, 0], [0, 0]]);
  planta.linea(OBRA, [[L, 0], [L + B, 0]]);
  const e = ESPESOR_ESQUEMATICO;
  planta.linea(OBRA, [[-B, B], [-B, B + e], [L + B, B + e], [L + B, B]]);
  planta.linea(OBRA, [[-B, 0], [-B, -e], [0, -e], [0, 0]]);
  planta.linea(OBRA, [[L, 0], [L, -e], [L + B, -e], [L + B, 0]]);
  planta.cota([0, B], [L, B], `L = ${metros(L)}`, { dy: 6, rotuloX: 24, rotuloY: -1 });
  planta.linea(FONDO, [[-B, B / 2], [L + B, B / 2]], [3, 2], undefined, 'CENTER');
  const salida = -B / 2;
  planta.anotar = ({ escalaH }) => {
    const mm = escalaH / 1000;
    const eje = B / 2;
    flecha(planta, [-B - 13 * mm, eje], [-B - 3 * mm, eje], 'Q₁', [-B - 8 * mm, eje], -5);
    flecha(planta, [L + B + 3 * mm, eje], [L + B + 13 * mm, eje], 'Q₂', [L + B + 8 * mm, eje], -5);
  };
  flecha(planta, [L / 2, B / 3], [L / 2, salida], 'Q vertido', [L / 2, salida], -3, 17);

  const corte = vista('PERFIL DEL VERTEDERO');
  const superficie = perfilLateral(r);
  corte.agua([[0, 0], ...superficie, [L, 0]]);
  corte.linea(FONDO, [[0, 0], [L, 0]]);
  if (P > 0) corte.linea(OBRA, [[0, 0], [0, P], [L, P], [L, 0]]);
  corte.linea(AGUA, superficie, undefined, 'superficie-lateral');
  corte.linea(TEXTO, [[0, E], [L, E]], [5, 2]);
  corte.texto([L / 2, E], `Línea de energía E = ${metros(E)}`, { dy: 4 });
  corte.texto([L / 2, superficie[5][1]], 'Superficie esquemática', { dy: -4 });
  cotaVertical(corte, 0, 0, y1, 'y₁', -7);
  cotaVertical(corte, L, 0, y2, 'y₂', 28, 0, 4);
  cotaVertical(corte, L, 0, P, 'P', 7, 0, 5);
  corte.cota([0, 0], [L, 0], `L = ${metros(L)}`, { dy: -7 });
  return {
    vistas: [planta, corte],
    filas: [['Ancho B', metros(B)], ['Altura P', metros(P)], ['Caudal Q₁', caudal(r.Q1)],
      ['Tirante y₁', metros(y1)], ['Longitud L', metros(L)], ['Energía E', metros(E)],
      ['Froude F₁', num(r.F1)], ['Tirante y₂', metros(y2)], ['Caudal Q₂', caudal(r.Q2)]],
    notas: ['Perfil lateral esquemático entre los tirantes de la solución de De Marchi.'],
  };
}

function muroLateralVillon(r) {
  const { BL } = bordoLibreUSBR(r.Q1, r.y1);
  return { nombre: 'Muro opuesto al vertedero', altura: r.y1 + BL, estado: 'DERIVADO',
    fuente: 'USBR, Linings for Irrigation Canals (bordo libre con Q1 e y1)' };
}

function vista3dLateralVillon(r, opciones = {}) {
  const { b, z, a, taludCresta } = r.entrada;
  const { L, y1, y0 } = r;
  const semi = b / 2;
  const H = muroLateralVillon(r).altura;
  const g = geometriaCorte('trapezoidal', r.entrada, y1, H);
  const cresta = [g.xi(a), a];
  const pieBarrera = [cresta[0] + ESPESOR_ESQUEMATICO + taludCresta * a, 0];
  // El lado de vertido queda hacia la cámara en el giro común de 100°.
  const tramo = (puntos, x0, x1, relleno) => extruir(puntos.map(([u, v]) => [-u, v]), x0, x1, { relleno });
  const pared = [[semi, 0], g.corona[1], [g.corona[1][0] + ESPESOR_ESQUEMATICO, H],
    [semi + ESPESOR_ESQUEMATICO, 0]];
  const agua = [[0, y0], [L, y1]].map(([x, y]) => [[x, -g.xi(y), y], [x, g.xi(y), y]]);
  const caras = [
    ...tramo([g.corona[0], [-semi, 0], [semi, 0], [semi, -ESPESOR_ESQUEMATICO],
      [-semi - ESPESOR_ESQUEMATICO, -ESPESOR_ESQUEMATICO],
      [g.corona[0][0] - ESPESOR_ESQUEMATICO, H]], -H, L + H, '#A8571B'),
    ...tramo(pared, -H, 0, '#C5D1CF'),
    ...tramo(pared, L, L + H, '#C5D1CF'),
    cara([...agua[0], ...agua[1].slice().reverse()], { relleno: '#0B6AA8', opacidad: 0.75 }),
    ...(a > 0 ? tramo([[semi, 0], cresta, [cresta[0] + ESPESOR_ESQUEMATICO, a], pieBarrera], 0, L, '#C5D1CF') : []),
  ];
  return (opciones.datos ? escenaDatos : escena)(caras, { ...opciones, agua });
}

function lateralVillon(r, vistaPrevia = false) {
  const { L, Q0, Q1, Qv, y0, y1, m, k } = r;
  const { b, z, a, taludCresta } = r.entrada;
  const muro = muroLateralVillon(r);
  const H = muro.altura;
  const g = geometriaCorte('trapezoidal', r.entrada, y1, H);
  const cresta = g.xi(a);
  const corona = g.xi(H);
  const planta = vista('PLANTA DEL CANAL');
  planta.linea(OBRA, [[-H, -corona], [L + H, -corona]]);
  planta.linea(OBRA, [[-H, corona], [0, corona], [0, cresta], [L, cresta],
    [L, corona], [L + H, corona]], undefined, 'cresta-lateral-villon');
  for (const lado of [-1, 1]) {
    planta.linea(FONDO, [[-H, lado * b / 2], [L + H, lado * b / 2]]);
  }
  if (b > 0) planta.cota([-H, -b / 2], [-H, b / 2], `b = ${metros(b)}`,
    { dx: -8, giro: 90, rotuloX: -3, rotuloY: 0 });
  planta.cota([0, -corona], [L, -corona], `L = ${metros(L)}`, { dy: -7, rotuloY: -3 });
  lineaCorte(planta, [-H / 2, cresta], [L + H / 2, cresta], 'A');
  lineaCorte(planta, [L, -corona], [L, corona], 'B');
  flecha(planta, [L * 0.2, 0], [L * 0.7, 0], 'Flujo', [L * 0.44, 0], -4);
  planta.texto([L / 2, cresta], 'Cresta', { dy: 3 });

  if (vistaPrevia === true) return planta;
  const perfil = vista('PERFIL DE LA CRESTA');
  const supercritico = r.regimen === 'supercritico';
  const superficie = supercritico ? r.perfil.map(({ x, y }) => [x, y])
    : r.perfil.map(({ x, y }) => [L - x, y]).reverse();
  const inicioPerfil = superficie[0][0];
  if (superficie.length > 1) perfil.agua([[inicioPerfil, 0], ...superficie, [L, 0]]);
  perfil.linea(FONDO, [[Math.min(0, inicioPerfil), 0], [L, 0]]);
  perfil.linea(OBRA, [[0, a], [L, a]], undefined, 'cresta-villon');
  if (superficie.length > 1) perfil.linea(AGUA, superficie, undefined, 'perfil-lateral-villon');
  perfil.anotar = ({ escalaV }) => {
    const marca = 0.6 * escalaV / 1000;
    for (const [x, y] of superficie) perfil.linea(AGUA, [[x, y - marca], [x, y + marca]]);
  };
  cotaVertical(perfil, inicioPerfil, a, y0 - a, 'h₀', -9, 0, -3);
  cotaVertical(perfil, L, a, y1 - a, 'h₁', 9, 0, 4);
  perfil.texto([L / 2, a], 'Cresta', { dy: -4 });
  perfil.cota([0, 0], [L, 0], `L = ${metros(L)}`, { dy: -7, rotuloY: -3 });

  const corte = corteCanal(g, 'B', 'POR EL VERTEDERO', muro, false,
    { nombreTirante: 'y₁', alturaDerecha: a });
  const bordeCresta = cresta + ESPESOR_ESQUEMATICO;
  const pieBarrera = bordeCresta + taludCresta * a;
  corte.linea(OBRA, [[cresta, a], [bordeCresta, a], [pieBarrera, 0], [b / 2, 0]]);
  cotaVertical(corte, pieBarrera, 0, a, 'a', 21, 0, -2);
  corte.texto([0, 0], `z = ${num(z)} H:1V`, { dy: 4 });
  corte.texto([bordeCresta, a], `Talud de cresta = ${num(taludCresta)} H:1V`, { dx: 9, dy: 4, alineacion: 0 });

  if (vistaPrevia === 'perfil') return perfil;
  const datos = laminaCompleta({ ...r, muros: [muro] }, {
    titulo: TITULOS_AFORO.lateralVillon, lamina: 'AF-01', subtitulo: 'Escalas por vista',
    filas: [['Régimen', supercritico ? 'supercrítico' : 'subcrítico'],
      ['Caudal Q0', caudal(Q0)], ['Caudal Q1', caudal(Q1)], ['Caudal vertido Qv', caudal(Qv)],
      ['Longitud L', metros(L)], ['Altura de cresta a', metros(a)], ['m promedio', m === null ? '—' : num(m)],
      ['Factor k', num(k)]],
    notas: ['Villón, Diseño de Estructuras Hidráulicas, cap. 5. Perfil de la lámina de agua con puntos cada 0.5 m.',
      'Espesor de la barrera esquemático.'],
  }, vista3dLateralVillon, planta, perfil, [corte]);
  return datos;
}

const VISTAS_AFORO = { francis: vertedero, thomson: vertedero, compuerta, orificio };
const LAMINAS_VERTEDEROS = { creager: cimacio, crestaAncha, lateral };

const CAMPOS_AFORO = {
  L: 'Longitud de cresta L', N: 'Contracciones N', h: 'Carga h', W: 'Garganta W',
  Ha: 'Carga Ha', Hb: 'Carga Hb', b: 'Ancho b', a: 'Abertura a', y1: 'Tirante y₁',
  forma: 'Forma', diametro: 'Diámetro', ancho: 'Ancho', alto: 'Alto',
};

function caudales(r, vistaPrevia = false) {
  if (!r.ok) throw new RangeError('Se requiere un aforo calculado.');
  const { tipo, entrada, variableResuelta } = r;
  if (tipo === 'lateralVillon') return lateralVillon(r, vistaPrevia);
  const titulo = TITULOS_AFORO[tipo];
  const esParshall = tipo === 'parshall';
  const especial = LAMINAS_VERTEDEROS[tipo]?.(r);
  const vistas = especial?.vistas ?? VISTAS_AFORO[tipo]?.(r);
  const campos = especial?.filas ?? Object.entries(entrada).filter(([k]) => Object.hasOwn(CAMPOS_AFORO, k))
    .map(([k, v]) => [CAMPOS_AFORO[k], k === 'N' ? String(v) : k === 'forma' ? v : metros(v)]);
  const datos = {
    titulo, lamina: 'AF-01',
    filas: [...(especial ? [] : [['Estructura', titulo[0] + titulo.slice(1).toLowerCase().replace('francis', 'Francis').replace('thomson', 'Thomson').replace('parshall', 'Parshall')]]),
      ...campos, [tipo === 'lateral' ? 'Q vertido' : 'Caudal Q', caudal(r.Q)],
      ['Variable resuelta', variableResuelta ? `${variableResuelta} = ${metros(r[variableResuelta])}` : r.recomendada ? 'Diseño en canal' : 'Q'],
      ...r.coeficientes.map(({ nombre, valor }) =>
        [nombre === 'Factor de contracción lateral' ? 'Factor de contracción' : nombre, num(valor)])],
    notas: [
      ...(especial?.notas ?? []),
      ...(['francis', 'thomson', 'orificio'].includes(tipo) ? ['Ancho del canal de aproximación esquemático.'] : []),
      ...(esParshall ? (entrada.Hb === undefined ? ['Tirante de referencia en garganta: proyección del nivel Ha.'] : [])
        : especial ? [] : ['Las extensiones de placa, muro y superficie libre sin cota son esquemáticas.']),
      ...r.avisos.filter((aviso) => tipo !== 'creager' || !aviso.startsWith('Se calcula solo el perfil aguas abajo')),
    ],
  };
  if (esParshall) {
    const { planta, longitudinal, corte } = parshall(r);
    if (vistaPrevia === true) return planta;
    if (vistaPrevia === 'perfil') return longitudinal;
    return laminaCompleta(r, datos, vista3dAforo, planta, longitudinal, [corte]);
  }
  const plantaExistente = vistas.find((v) => v.titulo.startsWith('PLANTA'));
  const longitudinal = vistas.find((v) => v.titulo.startsWith('CORTE') || v.titulo.startsWith('PERFIL'));
  const estructura = vistas.find((v) => v.titulo.startsWith('ELEVACIÓN')) ?? corteEstructuraAforo(r);
  const { xmin, w } = limites(longitudinal.trazos);
  const inicio = tipo === 'lateral' ? -entrada.B : xmin;
  const fin = tipo === 'lateral' ? r.L + entrada.B : xmin + w;
  const corteB = inicio * 0.72;
  const corteC = tipo === 'lateral' ? r.L / 2 : 0;
  const muro = r.muros[0];
  const ancho = entrada.B ?? entrada.b ?? entrada.L ?? entrada.W ?? (entrada.diametro ?? entrada.ancho ?? 2 * r.h);
  const P = entrada.P ?? (muro && (tipo === 'francis' || tipo === 'thomson') ? muro.tirante - r.h : 0);
  const tirante = tipo === 'orificio' ? r.h + 1.5 * (entrada.diametro ?? entrada.alto) / 2 : entrada.y1 ?? P + r.h;
  const g = geometriaCorte('rectangular', { b: ancho }, tirante, muro?.altura ?? tirante);
  const aproximacion = corteCanal(g, 'B', 'APROXIMACIÓN', muro);
  estructura.titulo = `CORTE C–C · ${estructura.titulo}`;
  const eje = tipo === 'lateral' ? ancho / 2 : 0;
  const estaciones = [inicio, fin].map((x) => ({ x, b: ancho, corona: ancho, eje }));
  const planta = plantaCanal(estaciones, [[corteB, 'B', corteB - inicio], [corteC, 'C', corteC - inicio]],
    ESPESOR_ESQUEMATICO, { existente: plantaExistente, decimales: 2 });
  if (!plantaExistente) {
    const limite = tipo === 'compuerta' ? 0.04 * entrada.y1 : tipo === 'crestaAncha' ? entrada.Lc
      : tipo === 'creager' ? perfilCimacio(r).pie[0] : 0;
    const puntos = [[0, -ancho / 2], [0, ancho / 2]];
    if (limite) puntos.push([limite, ancho / 2], [limite, -ancho / 2], puntos[0]);
    planta.linea(OBRA, puntos);
  }
  if (vistaPrevia === true) return planta;
  const base = tipo === 'francis' || tipo === 'thomson' ? -P : 0;
  if (muro) {
    const corona = base + muro.altura;
    coronaMuro(longitudinal, [[inicio, corona], [0, corona]]);
    longitudinal.linea(OBRA, [[inicio, base], [inicio, corona]]);
    cotaMuro(longitudinal, inicio, base, muro.altura, -30);
    if (tipo === 'lateral') {
      longitudinal.linea(FONDO, [[inicio, base], [0, base]]);
      longitudinal.linea(AGUA, [[inicio, r.y1], [0, r.y1]]);
    }
  }
  if (tipo === 'francis' || tipo === 'thomson') {
    longitudinal.linea(FONDO, [[inicio, base], [fin, base]]);
    longitudinal.texto([0, 0], 'Cresta de placa', { dx: 4, dy: -5, h: 2.2, alineacion: 0 });
  }
  const { ymin } = limites(longitudinal.trazos);
  longitudinal.texto([xmin, ymin], progresiva(xmin - inicio, 2), { dx: -3, dy: -6, h: 2, alineacion: 2 });
  longitudinal.texto([xmin + w, ymin], progresiva(xmin + w - inicio, 2), { dx: 3, dy: -6, h: 2, alineacion: 0 });
  if (vistaPrevia === 'perfil') return longitudinal;
  return laminaCompleta(r, datos, vista3dAforo, planta, longitudinal, [aproximacion, estructura], NOTA_ESPESOR);
}

function corteEstructuraAforo(r) {
  const v = vista({ compuerta: 'COMPUERTA', lateral: 'CRESTA LATERAL' }[r.tipo]);
  const { b, a, y1, B, P } = r.entrada;
  if (r.tipo === 'compuerta') {
    const x = b / 2;
    const altura = r.muros[0].altura;
    const exterior = x + ESPESOR_ESQUEMATICO;
    const placa = Math.max(y1, r.y2) * 1.12;
    v.agua([[-x, 0], [x, 0], [x, a], [-x, a]]);
    v.linea(OBRA, [[-x, altura], [-exterior, altura], [-exterior, 0],
      [exterior, 0], [exterior, altura], [x, altura], [x, 0], [-x, 0], [-x, altura]]);
    v.linea(OBRA, [[-x, a], [x, a], [x, placa], [-x, placa], [-x, a]]);
    v.linea(AGUA, [[-x, y1], [x, y1]], [2, 1]);
    v.nivelAgua([exterior, y1], 4);
    v.cota([-x, 0], [x, 0], `b = ${num(b, 2)} m`, { dy: -6, rotuloY: -4 });
    cotaMuro(v, -exterior, 0, altura, -7);
    cotaVertical(v, x, 0, a, 'a', 10, 0, 5);
    cotaVertical(v, exterior, 0, y1, 'y', 29, 0, 5);
    cotaVertical(v, exterior, y1, altura - y1, 'BL', 40, 0, 4);
    v.linea(COTA, [[x, y1], [exterior, y1]]);
    return v;
  }
  const x = B / 2;
  if (r.tipo === 'lateral') {
    const tirante = perfilLateral(r)[5][1];
    const altura = r.muros[0]?.altura;
    const nivel = Math.max(P, tirante);
    const exterior = x + ESPESOR_ESQUEMATICO;
    const corona = altura ?? nivel * 1.25;
    v.agua([[-x, 0], [x, 0], [x, nivel], [-x, nivel]]);
    v.linea(OBRA, [[-x, 0], [-x, corona], [-exterior, corona], [-exterior, 0],
      [exterior, 0], [exterior, P], [x, P], [x, 0], [-x, 0]]);
    v.linea(AGUA, [[-x, nivel], [x, nivel]]);
    v.nivelAgua([0, nivel]);
    v.cota([-x, 0], [x, 0], `B = ${metros(B)}`, { dy: -6, rotuloY: -4 });
    if (altura) {
      // Proyección del muro adyacente fuera del vano de vertido.
      v.linea(OBRA, [[x, P], [x, altura], [exterior, altura], [exterior, P]], [2, 1]);
      cotaMuro(v, -exterior, 0, altura, -8);
    }
    if (nivel > P) cotaVertical(v, exterior, P, nivel - P, 'y', 10, 0, 5);
    return v;
  }
}

function datosCanal(r, meta, vistaPrevia = false) {
  const g = geometria(r);
  const { longitud, S, revestimiento, espesor } = r.entrada;
  const L = longitud > 0 ? longitud : 100;
  const perfil = vista('LONGITUDINAL');
  const muro = r.muros?.[0];
  const espesorPlanta = g.e || (revestimiento === 'geomembrana' ? espesor : ESPESOR_ESQUEMATICO);
  const ancho = estacionCanal(0, g).corona + 2 * espesorPlanta;
  const margen = 4 * ancho;
  const abreviar = L > 3 * margen;
  const fin = abreviar ? 2 * margen + ancho : L;
  const estacion = (x, distancia = x) => ({ x, distancia, y: -S * distancia });
  const extremos = [estacion(0), estacion(fin, L)];
  const quiebres = [estacion(margen), estacion(margen + ancho, L - margen)];
  const tramos = abreviar ? [[extremos[0], quiebres[0]], [quiebres[1], extremos[1]]] : [extremos];
  const estaciones = tramos.flat();
  for (const tramo of tramos) {
    const nivel = (h) => tramo.map(({ x, y }) => [x, y + h]);
    perfil.linea(g.e ? OBRA : FONDO, nivel(0));
    perfil.linea(AGUA, nivel(r.y));
    if (!muro) perfil.linea(OBRA, nivel(r.H));
    else if (tramo === tramos[0]) {
      const [p, q] = nivel(muro.altura);
      coronaMuro(perfil, [p, q], [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]);
    } else perfil.linea(MURO, nivel(muro.altura));
  }
  if (abreviar) {
    for (const { x, y } of quiebres) quiebre(perfil, [x, y + r.H / 2], 0.7 * r.H, ancho / 5);
    perfil.texto([margen, -S * margen], `Tramo abreviado · L = ${num(L, 2)} m`, { dy: -20, h: 2.3 });
  }
  const xCorte = (abreviar ? margen : L) / 2;
  perfil.nivelAgua([xCorte, -S * xCorte + r.y]);
  cotaVertical(perfil, 0, 0, r.y, 'y', -6);
  for (const { x, y, distancia } of extremos) perfil.texto([x, y], progresiva(distancia), { dy: -6 });
  const planta = plantaCanal(estaciones.map(({ x }) => estacionCanal(x, g)), [[xCorte, 'B', xCorte]],
    espesorPlanta, { circular: g.circular, discontinuidad: abreviar });
  if (vistaPrevia === true) return planta;
  const filas = filasLamina(r).filter(([nombre]) => nombre !== 'Altura total H' && (!g.circular || nombre !== 'Régimen'))
    .map(([nombre, valor]) => g.circular && nombre === 'Froude Fr' ? [nombre, `${valor} · ${r.regimen}`] : [nombre, valor]);
  if (vistaPrevia === 'perfil') return perfil;
  const datos = laminaCompleta(r, {
    titulo: 'SECCIÓN TÍPICA', subtitulo: `Canal ${nombreCanal(r.seccion)} · flujo uniforme · Manning`,
    lamina: 'CR-01', filas,
    notas: notasLamina(r), conJunta: revestimiento === 'concreto',
    junta: `losa e = ${num(espesor * 100, 1)} cm · junta c/3.00 m`,
    cajetin: { proyecto: meta.proyecto || 'CANAL DE RIEGO', contenido: contenidoLamina(r) },
  }, vista3dCanal, planta, perfil, [corteCanal(g, 'B', 'SECCIÓN TÍPICA', muro, true)],
  g.e || revestimiento === 'geomembrana' ? undefined : NOTA_ESPESOR);
  return datosLamina(datos, meta);
}

const grados = (x) => Number.isFinite(x) ? `${num(x, 2)}°` : '—';

function barrotesVentana(v, B, b, n, espesor, P) {
  const luz = b / n;
  if (n > 500) {
    v.linea(OBRA, [P(-B / 2, 0), P(B / 2, 0)], [1, 1]);
    return;
  }
  for (let i = 1; i < n; i++) {
    const a = -B / 2 + i * luz + (i - 1) * espesor;
    const z = a + espesor;
    v.linea(OBRA, [P(a, 0), P(a, espesor), P(z, espesor), P(z, 0), P(a, 0)]);
  }
}

function plantaToma({ B, b, n, azud, transicion, alfa, entrada: { barrote } }) {
  const planta = vista('PLANTA GENERAL · RÍO Y AZUD');
  const angulo = (alfa ?? 90) * Math.PI / 180;
  const espesorVentana = B; // Espesor esquemático en planta.
  const P = (ancho, x) => [
    espesorVentana + x * Math.sin(angulo) - ancho * Math.cos(angulo),
    x * Math.cos(angulo) + ancho * Math.sin(angulo),
  ];
  // Abrevia el vano transversal para conservar la escala local de la ventana.
  const anchoRio = azud?.L ?? 2 * B;
  const L = Math.min(anchoRio, 2 * B);
  const margen = B;
  const aguasArriba = -1.25 * margen;
  const aguasAbajo = 1.35 * margen;
  const semi = B / 2;
  const azudY = semi + margen / 4;
  planta.agua([[-L, aguasArriba], [0, aguasArriba], [0, aguasAbajo], [-L, aguasAbajo]], 'franja-rio');
  planta.linea(FONDO, [[-L, aguasArriba], [-L, aguasAbajo]]);
  planta.linea(FONDO, [[0, aguasArriba], [0, -semi]]);
  planta.linea(FONDO, [[0, semi], [0, aguasAbajo]]);
  planta.linea(COTA, [[-L / 2, aguasArriba], [-L / 2, azudY - margen / 6]], [3, 2], 'eje-rio', 'CENTER');
  flecha(planta, [-L * 0.68, -margen], [-L * 0.68, semi], 'Flujo', [-L * 0.68, -margen], -4);
  if (azud) {
    planta.linea(OBRA, [[-L, azudY], [0, azudY]], undefined, 'azud-en-planta');
    planta.linea(OBRA, [[-L, azudY], [-L, azudY + margen / 9],
      [0, azudY + margen / 9], [0, azudY]]);
    if (L < anchoRio) {
      planta.titulo = 'PLANTA · RÍO ABREVIADO';
      quiebre(planta, [-L * .4, (aguasArriba + aguasAbajo) / 2], (aguasAbajo - aguasArriba) / 2, margen / 12);
    }
    planta.cota([-L, azudY], [0, azudY], `L azud = ${metros(anchoRio)}`, { dy: 15 });
  }
  planta.linea(OBRA, [[0, -semi], [espesorVentana, -semi], [espesorVentana, semi],
    [0, semi], [0, -semi]], undefined, 'ventana-en-planta');
  const puntos = transicion?.L > 0 ? transicion.puntos : [{ x: 0, ancho: B }, { x: B, ancho: B }];
  for (const lado of [-1, 1]) {
    const interior = puntos.map(({ x, ancho }) => P(lado * ancho / 2, x));
    const exterior = puntos.map(({ x, ancho }) => P(lado * (ancho / 2 + ESPESOR_ESQUEMATICO), x));
    planta.linea(OBRA, [...interior, ...exterior.reverse(), interior[0]]);
  }
  barrotesVentana(planta, B, b, n, barrote, (ancho, avance) => [avance, ancho]);
  if (azud) {
    lineaCorte(planta, [-L * 0.20, aguasArriba], [-L * 0.20, azudY], 'A');
  } else {
    lineaCorte(planta, P(0, 0), P(0, puntos.at(-1).x), 'A');
  }
  lineaCorte(planta, [0, 0], [espesorVentana, 0], 'B');
  const salida = puntos.at(-1);
  const anchoSalida = [P(-salida.ancho / 2, salida.x), P(salida.ancho / 2, salida.x)];
  if (transicion?.L > 0) {
    planta.cota(...anchoSalida, `b = ${metros(salida.ancho)}`, {
      dx: 8, rotuloX: 4, rotuloY: -13,
    });
  }
  lineaCorte(planta, P(-salida.ancho / 2, salida.x), P(salida.ancho / 2, salida.x), 'C');
  if (azud?.colchon) {
    const y = azudY + margen / 2;
    planta.linea(OBRA, [[-L, azudY], [-L, y], [0, y], [0, azudY]], undefined, 'colchon-en-planta');
    lineaCorte(planta, [-L, y], [0, y], 'D');
  }
  planta.linea(COTA, [[espesorVentana, 0], P(0, puntos.at(-1).x)], [2, 1], 'eje-toma-general', 'CENTER');
  planta.texto([espesorVentana / 2, -semi], 'Ventana', { dx: 6, dy: -10, directriz: true });
  return planta;
}

function detalleToma({ B, b, n, transicion, alfa, entrada: { barrote } }) {
  const detalle = vista('VENTANA Y TRANSICIÓN');
  const P = (ancho, x) => [ancho, -x];
  const puntos = transicion?.L > 0 ? transicion.puntos : [{ x: 0, ancho: B }, { x: B / 2, ancho: B }];
  for (const lado of [-1, 1]) detalle.linea(OBRA, puntos.map(({ x, ancho }) => P(lado * ancho / 2, x)));
  barrotesVentana(detalle, B, b, n, barrote, (ancho, x) => [ancho, x]);
  if (alfa !== undefined) {
    const angulo = alfa * Math.PI / 180;
    const radio = B * 0.42;
    const arco = Array.from({ length: 11 }, (_, i) => [
      radio * Math.sin(angulo * i / 10), -radio * Math.cos(angulo * i / 10),
    ]);
    detalle.linea(COTA, [[0, 0], [0, -radio]], [2, 1], 'eje-toma', 'CENTER');
    const [x, y] = arco.at(-1);
    detalle.linea(COTA, [[0, 0], [x * 1.3, y * 1.3]], [2, 1], 'direccion-rio');
    detalle.linea(COTA, arco, undefined, 'arco-alfa');
    detalle.texto([x, y], `α = ${grados(alfa)}`, { dx: 9, dy: -4, alineacion: 0 });
  }
  detalle.texto([0, barrote], n > 500 ? 'Barrotes esquemáticos' : `${n} espacios`, { dy: 11 });
  puntos.slice(0, transicion?.L > 0 ? 5 : 1).forEach(({ x, ancho }, i) => {
    detalle.cota(P(-ancho / 2, x), P(ancho / 2, x), `${i === 0 ? 'B = ' : ''}${metros(ancho)}`, {
      id: `ancho-transicion-${i}`, dy: i === 0 ? 6 : -4, rotuloY: i === 0 ? 2 : -4,
      rotuloX: i === 3 ? -14 : 0,
    });
  });
  if (transicion?.L > 0) {
    const ultimo = puntos.at(-1);
    detalle.linea(COTA, [P(-ultimo.ancho / 2, ultimo.x), P(-B / 2, ultimo.x)]);
    cotaVertical(detalle, -B / 2, -transicion.L, transicion.L, 'L', -9, 0, -5);
  }
  return detalle;
}

function corteAzud(azud, muroEntrada, muroColchon) {
  const { P, h, colchon } = azud;
  const { cresta, pie, talud } = perfilCimacio({ entrada: { P }, Hd: h, perfil: azud.perfil ?? perfilCreager(h) });
  const corte = vista('CORTE DEL AZUD');
  const antes = -2 * h;
  const [x] = pie;
  const { d1, d2, Y, longitud } = colchon?.segunda ?? {};
  const fondo = -(Y ?? 0);
  const largo = Math.min(longitud ?? h, 4 * h);
  const fin = x + largo;
  if (largo < longitud) {
    corte.titulo += ' · COLCHÓN ABREVIADO';
    quiebre(corte, [x + .88 * largo, fondo + d2 / 2], d2 * .65, h / 9);
  }
  const aguasAbajo = fin + h;
  const cara = talud ? [...cresta, pie] : cresta;
  const base = Math.min(fondo, 0);
  const cuerpo = [[0, base], ...cara];
  if (base < 0) cuerpo.push([x, base]);
  const superficie = [[antes, P + h]];
  if (colchon) {
    const entrada = x + largo * 0.12;
    const resalto = x + largo * 0.72;
    const salto = Array.from({ length: 11 }, (_, i) => {
      const t = i / 10;
      return [entrada + (resalto - entrada) * t, fondo + d1 + (d2 - d1) * t ** 2 * (3 - 2 * t)];
    });
    // El perfil WES es el paramento. La superficie se aproxima a él
    // desde el nivel de embalse hasta el tirante contraído sobre la solera.
    superficie.push(...cara.map(([a, y], i) => {
      const t = i / (cara.length - 1);
      return [a, y + d1 + (h - d1) * (1 - t) ** 2];
    }), [x, fondo + d1], ...salto, [fin, fondo + d2], [aguasAbajo, fondo + d2]);
    // Volver por la solera, la cara del azud y el paramento hasta el cauce.
    corte.agua([...superficie, [aguasAbajo, 0], [fin, 0], [fin, fondo],
      [x, fondo], ...[...cara].reverse(), [0, 0], [antes, 0]]);
    corte.cota([entrada, fondo], [entrada, fondo + d1], `d₁ = ${metros(d1)}`,
      { rotuloX: 10, rotuloY: 7 });
    const nivelD2 = fondo + d2;
    corte.cota([resalto, fondo], [resalto, nivelD2], `d₂ = ${metros(d2)}`,
      { giro: 90, rotuloX: -2, rotuloY: 0 });
    corte.linea(COTA, [[fin - largo / 7, 0], [fin, 0]], [1, 2], 'nivel-cauce');
    if (Y !== 0) corte.cota([fin, fondo], [fin, 0], `Y = ${metros(Y)}`,
      { dx: 9, rotuloX: 4, rotuloY: 0, giro: 90 });
    corte.cota([x, fondo], [fin, fondo], `L = ${metros(longitud)}`, { dy: -8, rotuloY: -4 });
  } else {
    superficie.push([0, P + h], ...cresta.map(([a, y]) => [a, y + h * 0.15]));
  }
  corte.trazos.push({ capa: OBRA, puntos: cuerpo, relleno: true });
  corte.linea(OBRA, [...cuerpo, cuerpo[0]], undefined, 'cuerpo-azud');
  corte.linea(FONDO, [[antes, 0], [0, 0]]);
  corte.linea(FONDO, [[fin, 0], [aguasAbajo, 0]]);
  if (colchon) corte.linea(OBRA, [pie, [x, fondo], [fin, fondo], [fin, 0],
    [fin, base - h / 5], [x, base - h / 5], pie], undefined, 'solera-colchon');
  corte.linea(AGUA, superficie, undefined, 'agua-azud');
  corte.nivelAgua([antes, P + h]);
  if (muroEntrada) {
    const { altura } = muroEntrada;
    corte.linea(OBRA, [[0, P], [0, altura]]);
    coronaMuro(corte, [[antes, altura], [0, altura]], [0, altura], { alineacion: 2 });
    cotaMuro(corte, antes, 0, altura, -13);
  }
  if (muroColchon) {
    const corona = fondo + muroColchon.altura;
    corte.linea(OBRA, [[fin, fondo], [fin, corona]]);
    coronaMuro(corte, [[x, corona], [fin, corona]], [(x + fin) / 2, corona]);
    corte.nivelAgua([x + 0.78 * largo, fondo + d2]);
  }
  return corte;
}

function corteRectangular(b, letra, lugar, muro, { tirante = muro.tirante, ...opciones } = {}) {
  return corteCanal(geometriaCorte('rectangular', { b }, tirante, muro.altura), letra, lugar, muro, false, opciones);
}

function tomaLateral(r) {
  const { H, Z, M, K } = r.entrada;
  const interior = H - Z;
  const corte = vista('CORTE B–B · VENTANA');
  const dintel = H * 1.23;
  const izq = -1.65 * H, der = 1.65 * H;
  const umbralInterior = Math.min(0, interior - (interior <= 0 ? H / 5 : 0));
  const superficie = [[izq, H], [-H / 2, H], [H / 2, interior], [der, interior]];
  corte.agua([...superficie, [der, umbralInterior], [H / 3, umbralInterior], [H / 3, 0], [izq, 0]]);
  corte.linea(OBRA, [[izq, 0], [H / 3, 0], [H / 3, umbralInterior], [der, umbralInterior],
    [der, dintel + H / 4], [izq, dintel + H / 4], [izq, 0]]);
  corte.linea(OBRA, [[izq, dintel], [der, dintel]]);
  corte.linea(AGUA, superficie);
  for (const [x, nivel, rotulo] of [
    [-H, H, 'N.A. exterior'], [H, interior, 'N.A. interior'],
  ]) {
    corte.texto([x, nivel], rotulo, { dy: -7, directriz: true });
  }
  corte.texto([0, dintel], 'Dintel esquemático', { dy: 5, h: 2.2 });
  corte.texto([0, 0], 'Umbral', { dy: -5 });
  cotaVertical(corte, izq, 0, H, 'H', -8);
  // Las referencias horizontales llevan los dos niveles hasta la misma vertical.
  corte.linea(COTA, [[-H / 2, H], [der, H]], [1, 2]);
  corte.cota([der, H], [der, interior], `Z = ${metros(Z)}`,
    { dx: 8, rotuloX: 5, giro: 90 });

  const { d1, d2, Y, longitud } = r.azud?.colchon?.segunda ?? {};
  const coef = (nombre) => r.coeficientes.find((c) => c.nombre === nombre);
  const pareja = (a, b) => {
    const primero = coef(a), segundo = coef(b);
    return `${num(primero.valor)}/${num(segundo.valor)}`;
  };
  const muroEntrada = r.azud ? r.muros[0] : undefined;
  const muroToma = r.muros[r.azud ? 1 : 0];
  const muroColchon = r.azud?.colchon ? r.muros.at(-1) : undefined;
  const ancho = r.entrada.anchoCanal ?? r.B;
  const canal = corteRectangular(ancho, 'C', 'CANAL DE TOMA', muroToma);
  const cortes = [corte, canal];
  if (muroColchon) cortes.push(corteRectangular(r.azud.L, 'D', 'COLCHÓN', muroColchon, { desplazamientoTirante: [3, -6] }));
  const longitudinal = r.azud ? corteAzud(r.azud, muroEntrada, muroColchon) : vista('CANAL DE TOMA');
  if (!r.azud) {
    // Sin azud se muestra el perfil esquemático de la conducción lateral.
    const L = r.transicion?.L || r.B;
    const { altura, tirante } = muroToma;
    longitudinal.linea(OBRA, [[0, 0], [L, 0]]);
    longitudinal.linea(AGUA, [[0, tirante], [L, tirante]]);
    coronaMuro(longitudinal, [[0, altura], [L, altura]], [L / 2, altura]);
    cotaMuro(longitudinal, 0, 0, altura);
  }
  return {
    titulo: 'TOMA LATERAL CON AZUD', planta: plantaToma(r), longitudinal, cortes, detalle: detalleToma(r),
    filas: [
      ['Caudal Q', caudal(r.Q)], ['Carga H / desnivel Z', `${metros(H)} / ${metros(Z)}`],
      ['Sumergencia s', num(r.s)], ['Coeficiente M', num(M)],
      ['Coeficiente K', num(K)],
      ['Anchos b / B', `${metros(r.b)} / ${metros(r.B)}`],
      ['Carga H₀', metros(r.azud?.H0)], ['Tirantes d₁ / d₂', `${metros(d1)} / ${metros(d2)}`],
      ...(r.azud ? [['Azud C / Ka (verif.)', pareja('C del azud', 'Ka (longitud neta)')]] : []),
      ...(muroColchon ? [['k contraído / Kc (sel.)', pareja('k del tirante contraído', 'Kc')]] : []),
      ['Colchón Y / longitud', `${metros(Y)} / ${metros(longitud)}`],
    ],
    notas: ['Krochin, Diseño Hidráulico, ejemplos 5.1–5.5. Perfil WES según USBR y longitud del colchón según Rocha.',
      'Márgenes, espesor de ventana, dintel y superficies entre niveles y durante el resalto esquemáticos. Detalle ampliado de la ventana.',
      ...(!r.azud ? ['Azud sin datos.'] : [])],
  };
}

function tomaTirolesa(r) {
  const { b, L, alfa, a, t, anchoGaleria, Qdis, Qmax, mu } = r.entrada;
  const angulo = alfa * Math.PI / 180;
  const x = L * Math.cos(angulo), y = -L * Math.sin(angulo);
  const corte = vista('CORTE B–B · REJILLA Y AZUD');
  const profundidad = r.galeria.at(-1).d;
  const base = y - profundidad;
  const margen = L * 0.65;
  const pared = Math.max(x, anchoGaleria);
  const cimentacion = base - L / 4;
  const apoyoIzquierdo = [-margen / 3, 0];
  const apoyoDerecho = [pared + margen / 3, y];
  corte.agua([[0, base], [anchoGaleria, base], [anchoGaleria, y], [0, y]]);
  corte.linea(OBRA, [[-margen, cimentacion], apoyoIzquierdo, [0, 0]], undefined, 'contorno-azud');
  corte.linea(OBRA, [[x, y], apoyoDerecho, [pared + margen, cimentacion],
    [-margen, cimentacion]], undefined, 'coronacion-azud');
  corte.linea(OBRA, [[0, 0], [0, base], [anchoGaleria, base], [anchoGaleria, y]]);
  corte.linea(OBRA, [[0, 0], [x, y]], [2, 1], 'rejilla-inclinada');
  corte.linea(AGUA, [[0, y], [anchoGaleria, y]]);
  corte.linea(AGUA, [[-margen / 2, r.h], [0, r.h], [x, y + r.h]]);
  corte.cota([0, 0], [x, y], `L = ${metros(L)}`, { dy: 7, rotuloY: 5 });
  corte.texto([x, y], `α = ${grados(alfa)}`, { dx: 10, dy: 6, alineacion: 0 });
  corte.texto([anchoGaleria / 2, base], 'Galería', { dy: 3 });

  const [muro] = r.muros;
  const colector = vista('FONDO DE LA GALERÍA · d SALIDA');
  const fondo = r.galeria.map(({ x, d }) => [x, -d]);
  const espesorFondo = profundidad / 8;
  colector.linea(OBRA, [fondo[0], [0, -espesorFondo],
    ...fondo.slice(1).map(([x, y]) => [x, y - espesorFondo]), fondo.at(-1)]);
  colector.agua([...fondo, [b, 0]]);
  colector.linea(OBRA, fondo, undefined, 'fondo-colector');
  colector.linea(AGUA, [[0, 0], [b, 0]]);
  const corona = fondo.map(([x, z]) => [x, z + muro.altura]);
  coronaMuro(colector, corona, corona[Math.floor(corona.length / 2)]);
  colector.linea(OBRA, [fondo.at(-1), corona.at(-1)]);
  cotaVertical(colector, b, -profundidad, profundidad, 'd salida', 5, 7, 4);

  const planta = vista('PLANTA DE LA REJILLA');
  planta.linea(OBRA, [[0, 0], [b, 0], [b, x], [0, x], [0, 0]]);
  const cantidad = Math.max(0, Math.floor((b + a) / (a + t)));
  if (cantidad <= 60) {
    for (let i = 0; i < cantidad; i++) {
      const inicio = i * (a + t);
      planta.linea(OBRA, [[inicio, 0], [inicio, x], [inicio + t, x], [inicio + t, 0]]);
    }
  } else {
    for (let i = 1; i < 16; i++) planta.linea(OBRA, [[b * i / 16, 0], [b * i / 16, x]]);
  }
  planta.cota([0, 0], [b, 0], `b = ${metros(b)}`, { dy: -11, rotuloY: -4 });
  planta.texto([b / 2, 0], cantidad > 60 ? `Barrotes esquemáticos (${cantidad} en total)` : 'Barrotes a escala', { dy: -22, h: 2.1 });
  planta.linea(OBRA, [[0, x], [0, x + anchoGaleria], [b, x + anchoGaleria], [b, x]]);
  planta.texto([b / 2, x + anchoGaleria], 'Galería', { dy: 3, dx: -9, h: 2.1 });
  const eje = x + anchoGaleria / 2;
  lineaCorte(planta, [0, eje], [b, eje], 'A');
  lineaCorte(planta, [b / 2, 0], [b / 2, x], 'B');
  lineaCorte(planta, [b, x], [b, x + anchoGaleria], 'C');
  const detalle = vista('DETALLE DE BARROTES');
  for (const inicio of [0, a + t]) {
    detalle.linea(OBRA, [[inicio, 0], [inicio, a + t], [inicio + t, a + t], [inicio + t, 0], [inicio, 0]]);
  }
  detalle.cota([t, a + t], [t + a, a + t], `a = ${metros(a)}`, { dy: 6 });
  detalle.cota([0, 0], [t, 0], `t = ${metros(t)}`, { dy: -7, rotuloY: -4 });
  return {
    titulo: 'TOMA TIROLESA (REJILLA DE FONDO)', planta, longitudinal: colector, detalle,
    cortes: [corte,
      corteRectangular(anchoGaleria, 'C', 'SALIDA DE GALERÍA', muro, { tirante: profundidad })],
    filas: [['Caudal Qdis', caudal(Qdis)], ['Caudal Qmax', caudal(Qmax)], ['Coeficiente c', num(r.c)],
      ['Coeficiente k', num(r.k)], ['Coeficiente μ', num(mu)], ['Tirante h', metros(r.h)],
      ['Luz a / barrote t', `${metros(a)} / ${metros(t)}`], ['Longitud Lnec', metros(r.Lnec)],
      ['Longitud Ldiseño', metros(r.Ldiseno)], ['Longitud L adoptada', metros(L)],
      ['Captación Qcap', caudal(r.Qcap)], ['L contraste (French)', metros(r.L_FC)]],
    notas: ['Planilla Bocatoma Cargachi, GTZ (1989) y Krochin. Contraste según French, ec. 6.4.28.',
      'Corte por la salida de la galería. Perfil del fondo referido a su lámina de agua. Contorno del azud esquemático.',
      ...(cantidad > 60 ? ['Distribución de barrotes sin escala.'] : [])],
  };
}

const metrosGaleria = (valor) => `${num(valor, 2)} m`;
const rectanguloGaleria = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
const circuloGaleria = (x, y, radio) => Array.from({ length: 25 }, (_, i) => {
  const angulo = 2 * Math.PI * i / 24;
  return [x + radio * Math.cos(angulo), y + radio * Math.sin(angulo)];
});

function plantaGaleria({ Ldis, zanja, conducto, camaras, pozo }, estructuras, escalaH, corte, panel = false) {
  const v = vista('PLANTA · ESQUEMA');
  const mm = escalaH / 1000;
  const ancho = 4 * mm;
  const membrana = ancho * zanja.anchoGeomembranaMin / zanja.anchoZanja;
  v.linea(FONDO, rectanguloGaleria(0, -membrana, Ldis, membrana), [2, 1], 'geomembrana-en-planta', 'DASHED');
  v.linea(OBRA, rectanguloGaleria(0, -ancho, Ldis, ancho), undefined, 'zanja-en-planta');
  lineaCorte(v, [0, 0], [Ldis, 0], 'A');
  lineaCorte(v, [corte, membrana + 4 * mm], [corte, -membrana - 4 * mm], 'B');
  flecha(v, [Ldis / 4, membrana + 7 * mm], [Ldis / 4, membrana], 'Flujo subterráneo',
    [Ldis / 4, membrana + 7 * mm], 2);
  for (const { progresiva: estacion, nombre } of estructuras) {
    const esPozo = nombre === 'Pozo';
    const semilado = (esPozo ? pozo : camaras).dimensionInterior / 2;
    v.linea(OBRA, rectanguloGaleria(estacion - semilado, -5 * mm, estacion + semilado, 5 * mm),
      undefined, `estructura-${nombre}`);
    v.texto([estacion, Math.max(5 * mm, membrana)], esPozo ? 'Pozo colector' : nombre, { dy: 2 });
  }
  if (!panel) v.texto([Ldis / 2, 0], 'Distancia ≥ 15 m a fuentes de contaminación', { dy: 24 });
  v.cota([0, -membrana], [Ldis, -membrana], `Ldis = ${metrosGaleria(Ldis)}`, { dy: -12, rotuloY: -4 });
  v.texto([Ldis / 2, 0], 'ancho exagerado', { dy: 29 });
  v.texto([Ldis / 2, -membrana], `Zanja ${metrosGaleria(zanja.anchoZanja)} · S = ${conducto.S} m/m`, { dy: -22 });
  v.escalaFija = { escalaH, escalaV: escalaH };
  return v;
}

function perfilGaleria(r, { fondoDren, estructuras }, escalaH) {
  const { entrada, Ldis, camaras, conducto, forro, pozo } = r;
  const v = vista('CORTE A–A · PERFIL LONGITUDINAL');
  const clave = (x) => fondoDren(x) + conducto.D;
  const fondoZanja = (x) => fondoDren(x) - forro.espesorTotalMin;
  const estiaje = entrada.NEestiaje;
  const nivelEstiaje = estiaje == null ? clave(0) + pozo.cargaMinima : -estiaje;
  const estatico = (nivelEstiaje + Math.max(nivelEstiaje, -0.15)) / 2;
  const dinamico = (nivelEstiaje + clave(0)) / 2;
  const guias = [
    ['Nivel estático (ref.)', () => estatico, AGUA, [5, 1], 'DASHED'],
    [`Nivel de estiaje${estiaje == null ? ' (ref.)' : ''}`, () => nivelEstiaje, AGUA, [2, 1], 'DASHED2'],
    ['Nivel dinámico (ref.)', () => dinamico, AGUA, [1, 1], 'DOT'],
    ['Clave del dren', clave, SECCION],
    ['Fondo del dren', fondoDren, SECCION],
    ['Fondo de la zanja', fondoZanja, FONDO, [2, 1], 'DASHED2'],
  ].sort((a, b) => b[1](Ldis) - a[1](Ldis));
  v.linea(FONDO, [[0, 0], [Ldis, 0]]);
  v.texto([Ldis / 2, 0], 'Terreno', { dy: 3 });
  for (const [nombre, z, capa, trazo, tipo] of guias) {
    v.linea(capa, [[0, z(0)], [Ldis, z(Ldis)]], trazo, nombre, tipo);
  }
  const semiancho = Math.min(camaras.dimensionInterior / 2, Ldis / 8);
  for (const { progresiva: x, fondo } of estructuras) {
    v.linea(SECCION, rectanguloGaleria(x - semiancho, fondo, x + semiancho, camaras.fuste));
  }
  const caja = limites(v.trazos);
  const escalaV = elegirEscala(1000 * caja.h / 36);
  v.escalaFija = { escalaH, escalaV };
  v.rotularEjes = true;
  v.desplazamientoX = -40;
  v.anotar = () => {
    const mmX = escalaH / 1000, mmY = escalaV / 1000;
    const cotaMedia = caja.ymin + caja.h / 2;
    const juntas = Math.min(conducto.D, forro.espesorTotalMin) / mmY < 1.5;
    for (const [i, [nombre, z, capa]] of guias.entries()) {
      const extremo = z(Ldis);
      const altura = cotaMedia + (15 - 5 * i) * mmY;
      v.trazos.push({ capa: capa === SECCION ? COTA : capa, directriz: true,
        puntos: [[Ldis, extremo], [Ldis + semiancho + 4 * mmX, extremo], [Ldis + semiancho + 15 * mmX, altura]] });
      const cota = juntas && capa !== AGUA ? ` · ${metrosGaleria(extremo)}` : '';
      v.texto([Ldis + semiancho + 17 * mmX, altura], nombre + cota, { alineacion: 0, dy: -0.5 });
    }
    v.texto([Ldis / 2, cotaMedia], `S = ${conducto.S} m/m · Cotas relativas al terreno`, { dy: -18 });
    const parametros = [['s', entrada.s], ['Hd', r.Hd], ['H', entrada.H]]
      .filter(([, valor]) => valor != null).map(([nombre, valor]) => `${nombre} = ${metrosGaleria(valor)}`);
    if (parametros.length) v.texto([Ldis / 2, cotaMedia],
      `Estrato impermeable (ref.) · ${parametros.join(' · ')}`, { dy: -23 });
  };
  return v;
}

function corteGaleria({ conducto: { D }, forro, zanja, pozo }, dren) {
  const v = vista('CORTE B–B · ZANJA Y FORRO');
  const ancho = zanja.anchoZanja / 2;
  const membrana = zanja.anchoGeomembranaMin / 2;
  const clave = dren + D;
  const fondo = dren - forro.espesorTotalMin;
  v.linea(FONDO, [[-membrana, 0], [membrana, 0]]);
  v.linea(SECCION, [[-ancho, 0], [-ancho, fondo], [ancho, fondo], [ancho, 0]]);
  v.linea(OBRA, [[-membrana, 0], [0, zanja.camellonMin], [membrana, 0]], undefined, 'camellon');
  v.linea(FONDO, [[-membrana, -zanja.selloArcilla], [membrana, -zanja.selloArcilla]], [2, 1], 'geomembrana', 'DASHED');
  v.linea(AGUA, [[-ancho, clave + pozo.cargaMinima], [ancho, clave + pozo.cargaMinima]], [3, 1]);
  v.linea(SECCION, circuloGaleria(0, clave - D / 2, D / 2), undefined, 'tubo-en-zanja');
  let base = fondo;
  let semiancho = ancho;
  for (const capa of forro.capas) {
    base += capa.espesorMin;
    semiancho -= (ancho - D / 2) * capa.espesorMin / forro.espesorTotalMin;
    v.linea(OBRA, [[-semiancho, clave], [-semiancho, base], [semiancho, base], [semiancho, clave]]);
  }
  v.desplazamientoX = -26;
  v.desplazamientoY = 6;
  v.anotar = () => {
    const medio = (fondo + zanja.camellonMin) / 2;
    v.cota([-ancho, fondo], [ancho, fondo], `Zanja · ${metrosGaleria(zanja.anchoZanja)}`, { dy: -4, rotuloY: -4 });
    const etiquetas = [`Camellón · ${metrosGaleria(zanja.camellonMin)}`,
      `Geomembrana · ${metrosGaleria(zanja.anchoGeomembranaMin)}`,
      `Arcilla · ${metrosGaleria(zanja.selloArcilla)}`, `Carga mín. = ${metrosGaleria(pozo.cargaMinima)}`,
      `Ø ${metrosGaleria(D)}`, ...forro.capas.map(({ espesorMin, minimo, maximo }, i) =>
        `${i + 1}. ${metrosGaleria(espesorMin)}  ${minimo.join('–')}/${maximo.join('–')} mm`)];
    for (const [i, etiqueta] of etiquetas.entries()) {
      v.texto([0, medio], etiqueta, { dx: 24, dy: 12 - 5 * i, alineacion: 0 });
    }
  };
  return v;
}

function detalleDrenGaleria({ orificios }) {
  const v = vista('DETALLE DEL DREN');
  v.linea(OBRA, rectanguloGaleria(-21, -8, 21, 8), undefined, 'tubo-perforado');
  for (const fila of [-1, 0, 1]) {
    for (let i = 0; i < 6; i++) {
      v.linea(OBRA, circuloGaleria(-17 + i * 6 + Math.abs(fila) * 3, fila * 4, 0.8));
    }
  }
  v.texto([0, 8], `Ø ${num(orificios.diametroAgujero * 1000, 0)} mm · Tresbolillo`, { dy: 7 });
  v.texto([0, -8], `${num(orificios.porcentaje, 2)} % de área abierta`, { dy: -8 });
  v.texto([0, -8], `${orificios.nPorMetro} agujeros por metro`, { dy: -13 });
  return v;
}

function detalleEstructuraGaleria(r, estructura, esPozo) {
  const { camaras, pozo, conducto } = r;
  const v = vista(esPozo ? 'DETALLE DE POZO' : 'DETALLE DE CÁMARA');
  if (!estructura) {
    v.sinEscala = true;
    v.marco = { xmin: -1, ymin: -1, w: 2, h: 2 };
    v.texto([0, 0], 'Tapón inicial previsto');
    return v;
  }
  v.desplazamientoX = 4;
  v.desplazamientoY = 4;
  const { fondo: base, profundidad: h } = estructura;
  const techo = esPozo ? pozo.fuste : camaras.fuste;
  const pared = (esPozo ? pozo.dimensionInterior : camaras.dimensionInterior) / 2;
  const tapa = camaras.abertura / 2;
  const dren = base + (esPozo ? pozo.bajoDren : camaras.bajoDren);
  v.linea(SECCION, [[-tapa, techo], [-pared, techo], [-pared, base],
    [pared, base], [pared, techo], [tapa, techo]]);
  v.cota([-tapa, techo], [tapa, techo], `Tapa Ø ${metrosGaleria(camaras.abertura)}`, { dy: 2 });
  v.linea(FONDO, [[-pared - conducto.D, 0], [-pared, 0]]);
  for (const z of [dren, dren + conducto.D]) {
    v.linea(OBRA, [[-pared - conducto.D, z], [-pared, z]]);
  }
  if (estructura.escalines) {
    for (const fraccion of [0.25, 0.5, 0.75]) {
      const z = fraccion * base;
      v.linea(OBRA, [[pared - 0.25, z], [pared, z]]);
    }
    v.texto([-pared, 0], 'Escalines', { dx: -6, dy: -4, alineacion: 2 });
  }
  if (esPozo) {
    v.texto([-pared, dren], 'Válvula', { dx: -6, dy: -1, alineacion: 2 });
    // Símbolo de válvula en papel, centrado en la salida del dren.
    v.anotar = ({ escalaH }) => {
      const radio = 1.1 * escalaH / 1000;
      v.linea(OBRA, [[-radio, dren + radio], [radio, dren - radio],
        [radio, dren + radio], [-radio, dren - radio], [-radio, dren + radio]], undefined, 'valvula');
    };
  }
  v.cota([pared, base], [pared, techo], h == null ? 'H muro · sin dato' : `H muro = ${metrosGaleria(h + techo)}`,
    { dx: 4, negrita: true, giro: 90, rotuloX: 4, rotuloY: 0 });
  v.texto([0, base], `Arenero = ${metrosGaleria(esPozo ? pozo.bajoDren : camaras.bajoDren)}`, { dy: -3.5, capa: COTA });
  return v;
}

function tomaGaleria(r, vistaPrevia = false) {
  const geometria = geometriaGaleria(r);
  const { estructuras } = geometria;
  const escalaH = elegirEscala(1000 * r.Ldis / 166);
  const progresivaCorte = ((estructuras.at(-2)?.progresiva ?? 0) + r.Ldis) / 2;
  const planta = plantaGaleria(r, estructuras, escalaH, progresivaCorte, vistaPrevia);
  if (vistaPrevia === true) return planta;
  const perfil = perfilGaleria(r, geometria, escalaH);
  if (vistaPrevia === 'perfil') return perfil;
  const corte = corteGaleria(r, geometria.fondoDren(progresivaCorte));
  const dren = detalleDrenGaleria(r);
  const camara = detalleEstructuraGaleria(r, estructuras.at(-2), false);
  const pozo = detalleEstructuraGaleria(r, estructuras.at(-1), true);
  const isometrica = vistaIsometrica(vista3dToma(r, { datos: true, ancho: 440, alto: 240 }));
  for (const trazo of isometrica.trazos) {
    if (!trazo.relleno) trazo.capa = FONDO;
  }
  for (const rotulo of isometrica.rotulos) rotulo.capa = TEXTO;
  perfil.referencia = true;
  dren.sinEscala = true;
  return {
    titulo: 'GALERÍA FILTRANTE',
    subtitulo: 'Escalas por vista',
    vistas: [
      ubicar(isometrica, 119, 110, [198, -46], 115, 84),
      ubicar(planta, 260, 72, [0, 57], 240, 54),
      ubicar(perfil, 259, 61, [0, -12], 245, 48),
      ubicar(corte, 104, 59, [-78, -72], 48, 36),
      ubicar(dren, 49, 55, [-1.5, -73], 44, 40),
      ubicar(camara, 53, 59, [49.5, -72], 29, 38),
      ubicar(pozo, 53, 59, [102.5, -72], 29, 38),
    ],
    filas: [
      ['Tipo de captación', r.metodo.nombre], ['Aporte q', `${Number(r.q.toPrecision(7))} m³/s/m`],
      ['Caudal Q', caudal(r.Q)], ['Longitud Ldis', metros(r.Ldis)], ['Diámetro D', metros(r.conducto.D)],
      ['Velocidad V', `${num(r.conducto.V)} m/s`], ['Velocidad de entrada Ve', `${num(r.orificios.Ve)} m/s`],
      ['Área abierta A', `${Number(r.orificios.A.toPrecision(5))} m²/m`],
      ...r.forro.capas.map(({ nombre, espesorMin }) => [`Forro · ${nombre}`, metros(espesorMin)]),
      ['Cámaras de inspección', String(r.camaras.inspeccion.length)],
      ['Altura de muro del pozo', r.pozo.profundidad == null ? 'Sin dato' : metrosGaleria(r.pozo.profundidad + r.pozo.fuste)],
      ['Profundidad del pozo', r.pozo.profundidad == null ? 'Sin dato' : metros(r.pozo.profundidad)],
    ],
    notas: ['OPS/CEPIS/02.61, figs. 9.1–9.8 y cuadro 9.1. Niveles estático y dinámico referenciales.'],
  };
}

function pozaEnPerfil(v, r, pie) {
  const { poza, deltaZ, y1 } = r;
  if (!poza) return;
  const { LB, tiranteRequerido, bloques, dentellones, umbral } = poza;
  const [x, z] = pie;
  const fondo = z - (deltaZ ?? 0);
  const fin = x + LB;
  const salida = fin + LB / 8;
  const salidaDelFondo = [salida, z];
  const espesor = LB / 15;
  const perfiles = poza.tipo === 'USBR III' ? perfilesPozaIII(poza) : null;
  const inicioUmbral = perfiles ? x + perfiles.umbral[0][0] : umbral ? fin - espesor : fin;
  const coronacion = fondo + (umbral?.altura ?? 0);
  const nivel = fondo + tiranteRequerido;
  const resalto = [[x, z + y1], [x + LB / 4, z + y1],
    [x + 0.65 * LB, nivel], [salida, nivel]];
  const perfilUmbral = perfiles
    ? [[inicioUmbral, fondo], [inicioUmbral, coronacion], [fin, fondo]]
    : [[inicioUmbral, fondo], [inicioUmbral, coronacion], [fin, coronacion]];
  const extremoUmbral = perfilUmbral.at(-1);
  v.agua([...resalto, salidaDelFondo, [fin, z], ...[...perfilUmbral].reverse(), [x, fondo]]);
  const basePoza = fondo - y1;
  v.linea(OBRA, [pie, [x, fondo], ...perfilUmbral,
    [fin, basePoza], [x - espesor, basePoza], [x - espesor, z], pie], undefined, 'solera-poza');
  // Reservar el nivel inferior para la longitud antes de colocar las alturas de las piezas.
  v.cota([x, fondo], [fin, fondo], `${perfiles ? 'LIII' : 'LB'} = ${metros(LB)}`, { dy: -8, rotuloY: -4 });
  if (perfiles) {
    for (const [perfil, id] of [[perfiles.entrada, 'bloques-poza'], [perfiles.amortiguador, 'amortiguadores-poza'],
      [perfiles.umbral, 'umbral-poza']]) {
      const puntos = perfil.map(([dx, dy]) => [x + dx, fondo + dy]);
      v.linea(OBRA, [...puntos, puntos[0]], undefined, id);
    }
    const caraEntrada = x + poza.bloques.ancho;
    const caraAmortiguador = x + perfiles.amortiguador[0][0];
    v.cota([caraEntrada, fondo], [caraAmortiguador, fondo], `0.8·y₂ = ${metros(poza.amortiguadores.posicion)}`,
      { dy: 23, rotuloY: 2 });
    const h3 = poza.amortiguadores.altura;
    v.cota([caraAmortiguador, fondo], [caraAmortiguador, fondo + h3], `h3 = ${metros(h3)}`,
      { dx: 8, rotuloX: 3.6, rotuloY: 3.5 });
    cotaVertical(v, inicioUmbral, fondo, umbral.altura, 'h4', 7, 0, 4);
  } else if (umbral) {
    v.linea(OBRA, [...perfilUmbral, [fin, fondo], perfilUmbral[0]], undefined, 'umbral-poza');
    v.texto(extremoUmbral, 'Umbral', { dx: 8, dy: -4, directriz: true, alineacion: 0 });
  }
  v.linea(OBRA, [extremoUmbral, [fin, z], salidaDelFondo]);
  v.linea(AGUA, resalto, [3, 2]);
  const corona = fondo + r.muros.at(-1).altura;
  v.linea(OBRA, [extremoUmbral, [fin, corona]]);
  v.linea(MURO, [[x, corona], [fin, corona]]);
  // El espesor longitudinal de las piezas se representa esquemáticamente.
  for (const [pieza, inicio, nombre, id, rotuloX, rotuloY] of perfiles ? [] : [
    [bloques, x + (bloques?.retiroPared ?? 0), 'Bloques', 'bloques-poza', -8, -7],
    [dentellones, x + (dentellones?.posicion ?? 0), 'Dentellones', 'dentellones-poza', 2, -7],
  ]) {
    if (!pieza) continue;
    const cima = fondo + pieza.altura;
    v.linea(OBRA, [[inicio, fondo], [inicio, cima], [inicio + espesor, cima],
      [inicio + espesor, fondo], [inicio, fondo]], undefined, id);
    const origen = [inicio + espesor / 2, fondo];
    v.texto(origen, nombre, { dx: rotuloX, dy: rotuloY, h: 2.2 });
  }
  cotaVertical(v, salida, fondo, tiranteRequerido, 'T req.', 30, 3, 4);
  v.linea(COTA, [[fin, fondo], [salida, fondo]], [1, 2]);
  if (deltaZ > 0) {
    v.cota([salida, fondo], [salida, z], `ΔZ = ${metros(deltaZ)}`,
      { dx: 16, giro: 90, rotuloY: 0, rotuloX: 4 });
  }

}

function plantaRectangular(b, inicio, fin, cortes) {
  return plantaCanal([inicio, fin].map((x) => ({ x, b, corona: b })), cortes,
    ESPESOR_ESQUEMATICO, { decimales: 2 });
}

function graficoCurvasColchon(colchon, tiranteFinal) {
  const v = vista('CURVAS I Y II');
  v.sinEscala = true;
  const minimo = 0.5 * colchon.y1;
  const cruce = { y1: colchon.y1, elevI: colchon.elevColchon, elevII: colchon.elevColchon };
  const filas = [...colchon.tablaCurvas.filter(({ y1 }) => y1 >= minimo && y1 <= tiranteFinal), cruce]
    .sort((a, b) => a.y1 - b.y1);
  const inferior = Math.min(...filas.flatMap(({ elevI, elevII }) => [elevI, elevII]));
  const superior = Math.max(...filas.flatMap(({ elevI, elevII }) => [elevI, elevII]));
  const X = (y) => 40 * (y - minimo) / (tiranteFinal - minimo);
  const Y = (z) => 26 * (z - inferior) / (superior - inferior || 1);
  const punto = [X(cruce.y1), Y(cruce.elevI)];
  v.linea(COTA, [[0, 26], [0, 0], [40, 0]]);
  v.linea(OBRA, filas.map(({ y1, elevI }) => [X(y1), Y(elevI)]));
  v.linea(AGUA, filas.map(({ y1, elevII }) => [X(y1), Y(elevII)]), [2, 1]);
  v.linea(COTA, [[punto[0], 0], punto, [0, punto[1]]], [1, 1]);
  v.texto([0, 26], 'Elevación (m)', { dx: -8, dy: 4, alineacion: 0 });
  v.texto([40, 0], 'y₁ (m)', { dx: 5, dy: -5 });
  v.texto([40, Y(filas.at(-1).elevI)], 'I', { dx: 3, dy: 0 });
  v.texto([40, Y(filas.at(-1).elevII)], 'II', { dx: 3, dy: 0 });
  v.texto([20, 0], `Cruce  ${metros(cruce.y1, 3)} / ${metros(cruce.elevI, 3)}`, { dy: -12 });
  return v;
}

function corteRapida(b, z, letra, lugar, muro) {
  if (!(z > 0)) return corteRectangular(b, letra, lugar, muro);
  const g = geometriaCorte('trapezoidal', { b, z }, muro.tirante, muro.altura);
  const corte = corteCanal(g, letra, lugar, muro, false, { nombreTirante: 'd' });
  corte.texto([0, muro.altura], `Talud ${num(z)}H:1V`, { dy: 4, capa: COTA });
  return corte;
}

function anchoSuperiorRapida(planta, x, ancho) {
  planta.cota([x, -ancho / 2], [x, ancho / 2], `Ancho superior = ${metros(ancho, 3)}`,
    { rotuloY: 18, rotuloX: -12 });
}

function rapidaVillon(r) {
  const { b, z, Q, cotaCanalAbajo } = r.entrada;
  const { colchon, transiciones } = r;
  const { segmentos, inicioColchon, finColchon, longitud, muroColchon } = geometriaRapidaVillon(r);
  const tramos = Object.fromEntries(segmentos);
  const rapida = tramos['solera-rapida'];
  const inicio = rapida[0];
  const pie = rapida.at(-1);
  const enRapida = rapida[Math.floor(rapida.length / 2)];
  const llegada = tramos['canal-llegada'][0];
  const salida = tramos['canal-salida'].at(-1);
  const centroColchon = (inicioColchon + finColchon) / 2;
  const longitudExtremos = salida.x - llegada.x - pie.x;
  const factorRapida = Math.min(1, longitudExtremos / pie.x);
  // En la planta esquemática se exagera el ancho para distinguir ambos bordes.
  const exageracionAncho = factorRapida < 1 ? 2.5 : 1;
  const xPlanta = (x) =>
    (x <= 0 ? x : Math.min(x, pie.x) * factorRapida + Math.max(0, x - pie.x)) / exageracionAncho;
  const estacionesPlanta = segmentos.flatMap(([parte, estaciones]) =>
    estaciones.map((estacion) => ({
      ...estacion, x: xPlanta(estacion.x),
      ...(z > 0 && parte === 'solera-rapida' && { T: b + 2 * z * estacion.d }),
    })));
  const planta = plantaTransicion('PLANTA', estacionesPlanta,
    xPlanta(salida.x) - xPlanta(llegada.x), 'expansion', { anotar: false });
  if (z > 0) {
    for (const lado of [-1, 1]) {
      planta.linea(OBRA, rapida.map(({ x, muro }) => [xPlanta(x), lado * (b / 2 + z * muro)]));
    }
    const estacion = rapida[Math.floor(rapida.length / 4)];
    anchoSuperiorRapida(planta, xPlanta(estacion.x), b + 2 * z * estacion.muro);
  }
  if (factorRapida < 1) {
    planta.sinEscala = true;
    planta.factorPapel = 25;
    planta.metrosPorUnidad = 1;
    planta.titulo = 'PLANTA · RÁPIDA COMPRIMIDA';
    const centroPlanta = (xPlanta(llegada.x) + xPlanta(salida.x)) / 2;
    planta.texto([centroPlanta, 0], 'Ancho exagerado', { dy: 31 });
  }
  lineaCorte(planta, [xPlanta(llegada.x), 0], [xPlanta(salida.x), 0], 'A');
  for (const [x, letra] of [[pie.x / 2, 'B'], [centroColchon, 'C']]) {
    const bordeCorte = letra === 'B' && z > 0 ? b / 2 + z * enRapida.muro : b / 2;
    lineaCorte(planta, [xPlanta(x), -bordeCorte], [xPlanta(x), bordeCorte], letra);
  }
  const borde = r.canalNormal.Tn / 2;
  for (const [x, texto, dx, dy] of [
    [llegada.x, 'Canal de llegada', 0, 18],
    [pie.x / 2, 'Rápida', 0, z > 0 ? -15 : -12],
    [pie.x + (inicioColchon - pie.x) / 2, 'Trayectoria', z > 0 ? 3 : -5, 12],
    [salida.x, 'Canal de salida', 0, 18],
  ]) {
    planta.texto([xPlanta(x), borde], texto, { dx, dy });
  }
  const xAncho = xPlanta(pie.x * 0.25);
  planta.cota([xAncho, -b / 2], [xAncho, b / 2], `b = ${z > 0 ? `${num(b, 2)} m` : metros(b)}`,
    { rotuloY: 10, rotuloX: z > 0 ? -12 : -2 });
  const { entrada, salida: transicionSalida } = transiciones;
  for (const [desde, hasta, rotulo, dy, rotuloX] of [
    [tramos['transicion-entrada'][0].x, 0, `Entrada ${num(entrada.angulo)}° · L = ${metros(Math.abs(entrada.L))}`, -9],
    [inicioColchon, finColchon, `Colchón · L = ${metros(longitud)}`, -17, -18],
    [finColchon, tramos['transicion-salida'][1].x, `Salida · L = ${metros(Math.abs(transicionSalida.L))}`, -27],
  ]) {
    planta.cota([xPlanta(desde), -b / 2], [xPlanta(hasta), -b / 2], rotulo, { dy, rotuloX, rotuloY: -4 });
  }

  const perfil = vista('PERFIL LONGITUDINAL');
  perfil.rotularEjes = true;
  for (const [parte, estaciones] of segmentos) {
    const fondo = estaciones.map(({ x, z }) => [x, z]);
    const agua = estaciones.map(({ x, z, d }) => [x, z + d]);
    perfil.linea(OBRA, fondo, undefined, parte);
    if (parte === 'salida-colchon') continue;
    perfil.agua([...agua, ...fondo.slice().reverse()]);
    perfil.linea(AGUA, agua);
    perfil.linea(MURO, estaciones.map(({ x, z, muro }) => [x, z + muro]));
  }
  for (const [x, z, nombre, dx, dy] of [
    [inicio.x, inicio.z, 'Inicio', 4, -8],
    [pie.x, pie.z, 'Fin rápida', -33, -7],
    [inicioColchon, colchon.elevColchon, 'Colchón', -34, -15],
    [salida.x, cotaCanalAbajo, 'Canal de salida', 18, 18],
  ]) {
    perfil.texto([x, z], `${nombre} = ${metros(z, 3)}`, { dx, dy });
  }
  const curva = tramos.trayectoria;
  const { x: xCurva, z: zCurva } = curva[Math.floor(curva.length / 2)];
  perfil.texto([xCurva, zCurva], 'Trayectoria', { dx: -12, dy: 8, directriz: true });
  for (const [x, altura, nombre, dx] of [
    [inicioColchon, colchon.y1, 'y₁', 2],
    [finColchon, colchon.y2, 'y₂', 8],
    [finColchon, colchon.h, 'h', 29],
  ]) cotaVertical(perfil, x, colchon.elevColchon, altura, nombre, dx);
  cotaVertical(perfil, enRapida.x, enRapida.z, enRapida.muro, 'H muro rápida', 0, 2, 17, true);
  cotaVertical(perfil, finColchon, colchon.elevColchon, muroColchon, 'H muro colchón', 43, 0, 7, true);
  const cortes = [
    corteRapida(b, z, 'B', 'RÁPIDA', { altura: enRapida.muro, tirante: enRapida.d }),
    corteRectangular(b, 'C', 'COLCHÓN', { altura: muroColchon, tirante: colchon.y2 }, { nombreTirante: 'y₂' }),
  ];
  return {
    titulo: 'RÁPIDA Y COLCHÓN · VILLÓN', planta, longitudinal: perfil, cortes,
    detalle: graficoCurvasColchon(colchon, pie.d),
    filasMuros: filasMuros({ ...r, muros: r.muros.slice(0, 2) }, ETIQUETAS_MURO_OBRA),
    filas: [['Caudal Q', caudal(Q)], ['b sugerido (energía mínima)', metros(r.anchos.bEmin, 3)],
      ['b usado', metros(b, 3)], ['y₁ / y₂', `${metros(colchon.y1, 3)} / ${metros(colchon.y2, 3)}`],
      ['Elevación del colchón', metros(colchon.elevColchon, 3)], ['h', metros(colchon.h, 3)],
      ['L de Sieñchin', metros(colchon.longitudSienchin, 3)], ['L adoptada', metros(longitud, 3)],
      ['Longitud de la trayectoria', metros(colchon.longitudTrayectoria, 3)],
      ['H muro colchón (DERIVADO)', metros(muroColchon, 3)]],
    notas: z > 0 ? ['Villón, cap. 3. Canales extremos y lámina de agua esquemáticos. Cotas en m.']
      : ['Villón, cap. 3. Lámina de agua en transiciones y resalto esquemática.',
      'Longitudes y cotas en m. El tramo de canal representado a cada extremo es esquemático.'],
  };
}

function rapidaLisa(r) {
  if (r.colchon) return rapidaVillon(r);
  const { Q, b, z, n, S0 } = r.entrada;
  const { perfil: filas, poza } = r;
  const salida = filas.at(-1);
  const perfil = vista('PERFIL LONGITUDINAL');
  const solera = ({ x, cota }) => cota === undefined ? -S0 * x : cota - filas[0].cota;
  const puntos = (campo) => filas.map((f) => [f.x, solera(f) + (f[campo] ?? 0)]);
  const fondo = puntos();
  perfil.agua([...puntos('d'), ...[...fondo].reverse()]);
  perfil.linea(OBRA, fondo);
  perfil.linea(AGUA, puntos('d'));
  perfil.linea(AGUA, puntos('da'), [3, 1.5]);
  perfil.linea(AGUA, puntos('muroAire'), [3, 1.5]);
  const [xPie, zPie] = fondo.at(-1);
  pozaEnPerfil(perfil, r, [xPie, zPie]);
  const corona = puntos('muro');
  coronaMuro(perfil, corona, corona[Math.floor(corona.length / 4)], { dy: 4, alineacion: 0 });
  perfil.cota([xPie, zPie], [xPie, zPie + salida.muro], `Muro claro = ${metros(salida.muro)}`,
    { id: 'altura-muro-claro', dx: -6, giro: 90, rotuloX: -2, rotuloY: 0 });
  perfil.anotar = ({ escalaH, escalaV }) => {
    let anterior = -Infinity;
    for (const [i, f] of filas.entries()) {
      if (i % 5 !== 0 && i !== filas.length - 1) continue;
      if ((f.x - anterior) * 1000 / escalaH < 13) continue;
      anterior = f.x;
      const p = [f.x, solera(f)];
      perfil.linea(COTA, [p, [f.x, p[1] - escalaV * 0.0028]]);
      perfil.texto(p, num(f.x, 2), { dx: i === filas.length - 1 ? -7 : 0, dy: -6, h: 2.1 });
    }
  };
  perfil.texto([0, filas[0].muroAire], `S₀ = ${num(S0)} m/m`, { dy: 12, alineacion: 0 });

  const [muroInicio, muroPie, muroPoza] = r.muros;
  const { muro, muroAire, da } = salida;
  const corte = corteRapida(b, z, 'C', 'CORTE AL PIE', muroPie);
  const semianchoAire = b / 2 + (z ?? 0) * da;
  const semianchoMuroAire = b / 2 + (z ?? 0) * muroAire;
  corte.linea(AGUA, [[-semianchoAire, da], [semianchoAire, da]], [3, 1.5]);
  corte.linea(OBRA, [[-semianchoMuroAire, muroAire], [semianchoMuroAire, muroAire]], [2, 1]);
  corte.texto([0, muroAire], `Muro con aire = ${metros(muroAire)}`, { dy: 5, h: 2 });
  const cortes = [corteRapida(b, z, 'B', 'INICIO', muroInicio), corte];
  for (const v of cortes) v.desplazamientoX = -5;
  const fin = xPie + (poza?.LB ?? 0);
  perfil.linea(TEXTO, puntos('E'), [5, 2], 'energia');
  perfil.texto(puntos('E')[Math.floor(filas.length / 2)], 'Línea de energía', { dy: 5 });
  perfil.cota([0, zPie], [xPie, zPie], `L = ${metros(xPie)}`, { dy: -7, auxiliares: false });
  const perfiles = poza?.tipo === 'USBR III' ? perfilesPozaIII(poza) : null;
  const marcas = [[0, 'B', 0], [xPie, 'C', xPie]];
  if (poza) {
    const x = xPie + (perfiles ? perfiles.amortiguador[0][0] : poza.LB * 0.85);
    marcas.push([x, 'D', x]);
    const cortePoza = corteRectangular(b, 'D', 'POZA', muroPoza);
    if (perfiles) {
      const fila = poza.amortiguadores;
      for (const y of posicionesBloquesPoza(fila, b)) {
        cortePoza.linea(OBRA, [[y, 0], [y, fila.altura], [y + fila.ancho, fila.altura], [y + fila.ancho, 0]]);
      }
    }
    cortes.push(cortePoza);
  }
  const planta = z > 0 ? plantaCanal([
    ...filas.map(({ x, muro }) => ({ x, b, corona: b + 2 * z * muro })),
    ...(poza ? [{ x: xPie, b, corona: b }, { x: fin, b, corona: b }] : []),
  ], marcas, ESPESOR_ESQUEMATICO, { decimales: 2 }) : plantaRectangular(b, 0, fin, marcas);
  if (z > 0) {
    const estacion = filas[Math.floor(filas.length / 4)];
    anchoSuperiorRapida(planta, estacion.x, b + 2 * z * estacion.muro);
  }
  if (perfiles) {
    const piezaEnPlanta = (perfil, y0, y1) => {
      const inicio = xPie + perfil[0][0];
      const final = xPie + perfil.at(-1)[0];
      planta.linea(OBRA, [[inicio, y0], [inicio, y1], [final, y1], [final, y0], [inicio, y0]]);
    };
    piezaEnPlanta(perfiles.umbral, -b / 2, b / 2);
    for (const [fila, perfil] of [[poza.bloques, perfiles.entrada], [poza.amortiguadores, perfiles.amortiguador]]) {
      for (const y of posicionesBloquesPoza(fila, b)) piezaEnPlanta(perfil, y, y + fila.ancho);
    }
  } else if (poza) {
    const e = poza.LB / 15;
    if (poza.umbral) planta.linea(OBRA, [[fin - e, -b / 2], [fin - e, b / 2],
      [fin, b / 2], [fin, -b / 2], [fin - e, -b / 2]]);
    for (const [pieza, retiro] of [[poza.bloques, poza.bloques?.retiroPared], [poza.dentellones, poza.dentellones?.posicion]]) {
      if (!pieza) continue;
      const x = xPie + (retiro ?? 0);
      for (const lado of [-1, 0, 1]) {
        const y = lado * b / 3;
        planta.linea(OBRA, [[x, y - b / 12], [x + e, y - b / 12],
          [x + e, y + b / 12], [x, y + b / 12], [x, y - b / 12]]);
      }
    }
  }
  let detalle;
  if (perfiles) {
    detalle = vista('DADOS Y UMBRAL');
    const piezas = [[perfiles.entrada, poza.bloques, 'Entrada'],
      [perfiles.amortiguador, poza.amortiguadores, 'Dado'], [perfiles.umbral, poza.umbral, 'Umbral']];
    const separacion = Math.max(.8, ...piezas.slice(0, 2).map(([forma]) => limites([{ puntos: forma }]).w + .3));
    for (const [i, [forma, pieza, nombre]] of piezas.entries()) {
      // Detalles independientes, sin representar la separación longitudinal de la poza.
      const x = i * separacion;
      const local = forma.map(([u, y]) => [u - forma[0][0] + x, y]);
      detalle.linea(OBRA, [...local, local[0]]);
      detalle.texto([x, pieza.altura], nombre, { dy: 5 });
      cotaVertical(detalle, x, 0, pieza.altura, 'h', -4);
      if (pieza.ancho) detalle.texto([x, 0], `b = ${metros(pieza.ancho)}`, { dy: -6 });
    }
  }
  return {
    titulo: 'RÁPIDA Y POZA DISIPADORA', detalle, planta, longitudinal: perfil, cortes,
    filas: [['Caudal Q', caudal(Q)], ['Ancho b', metros(b)], ['n / S₀', `${num(n, 5)} / ${num(S0)} m/m`], ['Tirante crítico yc', metros(r.yc)],
      ['Tirantes y₁ / y₂', `${metros(r.y1)} / ${metros(r.y2)}`], ['Froude F₁', num(r.F1)],
      ['Poza recomendada', r.pozaRecomendada ?? '—'], ['Poza adoptada / LB', `${poza?.tipo ?? '—'} / ${metros(poza?.LB)}`],
      ['Tirante requerido', metros(poza?.tiranteRequerido)], ['Profundización ΔZ', metros(r.deltaZ)],
      ['Muro al pie claro / aireado', `${metros(muro)} / ${metros(muroAire)}`]],
    notas: ['Paso estándar según Rocha y planilla Carabuco. Aireación según Douma. Muros según USBR y Carabuco.',
      perfiles ? 'Poza USBR III según EM-25. Longitud leída de figura; verificar.'
        : 'Poza según French. Progresivas en m. Línea de agua discontinua: da en rápida y tirante requerido en poza.',
      perfiles ? 'Progresivas en m. Línea de agua discontinua: da en rápida y tirante requerido en poza.'
        : 'Espesores longitudinales de los elementos de la poza esquemáticos.'],
  };
}

function rapidaEscalonada(r) {
  const { b, h, l, alturaTotal } = r.entrada;
  const { LI, theta, do: claro, y90 } = r;
  // El detalle representa el tramo inicial cuando el perfil completo haría
  // ilegibles los escalones. Las progresivas conservan el origen de la rápida.
  const maxEscalones = 6;
  const altura = Math.min(alturaTotal ?? 3 * h, maxEscalones * h);
  const cantidad = Math.min(maxEscalones, Math.ceil(altura / h));
  const recortado = alturaTotal > altura;
  const perfil = vista('PERFIL DE LOS ESCALONES');
  const largo = altura * l / h;
  const salida = largo + l / 5;
  const escalones = [[0, altura]];
  for (let i = 0; i < cantidad; i++) {
    const x = i * l;
    const z = Math.max(0, altura - (i + 1) * h);
    escalones.push([x, z], [Math.min(x + l, largo), z]);
  }
  perfil.linea(OBRA, recortado ? escalones : [...escalones, [salida, 0]], undefined, 'escalones');
  const pseudo = (x) => altura * (1 - x / largo);
  perfil.linea(COTA, [[0, altura], [largo, 0]], [3, 1.5], 'pseudo-solera');
  const xPseudo = Math.floor(cantidad / 2) * l;
  perfil.texto([xPseudo, pseudo(xPseudo)], 'Pseudo-solera', { dx: -5, dy: -10, directriz: true, alineacion: 2 });
  const inicioAire = LI * Math.cos(theta);
  const enVista = inicioAire <= largo;
  const normal = (x, tirante) => [x + tirante * Math.sin(theta), pseudo(x) + tirante * Math.cos(theta)];
  const previa = enVista && inicioAire < largo ? [normal(inicioAire, r.di)] : [];
  const seccionClara = largo * 0.78;
  const superficie = (tirante) => [[0, altura + r.yc], ...previa,
    ...(inicioAire < seccionClara || !enVista ? [normal(seccionClara, tirante)] : []),
    normal(largo, tirante)];
  perfil.linea(AGUA, superficie(claro));
  perfil.linea(AGUA, superficie(y90), [2, 1]);
  if (enVista) {
    const marca = [inicioAire, pseudo(inicioAire)];
    const guia = normal(inicioAire, Math.max(r.di, y90) + h * 0.6);
    flecha(perfil, guia, marca, `LI = ${metros(LI)}`, guia, 9);
  }
  const seccionDo = enVista && inicioAire >= seccionClara ? largo : seccionClara;
  const baseDo = [seccionDo, pseudo(seccionDo)];
  perfil.cota(baseDo, normal(seccionDo, claro), `do = ${metros(claro)}`,
    { id: 'tirante-claro', rotuloX: 8, rotuloY: 7 });
  perfil.cota([largo, 0], normal(largo, y90), `y90 = ${metros(y90)}`,
    { id: 'tirante-aireado', rotuloX: 20, rotuloY: 13 });
  if (recortado) quiebre(perfil, [largo, 0], h / 2, l / 8);
  if (altura >= h) {
    cotaVertical(perfil, 0, altura - h, h, 'h', -6);
    perfil.cota(escalones[1], escalones[2], `l = ${metros(l)}`, { dy: -9, rotuloY: -8 });
  }
  const [muro] = r.muros;
  const xCorte = largo - Math.min(l / 2, largo / 2);
  const planta = plantaRectangular(b, 0, largo, [[xCorte, 'B', xCorte]]);
  for (let i = 1; i < cantidad; i++) planta.linea(OBRA, [[i * l, -b / 2], [i * l, b / 2]]);
  if (recortado) quiebre(planta, [largo, 0], b / 2, l / 8);
  const corte = corteRectangular(b, 'B', 'SECCIÓN TÍPICA', muro);
  corte.texto([0, y90], `y90 = ${metros(y90)}`, { dy: -5, h: 2.2 });
  coronaMuro(perfil, [[0, altura + muro.altura], [largo, muro.altura]], [largo / 2, altura / 2 + muro.altura],
    { dx: 1, alineacion: 0 });
  return {
    titulo: 'RÁPIDA ESCALONADA', planta, longitudinal: perfil, cortes: [corte],
    filas: [['Caudal unitario q', `${num(r.q)} m³/s/m`], ['Tirante crítico yc', metros(r.yc)],
      ['Umbral dc_onset', metros(r.dc_onset)], ['Régimen', r.regimen], ['F*', num(r.Fstar)],
      ['Inicio de aireación LI', metros(LI)], ['Tirante di', metros(r.di)], ['Tirante claro do', metros(claro)],
      ['Tirante aireado y90', metros(y90)], ['Muro de cálculo', metros(r.muro)], ['Escalón h × l', `${metros(h)} × ${metros(l)}`]],
    notas: ['Chanson (1994), planilla del Anexo 3. Verificar con Chanson (2001).',
      ...(!alturaTotal ? ['Altura total sin datos. Se muestran tres escalones a escala.'] : []),
      ...(!enVista ? [`LI = ${metros(LI)} · fuera del tramo dibujado.`] : []),
      ...(recortado ? ['A–A muestra los primeros seis escalones. El quiebre en planta indica la continuación.'] : [])],
  };
}

function plantaCaidaVillon(r, { segmentos, control, fin, inicioUmbral, dados }) {
  const { entrada: { b }, transiciones, obstaculos, Ld, Lj, Lt } = r;
  const estaciones = segmentos.flatMap(([, tramo]) => tramo);
  const inicio = estaciones[0].x;
  const salida = estaciones.at(-1).x;
  const planta = plantaTransicion('PLANTA', estaciones, salida - inicio, 'expansion', { anotar: false });
  planta.desplazamientoY = 5;
  const corteC = dados ? obstaculos.Lob + dados.ancho / 2 : Ld + 0.85 * Lj;
  lineaCorte(planta, [inicio, 0], [salida, 0], 'A');
  for (const [x, letra] of [[control / 2, 'B'], [corteC, 'C']]) {
    lineaCorte(planta, [x, -b / 2], [x, b / 2], letra);
  }
  for (const x of [0, fin]) planta.linea(OBRA, [[x, -b / 2], [x, b / 2]]);
  planta.cota([control, -b / 2], [control, b / 2], `b = ${metros(b, 3)}`,
    { dx: 4, giro: 90, rotuloY: 0, rotuloX: 3 });
  for (const [a, bFin, nombre] of [[0, Ld, 'Ld'], [Ld, Lt, 'Lj']]) {
    planta.cota([a, -b / 2], [bFin, -b / 2], `${nombre} = ${metros(bFin - a)}`,
      { dy: -7, rotuloY: -4 });
  }
  if (transiciones) {
    const tramos = Object.fromEntries(segmentos);
    planta.texto([inicio, r.canalNormal.Tn / 2], 'Canal de llegada', { dy: 13 });
    for (const [desde, hasta, nombre, dy] of [
      [tramos['transicion-entrada'][0].x, control, `Transición de entrada ${num(transiciones.entrada.angulo)}°`, -16],
      [fin, tramos['transicion-salida'][1].x, 'Transición de salida', -22],
    ]) {
      const texto = `${nombre} · ${metros(hasta - desde)}`;
      if (hasta > desde) planta.cota([desde, -b / 2], [hasta, -b / 2], texto, { dy, rotuloY: -4 });
      else planta.texto([desde, -b / 2], texto, { dy: dy - 4, capa: COTA });
    }
  }
  if (dados) {
    const { Lob, ancho, espaciamiento } = obstaculos;
    for (const y of posicionesBloquesPoza(dados, b)) {
      planta.linea(OBRA, [[Lob, y], [Lob + ancho, y], [Lob + ancho, y + ancho],
        [Lob, y + ancho], [Lob, y]], undefined, 'bloques-poza');
    }
    planta.linea(OBRA, [[inicioUmbral, -b / 2], [inicioUmbral, b / 2]], undefined, 'umbral-poza');
    planta.texto([Lob, b / 2], `Obstáculos · ancho ${metros(ancho, 3)} · separación ${metros(espaciamiento, 3)}`,
      { dy: 17 });
    planta.texto([inicioUmbral, b / 2], 'Umbral final', { dy: 10, dx: 9 });
  }
  return planta;
}

function rapidaCaida(r) {
  const { Q, b, dz } = r.entrada;
  const { y1, y2, yp, Ld, Lj, Lt = Ld + Lj, obstaculos, transiciones } = r;
  const geometria = (transiciones || obstaculos) && geometriaCaidaVillon(r);
  const fin = geometria ? geometria.fin : Lt;
  const escalonFinal = geometria ? geometria.alturaUmbral : r.escalonFinal;
  const desdeUmbral = geometria ? geometria.inicioUmbral : fin;
  const despues = geometria ? geometria.segmentos.at(-1)[1].at(-1).x : fin + Ld / 3;
  const antes = geometria ? geometria.segmentos[0][1][0].x : -Ld / 3;
  const perfil = vista('PERFIL DE LA CAÍDA');
  const fondo = -dz / 12; // Espesor gráfico esquemático de la solera.
  perfil.linea(OBRA, [[antes, dz], [0, dz], [0, 0], [desdeUmbral, 0], [desdeUmbral, escalonFinal], [despues, escalonFinal]]);
  perfil.linea(OBRA, [[0, 0], [0, fondo], [despues, fondo], [despues, escalonFinal]],
    undefined, 'solera-colchon');
  const segmentos = 12;
  const chorro = Array.from({ length: segmentos + 1 }, (_, i) => {
    const t = i / segmentos;
    return [t * Ld, (dz + r.yc) * (1 - t ** 2) + y1 * t ** 2];
  });
  const resalto = [0.15, 0.32, 0.5, 0.7, 1].map((t) =>
    [Ld + t * Lj, y1 + (y2 - y1) * t ** 2 * (3 - 2 * t)]);
  const aguaLlegada = geometria ? geometria.segmentos.filter(([, tramo]) => tramo[1].x <= 0)
    .flatMap(([, tramo]) => tramo.map(({ x, z, d }) => [x, z + d])) : [[antes, dz + r.yc]];
  const aguaSalida = geometria ? geometria.segmentos.filter(([, tramo]) => tramo[0].x >= fin)
    .flatMap(([, tramo]) => tramo.map(({ x, z, d }) => [x, z + d])) : [[despues, y2]];
  const superficie = [...aguaLlegada, ...chorro, ...resalto, ...aguaSalida];
  const intrados = chorro.map(([x, y], i) => [x, y - r.yc * (1 - i / segmentos) - y1 * i / segmentos]);
  perfil.agua([...aguaLlegada, ...chorro, ...intrados.slice().reverse(), [antes, dz]]);
  if (geometria && yp > 0 && yp < dz) {
    const cruce = intrados.findIndex(([, y]) => y <= yp);
    const pie = intrados.slice(Math.max(0, cruce));
    const [x, y] = pie[0];
    const previo = intrados[cruce - 1];
    const ancho = previo ? x + (previo[0] - x) * (yp - y) / (previo[1] - y) : x;
    perfil.agua([[0, yp], [ancho, yp], ...pie, [0, 0]]);
    perfil.linea(AGUA, [[0, yp], [ancho, yp]]);
  }
  perfil.agua([[Ld, y1], ...resalto, ...aguaSalida, [despues, escalonFinal],
    [desdeUmbral, escalonFinal], [desdeUmbral, 0], [Ld, 0]]);
  perfil.linea(AGUA, superficie, undefined, 'chorro-resalto');
  perfil.texto(chorro[6], geometria ? 'Lámina vertiente' : 'Chorro esquemático', geometria ? { dx: 22, dy: 15 } : { dx: 13, dy: 9 });
  perfil.linea(COTA, [[antes, 0], [0, 0]], [1, 2]);
  cotaVertical(perfil, antes, 0, dz, 'Δz', -6);
  if (yp != null) perfil.cota([0, 0], [0, yp], `yp = ${metros(yp)}`,
    geometria ? { dx: -5, rotuloX: -8, rotuloY: 2.5 } : { dx: 2, rotuloX: 9, rotuloY: 2.5 });
  perfil.cota([Ld, 0], [Ld, y1], `y₁ = ${metros(y1)}`, { dx: -7, rotuloX: -4, rotuloY: 2 });
  if (!geometria) cotaVertical(perfil, despues, 0, y2, 'y₂', 20, 0, 4);
  if (!geometria) perfil.cota([despues, 0], [despues, escalonFinal], `Escalón = ${metros(escalonFinal)}`,
    { dx: 7, rotuloX: 0, rotuloY: -8 });
  perfil.linea(COTA, [[fin, 0], [despues, 0]], [1, 2], 'referencia-escalon');
  const separacion = geometria ? 5 : 9;
  perfil.cota([0, 0], [Ld, 0], `Ld = ${metros(Ld)}`, { dy: -separacion, rotuloY: geometria ? -3.5 : 2 });
  perfil.cota([Ld, 0], [Lt, 0], `Lj = ${metros(Lj)}`, { dy: -separacion, rotuloY: geometria ? -3.5 : 2 });
  perfil.cota([0, 0], [Lt, 0], `Lt = ${metros(Lt)}`, { dy: -separacion - 8, rotuloY: geometria ? -4 : 2 });
  const [muroLlegada, muroPoza] = r.muros;
  const coronaLlegada = dz + muroLlegada.altura;
  perfil.linea(OBRA, [[0, dz], [0, coronaLlegada]]);
  perfil.linea(OBRA, [[fin, escalonFinal], [fin, muroPoza.altura]]);
  if (geometria) {
    perfil.linea(MURO, geometria.segmentos.filter(([, tramo]) => tramo[1].x <= 0)
      .flatMap(([, tramo]) => tramo.map(({ x, z, muro }) => [x, z + muro])));
  } else {
    coronaMuro(perfil, [[antes, coronaLlegada], [0, coronaLlegada]], [0, coronaLlegada], { alineacion: 2 });
  }
  coronaMuro(perfil, [[0, muroPoza.altura], [fin, muroPoza.altura]], [fin, muroPoza.altura],
    { alineacion: 2, dx: obstaculos ? 16 : 0 });
  if (geometria) {
    const planta = plantaCaidaVillon(r, geometria);
    const cortes = [
      corteRectangular(b, 'B', 'SECCIÓN DE CONTROL', muroLlegada, { nombreTirante: 'yc' }),
      corteRectangular(b, 'C', 'POZA', muroPoza, { nombreTirante: 'y₂' }),
    ];
    perfil.desplazamientoY = obstaculos ? 14 : 7;
    perfil.texto([0.27 * Ld, (dz + yp) / 2], 'Cámara de aire', { dy: 5 });
    perfil.anotar = ({ escalaH }) => {
      const margenSalida = (despues - fin) * 1000 / escalaH;
      cotaVertical(perfil, fin, 0, y2, 'y₂', margenSalida + 12, 0, 5);
      cotaMuro(perfil, fin, 0, muroPoza.altura, margenSalida + 29);
    };
    const filas = [['Caudal Q', caudal(Q)], ['Ancho b', metros(b, 3)], ['Caída Δz', metros(dz)],
      ['Parámetro D', num(r.D, 4)], ['Ld', metros(Ld, 3)], ['y₁ / y₂', `${metros(y1, 3)} / ${metros(y2, 3)}`],
      ['yp', metros(yp, 3)], ['Lt', metros(Lt, 3)]];
    if (transiciones) filas.push(['Transiciones entrada / salida',
      `${metros(Math.abs(transiciones.entrada.L), 3)} / ${metros(Math.abs(transiciones.salida.L), 3)}`]);
    if (obstaculos) {
      const { Lob, ancho, altura, espaciamiento, Lmin, umbralFinal, y2min } = obstaculos;
      const posiciones = posicionesBloquesPoza(geometria.dados, b);
      if (posiciones.length) {
        perfil.linea(OBRA, [[Lob, 0], [Lob, altura], [Lob + ancho, altura], [Lob + ancho, 0], [Lob, 0]],
          undefined, 'bloques-poza');
        cotaVertical(perfil, Lob, 0, altura, 'Dado', 6);
      }
      for (const y of posiciones) {
        cortes[1].linea(OBRA, [[y, 0], [y, altura], [y + ancho, altura], [y + ancho, 0]],
          undefined, 'bloques-poza');
      }
      perfil.cota([despues, 0], [despues, umbralFinal], `Umbral final = ${metros(umbralFinal, 3)}`,
        { dx: 5, rotuloX: -20, rotuloY: -9 });
      perfil.cota([0, 0], [Lob, 0], `Lob = ${metros(Lob, 3)}`, { dy: -20, rotuloY: -4 });
      perfil.cota([0, 0], [Lmin, 0], `L mínima = Ld + 2.55·yc = ${metros(Lmin, 3)}`,
        { dy: -26, rotuloY: -3 });
      filas.push(['Lob / L mínima', `${metros(Lob, 3)} / ${metros(Lmin, 3)}`],
        ['Dado (ancho × altura)', `${num(ancho, 3)} × ${metros(altura, 3)}`],
        ['Separación / umbral final', `${metros(espaciamiento, 3)} / ${metros(umbralFinal, 3)}`],
        ['Tirante mínimo aguas abajo', metros(y2min, 3)]);
    }
    return {
      titulo: 'CAÍDA VERTICAL', planta, longitudinal: perfil, cortes, filas,
      filasMuros: filasMuros({ ...r, muros: [{ ...muroPoza, estado: 'DERIVADO' }] }, ETIQUETAS_MURO_OBRA),
      notas: ['Villón, cap. 4. Lámina vertiente y resalto esquemáticos.',
        'Tramos de canal, longitud del control y espesor del umbral representados esquemáticamente.'],
    };
  }
  const xPoza = Ld + Lj * 0.85;
  const planta = plantaRectangular(b, antes, despues, [[antes / 2, 'B', -antes / 2], [xPoza, 'C', xPoza - antes]]);
  for (const x of [0, fin]) planta.linea(OBRA, [[x, -b / 2], [x, b / 2]]);
  return {
    titulo: 'CAÍDA VERTICAL', planta, longitudinal: perfil,
    cortes: [corteRectangular(b, 'B', 'LLEGADA', muroLlegada), corteRectangular(b, 'C', 'POZA', muroPoza)],
    filas: [['Caudal Q', caudal(Q)], ['Ancho b', metros(b)], ['Caída Δz', metros(dz)],
      ['Caudal unitario q', `${num(r.q)} m³/s/m`], ['Tirante crítico yc', metros(r.yc)], ['Parámetro D', num(r.D)],
      ['Tirante y₁', metros(y1)], ['Tirante y₂', metros(y2)], ['Longitud Ld', metros(Ld)],
      ['Longitud Lj', metros(Lj)], ['Escalón final', metros(escalonFinal)]],
    notas: [`Rand (1955), en Villón, cap. 4, pp. 69–70. Longitud del resalto según ${r.criterioResalto === 'sienchin' ? 'Sieñchin' : 'Rocha'}.`,
      'Chorro, superficie del resalto y espesor de la solera esquemáticos.'],
  };
}

const TOMAS = { lateral: tomaLateral, tirolesa: tomaTirolesa, galeria: tomaGaleria };
const RAPIDAS = { rapida: rapidaLisa, escalonada: rapidaEscalonada, caida: rapidaCaida };

function datosObra(r, meta, modelos, lamina) {
  if (!r?.ok || !Object.hasOwn(modelos, r.tipo)) throw new RangeError('Se requiere una obra calculada.');
  const obra = modelos[r.tipo](r);
  const notas = [...obra.notas];
  if (r.tipo === 'caida' && r.transiciones && meta.notaCanal) notas.push(meta.notaCanal);
  notas.push(...r.avisos);
  if (r.tipo === 'galeria') return datosLamina({ ...obra, lamina, notas }, meta);
  const { planta, longitudinal, cortes, detalle } = obra;
  const escena = lamina === 'TO-01' ? vista3dToma : vista3dRapida;
  return datosLamina(laminaCompleta(r, { ...obra, lamina, notas }, escena, planta, longitudinal, cortes,
    r.tipo !== 'galeria' && r.tipo !== 'tirolesa' && !(r.tipo === 'caida' && (r.transiciones || r.obstaculos))
      ? NOTA_ESPESOR : undefined, detalle), meta);
}

function plantaTransicion(titulo, estaciones, L, tipo, { anotar = true } = {}) {
  const v = vista(titulo);
  const ancho = Math.max(...estaciones.map(({ T, b }) => Math.max(T, b))) / 2;
  const [f, c] = [estaciones[0], estaciones.at(-1)];
  const medio = estaciones.find(({ x }) => x === L / 2);
  for (const lado of [-1, 1]) {
    v.linea(OBRA, estaciones.map(({ x, b }) => [x, lado * b / 2]));
    v.linea(AGUA, estaciones.map(({ x, T }) => [x, lado * T / 2]), [2, 1], undefined, 'DASHED');
  }
  if (!anotar) return v;
  lineaCorte(v, [0, 0], [L, 0], 'A');
  v.anotar = ({ escalaH }) => {
    const mm = escalaH / 1000;
    for (const [x, semiancho, letra] of [
      [0, Math.max(f.T, f.b) / 2, 'B'],
      [L / 2, medio ? Math.max(medio.T, medio.b) / 2 : (f.T + c.T) / 4, 'C'],
      [L, Math.max(c.T, c.b) / 2, 'D'],
    ]) {
      lineaCorte(v, [x, -semiancho], [x, semiancho + 2 * mm], letra);
    }
    v.cota([0, -ancho], [L, -ancho], `L = ${metros(L)}`, { dy: -4, rotuloY: -4 });
    v.cota([0, -f.b / 2], [0, f.b / 2], `b = ${metros(f.b)}`, { dx: -4, giro: 90, rotuloX: -2, rotuloY: 0 });
    v.texto([L / 2, ancho], tipo === 'expansion' ? 'Flujo →' : '← Flujo', { dy: 10 });
  };
  return v;
}

function datosTransicion(r, meta, vistaPrevia = false) {
  if (!r?.ok) throw new RangeError('Se requiere una transición calculada.');
  const { tipo, entrada, alabeada, secciones, corteMedio, recta, Tf, Tc, Q, K } = r;
  const estaciones = tipo === 'expansion' ? secciones : secciones.slice().reverse();
  const f = estaciones[0];
  const c = estaciones.at(-1);
  const planta = plantaTransicion('PLANTA · ALABEADA', [...estaciones.filter(({ x }) => x < corteMedio.x), corteMedio,
    ...estaciones.filter(({ x }) => x > corteMedio.x)], alabeada.L, tipo);
  if (vistaPrevia === true) return planta;
  const plantaRecta = plantaTransicion('PLANTA · RECTA', [
    { x: 0, b: entrada.bf, T: Tf }, { x: recta.L, b: entrada.bc, T: Tc },
  ], recta.L, tipo);
  const perfil = vista('PERFIL LONGITUDINAL');
  perfil.linea(OBRA, estaciones.map(({ x, dh_i }) => [x, -dh_i]));
  perfil.linea(AGUA, estaciones.map(({ x, dh_i, y }) => [x, y - dh_i]));
  coronaMuro(perfil, estaciones.map(({ x, dh_i, altura }) => [x, altura - dh_i]),
    [alabeada.L / 2, corteMedio.altura - corteMedio.dh_i]);
  perfil.texto([corteMedio.x, -corteMedio.dh_i], 'Fondo', { dy: -5 });
  perfil.texto([corteMedio.x, corteMedio.y - corteMedio.dh_i], 'Lámina de agua', { dy: 2, capa: AGUA });
  perfil.anotar = () => {
    if (entrada.dh !== 0) {
      perfil.linea(COTA, [[0, 0], [alabeada.L, 0]], [2, 1], undefined, 'DASHED');
      cotaVertical(perfil, alabeada.L, Math.min(0, -entrada.dh), Math.abs(entrada.dh), 'Δh', 8, 0, 4);
    } else {
      perfil.texto([alabeada.L, 0], 'Δh = 0 m', { dx: 10, dy: -5 });
    }
  };
  const cortes = [
    [f, 'B', 'RECTANGULAR'],
    [corteMedio, 'C', 'L/2'],
    [c, 'D', 'TRAPEZOIDAL'],
  ].map(([s, letra, lugar]) => corteCanal(geometriaCorte('trapezoidal', { b: s.b, z: s.Z }, s.y, s.altura), letra, lugar, s));
  const datos = {
    titulo: 'TRANSICIÓN ENTRE CANALES', lamina: 'TR-01',
    filas: [
      ['Sentido del flujo', tipo === 'expansion' ? 'Expansión' : 'Contracción'],
      ['Caudal Q', caudal(Q)], ['Coeficiente K', num(K)], ['Desnivel f a c', metros(entrada.dh)],
      ['L recta (22.5°)', metros(recta.L)], ['L recta (12.5°)', metros(recta.LHinds)],
      ['L alabeada', metros(alabeada.L)], ['Tramos N', String(alabeada.N)],
      ['Tirante rectangular', metros(r.yf)], ['Tirante trapezoidal', metros(r.yc)],
    ],
    notas: [
      'Villón, cap. 1, pp. 16–27: longitud, geometría, energía y bordo libre.',
      'Hinds y Comisión Nacional de Irrigación, citados por Villón, p. 16.',
      'En planta: línea continua = solera, línea discontinua = espejo de agua.',
    ],
  };
  if (vistaPrevia === 'perfil') return perfil;
  const lamina = laminaCompleta(r, datos, vista3dTransicion, planta, perfil, cortes, undefined, plantaRecta);
  return datosLamina({ ...lamina, subtitulo: 'Escalas por vista' }, meta);
}

function laminaTransicionHtml(r, meta = {}) { return laminaEscalasIndicadas(datosTransicion(r, meta)); }
function dxfTransicion(r, meta = {}) { return dxfEscalasIndicadas(datosTransicion(r, meta)); }

function plantaDesarenador(r) {
  const { b, T2, Lt, L, LT, l, vertedero } = r;
  const inicio = -Math.max(b, T2);
  const fin = LT + b;
  const planta = vista('PLANTA');
  for (const signo of [-1, 1]) {
    const llegada = signo * T2 / 2;
    const pared = signo * b / 2;
    planta.linea(OBRA, [[inicio, llegada], [0, llegada], [Lt, pared], [LT, pared]]);
    planta.linea(OBRA, [[LT, signo * l / 2], [fin, signo * l / 2]]);
    if (signo < 0) planta.linea(OBRA, [[LT, pared], [fin, pared]]);
  }
  planta.linea(OBRA, [[LT, -b / 2], [LT, b / 2]]);
  planta.linea(OBRA, [[LT, -l / 2], [LT, l / 2]], [1, 1], 'compuerta-lavado');
  const arco = arcoDesarenador(r);
  planta.linea(OBRA, arco, undefined, 'vertedero-curvo');
  const bypass = Math.max(b, T2) / 2 + b / 2;
  for (const [i, separacion] of [bypass, bypass + b / 2].entries()) {
    planta.linea(OBRA, [[inicio, T2 / 2], [0, separacion], [LT, separacion], [fin, b / 2 + i * l]],
      [3, 2], 'canal-directo', 'DASHED');
  }
  const mitad = Lt + L / 2;
  planta.texto([mitad, bypass + b / 2], 'canal directo (opcional con 2 cámaras)', { dy: 4 });

  planta.texto([inicio / 2, -T2 / 2], 'Canal de llegada', { dx: -4, dy: -10, directriz: true });
  if (Lt > 0) planta.texto([Lt, -b / 2], 'Transición', { dx: 13, dy: -7, directriz: true });
  planta.texto([fin, l / 2], 'Compuerta y canal de lavado', { dx: 14, dy: 13, directriz: true });
  planta.texto([fin - b / 3, -b / 2], 'Canal de salida', { dx: 3, dy: -9, directriz: true });

  const centroArco = [Lt + L, vertedero.R - b / 2];
  planta.linea(COTA, [arco[0], centroArco, arco.at(-1)], [1, 1], 'radios-vertedero', 'CENTER');
  const angulo = arco.map(([x, y]) => [
    centroArco[0] + (x - centroArco[0]) * 0.32,
    centroArco[1] + (y - centroArco[1]) * 0.32,
  ]);
  planta.linea(COTA, angulo, undefined, 'angulo-vertedero');
  planta.texto(arco[0], `R = ${metros(vertedero.R)} · α = ${num(vertedero.alfa, 2)}°`,
    { dx: -17, dy: -6, directriz: true });

  lineaCorte(planta, [Lt, -b / 2], [Lt, b / 2], 'B');
  lineaCorte(planta, [inicio, 0], [fin, 0], 'A');
  const anchoEstacion = Lt + 0.34 * L;
  planta.cota([anchoEstacion, -b / 2], [anchoEstacion, b / 2], `b = ${metros(b)}`,
    { rotuloX: -10, rotuloY: 2 });
  planta.cota([Lt, -b / 2], [Lt + L, -b / 2], `L = ${metros(L)}`, { dy: -11, rotuloY: -3, id: 'l-camara' });
  planta.texto([mitad, 0], 'Cámara de sedimentación', { dy: 2.5 });
  return planta;
}

function datosDesarenador(r, meta, vistaPrevia = false) {
  if (!r?.ok) throw new RangeError('Se requiere un desarenador calculado.');
  const { b, T2, h, H, BL, alturaMuro, hc, LT, Lt, deltaZ, l, cargaLavado, entrada } = r;
  const antes = -Math.max(b, T2);
  const piso = -H;
  const perfil = vista('LONGITUDINAL');
  const solera = [[antes, -h], [Lt, -h], [LT, piso]];
  perfil.agua([...solera, [LT, 0], [antes, 0]]);
  perfil.linea(OBRA, solera, undefined, 'fondo-con-pendiente');
  perfil.linea(MURO, [[antes, BL], [LT, BL]]);
  perfil.linea(AGUA, [[antes, 0], [LT, 0]]);
  perfil.linea(OBRA, [[LT, piso + l], [LT, BL]]);
  const [xCresta] = arcoDesarenador(r).find(([, y]) => y >= 0);
  perfil.linea(OBRA, [[xCresta, -h - entrada.S * (xCresta - Lt)], [xCresta, piso + hc]], undefined, 'cresta');
  perfil.linea(COTA, [[xCresta, piso + hc], [LT + b, piso + hc]], [2, 1], 'nivel-cresta', 'DASHED');
  perfil.texto([Lt + (LT - Lt) / 2, piso + deltaZ / 2], `S = ${num(100 * entrada.S)} %`, { dy: 3 });
  cotaVertical(perfil, Lt, -h, h, 'h', -12);
  cotaVertical(perfil, LT, piso, H, 'H', 8);
  cotaVertical(perfil, LT, piso, hc, 'hc', 27, 0, 4);
  cotaMuro(perfil, LT, piso, alturaMuro, 52);
  perfil.titulo += ' · frente a la compuerta';
  perfil.cota([0, -h], [LT, -h], `LT = ${metros(LT)}`, { dy: -9, rotuloY: 2 });

  const corte = vista('CORTE B–B · CÁMARA');
  const fondo = fondoDesarenador(r);
  corte.agua([...fondo, [b / 2, 0], [-b / 2, 0]]);
  corte.linea(OBRA, [[-b / 2, BL], ...fondo, [b / 2, BL]]);
  corte.linea(AGUA, [[-b / 2, 0], [b / 2, 0]]);
  corte.linea(COTA, [[0, -h], [b / 2, -h]], [2, 1]);
  cotaVertical(corte, -b / 2, -h, h, 'h', -8);
  cotaVertical(corte, -b / 2, 0, BL, 'BL', -8);
  cotaMuro(corte, b / 2, -h, h + BL, 12);
  corte.titulo += ' · inicio de cámara';
  corte.cota([-b / 2, -h], [b / 2, -h], `b = ${metros(b)}`, { dy: -6, rotuloY: -3 });
  corte.texto([0, BL], `Fondo 1:${entrada.taludFondo} hacia el centro`, { dy: 4 });

  const detalle = vista('DETALLE DE COMPUERTA');
  detalle.linea(OBRA, [[-l / 2, 0], [l / 2, 0], [l / 2, l], [-l / 2, l], [-l / 2, 0]]);
  detalle.linea(AGUA, [[-2 * l, H], [2 * l, H]]);
  detalle.nivelAgua([-l, H]);
  detalle.linea(COTA, [[-l / 2, l / 2], [l / 2, l / 2]], [2, 1], 'eje-compuerta', 'CENTER');
  detalle.cota([-l / 2, 0], [l / 2, 0], `l = ${metros(l)}`, { dy: -5, rotuloY: -3 });
  cotaVertical(detalle, -l / 2, 0, l, 'l', -10);
  detalle.anotar = ({ escalaH }) => {
    const x = 2 * l + escalaH * .007;
    detalle.linea(COTA, [[l / 2, l / 2], [x, l / 2]]);
    detalle.cota([x, l / 2], [x, l / 2 + cargaLavado], `Carga = ${metros(cargaLavado)}`,
      { giro: 90, rotuloX: 4, rotuloY: 0 });
  };

  const planta = plantaDesarenador(r);
  if (vistaPrevia === 'perfil') return perfil;
  const datos = laminaCompleta(r, {
    titulo: 'DESARENADOR DE LAVADO INTERMITENTE', lamina: 'DS-01', subtitulo: 'Escalas por vista',
    filas: [['Caudal Q', caudal(r.Q)], ['L de cámara', metros(r.L)], ['Transición L_t', metros(Lt)],
      ['Longitud total L_T', metros(LT)], ['Arco del vertedero', metros(r.vertedero.Lv)],
      ['Lado de compuerta', metros(l)], ['Caudal de lavado', caudal(r.Qlavado)]],
    notas: ['Villón, cap. 6, pp. 100–118. Canal directo y canales de descarga esquemáticos.',
      'L media = (longitud del arco + proyección) / 2, interpretación F-6.8 (p. 116).', ...r.avisos],
  }, vista3dDesarenador, planta, perfil, [corte], undefined, detalle);
  return datosLamina(datos, meta);
}

function laminaDesarenadorHtml(r, meta = {}) {
  const { html } = laminaA3Html({ ...datosDesarenador(r, meta), escala: 'S/E' });
  return { escala: 'Indicadas', html: html.replace('>S/E</text>', '>Indicadas</text>') };
}

function dxfDesarenador(r, meta = {}) {
  return dxfLaminaComun({ ...datosDesarenador(r, meta), escala: 'S/E' }).dxf
    .replace(/(  1\n)S\/E(\n(?:(?!  0\n)[^\n]*\n)*?  2\nESCALA\n)/, '$1Indicadas$2');
}

function datosPuenteCanal(r, meta, vistaPrevia = false) {
  if (!r?.ok) throw new RangeError('Se requiere un puente canal calculado.');
  const { b, T1, Lt, secciones, muros, BLcanal, entrada: { S, L_conducto, b_canal, Z, cota1 } } = r;
  const [s1, s2, s3, s4] = secciones;
  const [pared, transicion] = muros;
  const inicio = -T1;
  const fin = s4.x + T1;
  const planta = vista('PLANTA');
  for (const lado of [-1, 1]) {
    const canal = lado * T1 / 2;
    const conducto = lado * b / 2;
    planta.linea(OBRA, [[inicio, canal], [0, canal], [s2.x, conducto],
      [s3.x, conducto], [s4.x, canal], [fin, canal]]);
  }
  planta.linea(COTA, [[inicio, 0], [fin, 0]], [4, 1, 1, 1], undefined, 'CENTER');
  planta.anotar = () => {
    for (const { numero, x } of secciones) {
      const ancho = numero === 2 || numero === 3 ? b / 2 : T1 / 2;
      planta.linea(COTA, [[x, -ancho], [x, ancho]], [2, 1], undefined, 'DASHED');
      planta.texto([x, T1 / 2], String(numero), { dy: 6 });
    }
    planta.texto([s2.x + L_conducto / 2, T1 / 2], 'Flujo →', { dy: 6 });
    planta.cota([s2.x, -T1 / 2], [s3.x, -T1 / 2], `L conducto = ${metros(L_conducto)}`, { dy: -6 });
    planta.cota([s2.x + L_conducto / 2, -b / 2], [s2.x + L_conducto / 2, b / 2],
      `b = ${metros(b)}`, { rotuloX: 12, rotuloY: 4 });
  };

  if (vistaPrevia === true) return planta;

  const perfil = vista('PERFIL LONGITUDINAL');
  const fondo = (x) => -S * x;
  const solera = [[inicio, fondo(inicio)], [fin, fondo(fin)]];
  const agua = [[inicio, fondo(inicio) + s1.y], ...secciones.map(({ x, y }) => [x, fondo(x) + y]),
    [fin, fondo(fin) + s4.y]];
  perfil.agua([...solera, ...agua.slice().reverse()]);
  perfil.linea(OBRA, solera);
  perfil.linea(AGUA, agua);
  const medio = (s2.x + s3.x) / 2;
  coronaMuro(perfil, [[inicio, fondo(inicio) + transicion.altura], [s1.x, transicion.altura],
    [s2.x, fondo(s2.x) + transicion.altura], [s2.x, fondo(s2.x) + pared.altura],
    [s3.x, fondo(s3.x) + pared.altura], [s3.x, fondo(s3.x) + transicion.altura],
    [s4.x, fondo(s4.x) + transicion.altura], [fin, fondo(fin) + s4.y + BLcanal]],
  [medio, fondo(medio) + pared.altura], { id: 'corona-de-muro' });
  const pilas = pilasPuenteCanal(r);
  for (const pila of pilas) perfil.linea(OBRA, [...pila.map(([x, z]) => [x, z - cota1]),
    [pila[0][0], pila[0][1] - cota1]], undefined, 'pila-esquematica');
  const base = pilas[0][0][1] - cota1;
  perfil.linea(FONDO, [[inicio, fondo(inicio)], [s2.x, fondo(s2.x)], [pilas[0][0][0], base],
    [pilas[1][3][0], base], [s3.x, fondo(s3.x)], [fin, fondo(fin)]]);
  perfil.anotar = () => {
    perfil.texto([medio, base], 'Depresión (esquema)', { dy: -5 });
    perfil.texto([pilas[0][0][0], base], 'Pilas · diseño estructural aparte', { dx: -6, dy: -8, alineacion: 2, directriz: true });
    perfil.texto([inicio, transicion.altura], `Remanso = ${num(r.remanso, 3)} m`, { dy: 3, dx: -9 });
    perfil.texto([fin, fondo(fin) + s4.y + BLcanal], `S = ${num(S * 100, 3)} %`, { dy: 3, dx: 5 });
  };

  const canal = corteCanal(geometriaCorte('trapezoidal', { b: b_canal, z: Z }, s4.y, s4.y + BLcanal),
    'B', 'CANAL TRAPEZOIDAL', { altura: s4.y + BLcanal });
  const conducto = corteRectangular(b, 'C', 'CONDUCTO RECTANGULAR', pared);
  if (vistaPrevia === 'perfil') return perfil;
  const datos = laminaCompleta(r, {
    titulo: 'PUENTE CANAL', lamina: 'PC-01', subtitulo: 'Escalas por vista',
    filas: [['Caudal Q', caudal(r.entrada.Q)], ['Ancho del conducto', metros(b)],
      ['Transiciones L_t', metros(Lt)], ['Longitud del conducto', metros(L_conducto)],
      ['Remanso', metros(r.remanso)]],
    notas: ['Villón, cap. 7, pp. 121–132. Régimen subcrítico. Control en la sección 4.',
      'Las cotas de fondo siguen la pendiente del canal en los tres tramos.'],
  }, vista3dPuenteCanal, planta, perfil, [canal, conducto]);
  return datosLamina(datos, meta);
}

function laminaEscalasIndicadas(datos) {
  const { html } = laminaA3Html({ ...datos, escala: 'S/E' });
  return { escala: 'Indicadas', html: html.replace('>S/E</text>', '>Indicadas</text>') };
}

function dxfEscalasIndicadas(datos) {
  return dxfLaminaComun({ ...datos, escala: 'S/E' }).dxf
    .replace(/(  1\n)S\/E(\n(?:(?!  0\n)[^\n]*\n)*?  2\nESCALA\n)/, '$1Indicadas$2');
}

function laminaPuenteCanalHtml(r, meta = {}) { return laminaEscalasIndicadas(datosPuenteCanal(r, meta)); }
function dxfPuenteCanal(r, meta = {}) { return dxfEscalasIndicadas(datosPuenteCanal(r, meta)); }

function datosSifon(r, meta, vistaPrevia = false) {
  if (!r?.ok) throw new RangeError('Se requiere un sifón calculado.');
  const { D, T, d, perfilBarril, secciones, recubrimiento, muros, entrada: { b, L, talud, cotaCauce, cotaTerreno } } = r;
  const [s1, s2, s3, s4, s5, s6] = secciones;
  const [entrada, salida, , transicionSalida] = muros;
  const inicio = -Math.max(T, s5.x);
  const fin = s1.x - inicio;
  const centro = (perfilBarril[1][0] + perfilBarril[2][0]) / 2;
  const planta = vista('PLANTA');
  for (const lado of [-1, 1]) {
    const canal = lado * T / 2;
    const barril = lado * D / 2;
    planta.linea(OBRA, [[inicio, canal], [s6.x, canal], [s5.x, barril]]);
    planta.linea(OBRA, [[s2.x, barril], [s1.x, canal], [fin, canal]]);
    planta.linea(OBRA, [[s5.x, barril], [s2.x, barril]], [4, 1.5], 'barril-oculto', 'DASHED');
  }
  planta.linea(COTA, [[inicio, 0], [fin, 0]], [4, 1, 1, 1], undefined, 'CENTER');
  planta.linea(OBRA, [[s5.x, -D / 2], [s5.x, D / 2]], undefined, 'muro-entrada');
  planta.linea(OBRA, [[s2.x, -D / 2], [s2.x, D / 2]], undefined, 'muro-salida');
  planta.anotar = ({ escalaH }) => {
    const mm = escalaH / 1000;
    // La simbología de rejilla se mantiene legible a escala de papel.
    for (const dy of [-0.35, 0, 0.35]) {
      planta.linea(OBRA, [[s5.x - 2 * mm, dy * D], [s5.x, dy * D]]);
    }
    planta.texto([s5.x, 0], 'Entrada · compuerta y rejilla', { dx: 10, dy: 9 });
    planta.texto([s2.x, 0], 'Muro de salida', { dy: 9 });
    if (b > 0) planta.cota([s1.x, -b / 2], [s1.x, b / 2], `b = ${metros(b)}`,
      { dx: 13, rotuloX: 11, rotuloY: -1 });
    planta.texto([s6.x, 0], 'Desarenador (opcional)', { dx: 24, dy: -11 });
    planta.texto([s6.x, 0], 'Vertedero de excedencias (opcional)', { dx: 24, dy: -16 });
    planta.texto([centro, 0], 'Flujo →', { dy: 9 });
    planta.texto([centro, -D / 2], `Barril Ø ${metros(D)} · L = ${metros(L)}`, { dx: 35, dy: -12 });
    for (const [x, ancho, letra] of [[s2.x, D, 'B'], [centro, T, 'C'], [s5.x, T, 'D']]) {
      lineaCorte(planta, [x, -ancho / 2 - mm], [x, ancho / 2 + mm], letra);
    }
  };

  if (vistaPrevia === true) return planta;

  const perfil = vista('PERFIL LONGITUDINAL');
  perfil.rotularEjes = true;
  const pisos = [[inicio, s6.fondo], [s6.x, s6.fondo], ...perfilBarril, [s1.x, s1.fondo], [fin, s1.fondo]];
  const clave = perfilBarril.map(([x, z], i) => [x, z + (i === 0 || i === 3 ? d : D)]);
  perfil.linea(OBRA, pisos);
  perfil.linea(OBRA, clave);
  const agua = ({ x, fondo, y }) => [x, fondo + y];
  perfil.linea(AGUA, [[inicio, s6.fondo + s6.y], agua(s6), agua(s5)]);
  perfil.linea(AGUA, [agua(s2), agua(s1), [fin, s1.fondo + s1.y]]);
  perfil.linea(AGUA, [s4, s3].map(({ x, piezometrica }) => [x, piezometrica]), [1, 1], 'piezometrica', 'DOTTED');
  perfil.linea(COTA, [s6, s5, s4, s3, s2, s1].map(({ x, H }) => [x, H]), [4, 1.2], 'energia', 'DASHED');
  perfil.linea(OBRA, [[s5.x, s5.fondo + d], [s5.x, s5.fondo + entrada.altura]]);
  perfil.linea(OBRA, [[s2.x, s2.fondo + d], [s2.x, s2.fondo + salida.altura]]);

  const base = recubrimiento.fondo;
  const terreno = cotaTerreno ?? base + D + 1;
  const cauce = cotaCauce ?? base + D + 1.5;
  perfil.linea(FONDO, [[perfilBarril[1][0], terreno], [centro, cauce], [perfilBarril[2][0], terreno]],
    [4, 1], 'terreno', 'DASHED');
  const tapa = Math.max(base + D, cauce);
  perfil.linea(OBRA, [[centro, base], [centro, tapa]]);
  perfil.anotar = ({ escalaH, escalaV }) => {
    const mx = escalaH / 1000;
    const my = escalaV / 1000;
    perfil.linea(OBRA, [[centro - 1.5 * mx, tapa], [centro + 1.5 * mx, tapa]]);
    perfil.linea(OBRA, [[centro - mx, base + D / 3], [centro + mx, base + D / 3]]);
    perfil.texto([centro, base], 'Registro y válvula de purga', { dy: -9 });
    perfil.texto([centro, (s4.H + s3.H) / 2], 'Línea de energía', { dx: -11, dy: 4 });
    perfil.texto([centro - 24 * mx, (s4.piezometrica + s3.piezometrica) / 2], 'Línea piezométrica', { dy: -8 });
    perfil.texto([s6.x, s6.fondo + s6.y], 'Superficie de agua', { dx: 29, dy: 12 });
    perfil.texto([centro + 32 * mx, base], `Talud de laderas ${num(talud)}H:1V`, { dy: -5 });
    for (const s of secciones) {
      const energia = s === s4 || s === s3;
      perfil.texto([s.x, energia ? s.H : s.fondo], String(s.numero),
        { dy: energia ? 4 : -5, capa: COTA });
    }
    const xEnergia = centro + 7 * mx;
    perfil.cota([xEnergia, s1.H], [xEnergia, s6.H], `Σpérd. = ${num(r.hT, 3)} m`,
      { rotuloX: 15, rotuloY: 11 });
    perfil.cota([s1.x, s1.fondo], [s1.x, s6.fondo], `ΔZ = ${num(r.deltaZ, 3)} m`,
      { dx: 24, rotuloX: 10, rotuloY: -3 });
    const x = centro + 11 * mx;
    perfil.cota([x, base + D], [x, cauce], recubrimiento.cauce == null
      ? 'Rec. mín. 1.50 m' : `Rec. ${metros(recubrimiento.cauce)}`, { rotuloX: 13, rotuloY: -1 });
  };

  const canal = corteRectangular(D, 'B', 'TRANSICIÓN DE SALIDA', transicionSalida,
    { tirante: s2.y, desplazamientoTirante: [0, -2], nombreTirante: 'y₂' });
  canal.desplazamientoX = -5;
  const barril = vista('CORTE C–C · BARRIL');
  const disco = circuloGaleria(0, D / 2, D / 2);
  const cubierta = cauce - base;
  barril.agua(disco);
  barril.linea(OBRA, disco);
  barril.linea(FONDO, [[-D, cubierta], [D, cubierta]]);
  barril.cota([-D / 2, D / 2], [D / 2, D / 2], `Ø ${metros(D)}`, { dy: -11, rotuloY: -5 });
  cotaVertical(barril, D / 2, D, cubierta - D, recubrimiento.cauce == null ? 'Rec. mín.' : 'Rec.', 9);
  const cabeza = vista('CORTE D–D · MURO');
  cabeza.desplazamientoX = -5;
  const abertura = disco.map(([x, y]) => [x, y * d / D]);
  cabeza.linea(OBRA, rectanguloGaleria(-D, 0, D, entrada.altura));
  cabeza.linea(SECCION, abertura);
  cabeza.linea(AGUA, [[-D, entrada.tirante], [D, entrada.tirante]]);
  cotaMuro(cabeza, -D, 0, entrada.altura, -5);
  cotaVertical(cabeza, D, 0, d, 'd', 4, 1, 4);
  cabeza.texto([0, entrada.altura], `Ahogamiento ${num(r.ahogamientoEntrada, 1)} %`, { dy: 4 });

  if (vistaPrevia === 'perfil') return perfil;
  const datos = laminaCompleta(r, {
    puntos: secciones.map(s => [s.numero, s.fondo, ['Canal de salida', 'Transición de salida', 'Salida del barril',
      'Entrada del barril', 'Transición de entrada', 'Canal de entrada'][s.numero - 1]]),
    titulo: 'SIFÓN INVERTIDO', lamina: 'SI-01', subtitulo: 'Escalas por vista',
    filas: [['Caudal Q', caudal(r.entrada.Q)], ['Diámetro D', metros(D)],
      ['Le exterior / Li interior', `${metros(r.Le)} / ${metros(r.Li)}`], ['hT / ΔZ', `${num(r.hT, 3)} / ${num(r.deltaZ, 3)} m`]],
    notas: ['Villón, cap. 8, pp. 133–153. Flujo 6 → 1. Abertura circular proyectada en el muro.',
      'Recubrimiento mínimo: 1.00 m en laderas y 1.50 m bajo el cauce. Isométrica esquemática.',
      ...(cotaTerreno == null || cotaCauce == null ? ['Terreno y cauce sin cota de entrada se representan esquemáticamente.'] : [])],
  }, vista3dSifon, planta, perfil, [canal, barril, cabeza]);
  return datosLamina(datos, meta);
}

function laminaSifonHtml(r, meta = {}) {
  const { html } = laminaA3Html({ ...datosSifon(r, meta), escala: 'S/E' });
  return { escala: 'Indicadas', html: html.replace('>S/E</text>', '>Indicadas</text>') };
}

function dxfSifon(r, meta = {}) {
  return dxfLaminaComun({ ...datosSifon(r, meta), escala: 'S/E' }).dxf
    .replace(/(  1\n)S\/E(\n(?:(?!  0\n)[^\n]*\n)*?  2\nESCALA\n)/, '$1Indicadas$2');
}

function datosAlcantarilla(r, meta, vistaPrevia = false) {
  if (!r?.ok) throw new RangeError('Se requiere una alcantarilla calculada.');
  const { D, L, L1, L2, H, y, cotaA, cotaB, cotaC, cotaD, cotaE, cotaF, NAEA, NASA, muros,
    entrada: { b, zCanal, anchoCamino, zCamino, So, cobertura } } = r;
  const [muroEntrada, muroSalida] = muros;
  const corona = b / 2 + zCanal * H;
  const xA = -L1;
  const xD = L + L2;
  const extension = Math.max(r.T, D);
  const inicio = xA - extension;
  const fin = xD + extension;
  const rasante = rasanteAlcantarilla(r);

  const planta = vista('PLANTA');
  for (const lado of [-1, 1]) {
    const orilla = lado * corona;
    const boca = lado * D / 2;
    planta.linea(OBRA, [[inicio, orilla], [xA, orilla], [0, boca]]);
    planta.linea(OBRA, [[L, boca], [xD, orilla], [fin, orilla]]);
    planta.linea(FONDO, [[inicio, lado * b / 2], [xA, lado * b / 2], [0, boca]]);
    planta.linea(FONDO, [[L, boca], [xD, lado * b / 2], [fin, lado * b / 2]]);
    planta.linea(OBRA, [[0, boca], [L, boca]], [4, 1.5], 'tubo-oculto', 'DASHED');
  }
  const semianchoCamino = Math.max(corona, D / 2) + 0.7;
  for (const [x] of rasante.slice(1, 3)) planta.linea(FONDO, [[x, -semianchoCamino], [x, semianchoCamino]]);
  planta.linea(OBRA, rectanguloGaleria(-muroEntrada.espesor, -D / 2, 0, D / 2));
  planta.linea(OBRA, rectanguloGaleria(L, -D / 2, L + muroSalida.espesor, D / 2));
  const xCorte = -0.25 * L1;
  const coronaCorte = (corona + 3 * D / 2) / 4;
  for (const [x0, x1] of [[xA, xA / 2], [L + L2 / 2, xD]]) {
    planta.linea(FONDO, rectanguloGaleria(x0, -b / 2, x1, b / 2), [1, 1], 'enrocado', 'DOTTED');
  }
  planta.anotar = ({ escalaH }) => {
    const mm = escalaH / 1000;
    lineaCorte(planta, [inicio, 0], [fin, 0], 'A');
    lineaCorte(planta, [xCorte, -coronaCorte - mm], [xCorte, corona + mm], 'B');
    planta.texto([xA, corona], 'Enrocado', { dx: -1, dy: 3 });
    planta.texto([xD, corona], 'Enrocado', { dx: 4, dy: 3 });
    planta.texto([inicio, -corona], 'Canal →', { dy: -5, alineacion: 0 });
    if (b > 0) planta.cota([fin, -b / 2], [fin, b / 2], `b = ${metros(b)}`,
      { dx: 15, rotuloX: 4, rotuloY: 0, giro: 90 });
    planta.texto([L / 2, 0], `Camino · ancho ${metros(anchoCamino)}`, { dy: 12 });
    planta.texto([L / 2, 0], `Tubo Ø ${metros(D)}`, { dy: -8 });
    planta.cota([xA, 0], [0, 0], `L1 = ${metros(L1)}`, { dy: -14, rotuloY: -4 });
    planta.cota([L, 0], [xD, 0], `L2 = ${metros(L2)}`, { dy: -14, rotuloY: -4 });
  };

  if (vistaPrevia === true) return planta;

  const perfil = vista('PERFIL LONGITUDINAL');
  perfil.linea(OBRA, [[inicio, cotaA], [xA, cotaA], [0, cotaB], [L, cotaC], [xD, cotaD], [fin, cotaD]]);
  perfil.linea(OBRA, [[0, cotaB + D], [L, cotaC + D]], undefined, 'clave-tubo');
  perfil.linea(FONDO, rasante);
  perfil.linea(FONDO, [[inicio, cotaE], rasante[0]]);
  perfil.linea(FONDO, [rasante.at(-1), [fin, cotaE]]);
  perfil.linea(AGUA, [[inicio, NAEA], [0, NAEA]]);
  perfil.linea(AGUA, [[L, NASA], [fin, NASA]]);
  for (const [x, fondo, muro, lado] of [[0, cotaB, muroEntrada, -1], [L, cotaC, muroSalida, 1]]) {
    const { dentellon, espesor } = muro;
    perfil.linea(OBRA, rectanguloGaleria(x, fondo, x + lado * espesor, cotaF), undefined, 'muro-de-cabeza');
    perfil.linea(OBRA, rectanguloGaleria(x, fondo, x + lado * dentellon.ancho, fondo - dentellon.profundidad),
      undefined, 'dentellon');
  }
  perfil.anotar = ({ escalaH, escalaV }) => {
    const mmH = escalaH / 1000;
    const mmV = escalaV / 1000;
    for (const [i, p] of [[xA, cotaA], [0, cotaB], [L, cotaC], [xD, cotaD], [inicio, cotaE], [L / 2, cotaF]].entries()) {
      perfil.texto(p, String(i + 1), { dy: i < 4 ? -5 : 4, capa: COTA });
    }
    for (const [nombre, x, nivel, lado] of [['NAEA', inicio, NAEA, -1], ['NASA', fin, NASA, 1]]) {
      const extremo = [x + lado * 5 * mmH, nivel];
      perfil.linea(AGUA, [[x, nivel], extremo]);
      perfil.texto(extremo, `${nombre} ${metros(nivel)}`,
        { dx: lado * 2, dy: 1, alineacion: lado < 0 ? 2 : 0, capa: AGUA });
    }
    perfil.texto([rasante[2][0], cotaF], `Talud ${num(zCamino)}H:1V`, { dx: 5, dy: 11, alineacion: 0 });
    perfil.texto([L / 2, (cotaB + cotaC) / 2], `Ø ${metros(D)} · So = ${num(So, 4)}`, { dy: -6 });
    perfil.texto([L, cotaC - muroSalida.dentellon.profundidad], `Dentellón ${num(muroSalida.dentellon.profundidad, 2)} × ${num(muroSalida.dentellon.ancho, 2)} m`,
      { dx: 2, dy: -18, alineacion: 0 });
    perfil.cota([0, cotaB], [L, cotaC], `L = ${metros(L)}`, { dy: -15, rotuloY: -4 });
    for (const [x, fondo, muro, lado] of [
      [-muroEntrada.espesor, cotaB, muroEntrada, -1],
      [L + muroSalida.espesor, cotaC, muroSalida, 1],
    ]) {
      const xCota = x + lado * 19 * mmH;
      perfil.linea(MURO, [[x, fondo], [xCota, fondo]]);
      perfil.linea(MURO, [[x, cotaF], [xCota, cotaF]]);
      perfil.cota([xCota, fondo], [xCota, cotaF], `H muro = ${num(muro.altura, 2)} m`,
        { rotuloY: (cotaF - fondo) / (2 * mmV) + 4, negrita: true });
    }
    const xCobertura = rasante[1][0] + anchoCamino / 4;
    const clave = cotaB + D;
    perfil.linea(COTA, [[0, clave], [xCobertura, clave]], [2, 1], undefined, 'DASHED');
    perfil.cota([xCobertura, clave], [xCobertura, cotaF], `Cobertura = ${metros(cobertura)}`,
      { rotuloX: 16, rotuloY: 0 });
    const xPerdida = rasante[1][0] + 3 * anchoCamino / 4;
    perfil.linea(COTA, [[0, NAEA], [xPerdida, NAEA]], [2, 1], undefined, 'DASHED');
    perfil.linea(COTA, [[L, NASA], [xPerdida, NASA]], [2, 1], undefined, 'DASHED');
    perfil.cota([xPerdida, NASA], [xPerdida, NAEA], `hT1 = ${num(r.hT1, 4)} m`,
      { rotuloY: -6 });
  };

  const corte = vista('CORTE B–B · TRANSICIÓN');
  const fondoCorte = (cotaA - cotaB) / 4;
  const soleraCorte = (b + 3 * D) / 8;
  corte.linea(OBRA, [[-coronaCorte, H + fondoCorte], [-soleraCorte, fondoCorte],
    [soleraCorte, fondoCorte], [coronaCorte, H + fondoCorte]]);
  const tubo = circuloGaleria(0, D / 2, D / 2);
  corte.linea(OBRA, tubo, [4, 1.5], 'tubo-en-proyeccion', 'DASHED');
  corte.cota([-soleraCorte, fondoCorte], [soleraCorte, fondoCorte], `b = ${metros(2 * soleraCorte)}`,
    { dy: -7, rotuloY: -4 });
  corte.texto([0, H + fondoCorte], `Tubo en proyección · Ø ${metros(D)}`, { dy: 6 });
  const talud = r.taludTransicion.entrada;
  corte.texto([0, H + fondoCorte], talud == null ? 'Transición horizontal' : `Talud longitudinal ${num(talud)}H:1V`, { dy: 11 });

  const canal = corteCanal(geometriaCorte('trapezoidal', { b, z: zCanal }, y, H), 'C', 'CANAL');
  canal.titulo = 'SECCIÓN DEL CANAL';
  canal.anotar = ((anotar) => (escalas) => {
    anotar(escalas);
    cotaVertical(canal, -corona, 0, H, 'H', -9);
    if (r.BL > 0) {
      const x = corona + 13 * escalas.escalaH / 1000;
      canal.linea(COTA, [[corona, H], [x, H]]);
      canal.cota([x, y], [x, H], `BL = ${metros(r.BL)}`, { rotuloX: 4, giro: 90, rotuloY: 5 });
    }
  })(canal.anotar);

  if (vistaPrevia === 'perfil') return perfil;
  const datos = laminaCompleta(r, {
    puntos: [cotaA, cotaB, cotaC, cotaD, cotaE, cotaF].map((z, i) => [i + 1, z,
      ['A · Canal de entrada', 'B · Entrada del tubo', 'C · Salida del tubo', 'D · Canal de salida', 'E · Terreno', 'F · Rasante'][i]]),
    titulo: 'ALCANTARILLA', lamina: 'AL-01', subtitulo: 'Cruce bajo camino · Escalas por vista',
    filas: [['Caudal Q', caudal(r.entrada.Q)], ['Diámetro D', metros(D)], ['Longitud L', metros(L)],
      ['Cobertura en la entrada', metros(cobertura)], ['hT1 / hT2', `${num(r.hT1, 4)} / ${num(r.hT2, 4)} m`]],
    notas: ['Villón, cap. 9, figs. 9.2–9.4. La isométrica muestra el terraplén con el frente abierto.',
      'El tubo se redondea a tramos completos. La altura de muro se mide desde la solera del tubo hasta la rasante.'],
  }, vista3dAlcantarilla, planta, perfil, [corte, canal]);
  return { ...datosLamina(datos, meta), escala: 'S/E' };
}

function laminaAlcantarillaHtml(r, meta = {}) {
  const { html } = laminaA3Html(datosAlcantarilla(r, meta));
  return { escala: 'Indicadas', html: html.replace('>S/E</text>', '>Indicadas</text>') };
}

function dxfAlcantarilla(r, meta = {}) {
  return dxfLaminaComun(datosAlcantarilla(r, meta)).dxf
    .replace(/(  1\n)S\/E(\n(?:(?!  0\n)[^\n]*\n)*?  2\nESCALA\n)/, '$1Indicadas$2');
}

function plantaTomaCanal(r, g) {
  const { B, D, T2, entrada: { L, principal } } = r;
  const { anchoPrincipal, ejePrincipal, tramoPrincipal, fin, salida, transicion } = g;
  const inicio = -B - anchoPrincipal;
  const v = plantaTransicion('PLANTA', transicion, r.Lsalida, 'expansion', { anotar: false });
  for (const lado of [-1, 1]) {
    const x = ejePrincipal + lado * anchoPrincipal / 2;
    const tramos = lado < 0 ? [[-tramoPrincipal, tramoPrincipal]]
      : [[-tramoPrincipal, -B / 2], [B / 2, tramoPrincipal]];
    for (const [a, b] of tramos) v.linea(OBRA, [[x, a], [x, b]]);
    for (const [ancho, capa] of [[principal.b, FONDO], [r.T1, AGUA]]) {
      const x = ejePrincipal + lado * ancho / 2;
      v.linea(capa, [[x, -tramoPrincipal], [x, tramoPrincipal]], [2, 1]);
    }
    v.linea(OBRA, [[-B, lado * B / 2], [0, lado * B / 2], [0, lado * D / 2]]);
    v.linea(OBRA, [[0, lado * D / 2], [L, lado * D / 2]], [2, 1], undefined, 'DASHED');
    v.linea(OBRA, transicion.map(({ x, corona }) => [x, lado * corona / 2]));
    v.linea(FONDO, [[0, lado * tramoPrincipal / 2], [L, lado * tramoPrincipal / 2]], [2, 1]);
  }
  v.linea(OBRA, [[0, -D / 2], [0, D / 2]]);
  lineaCorte(v, [inicio, 0], [fin, 0], 'A');
  const b = r.entrada.lateral.b;
  if (b > 0) v.cota([fin, -b / 2], [fin, b / 2], `b = ${metros(b)}`,
    { dx: 15, giro: 90, rotuloY: 0, rotuloX: 4 });
  const lateral = transicion.at(-1).corona / 2;
  lineaCorte(v, [-B / 2, -B / 2], [-B / 2, B / 2], 'B');
  lineaCorte(v, [(salida + fin) / 2, -lateral], [(salida + fin) / 2, lateral], 'C');
  v.texto([ejePrincipal, tramoPrincipal], 'Canal principal', { dy: 3 });
  v.texto([-B / 2, -B / 2], 'Caja', { dy: -5 });
  v.texto([0, B / 2], 'Compuerta', { dx: 15, dy: 12 });
  v.texto([L / 2, -tramoPrincipal / 2], 'Bordo', { dy: -4 });
  v.texto([L / 2, D / 2], 'Tubo', { dy: 3 });
  v.texto([(salida + fin) / 2, lateral], 'Canal lateral', { dy: 3 });
  if (T2 > D) v.texto([(L + salida) / 2, -lateral], `Hinds · ${ANGULO_HINDS}°`, { dx: -7, dy: -8 });
  return v;
}

function perfilTomaCanal(r, g) {
  const { B, D, SLAC, SLAL, cotaA, cotaB, cotaB2, cotaC, cotaD, cotaE, muros,
    entrada: { L, principal } } = r;
  const { anchoPrincipal, ejePrincipal, H1, salida, fin, coronaSalida } = g;
  const v = vista('EJE DEL TUBO');
  const z = (cota) => cota - cotaC;
  const inicio = -B - anchoPrincipal;
  const caja = -B;
  const labio = ejePrincipal + principal.b / 2 + principal.z * Math.max(0, cotaA - principal.fondo);
  const corona = muros[0].altura;
  const fondo = z(principal.fondo);
  v.linea(OBRA, [[inicio, fondo + H1], [ejePrincipal - principal.b / 2, fondo],
    [ejePrincipal + principal.b / 2, fondo], [labio, z(cotaA)], [caja, z(cotaA)], [caja, 0], [0, 0], [0, z(cotaB)]]);
  v.linea(OBRA, [[0, z(cotaB)], [L, z(cotaD)], [salida, z(cotaE)], [fin, z(cotaE)]]);
  v.linea(OBRA, [[0, z(cotaB2)], [L, z(cotaD + D)]]);
  v.linea(SECCION, [[0, z(cotaB2)], [0, z(cotaB)]]);
  v.linea(OBRA, [[L, z(cotaD + D)], [L, z(coronaSalida)], [fin, z(coronaSalida)]]);
  v.linea(FONDO, [[caja, corona], [0, corona], [L, z(coronaSalida)]], [2, 1]);
  v.linea(AGUA, [[ejePrincipal - r.T1 / 2, z(SLAC)], [0, z(SLAC)]]);
  v.linea(AGUA, [[L, z(SLAL)], [fin, z(SLAL)]]);
  cotaMuro(v, caja, 0, corona, -6);
  v.cota([0, z(cotaB)], [L, z(cotaD)], `L = ${metros(L)}`, { dy: -11, rotuloY: -4 });

  const rotular = (x, cota, valor, dx, dy) => {
    v.texto([x, z(cota)], `${valor} = ${num(cota, 3)} m`, { dx, dy, capa: COTA });
  };
  rotular(ejePrincipal, SLAC, 'SLAC', 0, 6);
  rotular(fin, SLAL, 'SLAL', -12, 13);
  rotular(labio, cotaA, 'Cota A', -22, -15);
  rotular(0, cotaB2, 'Cota B′', 24, 4);
  rotular(0, cotaB, 'Cota B', 23, -5);
  rotular(caja, cotaC, 'Cota C', -5, -6);
  rotular(L, cotaD, 'Cota D', -15, -5);
  rotular(salida, cotaE, 'Cota E', 16, -8);
  v.texto([caja, z(cotaA)], `h = ${metros(r.h)}`, { dx: -26, dy: 1, capa: COTA });
  v.texto([0, z(SLAC)], `Sme = ${metros(r.Sme)}`, { dx: 7, dy: 4, capa: COTA });
  v.texto([L, z(SLAL)], `Sms = ${metros(r.Sms)}`, { dx: 13, dy: 3, capa: COTA });
  v.texto([L / 2, z(SLAC)], `Δh = ${metros(r.dh)}`, { dy: 15, capa: COTA });
  return v;
}

function datosTomaCanal(r, meta, vistaPrevia = false) {
  if (!r?.ok) throw new RangeError('Se requiere una toma de canal a canal calculada.');
  const g = geometriaTomaCanal(r);
  const planta = plantaTomaCanal(r, g);
  const perfil = perfilTomaCanal(r, g);
  const [muroCaja, muroSalida] = r.muros;
  const { D, B, SLAC, cotaB, cotaC, entrada: { lateral } } = r;
  const caja = corteRectangular(B, 'B', 'CAJA DE ENTRADA', { ...muroCaja, tirante: SLAC - cotaC }, { nombreBase: 'B' });
  const base = cotaB - cotaC;
  caja.linea(SECCION, [[-D / 2, base], [-D / 2, base + D], [D / 2, base + D], [D / 2, base], [-D / 2, base]]);
  caja.texto([0, base + D], `Compuerta ${num(D, 3)} × ${num(D, 3)} m`, { dy: -1, dx: 45 });
  const lateralCorte = corteCanal(geometriaCorte('trapezoidal', lateral, r.y2, muroSalida.altura),
    'C', 'CANAL LATERAL', muroSalida, false, { nombreTirante: 'y₂' });
  if (vistaPrevia === 'perfil') return perfil;
  const datos = laminaCompleta(r, {
    titulo: 'TOMA DE CANAL A CANAL', lamina: 'TC-01', subtitulo: 'Regulador de cabecera · Escalas por vista',
    filas: [['Caudal principal', caudal(r.entrada.principal.Q)], ['Caudal lateral', caudal(lateral.Q)],
      ['Diámetro del tubo', metros(D)], ['Velocidad en el tubo', `${num(r.v)} m/s`],
      ['Pérdida Δh', metros(r.dh)], ['Longitud de salida', metros(r.Lsalida)]],
    notas: ['Villón, cap. 10 · Criterios USBR. Longitud de caja y bordo en planta esquemáticos.'],
  }, vista3dTomaCanal, planta, perfil, [caja, lateralCorte]);
  return datosLamina(datos, meta);
}

function laminaTomaCanalHtml(r, meta = {}) { return laminaEscalasIndicadas(datosTomaCanal(r, meta)); }
function dxfTomaCanal(r, meta = {}) { return dxfEscalasIndicadas(datosTomaCanal(r, meta)); }

function laminaTomaHtml(r, meta = {}) {
  const datos = datosObra(r, meta, TOMAS, 'TO-01');
  return r.tipo === 'galeria' ? laminaEscalasIndicadas(datos) : laminaA3Html(datos);
}
function escalasRapidaIndicadas(r, datos) {
  if (r.colchon) return true;
  if (r.tipo !== 'caida' || !(r.transiciones || r.obstaculos)) return false;
  const escalas = datos.grupos.map(({ escala }) => escala).filter((escala) => escala !== 'S/E');
  return escalas.some(({ escalaH, escalaV }) => escalaH !== escalas[0].escalaH || escalaV !== escalas[0].escalaH);
}

function laminaRapidaHtml(r, meta = {}) {
  const datos = datosObra(r, meta, RAPIDAS, 'RA-01');
  if (!escalasRapidaIndicadas(r, datos)) return laminaA3Html(datos);
  return laminaEscalasIndicadas(datos);
}
function dxfToma(r, meta = {}) {
  const datos = datosObra(r, meta, TOMAS, 'TO-01');
  return r.tipo === 'galeria' ? dxfEscalasIndicadas(datos) : dxfLaminaComun(datos).dxf;
}
function dxfRapida(r, meta = {}) {
  const datos = datosObra(r, meta, RAPIDAS, 'RA-01');
  if (!escalasRapidaIndicadas(r, datos)) return dxfLaminaComun(datos).dxf;
  return dxfEscalasIndicadas(datos);
}

function laminaResaltoHtml(r, meta = {}) { return laminaA3Html(datosLamina(resalto(r), meta)); }
function laminaRemansoHtml(r, meta = {}) { return laminaA3Html(datosLamina(remanso(r), meta)); }
function laminaAforoHtml(r, meta = {}) {
  const datos = datosLamina(caudales(r), meta);
  return r.tipo === 'lateralVillon' ? laminaEscalasIndicadas(datos) : laminaA3Html(datos);
}
function dxfResalto(r, meta = {}) { return dxfLaminaComun(datosLamina(resalto(r), meta)).dxf; }
function dxfRemanso(r, meta = {}) { return dxfLaminaComun(datosLamina(remanso(r), meta)).dxf; }
function dxfAforo(r, meta = {}) {
  const datos = datosLamina(caudales(r), meta);
  if (r.tipo === 'lateralVillon') return dxfEscalasIndicadas(datos);
  // En texto DXF, un espacio después de ^ codifica un caret literal.
  const notas = datos.notas.map((nota) => nota.startsWith('Perfil WES:')
    ? nota.replaceAll('^', '^ ') : nota);
  const entrada = { ...datos, notas };
  return dxfLaminaComun(entrada).dxf;
}

function svgPlantaCajaRotulo({ p: [x, y], valor, h, giro = 0, alineacion }) {
  const ancho = [...valor].length * 0.6 * h;
  const izquierda = alineacion === 0 ? 0 : alineacion === 2 ? -ancho : -ancho / 2;
  const rad = giro * Math.PI / 180;
  const cos = Math.cos(rad), sen = Math.sin(rad);
  return limites([{ puntos: [izquierda, izquierda + ancho].flatMap((u) => [0, h].map((v) =>
    [x + u * cos - v * sen, y + u * sen + v * cos])) }]);
}

function svgPlantaFiltrarRotulos(grupo, nota) {
  const prioridad = ({ capa, valor, negrita }) => {
    if (capa === COTA || (capa === MURO && negrita) || /^R = \d/.test(valor)) return 0;
    if (/^Flujo\b/.test(valor)) return 1;
    return /(?:\bb =|Ø|\bL =)/.test(valor) ? 2 : 3;
  };
  const cajas = [];
  const cruza = ({ xmin, ymin, w, h }) => cajas.some((c) =>
    xmin < c.xmin + c.w && xmin + w > c.xmin && ymin < c.ymin + c.h && ymin + h > c.ymin);
  const rotulos = grupo.rotulos.sort((a, b) => prioridad(a) - prioridad(b));
  if (nota) {
    rotulos.push({ p: [grupo.centro[0], grupo.ventana.ymin + 0.5], valor: nota, h: 2 });
  }
  grupo.rotulos = rotulos.flatMap((rotulo) => {
    let caja = svgPlantaCajaRotulo(rotulo);
    if (cruza(caja)) {
      if (prioridad(rotulo) !== 0 && rotulo.valor !== nota) return [];
      // Separa las cotas que coinciden, manteniendo su abscisa y su valor.
      const [x, y] = rotulo.p;
      const paso = caja.h + 0.5;
      for (let fila = 1; cruza(caja); fila++) {
        const arriba = { ...rotulo, p: [x, y + fila * paso] };
        const abajo = { ...rotulo, p: [x, y - fila * paso] };
        const cajaArriba = svgPlantaCajaRotulo(arriba);
        const cajaAbajo = svgPlantaCajaRotulo(abajo);
        if (cajaArriba.ymin + cajaArriba.h <= grupo.ventana.ymax && !cruza(cajaArriba)) {
          rotulo = arriba;
          caja = cajaArriba;
        } else if (cajaAbajo.ymin >= grupo.ventana.ymin && !cruza(cajaAbajo)) {
          rotulo = abajo;
          caja = cajaAbajo;
        } else if (cajaArriba.ymin + cajaArriba.h > grupo.ventana.ymax && cajaAbajo.ymin < grupo.ventana.ymin) {
          // Con muchas cotas, conserva el valor incluso si ya no queda espacio en su columna.
          break;
        }
      }
    }
    cajas.push(caja);
    return [rotulo];
  });
}

function svgPlanta(planta, direccion = [1, 0]) {
  const ancho = 360, alto = 220;
  const pxPorMm = 3.6;
  const w = ancho / pxPorMm, h = alto / pxPorMm;
  ubicar(planta, w - 4, h - 8, [0, 3], 64, 23);
  delete planta.escalaFija;
  planta.factorPapel = Infinity;

  const caja = limites(planta.trazos.filter(({ cota, marcaCorte }) => !cota && !marcaCorte));
  const alargadaX = caja.h > 0 && caja.w > 12 * caja.h;
  const alargadaY = caja.w > 0 && caja.h > 12 * caja.w;
  const exagerada = alargadaX || alargadaY;
  if (exagerada) {
    const escala = escalaVentana(planta, { w: caja.w * (alargadaY ? 3 : 1), h: caja.h * (alargadaX ? 3 : 1) });
    planta.sinEscala = false;
    planta.escalaFija = { escalaH: escala.escalaH / (alargadaY ? 3 : 1),
      escalaV: escala.escalaV / (alargadaX ? 3 : 1) };
  }

  const anotar = planta.anotar;
  planta.anotar = (escala) => {
    anotar?.(escala);
    const indiceFlujo = planta.trazos.indexOf(planta.trazoFlujo);
    const aguaYEje = planta.trazos.filter(({ capa, cota, marcaCorte }, i) =>
      !cota && !marcaCorte && (capa === AGUA || /(?:^|-)EJE$/.test(capa))
      && (indiceFlujo < 0 || (i !== indiceFlujo && i !== indiceFlujo + 1)));
    if (!planta.trazoFlujo || aguaYEje.length) {
      const { xmin, ymin, w, h } = aguaYEje.length ? limites(aguaYEje) : caja;
      const centro = [xmin + w / 2, ymin + h / 2];
      if (planta.trazoFlujo) {
        const [a, b] = planta.trazoFlujo.puntos;
        const dx = centro[0] - (a[0] + b[0]) / 2;
        const dy = centro[1] - (a[1] + b[1]) / 2;
        const mover = ([x, y]) => [x + dx, y + dy];
        for (const trazo of planta.trazos.slice(indiceFlujo, indiceFlujo + 2)) {
          trazo.puntos = trazo.puntos.map(mover);
        }
        const rotulo = planta.rotulos.find(({ valor }) => valor !== 'Flujo →' && /^(?:Flujo\b|Q₁$)/.test(valor));
        if (rotulo) rotulo.p = mover(rotulo.p);
      } else {
        const escalas = planta.sinEscala ? direccion.map(() => 1 / planta.factorPapel)
          : [escala.escalaH / 1000, escala.escalaV / 1000];
        const [dx, dy] = direccion.map((d, i) => d * 6 * escalas[i]);
        const [x, y] = centro;
        flecha(planta, [x - dx, y - dy], [x + dx, y + dy], 'Flujo', centro, dy ? 0 : 3, dy ? 9 : 0);
      }
    }
    planta.trazoFlujo.id = 'flujo';
  };
  const [grupo] = componer([planta], { panel: true });
  svgPlantaFiltrarRotulos(grupo, exagerada ? 'Escala transversal exagerada ×3' : undefined);
  const figura = figuraSvg(grupo, () => [w / 2, h / 2]);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${ancho}" height="${alto}" viewBox="0 0 ${ancho} ${alto}"><g transform="scale(${pxPorMm})" font-family="sans-serif">${figura}</g></svg>`;
}

const svgPlantaCanal = (r) => svgPlanta(datosCanal(r, undefined, true));
const svgPlantaResalto = (r) => svgPlanta(resalto(r, true));
const svgPlantaRemanso = (r) => svgPlanta(remanso(r, true));
const svgPlantaAforo = (r) => svgPlanta(caudales(r, true));
const svgPlantaToma = (r) => svgPlanta(r.tipo === 'galeria' ? tomaGaleria(r, true) : TOMAS[r.tipo](r).planta,
  r.tipo === 'tirolesa' ? [0, 1] : undefined);
const svgPlantaRapida = (r) => svgPlanta(RAPIDAS[r.tipo](r).planta);
const svgPlantaTransicion = (r) => svgPlanta(datosTransicion(r, undefined, true),
  [r.tipo === 'expansion' ? 1 : -1, 0]);
const svgPlantaDesarenador = (r) => svgPlanta(plantaDesarenador(r));
const svgPlantaPuenteCanal = (r) => svgPlanta(datosPuenteCanal(r, undefined, true));
const svgPlantaSifon = (r) => svgPlanta(datosSifon(r, undefined, true));
const svgPlantaAlcantarilla = (r) => svgPlanta(datosAlcantarilla(r, undefined, true));
const svgPlantaTomaCanal = (r) => svgPlanta(plantaTomaCanal(r, geometriaTomaCanal(r)));

function svgPlantaInfiltracion(r) {
  const g = geometria(seccionInfiltracion(r));
  const { L, Q0 } = r.entrada;
  const Qf = r.revestimiento?.Qf ?? r.Qf;
  // Abrevia el tramo para que el ancho de la sección siga siendo visible.
  const fin = Math.min(1000 * L, 8 * g.T);
  const planta = plantaCanal([estacionCanal(0, g), estacionCanal(fin, g)], [], g.e);
  const y = g.T / 2 + g.e;
  if (fin > 0) {
    planta.trazos.unshift({ capa: AGUA, puntos: rectanguloGaleria(0, -g.T / 2, fin, g.T / 2), relleno: true });
  }
  planta.texto([0, y], `Q₀ = ${caudal(Q0)}`, { dy: 5, dx: fin ? 0 : -25, alineacion: fin ? 0 : 1 });
  planta.texto([fin, y], `Q final = ${caudal(Qf)}`, { dy: 5, dx: fin ? 0 : 25, alineacion: fin ? 2 : 1 });
  planta.cota([0, y], [fin, y], `L = ${num(L)} km${fin < 1000 * L ? ' · tramo abreviado' : ''}`, { dy: 12 });
  return svgPlanta(planta);
}

// Recupera el longitudinal antes de componer la hoja y su isométrica.
function svgLongitudinal(obra, r) {
  const modelos = { canal: datosCanal, transiciones: datosTransicion, desarenador: datosDesarenador,
    puenteCanal: datosPuenteCanal, sifon: datosSifon, alcantarilla: datosAlcantarilla, tomaCanal: datosTomaCanal };
  let perfil;
  if (obra === 'caudales') perfil = caudales(r, 'perfil');
  else if (obra === 'tomas') perfil = r.tipo === 'galeria' ? tomaGaleria(r, 'perfil') : TOMAS[r.tipo](r).longitudinal;
  else if (obra === 'rapidas') perfil = RAPIDAS[r.tipo](r).longitudinal;
  else perfil = modelos[obra](r, {}, 'perfil');
  ubicar(perfil, 130, 66, [0, 0], 88, 32);
  perfil.exagerarVertical = !perfil.sinEscala && r.tipo !== 'parshall';
  delete perfil.escalaFija;
  const [grupo] = componer([perfil], { panel: true });
  svgPlantaFiltrarRotulos(grupo);
  return svgGrupo(grupo, figuraSvg);
}

module.exports = {
  svgLongitudinal, svgPlantaCanal, svgPlantaResalto, svgPlantaRemanso, svgPlantaAforo, svgPlantaToma, svgPlantaRapida,
  svgPlantaTransicion, svgPlantaDesarenador, svgPlantaPuenteCanal, svgPlantaSifon, svgPlantaAlcantarilla,
  svgPlantaTomaCanal, svgPlantaInfiltracion, vista3dLateralVillon, laminaTomaCanalHtml, dxfTomaCanal, laminaAlcantarillaHtml, dxfAlcantarilla, laminaSifonHtml, dxfSifon, laminaPuenteCanalHtml, dxfPuenteCanal, laminaDesarenadorHtml, dxfDesarenador, laminaResaltoHtml, laminaRemansoHtml, laminaAforoHtml, dxfResalto, dxfRemanso, dxfAforo,
  laminaTomaHtml, dxfToma, laminaRapidaHtml, dxfRapida, laminaTransicionHtml, dxfTransicion, datosCanal,
  vistaIsometrica, ZONA_ISOMETRICA, lineaCorte, cotaMuro, filasMuros, notaMuros };
