const { perfilCreager } = require('../calc/aforos');
const { perfilCimacio, perfilCrestaAncha, perfilLateral } = require('./vista3d');
const { esc, num } = require('./controlDocumento');
const { NOMBRES_SECCION, geometria } = require('./seccion');
const { ZONA, elegirEscala, laminaA3Html, textoEscala } = require('./laminaA3');
const { dxfLaminaComun, dibujoModelo, dibujarBarra } = require('./dxfLamina');

const AGUA_CLARA = '#D8EAF6';
const AZUD_RELLENO = '#CED4D9';
const FONDO = 'C-TOPO-EXST';
const AGUA = 'C-CANL-AGUA';
const OBRA = 'C-CANL-REVS';
const COTA = 'C-ANNO-DIMS';
const TEXTO = 'C-ANNO-TEXT';
const EXTENSION_INFERIOR_OBRAS = 36; // mm de papel dentro del espacio sobre las notas
const COLORES = { [FONDO]: '#A8571B', [AGUA]: '#0B6AA8' };
const metros = (x) => Number.isFinite(x) ? `${num(x)} m` : '—';
const caudal = (x) => `${num(x)} m³/s`;

// Cada vista conserva sus coordenadas en metros. Los rótulos y separaciones
// entre vistas se desplazan en mm de papel, independientemente de la escala.
function vista(titulo) {
  const trazos = [];
  const rotulos = [];
  const linea = (capa, puntos, trazo, id) => trazos.push({ capa, puntos, trazo, id });
  const agua = (puntos, id) => trazos.push({ capa: AGUA, puntos, id, relleno: true });
  const nivelAgua = (p) => trazos.push({ capa: AGUA, puntos: [p], nivel: true });
  const texto = (p, valor, { dx = 0, dy = 3, h = 2.4, capa = TEXTO, giro = 0, alineacion = 1 } = {}) =>
    rotulos.push({ p, valor, dx, dy, h, capa, giro, alineacion });
  const cota = (a, b, valor, { dx = 0, dy = 0, rotuloX = 0, rotuloY = 2, giro = 0, id } = {}) => {
    // Los desplazamientos de la línea de cota se aplican en papel.
    trazos.push({ capa: COTA, puntos: [a, b], dx, dy, cota: true, id });
    if (valor) texto([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], valor,
      { dx: dx + rotuloX, dy: dy + rotuloY, capa: COTA, giro });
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

function escalasDibujo(ancho, alto, numeroVistas, perfil) {
  const anchoUtil = ZONA.w - 58 - (numeroVistas - 1) * 44;
  const altoUtil = ZONA.h - 54;
  const limiteH = ancho * 1000 / anchoUtil;
  const limiteV = alto * 1000 / altoUtil;
  const vertical = elegirEscala(limiteV);
  const escalaH = elegirEscala(Math.max(limiteH, perfil ? vertical * (1 + Number.EPSILON) : limiteV));
  return { escalaH, escalaV: perfil ? vertical : escalaH };
}

function escalaVentana(v, caja, perfil) {
  const horizontal = caja.w * 1000 / v.anchoVentana;
  const vertical = caja.h * 1000 / (v.altoVentana ?? 108);
  const escalaParaVista = v.centroPapel ? Math.ceil : elegirEscala;
  const escalaV = escalaParaVista(vertical);
  const minimoH = v.exagerarVertical ? (perfil ? escalaV * (1 + Number.EPSILON) : 0) : vertical;
  const escalaH = escalaParaVista(Math.max(horizontal, minimoH));
  return { escalaH, escalaV: v.exagerarVertical ? escalaV : escalaH };
}

function componer(vistas, perfil, sinEscala) {
  const cajas = vistas.map(({ trazos }) => limites(trazos));
  const ancho = cajas.reduce((total, { w }) => total + w, 0);
  const alto = Math.max(...cajas.map(({ h }) => h));
  const ventanasPropias = vistas.every(({ anchoVentana }) => anchoVentana);
  const escalasVentana = ventanasPropias ? vistas.map((v, i) => escalaVentana(v, cajas[i], perfil)) : [];
  const { escalaH, escalaV } = ventanasPropias
    ? escalasVentana[0]
    : escalasDibujo(ancho, alto, vistas.length, perfil);
  const escala = sinEscala ? 'S/E' : perfil ? { escalaH, escalaV } : escalaH;
  const k = sinEscala ? 1 : 1000 / escalaH;
  const kv = sinEscala ? 1 : 1000 / escalaV;
  const trazos = [];
  const rotulos = [];
  const escalasLocales = ventanasPropias ? escalasVentana : vistas.map(({ anchoMaximo }, i) =>
    cajas[i].w * k > anchoMaximo ? { escalaH: elegirEscala(cajas[i].w * 1000 / anchoMaximo) } : null);
  const anchosPapel = cajas.map(({ w }, i) => w * (escalasLocales[i] ? 1000 / escalasLocales[i].escalaH : k));
  let inicio = -(anchosPapel.reduce((total, w) => total + w, 0) + (vistas.length - 1) * 44) / 2;
  for (const [i, v] of vistas.entries()) {
    const { xmin, ymin, h } = cajas[i];
    const local = escalasLocales[i];
    const kx = local ? 1000 / local.escalaH : k;
    const ky = local ? 1000 / (local.escalaV ?? local.escalaH) : kv;
    const [centro, centroY] = v.centroPapel ?? [inicio + anchosPapel[i] / 2, 0];
    const izquierda = centro - anchosPapel[i] / 2;
    const P = ([x, y], dx = 0, dy = 0) => [
      izquierda + (x - xmin) * kx + dx, centroY + (y - ymin - h / 2) * ky + dy,
    ];
    const tituloY = v.tituloPapel ?? (v.centroPapel ? centroY + h * ky / 2 + 13 : ventanasPropias ? 70 : h * ky / 2 + 16);
    if (v.titulo) rotulos.push({ p: [centro, tituloY], valor: v.titulo, h: 3, capa: TEXTO });
    if (local) {
      const escalaVista = local.escalaV && local.escalaV !== local.escalaH ? local : local.escalaH;
      rotulos.push({ p: [centro, ventanasPropias ? tituloY - 5 : -h * ky / 2 - 17],
        valor: `Esc. ${textoEscala(escalaVista)}`, h: 2.4, capa: TEXTO });
    }
    for (const { puntos, capa, trazo, dx, dy, cota, relleno, id, nivel } of v.trazos) {
      const papel = puntos.map((p) => P(p, dx, dy));
      if (nivel) {
        const [[x, y]] = papel;
        trazos.push({ capa, puntos: [[x, y], [x - 1.25, y + 2.5], [x + 1.25, y + 2.5], [x, y]] });
        rotulos.push({ p: [x + 2.5, y + 0.5], valor: 'N.A.', h: 2, capa, alineacion: 0 });
        continue;
      }
      trazos.push({ puntos: papel, capa, trazo, relleno, id });
      if (cota) for (const [j, [x, y]] of papel.entries()) {
        trazos.push({ puntos: [[x - 0.8, y - 0.8], [x + 0.8, y + 0.8]], capa });
        if (dx || dy) trazos.push({ puntos: [P(puntos[j]), [x, y]], capa });
      }
    }
    for (const { p, dx, dy, ...rotulo } of v.rotulos) rotulos.push({ ...rotulo, p: P(p, dx, dy) });
    inicio += anchosPapel[i] + 44;
  }
  return { escala, k, trazos, rotulos, extension: { xmin: -ZONA.w / (2 * k), ymin: -ZONA.h / (2 * kv),
    w: ZONA.w / k, h: ZONA.h / kv } };
}

function figuraSvg({ trazos, rotulos }, P) {
  // El papel se compone una vez para ambos destinos. P fija el origen de la vista.
  const [ox, oy] = P(0, 0);
  const puntosSvg = (puntos) => puntos.map(([x, y]) => `${ox + x},${oy - y}`).join(' ');
  return trazos.map(({ puntos, capa, trazo, relleno, id }) => {
    const attrs = `points="${puntosSvg(puntos)}"${id ? ` id="${id}"` : ''}`;
    if (relleno) return `<polygon ${attrs} fill="${capa === OBRA ? AZUD_RELLENO : AGUA_CLARA}"/>`;
    return `<polyline ${attrs} fill="none" stroke="${COLORES[capa] ?? '#0E1B26'}" stroke-width="${capa === COTA ? 0.18 : 0.42}"${trazo ? ` stroke-dasharray="${trazo.join(' ')}"` : ''}/>`;
  }).join('') + rotulos.map(({ p: [x, y], valor, h, giro, alineacion }) => {
    const px = ox + x, py = oy - y;
    const transform = giro ? ` transform="rotate(${-giro} ${px} ${py})"` : '';
    return `<text x="${px}" y="${py}" text-anchor="${alineacion === 0 ? 'start' : 'middle'}" font-size="${h}"${transform}>${esc(valor)}</text>`;
  }).join('');
}

// Traza en papel para que el patrón se conserve también en visores DXF
// que aplican su propia escala de tipo de línea al dibujar el viewport.
function segmentosTrazo(puntos, [marca, pausa]) {
  const segmentos = [];
  const periodo = marca + pausa;
  let distancia = 0;
  for (let i = 1; i < puntos.length; i++) {
    const [x, y] = puntos[i - 1];
    const dx = puntos[i][0] - x, dy = puntos[i][1] - y;
    const longitud = Math.hypot(dx, dy);
    const fin = distancia + longitud;
    const punto = (s) => [x + dx * (s - distancia) / longitud, y + dy * (s - distancia) / longitud];
    for (let inicio = Math.floor(distancia / periodo) * periodo; inicio < fin; inicio += periodo) {
      const a = Math.max(inicio, distancia), b = Math.min(inicio + marca, fin);
      if (a < b) segmentos.push([punto(a), punto(b)]);
    }
    distancia = fin;
  }
  return segmentos;
}

function datosLamina({ titulo, lamina, vistas, filas, notas, perfil, sinEscala }, meta) {
  const dibujo = componer(vistas, perfil, sinEscala);
  const { escala, extension, k, trazos, rotulos } = dibujo;
  const referencia = perfil ? escala.escalaH : escala;
  const orden = 10 ** Math.floor(Math.log10(referencia / 20));
  const longitudBarra = sinEscala ? 0 : [1, 2, 5, 10].find((n) => n * orden * k >= 20) * orden;
  const subtitulo = textoEscala(escala);
  return {
    titulo, subtitulo, escala, extension, filas, notas, longitudBarra,
    cajetin: { proyecto: meta.proyecto || 'OBRA HIDRÁULICA', contenido: titulo,
      elaborado: meta.usuario, lamina, fecha: meta.fecha },
    figura: (P) => figuraSvg(dibujo, P),
    entidades(emitir) {
      // El viewport DXF tiene una única escala. Las ordenadas del perfil se
      // representan exageradas en modelo para conservar H y V en la impresión.
      const modelo = ([x, y]) => [x / k, y / k];
      const herramientas = dibujoModelo(emitir, (mm) => mm / k);
      const { hatch, polilinea, texto } = herramientas;
      for (const { puntos, capa, trazo, relleno } of trazos) {
        if (relleno) {
          const color = capa === OBRA ? AZUD_RELLENO : AGUA_CLARA;
          hatch(capa, puntos.map(modelo), 151, undefined, parseInt(color.slice(1), 16));
          continue;
        }
        for (const segmento of trazo ? segmentosTrazo(puntos, trazo) : [puntos]) {
          polilinea(capa, segmento.map(modelo));
        }
      }
      for (const { p, valor, h, capa, alineacion, giro } of rotulos) texto(capa, modelo(p), valor, h, alineacion, giro);
      if (sinEscala) return;
      const x = -ZONA.w / 2 + 6;
      const y = -ZONA.h / 2 + 6 - (vistas[0].centroPapel ? EXTENSION_INFERIOR_OBRAS : 0);
      dibujarBarra(herramientas, modelo([x, y]), longitudBarra, 1 / k);
    },
  };
}

function corteResalto(seccion, dims, y) {
  const corte = vista('CORTE EN y₂');
  corte.anchoMaximo = (ZONA.w - 58 - 44) / 2;
  const H = seccion === 'circular' ? dims.D : y;
  const b = seccion === 'rectangular' || seccion === 'trapezoidal' ? dims.b : 0;
  const { interior, mojada, agua } = geometria({ seccion, b, H, y, diametro: dims.D, p: dims.p,
    entrada: { z: seccion === 'rectangular' ? 0 : dims.z ?? 0, revestimiento: 'tierra' } });
  corte.agua(mojada, 'corte-agua');
  corte.linea(OBRA, interior);
  corte.linea(AGUA, agua);
  corte.nivelAgua([0, y]);
  const { xmin, w } = limites(corte.trazos);
  const xmax = xmin + w;
  corte.cota([xmax, 0], [xmax, y], `y₂ = ${metros(y)}`, { dx: 5, rotuloX: 11 });
  if (seccion === 'circular') {
    corte.cota([xmin, 0], [xmin, H], `D = ${metros(H)}`, { dx: -5, rotuloX: -11 });
  } else if (b > 0) {
    corte.cota([-b / 2, 0], [b / 2, 0], `b = ${metros(b)}`, { dy: -6, rotuloY: -4 });
  } else {
    corte.cota([xmin, 0], [xmax, 0], `T = ${metros(w)}`, { dy: -6, rotuloY: -4 });
  }
  return corte;
}

function resalto(r) {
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
  perfil.texto([L * 0.43, r.y1 / 2], 'Superficie esquemática', { dy: 0 });
  perfil.cota([antes, 0], [antes, r.y1], `y₁ = ${metros(r.y1)}`, { dx: -6, rotuloX: -11 });
  perfil.cota([despues, 0], [despues, r.y2], `y₂ = ${metros(r.y2)}`, { dx: 7, rotuloX: 12 });
  perfil.cota([despues, r.E2], [despues, r.E1], `ΔE = ${metros(r.dE)}`, { dx: 7, rotuloX: 12, rotuloY: 0 });
  perfil.cota([0, 0], [L, 0], r.L == null ? 'L no calculada' : `L = ${metros(L)}`, { dy: -12 });
  return {
    titulo: 'RESALTO HIDRÁULICO', lamina: 'RH-01', vistas: [perfil, corteResalto(seccion, dims, r.y2)],
    filas: [['Sección', NOMBRES_SECCION[seccion]], ['Caudal Q', caudal(Q)],
      ['Tirante y₁', metros(r.y1)], ['Tirante y₂', metros(r.y2)], ['Tirante crítico yc', metros(r.yc)],
      ['Froude Fr₁', num(r.Fr1)], ['Froude Fr₂', num(r.Fr2)], ['Pérdida ΔE', metros(r.dE)],
      ['Eficiencia E₂/E₁', num(r.eficiencia)], ['Longitud L', metros(r.L)], ['Tipo de resalto', r.tipo],
      ['Estado de L', r.estadoL ?? 'No calculada']],
    notas: ['Superficie del resalto representada por una curva esquemática.',
      'M = Q²/(g·A) + A·ȳ. Villón, HCanales 3.0, ecuación general del resalto.',
      r.fuenteL ? `${r.estadoL} · ${r.fuenteL} · verificar.` : 'Extensión gráfica = 10·(y₂ − y₁).',
      ...r.avisos],
  };
}

function remanso(r) {
  const { entrada: e, filas, yn, yc, L } = r;
  const final = filas.at(-1);
  const directo = r.metodo === 'directo';
  const perfil = vista();
  const fondo = (x) => -e.S0 * x;
  const nivel = ({ x, y }) => [x, fondo(x) + y];
  const xs = filas.map(({ x }) => x);
  const minX = xs.reduce((a, b) => Math.min(a, b));
  const maxX = xs.reduce((a, b) => Math.max(a, b));
  const extremos = [minX, maxX];
  perfil.linea(FONDO, extremos.map((x) => [x, fondo(x)]));
  perfil.linea(AGUA, L ? filas.map(nivel) : [[0, 0], nivel(final)]);
  for (const [y, trazo] of [[yn, [6, 3]], [yc, [1, 3]]]) {
    if (Number.isFinite(y) && minX !== maxX) perfil.linea(TEXTO, extremos.map((x) => nivel({ x, y })), trazo);
  }
  const estaciones = filas.filter((_, i) => i % 5 === 0 || i === filas.length - 1)
    .sort((a, b) => b.x - a.x);
  const cajas = limites(perfil.trazos);
  const { escalaH, escalaV } = escalasDibujo(cajas.w, cajas.h, 1, true);
  const alturaRotulo = 2.2;
  const separacionColumnas = 2 * alturaRotulo;
  const margenEstacion = 1.5 * alturaRotulo;
  const separacionEstaciones = separacionColumnas + 2 * margenEstacion;
  let anterior = Infinity;
  for (const f of estaciones) {
    // Ambas columnas quedan a la izquierda de la línea de estación.
    if ((anterior - f.x) * 1000 / escalaH < separacionEstaciones) continue;
    anterior = f.x;
    const distancia = Math.round(maxX - f.x);
    const progresiva = `${Math.floor(distancia / 1000)}+${String(distancia % 1000).padStart(3, '0')}`;
    const p = [f.x, fondo(f.x)];
    perfil.linea(COTA, [p, nivel(f)]);
    const estilo = { dy: -2, h: alturaRotulo, giro: -90, alineacion: 0 };
    perfil.texto(p, progresiva, { ...estilo, dx: -margenEstacion - separacionColumnas });
    perfil.texto(p, `y = ${num(f.y, 2)} m`, { ...estilo, dx: -margenEstacion });
  }
  perfil.texto([minX + cajas.w / 2, cajas.ymin], 'Progresivas desde la sección de control (aguas abajo)',
    { dy: -Math.min(25, 70 - cajas.h * 500 / escalaV) });
  return {
    titulo: 'PERFIL DE FLUJO GRADUALMENTE VARIADO', lamina: 'RM-01', vistas: [perfil], perfil: true,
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
  };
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
  corte.cota([0, 0], [0, a], `a = ${metros(a)}`, { dx: -3, rotuloX: -12, rotuloY: -4 });
  corte.cota([salida, 0], [salida, y2], `Cc·a = ${metros(y2)}`, { dx: 6, rotuloX: 13 });
  corte.texto([vena, 0], 'esquemático', { dy: -11 });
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
  // Coordenadas de papel para la planta esquemática, sin dimensiones asumidas.
  const planta = vista('PLANTA ESQUEMÁTICA S/E');
  for (const lado of [-1, 1]) planta.linea(OBRA,
    [[-78, lado * 25], [-20, lado * 10], [22, lado * 10], [75, lado * 23]]);
  planta.linea(AGUA, [[-42, -16], [-42, 16]], [6, 3]);
  planta.texto([-44, 16], `Medición Ha = ${metros(r.Ha)}`, { dy: 12 });
  planta.cota([20, -10], [20, 10], `W = ${metros(r.entrada.W)}`, { dx: 20, rotuloX: 12 });
  return [planta];
}

function cotaVertical(v, x, base, altura, nombre, dx, rotuloY = 0, rotuloX = -2) {
  v.cota([x, base], [x, base + altura], `${nombre} = ${metros(altura)}`,
    { dx, rotuloX, rotuloY, giro: 90 });
}

function cimacio(r) {
  const { L, N } = r.entrada;
  const { h, He, Hd, Le } = r;
  const { P, cresta, pie, talud } = perfilCimacio(r);
  const antes = -Math.max(P / 2, Hd, h);
  const despues = pie[0] + Math.max(P / 3, Hd);
  const corte = vista('CORTE LONGITUDINAL');
  corte.anchoVentana = 125;
  corte.linea(FONDO, [[antes, 0], [0, 0], pie, [despues, pie[1]]]);
  corte.linea(OBRA, [[0, 0], ...cresta]);
  if (talud) {
    corte.linea(OBRA, [cresta.at(-1), pie], [3, 1.5]);
    corte.texto([pie[0], pie[1]], 'Talud 0.7H:1V esquemático', { dx: -12, dy: -8 });
  }
  corte.linea(AGUA, [[antes, P + h], [0, P + h], ...cresta.slice(0, 1)]);
  const finEnergia = pie[0] || despues;
  corte.linea(TEXTO, [[0, P + He], [finEnergia, P + He]], [5, 2]);
  corte.texto([finEnergia / 2, P + He], `Energía He = ${metros(He)}`);
  corte.linea(COTA, [[antes, P], [0, P]]);
  cotaVertical(corte, antes, P, h, 'h', -7);
  corte.cota([0, P - Hd], [0, P], `Hd = ${metros(Hd)}`,
    { dx: -8, rotuloX: -11, rotuloY: -12 });
  cotaVertical(corte, despues, 0, P, 'P', 9, 0, 5);

  const elevacion = vista('ELEVACIÓN AGUAS ABAJO');
  elevacion.anchoVentana = 102;
  elevacion.linea(OBRA, [[0, 0], [0, P], [L, P], [L, 0], [0, 0]]);
  const semipila = Math.min(L / (N + 1) * 0.12, Hd * 0.1);
  for (let i = 1; i <= N; i++) {
    const x = L * i / (N + 1);
    elevacion.linea(OBRA, [[x - semipila, 0], [x - semipila, P + h],
      [x + semipila, P + h], [x + semipila, 0]]);
  }
  if (!N) elevacion.texto([L / 2, 0], 'Sin pilas (N = 0)', { dy: -20 });
  const inicio = (L - Le) / 2;
  elevacion.cota([0, 0], [L, 0], `L = ${metros(L)}`, { dy: -11 });
  const nivelCota = N ? P + h : P;
  elevacion.cota([inicio, nivelCota], [inicio + Le, nivelCota], `L′ = ${metros(Le)}`, { dy: 6 });

  const fuente = r.coeficientes.find(({ nombre }) => nombre.startsWith('Perfil WES')).fuente;
  return {
    vistas: [corte, elevacion],
    filas: [['Longitud L', metros(L)], ['Carga h', metros(h)], ['Energía He', metros(He)],
      ['Carga de diseño Hd', metros(Hd)], ['Altura P', metros(r.entrada.P)], ['Pilas N', String(N)],
      ['Longitud efectiva Le', metros(Le)]],
    notas: ['Perfil WES: x^1.85 = 2·Hd^0.85·y.', fuente,
      'Paramento vertical aguas arriba esquemático. Perfil WES dibujado aguas abajo.',
      ...(r.entrada.P === undefined ? ['P no indicado: altura esquemática'] : []),
      ...(N ? ['Dimensiones y ubicación de pilas esquemáticas.'] : [])],
  };
}

function crestaAncha(r) {
  const { b, Lc, h2 } = r.entrada;
  const { P, nariz, radio, yc, antes, despues, agua } = perfilCrestaAncha(r);
  const corte = vista('CORTE LONGITUDINAL');
  corte.anchoVentana = 125;
  corte.linea(FONDO, [[antes, 0], [despues, 0]]);
  corte.linea(OBRA, [[0, 0], ...nariz, [Lc, P], [Lc, 0]]);
  corte.linea(AGUA, agua);
  if (h2 !== undefined) corte.linea(AGUA, [[Lc, P + h2], [despues, P + h2]]);
  cotaVertical(corte, antes / 2, P, r.h, 'h', -6, -6);
  cotaVertical(corte, 0, 0, P, 'P', -8);
  cotaVertical(corte, Lc, P, yc, 'yc', 10, 0, 5);
  corte.cota([0, 0], [Lc, 0], `Lc = ${metros(Lc)}`, { dy: -10, rotuloY: -4 });
  corte.texto([Lc / 2, 0], `Radio de nariz esquemático: ${metros(radio)}`, { dy: -22 });

  const elevacion = vista('ELEVACIÓN AGUAS ABAJO');
  elevacion.anchoVentana = 80;
  elevacion.linea(OBRA, [[0, 0], [0, P], [b, P], [b, 0], [0, 0]]);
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

function flecha(v, inicio, fin, etiqueta, rotulo, dyRotulo = 3) {
  const [x, y] = fin;
  const dx = (x - inicio[0]) * 0.25, dy = (y - inicio[1]) * 0.25;
  v.linea(AGUA, [inicio, fin]);
  v.linea(AGUA, [[x - dx + dy / 2, y - dy - dx / 2], fin, [x - dx - dy / 2, y - dy + dx / 2]]);
  v.texto(rotulo, etiqueta, { dy: dyRotulo });
}

function lateral(r) {
  const { B, P } = r.entrada;
  const { L, E, y1, y2 } = r;
  const planta = vista('PLANTA DEL CANAL');
  planta.anchoVentana = 105;
  planta.linea(OBRA, [[-B, B], [L + B, B]]);
  planta.linea(OBRA, [[-B, 0], [0, 0]]);
  planta.linea(OBRA, [[L, 0], [L + B, 0]]);
  planta.linea(FONDO, [[-B, B / 2], [L + B, B / 2]], [3, 2]);
  cotaVertical(planta, -B, 0, B, 'B', -7);
  flecha(planta, [-0.85 * B, B / 2], [-0.15 * B, B / 2], 'Q₁', [-B / 2, B / 2]);
  flecha(planta, [L + 0.15 * B, B / 2], [L + 0.85 * B, B / 2], 'Q₂', [L + B / 2, B / 2]);
  flecha(planta, [L / 2, B / 3], [L / 2, -B / 2], 'Q vertido', [L / 2, -B / 2], -5);

  const corte = vista('PERFIL DEL VERTEDERO');
  corte.anchoVentana = 85;
  corte.exagerarVertical = true;
  const superficie = perfilLateral(r);
  corte.agua([[0, 0], ...superficie, [L, 0]]);
  corte.linea(FONDO, [[0, 0], [L, 0]]);
  if (P > 0) corte.linea(OBRA, [[0, 0], [0, P], [L, P], [L, 0]]);
  corte.linea(AGUA, superficie, undefined, 'superficie-lateral');
  corte.linea(TEXTO, [[0, E], [L, E]], [5, 2]);
  corte.texto([L / 2, E], `Línea de energía E = ${metros(E)}`);
  corte.texto([L / 2, y1], 'Superficie esquemática', { dy: -6 });
  cotaVertical(corte, 0, 0, y1, 'y₁', -7);
  cotaVertical(corte, L, 0, y2, 'y₂', 19, 0, 5);
  cotaVertical(corte, L, 0, P, 'P', 7, 0, 5);
  corte.cota([0, 0], [L, 0], `L = ${metros(L)}`, { dy: -10 });
  return {
    vistas: [planta, corte],
    filas: [['Ancho B', metros(B)], ['Altura P', metros(P)], ['Caudal Q₁', caudal(r.Q1)],
      ['Tirante y₁', metros(y1)], ['Longitud L', metros(L)], ['Energía E', metros(E)],
      ['Froude F₁', num(r.F1)], ['Tirante y₂', metros(y2)], ['Caudal Q₂', caudal(r.Q2)]],
    notas: ['Perfil lateral esquemático entre los tirantes de la solución de De Marchi.'],
  };
}

const VISTAS_AFORO = { francis: vertedero, thomson: vertedero, compuerta, orificio, parshall };
const LAMINAS_VERTEDEROS = { creager: cimacio, crestaAncha, lateral };

const CAMPOS_AFORO = {
  L: 'Longitud de cresta L', N: 'Contracciones N', h: 'Carga h', W: 'Garganta W',
  Ha: 'Carga Ha', Hb: 'Carga Hb', b: 'Ancho b', a: 'Abertura a', y1: 'Tirante y₁',
  forma: 'Forma', diametro: 'Diámetro', ancho: 'Ancho', alto: 'Alto',
};

function caudales(r) {
  if (!r.ok) throw new RangeError('Se requiere un aforo calculado.');
  const { tipo, entrada, variableResuelta } = r;
  const titulo = TITULOS_AFORO[tipo];
  const sinEscala = tipo === 'parshall';
  const especial = LAMINAS_VERTEDEROS[tipo]?.(r);
  const vistas = especial?.vistas ?? VISTAS_AFORO[tipo](r);
  const datos = especial?.filas ?? Object.entries(entrada).filter(([k]) => Object.hasOwn(CAMPOS_AFORO, k))
    .map(([k, v]) => [CAMPOS_AFORO[k], k === 'N' ? String(v) : k === 'forma' ? v : metros(v)]);
  return {
    titulo, lamina: 'AF-01', vistas, sinEscala,
    filas: [...(especial ? [] : [['Estructura', titulo.replace('VERTEDERO ', '').replace('AFORADOR ', '').toLowerCase()]]),
      ...datos, [tipo === 'lateral' ? 'Q vertido' : 'Caudal Q', caudal(r.Q)],
      ['Variable resuelta', variableResuelta ? `${variableResuelta} = ${metros(r[variableResuelta])}` : 'Q'],
      ...r.coeficientes.map(({ nombre, valor, estado }) =>
        [nombre === 'Factor de contracción lateral' ? 'Factor de contracción' : nombre, `${num(valor)} · ${estado}`])],
    notas: [
      ...(especial?.notas ?? []),
      ...(sinEscala ? ['Dimensiones completas según USBR, Water Measurement Manual; no se dibujan a escala en esta versión']
        : especial ? [] : ['Las extensiones de placa, muro y superficie libre sin cota son esquemáticas.']),
      ...r.avisos.filter((aviso) => tipo !== 'creager' || !aviso.startsWith('Se calcula solo el perfil aguas abajo')),
    ],
  };
}

const grados = (x) => Number.isFinite(x) ? `${num(x, 2)}°` : '—';

function vistaObra(titulo, anchoVentana, altoVentana, centroPapel, tituloPapel, exagerarVertical = false) {
  return Object.assign(vista(titulo), { anchoVentana, altoVentana, centroPapel, tituloPapel, exagerarVertical });
}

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

function plantaToma({ B, azud, transicion, alfa }) {
  const planta = vistaObra('PLANTA GENERAL · RÍO Y AZUD', 111, 74, [-65, 24], 71);
  const angulo = (alfa ?? 90) * Math.PI / 180;
  const espesorVentana = B; // Espesor esquemático en planta.
  const P = (ancho, x) => [
    espesorVentana + x * Math.sin(angulo) - ancho * Math.cos(angulo),
    x * Math.cos(angulo) + ancho * Math.sin(angulo),
  ];
  const L = azud?.L ?? 2 * B;
  const margen = Math.max(L / 7, B);
  const aguasArriba = -margen - B;
  const aguasAbajo = margen + B;
  const semi = B / 2;
  const azudY = semi + margen / 4;
  planta.agua([[-L, aguasArriba], [0, aguasArriba], [0, aguasAbajo], [-L, aguasAbajo]]);
  planta.linea(FONDO, [[-L, aguasArriba], [-L, aguasAbajo]]);
  planta.linea(FONDO, [[0, aguasArriba], [0, -semi]]);
  planta.linea(FONDO, [[0, semi], [0, aguasAbajo]]);
  planta.linea(COTA, [[-L / 2, aguasArriba], [-L / 2, azudY - margen / 6]], [3, 2], 'eje-rio');
  flecha(planta, [-L * 0.68, -margen], [-L * 0.68, semi], 'Flujo', [-L * 0.68, -margen], -4);
  if (azud) {
    planta.linea(OBRA, [[-L, azudY], [0, azudY]], undefined, 'azud-en-planta');
    planta.linea(OBRA, [[-L, azudY], [-L, azudY + margen / 9],
      [0, azudY + margen / 9], [0, azudY]]);
    planta.cota([-L, azudY], [0, azudY], `L azud = ${metros(L)}`, { dy: 8 });
  }
  planta.linea(OBRA, [[0, -semi], [espesorVentana, -semi], [espesorVentana, semi],
    [0, semi], [0, -semi]], undefined, 'ventana-en-planta');
  const puntos = transicion?.L > 0 ? transicion.puntos : [{ x: 0, ancho: B }, { x: B, ancho: B }];
  for (const lado of [-1, 1]) planta.linea(OBRA, puntos.map(({ x, ancho }, i) =>
    i === 0 ? [espesorVentana, lado * semi] : P(lado * ancho / 2, x)));
  planta.linea(COTA, [[espesorVentana, 0], P(0, puntos.at(-1).x)], [2, 1], 'eje-toma-general');
  const guia = [espesorVentana * 0.8, -B * 1.45];
  planta.linea(COTA, [[espesorVentana / 2, -semi], guia], undefined, 'guia-ventana');
  planta.texto(guia, 'Ventana', { dy: -3 });
  return planta;
}

function detalleToma({ B, b, n, transicion, alfa, entrada: { barrote } }) {
  const detalle = vistaObra('DETALLE DE VENTANA Y TRANSICIÓN', 91, 56, [61, 22], 71);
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
    detalle.linea(COTA, [[0, 0], [0, -radio]], [2, 1], 'eje-toma');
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

function corteAzud(azud) {
  const { P, h, colchon } = azud;
  const { cresta, pie, talud } = perfilCimacio({ entrada: { P }, Hd: h, perfil: azud.perfil ?? perfilCreager(h) });
  const corte = vistaObra('CORTE DEL AZUD', 120, 61, [48, -60], -19, true);
  const antes = -2 * h;
  const [x] = pie;
  const { d1, d2, Y, longitud } = colchon?.segunda ?? {};
  const fondo = -(Y ?? 0);
  const fin = x + (longitud ?? h);
  const aguasAbajo = fin + h;
  const cara = talud ? [...cresta, pie] : cresta;
  const base = Math.min(fondo, 0);
  const cuerpo = [[0, base], ...cara];
  if (base < 0) cuerpo.push([x, base]);
  const superficie = [[antes, P + h]];
  if (colchon) {
    const entrada = x + longitud * 0.12;
    const resalto = x + longitud * 0.72;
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
      { rotuloX: 13, rotuloY: 1 });
    const nivelD2 = fondo + d2;
    corte.cota([resalto, fondo], [resalto, nivelD2], `d₂ = ${metros(d2)}`,
      { giro: 90, rotuloX: -3 });
    corte.linea(COTA, [[fin - longitud / 7, 0], [fin, 0]], [1, 2], 'nivel-cauce');
    if (Y !== 0) corte.cota([fin, fondo], [fin, 0], `Y = ${metros(Y)}`,
      { dx: 5, rotuloX: 16, rotuloY: 0 });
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
  return corte;
}

function tomaLateral(r) {
  const { H, Z, M, K } = r.entrada;
  const interior = H - Z;
  const corte = vistaObra('CORTE POR LA VENTANA', 77, 51, [r.azud ? -79 : 0, -61], -20, true);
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
    const guia = [x, nivel - H * 0.13];
    corte.linea(COTA, [[x, nivel], guia], undefined, 'guia-nivel-ventana');
    corte.texto(guia, rotulo, { dy: -4, h: 2.2 });
  }
  corte.texto([0, dintel], 'Dintel esquemático', { dy: 3, h: 2.2 });
  corte.texto([0, 0], 'Umbral', { dy: -5 });
  cotaVertical(corte, izq, 0, H, 'H', -8);
  // Las referencias horizontales llevan los dos niveles hasta la misma vertical.
  corte.linea(COTA, [[-H / 2, H], [der, H]], [1, 2]);
  corte.cota([der, H], [der, interior], `Z = ${metros(Z)}`,
    { dx: 8, rotuloX: 5, giro: 90 });

  const { d1, d2, Y, longitud } = r.azud?.colchon?.segunda ?? {};
  const coef = (nombre) => r.coeficientes.find((c) => c.nombre === nombre);
  const estado = (nombre, valor) => `${num(valor)} · ${coef(nombre)?.estado ?? '—'}`;
  const pareja = (a, b) => {
    const primero = coef(a), segundo = coef(b);
    return `${num(primero.valor)} / ${num(segundo.valor)} · ${primero.estado}`;
  };
  const vistas = [plantaToma(r), detalleToma(r), corte];
  if (r.azud) vistas.push(corteAzud(r.azud));
  return {
    titulo: 'TOMA LATERAL CON AZUD', vistas,
    filas: [
      ['Caudal Q', caudal(r.Q)], ['Carga H / desnivel Z', `${metros(H)} / ${metros(Z)}`],
      ['Sumergencia s', estado('s', r.s)], ['Coeficiente M', estado('M', M)],
      ['Coeficiente K', estado('K por barrotes', K)], ['Anchos b / B', `${metros(r.b)} / ${metros(r.B)}`],
      ['Espacios n / ángulo α', `${r.n} / ${grados(r.alfa)}`], ['Longitud de transición', metros(r.transicion?.L)],
      ['Anchos de transición (m)', r.transicion?.puntos.map(({ ancho }) => num(ancho)).join(' / ') ?? '—'],
      ['Carga H₀', metros(r.azud?.H0)], ['Tirantes d₁ / d₂', `${metros(d1)} / ${metros(d2)}`],
      ['Colchón Y / longitud', `${metros(Y)} / ${metros(longitud)}`],
      ...(r.azud ? [['C / Ka del azud', pareja('C del azud', 'Ka (longitud neta)')]] : []),
      ...(r.azud?.colchon ? [['k contraído / Kc', pareja('k del tirante contraído', 'Kc')]] : []),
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
  const corte = vistaObra('CORTE DEL AZUD POR LA REJILLA', 108, 87, [-69, 15], 71);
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

  const colector = vistaObra('FONDO DE LA GALERÍA · d SALIDA', 106, 74, [62, 15], 71, true);
  const fondo = r.galeria.map(({ x, d }) => [x, -d]);
  const espesorFondo = profundidad / 8;
  colector.linea(OBRA, [fondo[0], [0, -espesorFondo],
    ...fondo.slice(1).map(([x, y]) => [x, y - espesorFondo]), fondo.at(-1)]);
  colector.linea(OBRA, fondo, undefined, 'fondo-colector');
  colector.linea(AGUA, [[0, 0], [b, 0]]);
  cotaVertical(colector, b, -profundidad, profundidad, 'd salida', 5, 0, 4);

  const planta = vistaObra('PLANTA DE LA REJILLA', 158, 36, [-46, -62], -31);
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
  planta.cota([0, 0], [b, 0], `b = ${metros(b)}`, { dy: -7, rotuloY: -4 });
  planta.texto([b / 2, x], cantidad > 60 ? `Barrotes esquemáticos (${cantidad} en total)` : 'Barrotes a escala', { dy: 5 });
  if (cantidad > 60) planta.texto([b / 2, 0], 'Distribución de barrotes sin escala', { dy: -16 });
  const detalle = vistaObra('DETALLE DE BARROTES', 77, 42, [84, -66], -31);
  for (const inicio of [0, a + t]) {
    detalle.linea(OBRA, [[inicio, 0], [inicio, a + t], [inicio + t, a + t], [inicio + t, 0], [inicio, 0]]);
  }
  detalle.cota([t, a + t], [t + a, a + t], `a = ${metros(a)}`, { dy: 6 });
  detalle.cota([0, 0], [t, 0], `t = ${metros(t)}`, { dy: -7, rotuloY: -4 });
  return {
    titulo: 'TOMA TIROLESA (REJILLA DE FONDO)', vistas: [corte, colector, planta, detalle],
    filas: [['Caudal Qdis', caudal(Qdis)], ['Caudal Qmax', caudal(Qmax)], ['Coeficiente c', num(r.c)],
      ['Coeficiente k', num(r.k)], ['Coeficiente μ', num(mu)], ['Tirante h', metros(r.h)],
      ['Luz a / barrote t', `${metros(a)} / ${metros(t)}`], ['Longitud Lnec', metros(r.Lnec)],
      ['Longitud Ldiseño', metros(r.Ldiseno)], ['Longitud L adoptada', metros(L)],
      ['Captación Qcap', caudal(r.Qcap)], ['Longitud de contraste (French)', metros(r.L_FC)]],
    notas: ['Planilla Bocatoma Cargachi, GTZ (1989) y Krochin. Contraste según French, ec. 6.4.28.',
      'Corte por la salida de la galería. Perfil del fondo referido a su lámina de agua. Contorno del azud esquemático.'],
  };
}

function tomaGaleria(r) {
  const { K, H, h, R, Lgaleria } = r.entrada;
  const corte = vistaObra('CORTE DEL ACUÍFERO', 213, 66, [0, 26], 71, true);
  const curva = Array.from({ length: 21 }, (_, i) => {
    const x = R * (i - 10) / 10;
    return [x, Math.sqrt(h ** 2 + (H ** 2 - h ** 2) * Math.abs(x) / R)];
  });
  corte.agua([[-R, 0], ...curva, [R, 0]]);
  corte.linea(AGUA, curva, undefined, 'curva-dupuit');
  corte.linea(FONDO, [[-R, 0], [R, 0]]);
  const semidren = R * 0.035;
  corte.linea(OBRA, [[-semidren, h], [-semidren, 0], [semidren, 0], [semidren, h]]);
  corte.linea(AGUA, [[-semidren, h], [semidren, h]]);
  corte.texto([0, h], 'Dren esquemático', { dy: 19 });
  corte.texto([-R / 2, 0], 'Fondo impermeable', { dy: 4 });
  const [xNivel, yNivel] = curva[16];
  const guia = [xNivel - R / 12, yNivel + H / 8];
  corte.linea(COTA, [curva[16], guia]);
  corte.texto(guia, 'Nivel freático', { dy: 2 });
  corte.cota([semidren, 0], [semidren, h], `h = ${metros(h)}`, { dx: 8, rotuloX: 11, rotuloY: 0 });
  cotaVertical(corte, -R, 0, H, 'H', -6);
  for (const lado of [-1, 1]) corte.cota([0, 0], [lado * R, 0], `R = ${metros(R)}`, { dy: -8, rotuloY: -4 });

  const perfil = vistaObra('PERFIL ESQUEMÁTICO DEL DREN', 202, 45, [0, -59], -25, true);
  perfil.agua([[0, 0], [Lgaleria, 0], [Lgaleria, h], [0, h]]);
  perfil.linea(OBRA, [[0, h], [0, 0], [Lgaleria, 0], [Lgaleria, h]]);
  perfil.linea(AGUA, [[0, h], [Lgaleria, h]]);
  perfil.linea(COTA, [[0, h / 2], [Lgaleria, h / 2]], [3, 2]);
  perfil.texto([Lgaleria / 2, h / 2], 'Eje del dren', { dy: 3 });
  perfil.texto([Lgaleria / 2, h], 'Lámina de agua', { dy: 3 });
  cotaVertical(perfil, Lgaleria, 0, h, 'h', 7, 0, 4);
  perfil.cota([0, 0], [Lgaleria, 0], `L = ${metros(Lgaleria)}`, { dy: -8, rotuloY: -4 });
  return {
    titulo: 'GALERÍA FILTRANTE', vistas: [corte, perfil], perfil: true,
    filas: [['Conductividad K', `${Number(K.toPrecision(7))} m/s`], ['Nivel freático H', metros(H)],
      ['Tirante h', metros(h)], ['Radio R', metros(R)], ['Aporte unitario q', `${Number(r.q.toPrecision(7))} m³/s/m`],
      ['Caudal Q', caudal(r.Q)], ['Longitud de galería', metros(Lgaleria)]],
    notas: ['Dupuit (1863), y(x) = √(h² + (H² − h²)·x/R), con x medido desde el dren hacia cada lado.',
      'Perfil longitudinal esquemático con el tirante h de cálculo.'],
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
  const inicioUmbral = umbral ? fin - espesor : fin;
  const coronacion = fondo + (umbral?.altura ?? 0);
  const nivel = fondo + tiranteRequerido;
  const resalto = [[x, z + y1], [x + LB / 4, z + y1],
    [x + 0.65 * LB, nivel], [salida, nivel]];
  v.agua([...resalto, salidaDelFondo, [fin, z], [fin, coronacion],
    [inicioUmbral, coronacion], [inicioUmbral, fondo], [x, fondo]]);
  const basePoza = fondo - y1;
  v.linea(OBRA, [pie, [x, fondo], [inicioUmbral, fondo], [inicioUmbral, coronacion],
    [fin, coronacion], [fin, basePoza], [x - espesor, basePoza], [x - espesor, z], pie], undefined, 'solera-poza');
  if (umbral) {
    v.linea(OBRA, [[inicioUmbral, fondo], [inicioUmbral, coronacion], [fin, coronacion],
      [fin, fondo], [inicioUmbral, fondo]], undefined, 'umbral-poza');
    const cima = [inicioUmbral + espesor / 2, coronacion];
    const guia = [inicioUmbral - 2 * espesor, coronacion + 2 * y1];
    v.linea(COTA, [cima, guia], undefined, 'guia-umbral');
    v.texto(guia, 'Umbral', { dx: -1, dy: 2, h: 2.2 });
  }
  v.linea(OBRA, [[fin, coronacion], [fin, z], salidaDelFondo]);
  v.linea(AGUA, resalto, [3, 2]);
  // El espesor longitudinal de las piezas se representa esquemáticamente.
  for (const [pieza, inicio, nombre, id, avance, desnivel] of [
    [bloques, x + (bloques?.retiroPared ?? 0), 'Bloques', 'bloques-poza', espesor, 4 * y1],
    [dentellones, x + (dentellones?.posicion ?? 0), 'Dentellones', 'dentellones-poza', espesor, y1],
  ]) {
    if (!pieza) continue;
    const cima = fondo + pieza.altura;
    v.linea(OBRA, [[inicio, fondo], [inicio, cima], [inicio + espesor, cima],
      [inicio + espesor, fondo], [inicio, fondo]], undefined, id);
    const origen = [inicio + espesor / 2, cima];
    const guia = [origen[0] + avance, cima + desnivel];
    v.linea(COTA, [origen, guia]);
    v.texto(guia, nombre, { dy: 2, h: 2.2 });
  }
  v.cota([x, fondo], [fin, fondo], `LB = ${metros(LB)}`, { dy: -8, rotuloY: -4 });
  cotaVertical(v, salida, fondo, tiranteRequerido, 'T req.', 21, 3, 4);
  v.linea(COTA, [[fin, fondo], [salida, fondo]], [1, 2]);
  if (deltaZ > 0) {
    v.cota([salida, fondo], [salida, z], `ΔZ = ${metros(deltaZ)}`,
      { dx: 5, rotuloY: -15 });
  }

}

function rapidaLisa(r) {
  const { Q, b, n, S0 } = r.entrada;
  const { perfil: filas, poza } = r;
  const salida = filas.at(-1);
  const perfil = vistaObra('PERFIL LONGITUDINAL', 230, 93, [-12, 15], 71, true);
  const solera = ({ x, cota }) => cota === undefined ? -S0 * x : cota - filas[0].cota;
  const puntos = (campo) => filas.map((f) => [f.x, solera(f) + (f[campo] ?? 0)]);
  const fondo = puntos();
  perfil.agua([...puntos('d'), ...[...fondo].reverse()]);
  perfil.linea(OBRA, fondo);
  perfil.linea(AGUA, puntos('d'));
  perfil.linea(AGUA, puntos('da'), [3, 1.5]);
  perfil.linea(OBRA, puntos('muroAire'));
  const [xPie, zPie] = fondo.at(-1);
  pozaEnPerfil(perfil, r, [xPie, zPie]);
  perfil.linea(OBRA, puntos('muro'), [1, 1], 'muro-claro');
  perfil.cota([xPie, zPie], [xPie, zPie + salida.muro], `Muro claro = ${metros(salida.muro)}`,
    { id: 'altura-muro-claro', dx: -6, rotuloX: 25, rotuloY: 14 });
  const { escalaH, escalaV } = escalaVentana(perfil, limites(perfil.trazos), true);
  let anterior = -Infinity;
  for (const [i, f] of filas.entries()) {
    if (i % 5 !== 0 && i !== filas.length - 1) continue;
    if ((f.x - anterior) * 1000 / escalaH < 13) continue;
    anterior = f.x;
    const p = [f.x, solera(f)];
    perfil.linea(COTA, [p, [f.x, p[1] - escalaV * 0.0028]]);
    perfil.texto(p, num(f.x, 2), { dx: i === filas.length - 1 ? -7 : 0, dy: -6, h: 2.1 });
  }
  perfil.texto([0, filas[0].muroAire], `S₀ = ${num(S0)} m/m`, { dy: 5, alineacion: 0 });

  const corte = vistaObra('CORTE AL PIE', 114, 45, [-37, -64], -32);
  const { d, da, muro, muroAire } = salida;
  corte.agua([[0, 0], [b, 0], [b, d], [0, d]]);
  corte.linea(OBRA, [[0, muroAire], [0, 0], [b, 0], [b, muroAire]]);
  corte.linea(AGUA, [[0, d], [b, d]]);
  corte.linea(AGUA, [[0, da], [b, da]], [3, 1.5]);
  cotaVertical(corte, 0, 0, d, 'd', -7, 7);
  cotaVertical(corte, b, 0, da, 'da', 7, 7, 4);
  cotaVertical(corte, b, 0, muroAire, 'Muro con aire', 24, 0, 6);
  cotaVertical(corte, 0, 0, muro, 'Muro claro', -21, 0, -3);
  corte.cota([0, 0], [b, 0], `b = ${metros(b)}`, { dy: -7, rotuloY: -4 });
  return {
    titulo: 'RÁPIDA Y POZA DISIPADORA', vistas: [perfil, corte], perfil: true,
    filas: [['Caudal Q', caudal(Q)], ['Ancho b', metros(b)], ['Rugosidad n', num(n, 5)],
      ['Pendiente S₀', `${num(S0)} m/m`], ['Tirante crítico yc', metros(r.yc)],
      ['Tirante y₁', metros(r.y1)], ['Froude F₁', num(r.F1)], ['Tirante conjugado y₂', metros(r.y2)],
      ['Poza recomendada', r.pozaRecomendada ?? '—'], ['Poza adoptada / LB', `${poza?.tipo ?? '—'} / ${metros(poza?.LB)}`],
      ['Tirante requerido', metros(poza?.tiranteRequerido)], ['Profundización ΔZ', metros(r.deltaZ)],
      ['Muro al pie claro / aireado', `${metros(muro)} / ${metros(muroAire)}`]],
    notas: ['Paso estándar según Rocha y planilla Carabuco. Aireación según Douma. Muros según USBR y Carabuco.',
      'Poza según French. Progresivas en m. Línea de agua discontinua: da en rápida y tirante requerido en poza.',
      'Muro según muroAire en cada estación. Espesores longitudinales de los elementos de la poza esquemáticos.'],
  };
}

function rapidaEscalonada(r) {
  const { h, l, alturaTotal } = r.entrada;
  const { LI, theta, do: claro, y90 } = r;
  // El detalle representa el tramo inicial cuando el perfil completo haría
  // ilegibles los escalones. Las progresivas conservan el origen de la rápida.
  const altura = Math.min(alturaTotal ?? 3 * h, 10 * h);
  const cantidad = Math.ceil(altura / h);
  const recortado = alturaTotal > altura;
  const perfil = vistaObra('PERFIL DE LOS ESCALONES', 223, 152, [-13, -13], 70);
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
  const xPseudo = Math.min(l / 3, largo / 3);
  perfil.texto([xPseudo, pseudo(xPseudo)], 'Pseudo-solera', { dx: -1, dy: -10 });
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
    flecha(perfil, guia, marca, `LI = ${metros(LI)}`, guia);
  }
  const seccionDo = enVista && inicioAire >= seccionClara ? largo : seccionClara;
  const baseDo = [seccionDo, pseudo(seccionDo)];
  perfil.cota(baseDo, normal(seccionDo, claro), `do = ${metros(claro)}`,
    { id: 'tirante-claro', rotuloX: -24, rotuloY: -5 });
  perfil.cota([largo, 0], normal(largo, y90), `y90 = ${metros(y90)}`,
    { id: 'tirante-aireado', rotuloX: 20, rotuloY: 13 });
  if (!enVista) {
    const finTramo = [largo + l / 10, -h / 7];
    perfil.linea(COTA, [[largo, 0], finTramo], undefined, 'fin-tramo');
    perfil.texto(finTramo, 'Fin del tramo dibujado', { dx: -14, dy: -4 });
  }
  if (altura >= h) {
    cotaVertical(perfil, 0, altura - h, h, 'h', -6);
    perfil.cota(escalones[1], escalones[2], `l = ${metros(l)}`, { dy: -9, rotuloY: -4 });
  }
  return {
    titulo: 'RÁPIDA ESCALONADA', vistas: [perfil],
    filas: [['Caudal unitario q', `${num(r.q)} m³/s/m`], ['Tirante crítico yc', metros(r.yc)],
      ['Umbral dc_onset', metros(r.dc_onset)], ['Régimen', r.regimen], ['F*', num(r.Fstar)],
      ['Inicio de aireación LI', metros(LI)], ['Tirante di', metros(r.di)], ['Tirante claro do', metros(claro)],
      ['Tirante aireado y90', metros(y90)], ['Altura de muro', metros(r.muro)], ['Escalón h × l', `${metros(h)} × ${metros(l)}`]],
    notas: ['Chanson (1994), planilla del Anexo 3. Verificar con Chanson (2001).',
      ...(!alturaTotal ? ['Altura total sin datos. Se muestran tres escalones a escala.'] : []),
      ...(!enVista ? [`LI = ${metros(LI)} · fuera del tramo dibujado.`] : []),
      ...(recortado ? ['Detalle de los primeros diez escalones.'] : [])],
  };
}

function rapidaCaida(r) {
  const { Q, b, dz } = r.entrada;
  const { y1, y2, Ld, Lj, escalonFinal } = r;
  const fin = Ld + Lj;
  const despues = fin + Ld / 3;
  const antes = -Ld / 3;
  const perfil = vistaObra('PERFIL DE LA CAÍDA', 222, 132, [-8, -12], 70, true);
  const fondo = -dz / 12; // Espesor gráfico esquemático de la solera.
  perfil.linea(OBRA, [[antes, dz], [0, dz], [0, 0], [fin, 0], [fin, escalonFinal], [despues, escalonFinal]]);
  perfil.linea(OBRA, [[0, 0], [0, fondo], [despues, fondo], [despues, escalonFinal]],
    undefined, 'solera-colchon');
  const segmentos = 12;
  const chorro = Array.from({ length: segmentos + 1 }, (_, i) => {
    const t = i / segmentos;
    return [t * Ld, (dz + r.yc) * (1 - t ** 2) + y1 * t ** 2];
  });
  const resalto = [0.15, 0.32, 0.5, 0.7, 1].map((t) =>
    [Ld + t * Lj, y1 + (y2 - y1) * t ** 2 * (3 - 2 * t)]);
  const superficie = [[antes, dz + r.yc], ...chorro, ...resalto, [despues, y2]];
  const intrados = chorro.map(([x, y], i) => [x, y - r.yc * (1 - i / segmentos) - y1 * i / segmentos]);
  perfil.agua([[antes, dz + r.yc], ...chorro, ...intrados.reverse(), [antes, dz]]);
  perfil.agua([[Ld, y1], ...resalto, [despues, y2], [despues, escalonFinal],
    [fin, escalonFinal], [fin, 0], [Ld, 0]]);
  perfil.linea(AGUA, superficie, undefined, 'chorro-resalto');
  perfil.texto(chorro[6], 'Chorro esquemático', { dx: 13, dy: 9 });
  perfil.linea(COTA, [[antes, 0], [0, 0]], [1, 2]);
  cotaVertical(perfil, antes, 0, dz, 'Δz', -6);
  perfil.cota([Ld, 0], [Ld, y1], `y₁ = ${metros(y1)}`, { dx: -7, rotuloX: -10, rotuloY: -1 });
  cotaVertical(perfil, fin, 0, y2, 'y₂', 0);
  cotaVertical(perfil, despues, 0, escalonFinal, 'Escalón', 7, 0, 4);
  perfil.linea(COTA, [[fin, 0], [despues, 0]], [1, 2], 'referencia-escalon');
  perfil.cota([0, 0], [Ld, 0], `Ld = ${metros(Ld)}`, { dy: -10, rotuloY: -4 });
  perfil.cota([Ld, 0], [fin, 0], `Lj = ${metros(Lj)}`, { dy: -10, rotuloY: -4 });
  return {
    titulo: 'CAÍDA VERTICAL', vistas: [perfil], perfil: true,
    filas: [['Caudal Q', caudal(Q)], ['Ancho b', metros(b)], ['Caída Δz', metros(dz)],
      ['Caudal unitario q', `${num(r.q)} m³/s/m`], ['Tirante crítico yc', metros(r.yc)], ['Parámetro D', num(r.D)],
      ['Tirante y₁', metros(y1)], ['Tirante y₂', metros(y2)], ['Longitud Ld', metros(Ld)],
      ['Longitud Lj', metros(Lj)], ['Escalón final', metros(escalonFinal)]],
    notas: ['Rand (1955), en French, Hidráulica de canales abiertos, §9.4. Longitud del resalto según Rocha.',
      'Chorro, superficie del resalto y espesor de la solera esquemáticos.'],
  };
}

const TOMAS = { lateral: tomaLateral, tirolesa: tomaTirolesa, galeria: tomaGaleria };
const RAPIDAS = { rapida: rapidaLisa, escalonada: rapidaEscalonada, caida: rapidaCaida };

function datosObra(r, meta, modelos, lamina) {
  if (!r?.ok || !Object.hasOwn(modelos, r.tipo)) throw new RangeError('Se requiere una obra calculada.');
  const obra = modelos[r.tipo](r);
  // Desde la tercera línea, las notas comparten ancho con el cajetín.
  const notas = [...obra.notas];
  for (const aviso of r.avisos) {
    const anterior = notas.at(-1);
    const ancho = notas.length <= 2 ? 210 : 125;
    if (notas.length > obra.notas.length && anterior.length + aviso.length + 3 <= ancho) {
      notas[notas.length - 1] = `${anterior} · ${aviso}`;
    } else {
      notas.push(aviso);
    }
  }
  const datos = datosLamina({ ...obra, lamina, notas }, meta);
  return { ...datos, extensionInferior: EXTENSION_INFERIOR_OBRAS };
}

function laminaTomaHtml(r, meta = {}) { return laminaA3Html(datosObra(r, meta, TOMAS, 'TO-01')); }
function laminaRapidaHtml(r, meta = {}) { return laminaA3Html(datosObra(r, meta, RAPIDAS, 'RA-01')); }
function dxfToma(r, meta = {}) { return dxfCuadro(datosObra(r, meta, TOMAS, 'TO-01')); }
function dxfRapida(r, meta = {}) { return dxfCuadro(datosObra(r, meta, RAPIDAS, 'RA-01')); }

function laminaResaltoHtml(r, meta = {}) { return laminaA3Html(datosLamina(resalto(r), meta)); }
function laminaRemansoHtml(r, meta = {}) { return laminaA3Html(datosLamina(remanso(r), meta)); }
function laminaAforoHtml(r, meta = {}) { return laminaA3Html(datosLamina(caudales(r), meta)); }
function dxfResalto(r, meta = {}) { return dxfLaminaComun(datosLamina(resalto(r), meta)).dxf; }
function dxfRemanso(r, meta = {}) { return dxfLaminaComun(datosLamina(remanso(r), meta)).dxf; }
function dxfAforo(r, meta = {}) {
  const datos = datosLamina(caudales(r), meta);
  // En texto DXF, un espacio después de ^ codifica un caret literal.
  const notas = datos.notas.map((nota) => nota.startsWith('Perfil WES:')
    ? nota.replaceAll('·', '*').replaceAll('^', '^ ') : nota);
  const entrada = { ...datos, notas };
  return Object.hasOwn(LAMINAS_VERTEDEROS, r.tipo) ? dxfCuadro(entrada) : dxfLaminaComun(entrada).dxf;
}

function dxfCuadro(datos) {
  const { dxf } = dxfLaminaComun(datos);
  // La plantilla A3 reserva 14 separadores. Identifica los del cuadro
  // por sus extremos en papel y retira los que no acompañan a un dato.
  const separadorCuadro = /\n  8\nC-ANNO-TTLB\n100\nAcDbLine\n 10\n280\.0\n 20\n([\d.]+)\n 30\n0\.0\n 11\n396\.0\n 21\n\1\n/;
  // Amplía la ventana hacia las notas manteniendo fijo su borde superior
  // y la relación entre unidades de modelo y milímetros de papel.
  const { extensionInferior = 0, escala } = datos;
  const metrosExtra = extensionInferior * (escala.escalaH ?? escala) / 1000;
  const salida = extensionInferior ? dxf.replace(/^  0\nVIEWPORT\n(?:[^\n]*\n)*?(?=^  0\n|$)/gm, (registro) => {
    if (!registro.includes('\n 68\n2\n')) return registro;
    const ajustes = { ' 20': -extensionInferior / 2, ' 41': extensionInferior,
      ' 22': -metrosExtra / 2, ' 45': metrosExtra };
    return registro.replace(/\n( 20| 41| 22| 45)\n([\d.]+)\n/g,
      (_, grupo, valor) => `\n${grupo}\n${Number(valor) + ajustes[grupo]}\n`);
  }) : dxf;
  return salida.replace(/^  0\nLINE\n(?:[^\n]*\n)*?(?=^  0\n|$)/gm, (registro) => {
    const separador = registro.match(separadorCuadro);
    if (!separador) return registro;
    const fila = Math.round((249.2 - Number(separador[1])) / 6.2);
    return fila < datos.filas.length ? registro : '';
  });
}

module.exports = { laminaResaltoHtml, laminaRemansoHtml, laminaAforoHtml, dxfResalto, dxfRemanso, dxfAforo,
  laminaTomaHtml, dxfToma, laminaRapidaHtml, dxfRapida };
