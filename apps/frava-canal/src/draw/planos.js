const { perfilCimacio, perfilCrestaAncha, perfilLateral } = require('./vista3d');
const { esc, num } = require('./controlDocumento');
const { NOMBRES_SECCION, geometria } = require('./seccion');
const { ZONA, elegirEscala, laminaA3Html, textoEscala } = require('./laminaA3');
const { dxfLaminaComun, dibujoModelo, dibujarBarra } = require('./dxfLamina');

const AGUA_CLARA = '#D8EAF6';
const FONDO = 'C-TOPO-EXST';
const AGUA = 'C-CANL-AGUA';
const OBRA = 'C-CANL-REVS';
const COTA = 'C-ANNO-DIMS';
const TEXTO = 'C-ANNO-TEXT';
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
  const cota = (a, b, valor, { dx = 0, dy = 0, rotuloX = 0, rotuloY = 2, giro = 0 } = {}) => {
    // Los desplazamientos de la línea de cota se aplican en papel.
    trazos.push({ capa: COTA, puntos: [a, b], dx, dy, cota: true });
    texto([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], valor,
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

function componer(vistas, perfil, sinEscala) {
  const cajas = vistas.map(({ trazos }) => limites(trazos));
  const ancho = cajas.reduce((total, { w }) => total + w, 0);
  const alto = Math.max(...cajas.map(({ h }) => h));
  const ventanasPropias = vistas.every(({ anchoVentana }) => anchoVentana);
  const escalasVentana = ventanasPropias ? vistas.map(({ anchoVentana, exagerarVertical }, i) => {
    const horizontal = cajas[i].w * 1000 / anchoVentana;
    const vertical = cajas[i].h * 1000 / 108;
    const escalaH = elegirEscala(exagerarVertical ? horizontal : Math.max(horizontal, vertical));
    return { escalaH, escalaV: exagerarVertical ? elegirEscala(vertical) : escalaH };
  }) : [];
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
    const centro = inicio + anchosPapel[i] / 2;
    const P = ([x, y], dx = 0, dy = 0) => [
      inicio + (x - xmin) * kx + dx, (y - ymin - h / 2) * ky + dy,
    ];
    const tituloY = ventanasPropias ? 70 : h * ky / 2 + 16;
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
    if (relleno) return `<polygon ${attrs} fill="${AGUA_CLARA}"/>`;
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
          hatch(capa, puntos.map(modelo), 151, undefined, 0xD8EAF6);
          continue;
        }
        for (const segmento of trazo ? segmentosTrazo(puntos, trazo) : [puntos]) {
          polilinea(capa, segmento.map(modelo));
        }
      }
      for (const { p, valor, h, capa, alineacion, giro } of rotulos) texto(capa, modelo(p), valor, h, alineacion, giro);
      if (sinEscala) return;
      const x = -ZONA.w / 2 + 6;
      const y = -ZONA.h / 2 + 6;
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
  const { dxf } = dxfLaminaComun({ ...datos, notas });
  if (!Object.hasOwn(LAMINAS_VERTEDEROS, r.tipo)) return dxf;
  // La plantilla A3 reserva 14 separadores. Identifica los del cuadro
  // por sus extremos en papel y retira los que no acompañan a un dato.
  const separadorCuadro = /\n  8\nC-ANNO-TTLB\n100\nAcDbLine\n 10\n280\.0\n 20\n([\d.]+)\n 30\n0\.0\n 11\n396\.0\n 21\n\1\n/;
  return dxf.replace(/^  0\nLINE\n(?:[^\n]*\n)*?(?=^  0\n|$)/gm, (registro) => {
    const separador = registro.match(separadorCuadro);
    if (!separador) return registro;
    const fila = Math.round((249.2 - Number(separador[1])) / 6.2);
    return fila < datos.filas.length ? registro : '';
  });
}

module.exports = { laminaResaltoHtml, laminaRemansoHtml, laminaAforoHtml, dxfResalto, dxfRemanso, dxfAforo };
