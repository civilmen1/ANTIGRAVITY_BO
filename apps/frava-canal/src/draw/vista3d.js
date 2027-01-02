const { alturaMuro } = require('../calc/canal');
/* Vistas esquemáticas en SVG, compartidas por la vista previa y el PDF. */
const { geometria, extension, svgSeccion } = require('./seccion');
const { resultadosInfiltracion, resultadosRevestimiento } = require('./memoriaInfiltracion');
const { perfilCreager } = require('../calc/aforos');
const { propiedades } = require('../calc/secciones');
const { esc, num } = require('./controlDocumento');

// Colores de src/ui/tema.js, como en seccion.js y controlDocumento.js.
const AGUA = '#0B6AA8';
const AGUA_CLARA = '#D8EAF6';
const OBRA = '#A8571B';
const TINTA = '#0E1B26';
const LINEA = '#C5D1CF';
const CONCRETO = { relleno: LINEA };
const LAMINA = { relleno: AGUA, trazo: AGUA, opacidad: 0.75 };
const CORTE_AGUA = { relleno: AGUA_CLARA, trazo: AGUA };

const RAD = Math.PI / 180;
const GIRO_Z_GRADOS = -100;
const ELEVACION_ISO = Math.atan(1 / Math.SQRT2) / RAD;

function girarZ([x, y, z], grados) {
  const rad = grados * RAD;
  const coseno = Math.cos(rad);
  const seno = Math.sin(rad);
  return [x * coseno - y * seno, x * seno + y * coseno, z];
}

function isometrica([x, y, z], { escala = 1, angulo = 30 } = {}) {
  const rad = angulo * Math.PI / 180;
  return [escala * (x + y) * Math.cos(rad), escala * ((y - x) * Math.sin(rad) - z)];
}

function cara(puntos3d, { relleno = LINEA, trazo = TINTA, opacidad = 1 } = {}) {
  return { puntos3d, relleno, trazo, opacidad };
}

function sombrear(puntos, color) {
  if (!/^#[\da-f]{6}$/i.test(color)) return color;
  // Suma de productos cruzados alrededor del contorno (normal de Newell).
  const normal = [0, 0, 0];
  for (let i = 0; i < puntos.length; i++) {
    const [x, y, z] = puntos[i];
    const [u, v, w] = puntos[(i + 1) % puntos.length];
    normal[0] += y * w - z * v;
    normal[1] += z * u - x * w;
    normal[2] += x * v - y * u;
  }
  const longitud = Math.hypot(...normal);
  if (!longitud) return color;
  // Las superficies sin espesor se iluminan por ambos lados.
  const luz = Math.abs(-normal[0] - normal[1] + 3 * normal[2]) / (Math.sqrt(11) * longitud);
  const factor = 0.62 + 0.38 * Math.min(1, luz * Math.sqrt(11) / 3);
  return '#' + color.slice(1).match(/../g).map((canal) =>
    Math.round(parseInt(canal, 16) * factor).toString(16).padStart(2, '0')).join('');
}

function escenaDatos(caras, {
  ancho = 360, alto = 220, margen = 12, rotulos = [], lineas = [], agua = [], desdeAguasAbajo = false,
  giro = GIRO_Z_GRADOS, elevacion = ELEVACION_ISO,
} = {}) {
  const orientar = ([x, y, z]) => girarZ(desdeAguasAbajo ? [-y, x, z] : [x, y, z], giro);
  const seno = Math.sin(elevacion * RAD);
  const coseno = Math.cos(elevacion * RAD);
  // En isometría los factores comunes se cancelan al encajar y al ordenar.
  // Conserva la aritmética original para reproducir las láminas, incluidos los empates.
  const iso = elevacion === ELEVACION_ISO;
  const proyectar = ([x, y, z]) => iso ? isometrica([x, y, z])
    : [(x + y) / Math.SQRT2, (y - x) * seno / Math.SQRT2 - z * coseno];
  const elementos = [...caras, ...lineas].map((elemento) => {
    const orientados = elemento.puntos3d.map(orientar);
    const profundidad = orientados.reduce((suma, [x, y, z]) => iso
      ? suma - x + y + z
      : suma + (y - x) * coseno / Math.SQRT2 + z * seno, 0) / orientados.length;
    return { ...elemento, profundidad, proyectados: orientados.map(proyectar) };
  }).sort((a, b) =>
    // Las referencias de nivel se anotan sobre la pared, incluso bajo la lámina.
    Number(Boolean(a.guiones)) - Number(Boolean(b.guiones))
    || (a.orden ?? 0) - (b.orden ?? 0) || a.profundidad - b.profundidad);
  let uMin = Infinity, uMax = -Infinity, vMin = Infinity, vMax = -Infinity;
  for (const { proyectados } of elementos) {
    for (const [u, v] of proyectados) {
      uMin = Math.min(uMin, u);
      uMax = Math.max(uMax, u);
      vMin = Math.min(vMin, v);
      vMax = Math.max(vMax, v);
    }
  }
  if (!elementos.length) uMin = uMax = vMin = vMax = 0;
  const cabecera = rotulos.length * 13;
  const k = Math.min(
    (ancho - 2 * margen) / (uMax - uMin || 1),
    (alto - 2 * margen - cabecera) / (vMax - vMin || 1),
  );
  const encajar = ([u, v]) => [
    ancho / 2 + (u - (uMin + uMax) / 2) * k,
    (alto + cabecera) / 2 + (v - (vMin + vMax) / 2) * k,
  ];
  const poligonos = elementos.map(({ proyectados, puntos3d, relleno, trazo, opacidad, guiones, parte }) => ({
    puntos: proyectados.map(encajar),
    relleno: relleno ? sombrear(puntos3d, relleno) : relleno,
    trazo, opacidad, guiones,
    ...(parte ? { parte } : {}),
  }));
  return {
    ancho, alto, poligonos,
    rotulos: rotulos.map((texto, i) => ({ p: [margen, margen + i * 13], texto })),
    flecha: flechaFlujo(agua, (p) => encajar(proyectar(orientar(p))), desdeAguasAbajo),
  };
}

function svg({ ancho, alto, poligonos, rotulos, flecha }, rotuloAlCostado) {
  const puntosSvg = (puntos) => puntos.map(([u, v]) => `${u.toFixed(2)},${v.toFixed(2)}`).join(' ');
  const dibujo = poligonos.map(({ puntos, relleno, trazo, opacidad, guiones, parte }) => {
    const pts = puntosSvg(puntos);
    const atributo = parte ? ` data-parte="${esc(parte)}"` : '';
    if (!relleno) {
      const estilo = guiones ? `stroke-dasharray="${guiones}"` : `stroke-width="${parte === 'filtracion' ? 1.5 : 0.5}"`;
      return `<polyline${atributo} points="${pts}" fill="none" stroke="${esc(trazo)}" ${estilo}/>`;
    }
    return `<polygon${atributo} points="${pts}" fill="${esc(relleno)}" stroke="${esc(trazo)}" stroke-width="0.5" stroke-linejoin="round" fill-opacity="${opacidad}"/>`;
  }).join('');
  const textos = rotulos.map(({ p: [x, y], texto }) =>
    `<text x="${x}" y="${y}" fill="${TINTA}" font-family="sans-serif" font-size="11">${esc(texto)}</text>`).join('');
  let flujo = '';
  if (flecha) {
    const { puntos, rotulo: { p: [x, y], texto } } = flecha;
    const u = rotuloAlCostado ? x : x.toFixed(2);
    flujo = `<polygon id="flujo" points="${puntosSvg(puntos)}" fill="#FFFFFF" stroke="${TINTA}" stroke-width="0.75" stroke-linejoin="round"/>`
      + `<text x="${u}" y="${y.toFixed(2)}" font-family="sans-serif" font-size="11" fill="${TINTA}" stroke="#FFFFFF" stroke-width="2" paint-order="stroke">${esc(texto)}</text>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${ancho}" height="${alto}" viewBox="0 0 ${ancho} ${alto}">${dibujo}${textos}${flujo}</svg>`;
}

function escena(caras, opciones) {
  return svg(escenaDatos(caras, opciones), opciones?.desdeAguasAbajo);
}

const vistaEscena = (caras, opciones) => (opciones.datos === true ? escenaDatos : escena)(caras, opciones);

const seccionEn = (x, puntos) => puntos.map(([y, z]) => [x, y, z]);

function laterales(inicio, fin, opciones) {
  return inicio.slice(1).map((p, i) => cara([inicio[i], p, fin[i + 1], fin[i]], opciones));
}

function barrer(perfil, x0, x1, opciones) {
  return laterales(seccionEn(x0, perfil), seccionEn(x1, perfil), opciones);
}

function extruir(poligono2d, x0, x1, opciones) {
  const inicio = seccionEn(x0, poligono2d);
  const fin = seccionEn(x1, poligono2d);
  return [
    ...laterales([...inicio, inicio[0]], [...fin, fin[0]], opciones),
    cara(inicio, opciones), cara([...fin].reverse(), opciones),
  ];
}

const cota = (nombre, valor) => `${nombre} = ${num(valor, 2)} m`;
const rotulo = (...cotas) => cotas.join(' · ');
const superficie = (estaciones, material = LAMINA) => estaciones.slice(1).flatMap((fin, i) =>
  laterales(estaciones[i], fin, material));

// En el corte de una poza, el agua se dibuja sobre el fondo y las piezas sumergidas.
function aguaDePoza(estaciones, fondo) {
  const corte = estaciones.map(([, [x, y, z]]) => [[x, y, fondo], [x, y, z]]);
  const caras = superficie(estaciones, { ...LAMINA, trazo: 'none', opacidad: 0.55 });
  for (let i = 1; i < corte.length; i++) {
    caras.push(...laterales(corte[i - 1], corte[i], { ...CORTE_AGUA, opacidad: 0.45 }));
  }
  return caras.map((f) => ({ ...f, orden: 1 }));
}

// Forma la flecha en coordenadas de la lámina y proyecta sus vértices como el resto de la escena.
function flechaFlujo(estaciones, proyectar, rotuloAlCostado) {
  if (estaciones.length < 2) return null;
  const x0 = estaciones[0][0][0];
  const largo = estaciones.at(-1)[0][0] - x0;
  if (largo <= 0) return null;
  const punto = (avance, lateral) => {
    const x = x0 + avance * largo;
    const i = estaciones.findIndex(([p]) => p[0] >= x);
    const [a, b] = estaciones[i - 1];
    const [c, d] = estaciones[i];
    const t = (x - a[0]) / (c[0] - a[0]);
    const y0 = a[1] + (b[1] - a[1]) * lateral;
    const y1 = c[1] + (d[1] - c[1]) * lateral;
    return proyectar([x, y0 + (y1 - y0) * t, a[2] + (c[2] - a[2]) * t]);
  };
  const vertices = [[0.22, 0.46], [0.42, 0.46], [0.42, 0.35], [0.56, 0.5],
    [0.42, 0.65], [0.42, 0.54], [0.22, 0.54]];
  const puntos = vertices.map(([avance, lateral]) => punto(avance, lateral));
  const [u, v] = punto(0.34, 0.72);
  // Conserva la separación histórica desde el vértice redondeado del SVG.
  const x = rotuloAlCostado ? Math.max(...puntos.map(([u]) => Number(u.toFixed(2)))) + 5 : u;
  return { puntos, rotulo: { p: [x, v], texto: 'Flujo' } };
}

function vista3dCanal(r, opciones) {
  const g = geometria(r);
  const largo = Math.max(4 * r.Tcorona, 3);
  const revestimiento = { relleno: g.material.relleno || OBRA };
  const perfil = g.perfilMembrana.length ? g.perfilMembrana : g.interior;
  const agua = [seccionEn(0, g.agua), seccionEn(largo, g.agua)];
  const radioExterior = r.diametro / 2 + g.e;
  const terrenoIzq = g.circular ? [
    [Math.min(g.terrenoIzq[0][0], -radioExterior - 0.6), g.H + g.e],
    [-radioExterior, g.H + g.e],
  ] : g.terrenoIzq;
  // La zanja se abre del lado cercano para que el terreno no oculte el tubo.
  const terrenoDer = g.circular ? [] : g.terrenoDer;
  const caras = [
    ...barrer(terrenoIzq, 0, largo, { relleno: OBRA, opacidad: 0.6 }),
    ...barrer(terrenoDer, 0, largo, { relleno: OBRA, opacidad: 0.6 }),
    ...superficie(agua),
    cara(seccionEn(0, g.mojada), CORTE_AGUA),
  ];
  const lineas = [];
  if (g.circular) {
    // Conserva el arco continuo desde la corona lejana hasta el borde del corte.
    const corte = g.interior.findIndex(([y, z], i) => i > 32 && y > 0 && z > r.y);
    const interior = g.interior.slice(0, corte < 0 ? undefined : corte);
    const exterior = g.exterior.slice(0, interior.length);
    const faceta = { ...revestimiento, trazo: 'none' };
    caras.push(...barrer(interior, 0, largo, faceta));
    const borde = exterior.length ? exterior : interior;
    if (exterior.length) {
      for (let i = 1; i < exterior.length; i++) {
        caras.push(cara(seccionEn(0, [exterior[i - 1], exterior[i], interior[i], interior[i - 1]]), faceta));
      }
      for (const i of [0, interior.length - 1]) {
        caras.push(...barrer([interior[i], exterior[i]], 0, largo, revestimiento));
      }
    }
    const contorno = exterior.length ? [...exterior, ...interior.slice().reverse(), exterior[0]] : interior;
    lineas.push({ puntos3d: seccionEn(0, contorno), trazo: TINTA });
    const normal = ([y, z]) => y - z;
    for (const signo of [-1, 1]) {
      const silueta = borde.reduce((extremo, p) => signo * (normal(p) - normal(extremo)) > 0 ? p : extremo);
      lineas.push({ puntos3d: [[0, ...silueta], [largo, ...silueta]], trazo: TINTA });
    }
  } else {
    caras.push(...barrer(perfil, 0, largo, revestimiento));
  }
  if (g.anillo.length) {
    caras.push(cara(seccionEn(0, g.anillo), revestimiento));
    caras.push(...barrer(g.exterior, 0, largo, revestimiento));
    for (const corona of [0, g.interior.length - 1]) {
      caras.push(...barrer([g.interior[corona], g.exterior[corona]], 0, largo, revestimiento));
    }
  }
  const dimension = g.circular ? cota('D', r.diametro) : g.b ? cota('b', g.b) : cota('Tc', r.Tcorona);
  const rotulos = [rotulo(cota('y', r.y), dimension)];
  if (g.perfilMembrana.length) rotulos.push(g.rotulo);
  if (opciones?.infiltracion) {
    for (const puntos of flechasInfiltracion(g)) {
      lineas.push({ puntos3d: seccionEn(0, puntos), trazo: AGUA, orden: 2, parte: 'filtracion' });
    }
  }
  return vistaEscena(caras, { ...opciones, rotulos, agua, lineas });
}

function seccionInfiltracion({ b, y, T, Z, revestimiento }) {
  const espesor = revestimiento?.espesor ?? 0;
  return {
    seccion: b > 0 ? 'trapezoidal' : 'triangular',
    b, y, H: y, T, Tcorona: T,
    entrada: { z: Z, espesor, revestimiento: espesor ? 'concreto' : 'tierra' },
    revestimiento: espesor ? { nombre: 'Hormigón' } : undefined,
  };
}

function flechasInfiltracion(g) {
  const flechas = [];
  for (let i = 1; i < g.mojada.length; i++) {
    const [a, b] = [g.mojada[i - 1], g.mojada[i]];
    const tramo = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (!tramo) continue;
    const nx = (b[1] - a[1]) / tramo;
    const ny = (a[0] - b[0]) / tramo;
    const cola = g.e + 0.55 * g.y;
    const punta = Math.min(cola / 2, 0.12 * g.y);
    const centro = a.map((v, j) => (v + b[j]) / 2);
    const punto = (avance, lateral = 0) => [
      centro[0] + avance * nx - lateral * ny,
      centro[1] + avance * ny + lateral * nx,
    ];
    flechas.push([centro, punto(cola), punto(cola - punta, punta / 2),
      punto(cola), punto(cola - punta, -punta / 2)]);
  }
  return flechas;
}

function vista3dInfiltracion(r, opciones) {
  return vista3dCanal(seccionInfiltracion(r), { ...opciones, infiltracion: true });
}

function svgCorteInfiltracion(r) {
  const seccion = seccionInfiltracion(r);
  const g = geometria(seccion);
  const ancho = 360, alto = 210;
  // Misma ventana compacta que svgSeccion para superponer las flechas en metros.
  const ex = extension(seccion, { camino: 1.2, banqueta: 0.4 });
  const k = Math.min((ancho - 34 - 78) / ex.w, (alto - 26 - 34) / ex.h);
  const x0 = 34 - ex.xmin * k;
  const y0 = (alto + 26 - 34) / 2 + (ex.ymin + ex.h / 2) * k;
  const flechas = flechasInfiltracion(g).map((puntos) => {
    const pts = puntos.map(([x, y]) => `${(x0 + k * x).toFixed(2)},${(y0 - k * y).toFixed(2)}`).join(' ');
    return `<polyline data-parte="filtracion" points="${pts}" fill="none" stroke="${AGUA}" stroke-width="1.5"/>`;
  }).join('');
  const [[, perdida, unidad]] = r.revestimiento
    ? resultadosRevestimiento(r.revestimiento) : resultadosInfiltracion(r);
  const rotulo = `<text x="180" y="230" text-anchor="middle" font-family="sans-serif" font-size="11" fill="${TINTA}">Pérdida por infiltración · ${esc(perdida)} ${unidad}</text>`;
  return svgSeccion(seccion, { ancho, alto }).replace('0 0 360 210', '0 0 360 240')
    .replace('</svg>', flechas + rotulo + '</svg>');
}

function canalPerfil(seccion, dims, H, estaciones, { vertical = 1, referencias = [] } = {}) {
  const geometriaPerfil = (y) => geometria({
    seccion, H, y, b: dims.b ?? 0, p: dims.p, diametro: dims.D,
    entrada: { z: dims.z ?? 0, revestimiento: 'tierra' },
  });
  const g = geometriaPerfil(estaciones[0].y);
  const x0 = estaciones[0].x;
  const x1 = estaciones.at(-1).x;
  const escalar = (puntos) => puntos.map(([y, z]) => [y, vertical * z]);
  // El corte longitudinal de la pared cercana permite ver el perfil del agua.
  const pared = escalar(g.interior.filter(([y, z]) => y <= 0 || z === 0));
  const agua = estaciones.map(({ x, y }) =>
    espejo(x, propiedades(seccion, dims, y).T, vertical * y));
  const lineas = referencias.filter(({ y }) => Number.isFinite(y)).map(({ y, guiones }) => {
    const semiancho = propiedades(seccion, dims, y).T / 2;
    return { puntos3d: [[x0, -semiancho, vertical * y], [x1, -semiancho, vertical * y]], trazo: TINTA, guiones };
  });
  return {
    caras: [
      ...estaciones.slice(1).flatMap(({ x }, i) => barrer(pared, estaciones[i].x, x, { ...CONCRETO, trazo: 'none' })),
      ...superficie(agua),
      cara(seccionEn(x0, escalar(g.mojada)), CORTE_AGUA),
      cara(seccionEn(x1, escalar(geometriaPerfil(estaciones.at(-1).y).mojada)), CORTE_AGUA),
    ],
    lineas, agua,
  };
}

function vista3dResalto(r, opciones) {
  const { seccion, dims } = r.entrada;
  const { y1, y2, L } = r;
  const largo = L == null ? 10 * (y2 - y1) : Math.max(1.5 * L, 8 * y2);
  const transicion = L ?? 2 * largo / 3;
  const inicio = (largo - transicion) / 2;
  const estaciones = [{ x: 0, y: y1 }];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    estaciones.push({ x: inicio + t * transicion, y: y1 + (y2 - y1) * (1 - (1 - t) ** 2) });
  }
  estaciones.push({ x: largo, y: y2 });
  const H = dims.D ?? 1.2 * y2;
  const { caras, agua } = canalPerfil(seccion, dims, H, estaciones);
  const rotulos = [rotulo(cota('y₁', y1), cota('y₂', y2), L == null ? 'L = —' : cota('L', L)), 'Resalto esquemático'];
  return vistaEscena(caras, { ...opciones, rotulos, agua });
}

function vista3dRemanso(r, opciones) {
  const { seccion, dims } = r.entrada;
  const estaciones = [...r.filas].sort((a, b) => a.x - b.x);
  const origen = estaciones[0].x;
  const largo = estaciones.at(-1).x - origen;
  const altura = estaciones.reduce((maximo, { y }) => Math.max(maximo, y), Math.max(r.yn ?? 0, r.yc));
  const H = dims.D ?? 1.15 * altura;
  const anchos = estaciones.map(({ y }) => propiedades(seccion, dims, y).T);
  const ancho = Math.max(...anchos);
  const desnivel = Math.abs(estaciones.at(-1).y - estaciones[0].y);
  const tirantes = estaciones.map(({ y }) => y);
  const rango = Math.max(...tirantes) - Math.min(...tirantes);
  let horizontal = Math.min(1, 4 * ancho / (largo || 1));
  // El semiancho proyecta en vertical. Si cancela la pendiente longitudinal,
  // la sección más ancha da una altura proyectada mínima de ancho / 2.
  const escalarX = ({ x, y }) => ({ x: (x - origen) * horizontal, y });
  const vertical = () => {
    const alturaDisponible = desnivel - 0.15 * H;
    // Con tirantes casi iguales se toma como referencia la altura de la lámina.
    const cambio = alturaDisponible > 0 ? alturaDisponible : desnivel - 0.15 * rango;
    return cambio > 0 ? Math.max(1, 0.15 * (largo * horizontal + ancho) / (2 * cambio)) : 1;
  };
  let k = vertical();
  const limites = estaciones.flatMap((estacion, i) =>
    espejo(escalarX(estacion).x, anchos[i], k * estacion.y).map((p) => isometrica(p)));
  const us = limites.map(([u]) => u);
  const vs = limites.map(([, v]) => v);
  if (Math.max(...us) - Math.min(...us) > 4 * (Math.max(...vs) - Math.min(...vs))) {
    horizontal = Math.min(horizontal, (4 / Math.sqrt(3) - 1) * ancho / (largo || 1));
    k = vertical();
  }
  const referencias = [{ y: r.yn, guiones: '6 4' }, { y: r.yc, guiones: '1 3' }];
  const { caras, lineas, agua } = canalPerfil(seccion, dims, H,
    estaciones.map(escalarX), { vertical: k, referencias });
  const rotulos = [
    rotulo(Number.isFinite(r.yn) ? cota('yn', r.yn) : 'yn = —', cota('yc', r.yc), cota('L', largo)),
    `Esc. V = ${num(k / horizontal, 2)} × H${horizontal < 1 ? ` · H comprimida 1:${num(1 / horizontal, 2)}` : ''}`,
  ];
  return vistaEscena(caras, { ...opciones, lineas, rotulos, agua });
}

function lecho(estaciones, alto, paredCercana = true) {
  return estaciones.slice(1).flatMap(([x1, w1], i) => {
    const [x0, w0] = estaciones[i];
    const perfil = (w) => [[-w / 2, alto], [-w / 2, 0], [w / 2, 0],
      ...(paredCercana ? [[w / 2, alto * 0.15]] : [])];
    return laterales(seccionEn(x0, perfil(w0)), seccionEn(x1, perfil(w1)), CONCRETO);
  });
}

const espejo = (x, ancho, z) => seccionEn(x, [[-ancho / 2, z], [ancho / 2, z]]);
const plano = (x, y0, y1, z0, z1) => seccionEn(x, [[y0, z0], [y1, z0], [y1, z1], [y0, z1]]);
const PLACA = { relleno: OBRA };

function estacionesParshall({ entrada: { W }, dimensiones: { B, C, D, T, G, K, M, N } }) {
  return [
    ...(M ? [[-B - M, D, -M / 4]] : []),
    [-B, D, 0], [0, W, 0], [T, W, -N], [T + G, C, K],
  ];
}

function aforoParshall(r) {
  const { entrada: { W }, Ha, dimensiones: { A, B, E, T, G, N, K } } = r;
  const estaciones = estacionesParshall(r);
  const perfiles = estaciones.map(([x, w, z]) => seccionEn(x,
    [[-w / 2, z + E], [-w / 2, z], [w / 2, z], [w / 2, z + E]]));
  const agua = estaciones.filter(([x]) => x <= 0).map(([x, w]) => espejo(x, w, Ha));
  return {
    caras: [...superficie(perfiles, CONCRETO), ...superficie(agua)],
    agua,
    rotulos: [rotulo(cota('A', A), cota('B', B), cota('T', T), cota('G', G)),
      rotulo(cota('W', W), cota('E', E), cota('N', N), cota('K', K), cota('Ha', Ha))],
  };
}

function aforoCompuerta({ b, y1, a, Cc }) {
  const alto = 1.3 * y1;
  const largo = 3 * Math.max(b, y1);
  const x = largo / 2;
  const y2 = Cc * a;
  const agua = [espejo(0, b, y1), espejo(x * 0.8, b, y1)];
  return {
    caras: [
      ...lecho([[0, b], [x, b], [largo, b]], alto),
      ...superficie([...agua, espejo(x, b, a),
        espejo(x * 1.25, b, y2), espejo(largo, b, y2)]),
      ...extruir([[-b / 2, a], [b / 2, a], [b / 2, alto], [-b / 2, alto]], x, x + largo * 0.015, PLACA),
      cara(plano(0, -b / 2, b / 2, 0, y1), CORTE_AGUA),
    ],
    agua,
    rotulos: [rotulo(cota('a', a), cota('y₁', y1), cota('Cc·a', y2))],
  };
}

function aforoVertedero({ h, L }) {
  const francis = L !== undefined;
  const cresta = h;
  const bocaSuperior = francis ? L / 2 : 1.3 * h;
  const bocaInferior = francis ? L / 2 : 0;
  const ancho = 2 * (bocaSuperior + 0.55 * h);
  const alto = cresta + 1.3 * h;
  const x = Math.max(ancho, alto);
  const perfilPlaca = [
    [-ancho / 2, 0], [ancho / 2, 0], [ancho / 2, alto],
    [bocaSuperior, alto], [bocaInferior, cresta],
    ...(francis ? [[-bocaInferior, cresta]] : []),
    [-bocaSuperior, alto], [-ancho / 2, alto],
  ];
  const anchoLamina = francis ? L : 2 * h;
  const agua = [espejo(0, ancho, cresta + h), espejo(0.85 * x, ancho, cresta + h)];
  const lamina = perfilPlaca.slice(4, francis ? 6 : 5);
  return {
    caras: [
      ...lecho([[0, ancho], [x, ancho], [2 * x, ancho]], alto),
      ...superficie([...agua,
        espejo(x, anchoLamina, cresta + h), espejo(1.22 * x, anchoLamina, cresta + 0.7 * h),
        espejo(1.5 * x, anchoLamina * 0.9, 0.15 * h)]),
      cara(seccionEn(x, perfilPlaca), PLACA),
      cara(seccionEn(x, [[anchoLamina / 2, cresta + h], ...lamina, [-anchoLamina / 2, cresta + h]]), CORTE_AGUA),
    ],
    agua,
    rotulos: [rotulo(cota('h', h), francis ? cota('L', L) : 'Escotadura de 90°')],
  };
}

function aforoOrificio({ forma, diametro, ancho, alto, h }) {
  const circular = forma === 'circular';
  const w = circular ? diametro : ancho;
  const d = circular ? diametro : alto;
  const centro = d;
  const corona = centro + 1.25 * h;
  const mitad = w;
  const x = Math.max(2 * w, corona);
  const agua = [espejo(0, 2 * mitad, centro + h), espejo(x, 2 * mitad, centro + h)];
  const abertura = circular ? Array.from({ length: 24 }, (_, i) => {
    const theta = i * Math.PI / 12;
    return [w / 2 * Math.cos(theta), centro + d / 2 * Math.sin(theta)];
  }) : [[w / 2, centro], [w / 2, centro + d / 2], [-w / 2, centro + d / 2],
    [-w / 2, centro - d / 2], [w / 2, centro - d / 2]];
  // Cada rayo que sale del centro une el borde del hueco con el del muro.
  // Se incluyen las esquinas para que el contorno exterior sea rectangular.
  const esquinas = [[mitad, corona], [-mitad, corona], [-mitad, 0], [mitad, 0]];
  const angulo = ([y, z]) => Math.atan2((z - centro) / d, y / w);
  const bordeHueco = esquinas.map((p) => {
    const a = angulo(p);
    const y = w * Math.cos(a), z = d * Math.sin(a);
    const k = circular ? 0.5 : 0.5 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
    return [k * y, centro + k * z];
  });
  const perfiles = [...abertura, ...bordeHueco].sort((a, b) => angulo(a) - angulo(b));
  const borde = perfiles.map(([y, z]) => {
    const dz = z - centro;
    const k = Math.min(mitad / Math.abs(y), dz >= 0 ? (corona - centro) / dz : -centro / dz);
    return [y * k, centro + dz * k];
  });
  const cierre = (puntos) => [...puntos, puntos[0]];
  const chorro = perfiles.map(([y, z]) => [0.78 * y, centro * 0.55 + 0.78 * (z - centro)]);
  return {
    caras: [
      ...lecho([[0, 2 * mitad], [x, 2 * mitad], [2 * x, 2 * mitad]], corona),
      ...superficie(agua),
      ...laterales(seccionEn(x, cierre(perfiles)), seccionEn(x, cierre(borde)), PLACA),
      ...laterales(seccionEn(x, cierre(perfiles)), seccionEn(1.65 * x, cierre(chorro)), LAMINA),
      cara(seccionEn(x, perfiles), CORTE_AGUA),
    ],
    agua,
    rotulos: [rotulo(cota('h', h), circular ? cota('Ø', w) : rotulo(cota('Ancho', w), cota('alto', d)))],
  };
}

// Perfiles longitudinales compartidos por AF-01 y la isometría.
function perfilCimacio(r) {
  const P = r.entrada.P ?? Math.max(1.5 * r.Hd, 1);
  const cresta = r.perfil.map(({ x, y }) => [x, P - y]);
  const [x, z] = cresta.at(-1);
  const pie = [x + 0.7 * z, 0];
  const limite = cresta.findIndex(([, altura]) => altura <= 0);
  if (limite < 0) return { P, cresta, pie, talud: true };
  if (limite === 0) return { P, cresta, pie: cresta.at(-1), talud: false };
  const [a, za] = cresta[limite - 1];
  const [b, zb] = cresta[limite];
  const corte = [a + (b - a) * za / (za - zb), 0];
  return { P, cresta: [...cresta.slice(0, limite), corte], pie: corte, talud: false };
}

function perfilCrestaAncha(r) {
  const { Lc, P = Math.max(1.5 * r.H, 1) } = r.entrada;
  const radio = Math.min(0.2 * r.H, P, Lc);
  const nariz = radio > 0 ? Array.from({ length: 9 }, (_, i) => {
    const theta = i * Math.PI / 16;
    return [radio * (1 - Math.cos(theta)), P - radio * (1 - Math.sin(theta))];
  }) : [[0, P]];
  const yc = 2 * r.H / 3;
  const antes = -Math.max(P, Lc, r.h);
  const despues = Lc - antes;
  const agua = [[antes, P + r.h], [antes / 2, P + r.h], [Lc / 2, P + yc], [Lc, P + yc]];
  return { P, radio, nariz, yc, antes, despues, agua };
}

function perfilLateral({ L, y1, y2 }) {
  // El motor no exporta la inversa de φ de De Marchi.
  return Array.from({ length: 11 }, (_, i) => [L * (i / 10), y1 + (y2 - y1) * (i / 10)]);
}

function extruirTransversal(perfil, y0, y1, material) {
  return extruir(perfil, y0, y1, material).map((f) =>
    cara(f.puntos3d.map(([y, x, z]) => [x, y, z]), f));
}

function aforoCresta(ancho, estacionesFondo, bloque, lamina, rotulos) {
  const carasBloque = extruirTransversal(bloque, -ancho / 2, ancho / 2, PLACA);
  const agua = lamina.map(([x, z]) => espejo(x, ancho, z));
  const [[inicio, nivel]] = lamina;
  const alto = 1.15 * Math.max(...lamina.map(([, z]) => z));
  return {
    caras: [
      ...lecho(estacionesFondo.map((x) => [x, ancho]), alto, false),
      ...carasBloque, ...superficie(agua),
      cara(plano(inicio, -ancho / 2, ancho / 2, 0, nivel), CORTE_AGUA),
    ],
    agua, rotulos,
  };
}

function aforoCimacio(r) {
  const { L } = r.entrada;
  const { P, cresta, pie, talud } = perfilCimacio(r);
  const inicio = -Math.max(P, r.h, r.Hd);
  const perfil = talud ? [...cresta, pie] : cresta;
  // Una franja esquemática sigue el paramento aguas abajo.
  const agua = [[inicio, P + r.h], [inicio / 2, P + r.h], ...perfil.map(([x, z], i) =>
    [x, z + r.h * (i === 0 ? 0.4 : 0.12)])];
  return aforoCresta(L, [inicio, 0, pie[0]],
    [[0, 0], ...perfil], agua,
    [rotulo(cota('L', L), cota('h', r.h), cota('Hd', r.Hd), cota('P', P))]);
}

function aforoCrestaAncha(r) {
  const { b, Lc, h2 } = r.entrada;
  const { P, nariz, yc, antes, despues, agua } = perfilCrestaAncha(r);
  const escenaCresta = aforoCresta(b, [antes, 0, Lc, despues],
    [[0, 0], ...nariz, [Lc, P], [Lc, 0]], agua,
    [rotulo(cota('b', b), cota('Lc', Lc), cota('P', P)), rotulo(cota('h', r.h), cota('yc', yc))]);
  if (h2 !== undefined) escenaCresta.caras.push(...superficie([
    espejo(Lc, b, P + h2), espejo(despues, b, P + h2),
  ]));
  return escenaCresta;
}

function aforoLateral(r) {
  const { B, P } = r.entrada;
  const { L, y1, y2 } = r;
  const inicio = -B, fin = L + B;
  const alto = 1.15 * y2;
  const perfil = perfilLateral(r);
  const agua = [[inicio, y1], ...perfil, [fin, y2]].map(([x, y]) => espejo(x, B, y));
  const borde = B / 2;
  const pared = (x0, x1, altura) => altura > 0 ?
    barrer([[borde, 0], [borde, altura]], x0, x1, CONCRETO) : [];
  const vertido = perfil.map(([x, y]) => [[x, borde, y], [x, borde + B / 2, P / 2]]);
  return {
    caras: [
      ...lecho([[inicio, B], [0, B], [L, B], [fin, B]], alto, false),
      ...pared(inicio, 0, alto), ...pared(0, L, P), ...pared(L, fin, alto),
      ...superficie(agua), ...superficie(vertido),
      cara(plano(inicio, -borde, borde, 0, y1), CORTE_AGUA),
    ],
    agua,
    rotulos: [rotulo(cota('B', B), cota('L', L), cota('P', P)),
      rotulo(cota('y₁', y1), cota('y₂', y2), 'Superficie esquemática')],
  };
}

const AFOROS = {
  francis: aforoVertedero, thomson: aforoVertedero, compuerta: aforoCompuerta,
  orificio: aforoOrificio,
};
const VERTEDEROS = { parshall: aforoParshall, creager: aforoCimacio, crestaAncha: aforoCrestaAncha, lateral: aforoLateral };

function vista3dAforo(r, opciones) {
  const { caras, rotulos, agua } = VERTEDEROS[r.tipo]?.(r) ?? AFOROS[r.tipo](r.entrada);
  return vistaEscena(caras, { ...opciones, rotulos, agua });
}

const grados = (angulo) => `α = ${num(angulo, 2)}°`;
const TERRENO = { relleno: OBRA, opacidad: 0.55 };

function tomaLateral({ entrada, azud, B, b, barrotes, transicion, alfa = 90 }) {
  const { H, barrote, anchoCanal = B } = entrada;
  const anchoReal = azud?.L ?? 2 * B;
  // Se corta el tramo central del azud en la isometría para dar espacio a la toma.
  const anchoRio = Math.min(anchoReal, 2 * B);
  const orilla = anchoRio / 2;
  const P = azud?.P ?? 0;
  const nivel = P + (azud?.H0 ?? H);
  const antepecho = Math.max(0, nivel - H);
  const corona = nivel + H * 0.35;
  const inicio = -1.5 * B;
  const ejeAzud = B / 2;
  const perfil = azud && perfilCimacio({ entrada: { P }, perfil: perfilCreager(azud.h) });
  const cresta = perfil ? (perfil.talud ? [...perfil.cresta, perfil.pie] : perfil.cresta)
    .map(([x, z]) => [x + ejeAzud, z]) : [];
  const fin = (cresta.at(-1)?.[0] ?? ejeAzud) + B / 4;
  const aguasArriba = [espejo(inicio, anchoRio, nivel), espejo(-B, anchoRio, nivel),
    espejo(0, anchoRio, nivel), espejo(ejeAzud, anchoRio, nivel)];
  const lamina = [...aguasArriba, ...cresta.slice(1).map(([x, z]) => espejo(x, anchoRio, z + azud.H0 * 0.12))];
  const caras = [
    ...lecho([[inicio, anchoRio], [-B, anchoRio], [0, anchoRio], [ejeAzud, anchoRio], [fin, anchoRio]], corona, false),
    ...superficie(lamina),
    ...barrer([[orilla, 0], [orilla, corona]], inicio, -B, CONCRETO),
    ...barrer([[orilla, 0], [orilla, antepecho]], -B, 0, CONCRETO),
    ...barrer([[orilla, nivel], [orilla, corona]], -B, 0, CONCRETO),
    ...barrer([[orilla, 0], [orilla, corona]], 0, ejeAzud, CONCRETO),
  ];
  if (azud) caras.push(...extruirTransversal([[ejeAzud, 0], ...cresta], -orilla, orilla, PLACA));

  const cantidad = Math.min(barrotes, 20);
  const espesor = barrotes > 20 ? B / 70 : barrote;
  const paso = barrotes > 20 ? B / (cantidad + 1) : b / (barrotes + 1) + barrote;
  for (let i = 1; i <= cantidad; i++) {
    const x = -B + i * paso - (barrotes > 20 ? espesor / 2 : barrote);
    caras.push(...barrer([[orilla, antepecho], [orilla, nivel]], x, x + espesor, PLACA));
  }

  const seno = Math.sin(alfa * RAD);
  const coseno = Math.cos(alfa * RAD);
  const puntos = transicion?.L > 0 ? transicion.puntos : [{ x: 0, ancho: B }];
  const arranque = Math.max(B / 2, anchoCanal / 2);
  const planta = [...puntos, { x: puntos.at(-1).x + Math.max(B, anchoCanal), ancho: anchoCanal }];
  const secciones = [
    [[-B, orilla], [0, orilla]],
    ...planta.map(({ x, ancho }) => [-1, 1].map((lado) => [
      -B / 2 + (x + arranque) * coseno + lado * ancho / 2 * seno,
      orilla + arranque + x * seno - lado * ancho / 2 * coseno,
    ])),
  ];
  const canal = secciones.map(([izquierda, derecha]) => [
    [...izquierda, corona], [...izquierda, antepecho], [...derecha, antepecho],
    [...derecha, antepecho + 0.15 * H],
  ]);
  const aguaCanal = secciones.map((bordes) => bordes.map((p) => [...p, nivel - 0.15 * H]));
  caras.push(...canal.slice(1).flatMap((seccion, i) => laterales(canal[i], seccion, CONCRETO)),
    ...superficie(aguaCanal));
  return {
    caras, agua: aguasArriba,
    rotulos: [
      rotulo(cota('Ventana B', B), cota('H', H), grados(alfa)),
      rotulo(azud ? rotulo(cota('Azud P', P), cota('H₀', azud.H0)) : 'Toma lateral',
        barrotes > 20 ? `${barrotes} barrotes (esquema)` : `${barrotes} barrotes`),
      ...(anchoRio < anchoReal ? ['Ancho del río abreviado'] : []),
    ],
  };
}

function tomaTirolesa({ entrada, h, galeria }) {
  const { b, L, alfa, a, t, Brio, anchoGaleria } = entrada;
  const largo = L * Math.cos(alfa * RAD);
  const desnivel = L * Math.sin(alfa * RAD);
  const ancho = Math.max(b, Brio);
  const fondo = -desnivel - Math.max(h, 1.4 * galeria.at(-1).d);
  const inicio = -Math.max(b / 8, 3 * L);
  const agua = [espejo(inicio, ancho, h), espejo(0, ancho, h)];
  const estribo = [[inicio, fondo], [inicio, 0], [0, 0], [largo, -desnivel],
    [largo + L, fondo]];
  const canalColector = galeria.map(({ x, d }) => [[0, x - b / 2, fondo + d],
    [anchoGaleria, x - b / 2, fondo + d]]);
  const salida = ancho / 2 + Math.max(L, b / 3);
  canalColector.push(canalColector.at(-1).map(([x, , z]) => [x, salida, z]));
  const caras = [
    ...(ancho > b ? [
      ...extruirTransversal(estribo, -ancho / 2, -b / 2, CONCRETO),
      ...extruirTransversal(estribo, b / 2, ancho / 2, CONCRETO),
    ] : []),
    ...extruirTransversal([[inicio, fondo], [inicio, 0], [0, 0], [0, fondo]],
      -b / 2, b / 2, CONCRETO),
    ...extruirTransversal([[largo, fondo], [largo, -desnivel], [largo + L, fondo]],
      -b / 2, b / 2, CONCRETO),
    ...barrer([[-b / 2, fondo], [salida, fondo]], 0, anchoGaleria, CONCRETO),
    ...barrer([[-b / 2, fondo], [-b / 2, 0]], 0, anchoGaleria, CONCRETO),
    cara(plano(anchoGaleria, -b / 2, salida, fondo, fondo + 0.2 * galeria.at(-1).d), CONCRETO),
    ...superficie(agua), ...superficie(canalColector),
  ];
  const cantidad = Math.min(20, Math.max(2, Math.floor(b / (a + t))));
  const paso = b / cantidad;
  const espesor = paso * (t / (a + t));
  for (let i = 0; i < cantidad; i++) {
    const y = -b / 2 + i * paso;
    caras.push(cara([[0, y, 0], [largo, y, -desnivel],
      [largo, y + espesor, -desnivel], [0, y + espesor, 0]], PLACA));
  }
  for (let i = 0; i < cantidad; i++) {
    const y = -b / 2 + i * paso + espesor;
    const luz = paso - espesor;
    const x = largo * (0.35 + (i % 3) * 0.2);
    const z = -desnivel * x / largo;
    caras.push(cara(plano(x, y + luz * 0.2, y + luz * 0.8, fondo + galeria.at(-1).d, z + h / 2), LAMINA));
  }
  return { caras, agua, rotulos: [
    rotulo(cota('Rejilla L', L), cota('b', b), grados(alfa)),
    rotulo(cota('h', h), cota('Galería', anchoGaleria)),
  ] };
}

// Referencia de dibujo cuando falta NEestiaje. Las profundidades calculadas
// conservan su valor nulo y se rotulan como indeterminadas en la lámina.
function geometriaGaleria({ Ldis, conducto: { D, S }, zanja, camaras, pozo }) {
  const clave = zanja.claveInicio ?? zanja.selloArcilla + pozo.cargaMinima;
  const fondoDren = (x) => -clave - D - S * x;
  const estructuras = [
    ...camaras.inspeccion.map((camara, i) => ({ ...camara, nombre: `C${i + 1}` })),
    { ...pozo, progresiva: Ldis, nombre: 'Pozo', escalines: pozo.profundidad > 1.50 },
  ].map((estructura) => ({
    ...estructura,
    fondo: fondoDren(estructura.progresiva) - camaras.bajoDren,
  }));
  return { fondoDren, estructuras };
}

function tomaGaleria(r) {
  const { Ldis, conducto: { D, S, y }, zanja, forro, camaras } = r;
  const { fondoDren, estructuras } = geometriaGaleria(r);
  const ancho = zanja.anchoZanja / 2;
  // Acorta el eje para que el corte del terreno siga siendo legible.
  const largo = Math.min(Ldis, 10 * Math.max(ancho, Math.abs(fondoDren(Ldis))));
  const seccion = (perfil, material) => [
    cara(seccionEn(0, perfil), material),
    ...laterales(seccionEn(0, [...perfil, perfil[0]]),
      seccionEn(largo, [...perfil, perfil[0]].map(([y, z]) => [y, z - S * Ldis])), material),
  ];
  const base = fondoDren(0);
  const fondo = base - forro.espesorTotalMin;
  const caras = [
    ...barrer([[ancho, fondo], [ancho, 0], [3 * ancho, 0], [3 * ancho, fondo]], 0, largo, TERRENO),
    cara(seccionEn(0, [[ancho, fondo], [ancho, 0], [3 * ancho, 0], [3 * ancho, fondo]]), TERRENO),
  ];
  // El corte del lado cercano expone el tubo. El lado opuesto conserva
  // el forro escalonado, con el espesor inferior de cada capa.
  const radio = D / 2;
  let nivel = fondo;
  let borde = ancho;
  const espacioLateral = Math.max(0, ancho - radio);
  for (const [i, capa] of forro.capas.entries()) {
    const superior = nivel + capa.espesorMin;
    const interior = borde - espacioLateral * capa.espesorMin / forro.espesorTotalMin;
    caras.push(...seccion([[-ancho, nivel], [borde, nivel], [borde, base + D],
      [interior, base + D], [interior, superior], [-ancho, superior]],
    { relleno: ['#C4AA80', '#AE9675', '#89775F'][i] }));
    nivel = superior;
    borde = interior;
  }
  const tubo = Array.from({ length: 20 }, (_, i) => {
    const a = 2 * Math.PI * i / 20;
    return [radio * Math.cos(a), base + radio * (1 + Math.sin(a))];
  });
  caras.push(...seccion(tubo, CONCRETO));
  for (const { progresiva, fondo, nombre } of estructuras) {
    const x = progresiva / Ldis * largo;
    const semilado = camaras.dimensionInterior / 2;
    const perfil = [[-semilado, fondo], [semilado, fondo], [semilado, camaras.fuste], [-semilado, camaras.fuste]];
    caras.push(...extruir(perfil, x - semilado, x + semilado, CONCRETO)
      .map((cara) => ({ ...cara, parte: nombre })));
  }
  const agua = [espejo(0, D, base + y), espejo(largo, D, fondoDren(Ldis) + y)];
  return { caras, agua, rotulos: [
    rotulo('Zanja y forro cortados', cota('D', D)),
    rotulo(cota('Ldis', Ldis), `${camaras.inspeccion.length} ${camaras.inspeccion.length === 1 ? 'cámara' : 'cámaras'} + pozo`),
  ] };
}

const TOMAS = { lateral: tomaLateral, tirolesa: tomaTirolesa, galeria: tomaGaleria };

function vista3dToma(r, opciones) {
  const { caras, rotulos, agua } = TOMAS[r.tipo](r);
  return vistaEscena(caras, { ...opciones, rotulos, agua, desdeAguasAbajo: r.tipo === 'lateral' });
}

// Secciones de un canal rectangular con un corte en la pared cercana.
function canalInclinado(estaciones, b, parte) {
  const paredes = estaciones.map(({ x, z, muro }) => seccionEn(x,
    [[-b / 2, z + muro], [-b / 2, z], [b / 2, z], [b / 2, z + 0.15 * muro]]));
  return paredes.slice(1).flatMap((fin, i) => {
    const caras = laterales(paredes[i], fin, CONCRETO);
    if (parte) caras[1].parte = parte;
    return caras;
  });
}

function posicionesBloquesPoza(bloque, b) {
  const { ancho, separacion, retiroPared = 0 } = bloque;
  const cantidad = bloque.cantidad ?? Math.floor((b - 2 * retiroPared + separacion) / (ancho + separacion));
  if (cantidad <= 0) return [];
  const paso = ancho + separacion;
  const borde = -(ancho + (cantidad - 1) * paso) / 2;
  // En filas muy densas se muestra una muestra repartida por todo el ancho.
  const visibles = Math.min(cantidad, 80);
  return Array.from({ length: visibles }, (_, i) =>
    borde + Math.round(i * (cantidad - 1) / Math.max(1, visibles - 1)) * paso);
}

function perfilesPozaIII({ bloques, amortiguadores, umbral, LB }) {
  const { altura: h3, corona, posicion } = amortiguadores;
  const { altura: h4, talud } = umbral;
  const caraEntrada = bloques.ancho + posicion;
  const inicioUmbral = LB - talud * h4;
  return {
    entrada: [[0, 0], [0, bloques.altura], [bloques.ancho, bloques.altura], [bloques.ancho, 0]],
    amortiguador: [[caraEntrada, 0], [caraEntrada, h3], [caraEntrada + corona, h3], [caraEntrada + corona + h3, 0]],
    umbral: [[inicioUmbral, 0], [inicioUmbral, h4], [LB, 0]],
  };
}

function bloquesPoza(bloque, b, x, z, horizontal, parte) {
  const { ancho, altura } = bloque;
  return posicionesBloquesPoza(bloque, b).flatMap((y) => {
    const perfil = [[y, z], [y + ancho, z], [y + ancho, z + altura], [y, z + altura]];
    return extruir(perfil, x, x + ancho * horizontal, PLACA)
      .map((f) => parte ? { ...f, parte } : f);
  });
}

function geometriaRapidaVillon(r) {
  const { entrada, canalNormal, transiciones, colchon, perfil, muros } = r;
  const { b, Q, canal, cotaFinRapida, cotaCanalAbajo } = entrada;
  const ultima = perfil.at(-1);
  const muroColchon = colchon.y2 + (muros[2]?.BL ?? alturaMuro(Q, colchon.y2).BL);
  const longitud = colchon.longitud ?? colchon.longitudSienchin;
  const inicioColchon = ultima.x + colchon.longitudTrayectoria;
  const finColchon = inicioColchon + longitud;
  const le = Math.abs(transiciones.entrada.L);
  const ls = Math.abs(transiciones.salida.L);
  const tramoCanal = canalNormal.Tn;
  const rectangular = (x, z, d, muro) => ({ x, z, d, muro, b, T: b, corona: b });
  const seccionCanal = (x, z) => ({
    x, z, d: canalNormal.yn, muro: canalNormal.yn, b: canal.b, T: canalNormal.Tn, corona: canalNormal.Tn,
  });
  const rapida = perfil.map(({ x, cota, d, muro }) => {
    const z = x === ultima.x ? cotaFinRapida : cota ?? cotaFinRapida + entrada.S0 * (ultima.x - x);
    return rectangular(x, z, d, muro);
  });
  const trayectoria = colchon.trayectoria.map(({ x, cota }) => {
    const t = colchon.longitudTrayectoria ? x / colchon.longitudTrayectoria : 1;
    return rectangular(ultima.x + x, cota, ultima.d + t * (colchon.y1 - ultima.d),
      ultima.muro + t * (muroColchon - ultima.muro));
  });
  const llegada = [seccionCanal(-le - tramoCanal, rapida[0].z), seccionCanal(-le, rapida[0].z)];
  const salida = [seccionCanal(finColchon + ls, cotaCanalAbajo),
    seccionCanal(finColchon + ls + tramoCanal, cotaCanalAbajo)];
  const poza = [
    rectangular(inicioColchon, colchon.elevColchon, colchon.y1, muroColchon),
    rectangular(inicioColchon + longitud / 2, colchon.elevColchon, colchon.y2, muroColchon),
    rectangular(finColchon, colchon.elevColchon, colchon.y2, muroColchon),
  ];
  const umbral = rectangular(finColchon, cotaCanalAbajo, canalNormal.yn, muroColchon - colchon.h);
  const segmentos = [
    ['canal-llegada', llegada],
    ['transicion-entrada', [llegada.at(-1), rapida[0]]],
    ['solera-rapida', rapida],
    ['trayectoria', [rapida.at(-1), ...trayectoria.slice(trayectoria.length > 1 ? 1 : 0)]],
    ['colchon', poza],
    ['salida-colchon', [poza.at(-1), umbral]],
    ['transicion-salida', [umbral, salida[0]]],
    ['canal-salida', salida],
  ];
  return { segmentos, inicioColchon, finColchon, longitud, muroColchon };
}

function escenaTramosCanal(segmentos, xVista = (x) => x) {
  const caras = [];
  const agua = [];
  for (const [parte, estaciones] of segmentos) {
    const secciones = estaciones.map(({ x, z, b, corona, muro }) => seccionEn(xVista(x),
      [[-corona / 2, z + muro], [-b / 2, z], [b / 2, z], [corona / 2, z + 0.15 * muro]]));
    const lamina = estaciones.map(({ x, T, z, d }) => espejo(xVista(x), T, z + d));
    for (let i = 1; i < secciones.length; i++) {
      const tramo = laterales(secciones[i - 1], secciones[i], CONCRETO);
      tramo[1].parte = parte;
      caras.push(...tramo);
    }
    caras.push(...superficie(lamina));
    agua.push(...lamina);
  }
  return { caras, agua };
}

function rapidaVillon(r) {
  const { segmentos, longitud } = geometriaRapidaVillon(r);
  const { b, longitud: largo } = r.entrada;
  const horizontal = Math.min(1, 2.5 * Math.max(b, r.caida, r.perfil[0].d) / largo);
  const xVista = (x) => x <= 0 ? x : Math.min(x, largo) * horizontal + Math.max(0, x - largo);
  const { caras, agua } = escenaTramosCanal(segmentos, xVista);
  return { caras, agua, rotulos: [
    rotulo(cota('b', b), cota('L rápida', largo), cota('L colchón', longitud)),
    ...(horizontal < 1 ? ['Longitud de la rápida comprimida en la vista'] : []),
  ] };
}

function rapidaLisa({ entrada: { b, longitud, S0, criterioBLPoza }, caida, perfil, poza, deltaZ, y1, y2, muros }) {
  const horizontal = Math.min(1, 2.5 * Math.max(b, caida, perfil[0].d) / longitud);
  const estaciones = perfil.map(({ x, d, muro }) => ({ x: x * horizontal, z: caida - S0 * x, d, muro }));
  const agua = estaciones.map(({ x, z, d }) => espejo(x, b, z + d));
  const caras = [
    ...canalInclinado(estaciones, b, 'solera-rapida'), ...superficie(agua),
    cara(plano(0, -b / 2, b / 2, caida, caida + perfil[0].d), CORTE_AGUA),
  ];
  const rotulos = [rotulo(cota('b', b), cota('L', longitud), cota('Descenso de solera', caida))];
  if (poza) {
    const inicio = longitud * horizontal;
    const largo = poza.LB * horizontal;
    const fin = inicio + largo;
    const z = -(deltaZ ?? 0);
    const tirante = Math.max(y2, poza.tiranteRequerido);
    const esIII = poza.tipo === 'USBR III';
    const muro = esIII || (poza.tipo !== 'SAF' && criterioBLPoza === 'presa')
      ? muros.at(-1).altura : tirante + (poza.bordo ?? 0);
    caras.push(...canalInclinado([{ x: inicio, z, muro }, { x: fin, z, muro }], b),
      ...aguaDePoza([agua.at(-1), espejo(inicio + largo / 4, b, z + y1),
        espejo(inicio + largo * 0.7, b, z + tirante), espejo(fin, b, z + tirante)], z));
    if (z < 0) caras.push(cara(plano(inicio, -b / 2, b / 2, z, 0), CONCRETO));
    if (esIII) {
      const perfiles = perfilesPozaIII(poza);
      const extruirPieza = (perfil, y0, y1) => extruirTransversal(
        perfil.map(([x, altura]) => [inicio + x * horizontal, z + altura]), y0, y1, PLACA);
      for (const [fila, perfil] of [[poza.bloques, perfiles.entrada], [poza.amortiguadores, perfiles.amortiguador]]) {
        for (const y of posicionesBloquesPoza(fila, b)) caras.push(...extruirPieza(perfil, y, y + fila.ancho));
      }
      caras.push(...extruirPieza(perfiles.umbral, -b / 2, b / 2));
      rotulos.push(rotulo(poza.tipo, cota('L_III', poza.LB), cota('y₂', y2)),
        rotulo(cota('0.8·y₂', poza.amortiguadores.posicion), cota('h3', poza.amortiguadores.altura),
          cota('h4', poza.umbral.altura)));
    } else {
      for (const fila of [poza.bloques, poza.dentellones].filter(Boolean)) {
        caras.push(...bloquesPoza(fila, b, inicio + (fila.posicion ?? 0) * horizontal, z, horizontal));
      }
      const umbral = poza.umbral;
      if (umbral?.ancho) {
        caras.push(...bloquesPoza(umbral, b, fin - umbral.ancho * horizontal, z, horizontal));
      } else if (umbral) {
        caras.push(...extruirTransversal([[fin - umbral.altura * horizontal, z],
          [fin, z], [fin, z + umbral.altura], [fin - umbral.altura * horizontal, z + umbral.altura]],
        -b / 2, b / 2, PLACA));
      }
      rotulos.push(rotulo(poza.tipo, cota('LB', poza.LB), cota('y₂', y2)));
    }
  }
  if (horizontal < 1) rotulos.push(`Esc. V = ${num(1 / horizontal, 2)} × H · Longitud comprimida`);
  return { caras, agua, rotulos };
}

function rapidaEscalonada({ entrada: { b, h, l, alturaTotal }, y90 }) {
  const total = alturaTotal ?? 5 * h;
  const cantidad = Math.ceil(total / h);
  const visibles = Math.min(cantidad, 12);
  const peldaños = [];
  const narices = [];
  for (let i = 0; i < visibles; i++) {
    const altura = Math.min(h, total - i * h);
    const x = i * l;
    const z = total - i * h;
    const nariz = x + l * altura / h;
    peldaños.push([x, z], [nariz, z]);
    narices.push([nariz, z]);
  }
  // Un solo peldaño necesita sus dos extremos para mostrar la lámina.
  if (visibles === 1) narices.unshift(peldaños[0]);
  const agua = narices.map(([x, z]) => espejo(x, b, z + y90));
  const fondoAgua = peldaños.slice(visibles === 1 ? 0 : 1);
  const perfilAgua = [...fondoAgua, ...narices.slice().reverse().map(([x, z]) => [x, z + y90])];
  const [fin, nivel] = peldaños.at(-1);
  const piso = Math.max(0, nivel - h);
  const caras = [
    ...extruirTransversal([[0, piso], ...peldaños, [fin, piso]], -b / 2, b / 2, CONCRETO),
    ...barrer([[-b / 2, piso], [b / 2, piso]], fin, fin + l / 2, CONCRETO),
    cara(perfilAgua.map(([x, z]) => [x, -b / 2, z]), { ...CORTE_AGUA, opacidad: 0.65 }),
    cara(perfilAgua.map(([x, z]) => [x, b / 2, z]), { ...CORTE_AGUA, opacidad: 0.65 }),
    ...superficie(agua).map((f) => ({ ...f, parte: 'lamina-escalonada' })),
    cara(plano(fin, -b / 2, b / 2, nivel, nivel + y90), { ...CORTE_AGUA, opacidad: 0.65 }),
  ];
  return { caras, agua, rotulos: [
    rotulo(cota('b', b), cota('h', h), cota('l', l), cota('y₉₀', y90)),
    ...(alturaTotal == null ? ['Tramo esquemático'] : [
      rotulo(cota('Altura total', alturaTotal), ...(cantidad > visibles ? ['Tramo inicial'] : [])),
    ]),
  ] };
}

function geometriaCaidaVillon(r) {
  const { entrada: { b, dz, canal }, canalNormal, transiciones, obstaculos, muros, yc, Lt } = r;
  const dados = obstaculos && { ancho: obstaculos.ancho, altura: obstaculos.altura,
    separacion: obstaculos.espaciamiento };
  const fin = Math.max(Lt, obstaculos?.Lmin ?? 0);
  const alturaUmbral = obstaculos?.umbralFinal ?? r.escalonFinal;
  // El espesor longitudinal del umbral se representa esquemáticamente.
  const inicioUmbral = obstaculos ? fin - alturaUmbral : fin;
  const control = -b;
  const le = Math.abs(transiciones?.entrada.L ?? 0);
  const ls = Math.abs(transiciones?.salida.L ?? 0);
  const tramo = canalNormal?.Tn ?? b;
  const rectangular = (x, z, d, muro) => ({ x, z, d, muro, b, T: b, corona: b });
  const normal = (x, z) => ({
    x, z, d: canalNormal.yn, muro: canalNormal.yn, b: canal.b, T: canalNormal.Tn, corona: canalNormal.Tn,
  });
  const seccionControl = (x) => rectangular(x, dz, yc, muros[0].altura);
  const tiranteSalida = Math.max(0, r.y2 - alturaUmbral);
  const seccionSalida = rectangular(fin, alturaUmbral, tiranteSalida,
    Math.max(tiranteSalida, muros[1].altura - alturaUmbral));
  const llegada = transiciones ? [
    ['canal-llegada', [normal(control - le - tramo, dz), normal(control - le, dz)]],
    ['transicion-entrada', [normal(control - le, dz), seccionControl(control)]],
  ] : [];
  const salida = transiciones ? [
    ['transicion-salida', [seccionSalida, normal(fin + ls, alturaUmbral)]],
    ['canal-salida', [normal(fin + ls, alturaUmbral), normal(fin + ls + tramo, alturaUmbral)]],
  ] : [['canal-salida', [seccionSalida, { ...seccionSalida, x: fin + tramo }]]];
  const segmentos = [...llegada, ['seccion-control', [seccionControl(control), seccionControl(0)]], ...salida];
  return { segmentos, fin, inicioUmbral, alturaUmbral, dados, control };
}

function rapidaCaidaVillon(r) {
  const { entrada: { b, dz }, yc, y1, y2, Ld, Lt, obstaculos, muros } = r;
  const { segmentos, fin, inicioUmbral, alturaUmbral, dados } = geometriaCaidaVillon(r);
  const control = segmentos.findIndex(([parte]) => parte === 'seccion-control');
  const { caras, agua: aguaLlegada } = escenaTramosCanal(segmentos.slice(0, control + 1));
  const salida = escenaTramosCanal(segmentos.slice(control + 1));
  caras.push(...salida.caras);
  const vertiente = Array.from({ length: 13 }, (_, i) => {
    const t = i / 12;
    return espejo(t * Ld, b, (dz + yc) * (1 - t ** 2) + y1 * t ** 2);
  });
  const poza = [espejo(Ld, b, y1), espejo((Ld + Lt) / 2, b, (y1 + y2) / 2), espejo(Lt, b, y2)];
  if (fin > Lt) poza.push(espejo(fin, b, y2));
  caras.push(...lecho([[0, b], [fin, b]], muros[1].altura),
    cara(plano(0, -b / 2, b / 2, 0, dz), CONCRETO),
    ...superficie(vertiente).map((f) => ({ ...f, parte: 'lamina-vertiente' })),
    ...aguaDePoza(poza, 0));
  if (dados) {
    const umbral = extruirTransversal([[inicioUmbral, 0], [inicioUmbral, alturaUmbral],
      [fin, alturaUmbral], [fin, 0]], -b / 2, b / 2, PLACA);
    caras.push(...bloquesPoza(dados, b, obstaculos.Lob, 0, 1, 'dado-caida'),
      ...umbral.map((f) => ({ ...f, parte: 'umbral-final' })));
  } else {
    caras.push(cara(plano(fin, -b / 2, b / 2, 0, alturaUmbral), PLACA));
  }
  return { caras, agua: [...aguaLlegada, ...vertiente, ...poza, ...salida.agua], rotulos: [
    rotulo(cota('b', b), cota('Desnivel', dz), cota('Ld', Ld)),
  ] };
}

function rapidaCaida({ entrada: { b, dz }, yc, y1, y2, Ld, Lj, Lt = Ld + Lj, escalonFinal }) {
  const horizontal = Math.min(1, 4 * Math.max(b, dz, y2) / Lt);
  const inicio = -Math.max(3 * b, dz);
  const impacto = Ld * horizontal;
  const fin = Lt * horizontal;
  const salida = fin + Math.max(b / 2, escalonFinal);
  const agua = [espejo(inicio, b, dz + yc), espejo(0, b, dz + yc)];
  const vertiente = Array.from({ length: 10 }, (_, i) => {
    const t = i / 9;
    return espejo(t * impacto, b, (dz + yc) * (1 - t ** 2));
  });
  const lamina = superficie(vertiente).map((f) => ({ ...f, parte: 'lamina-vertiente' }));
  const aguaPoza = [espejo(impacto, b, y1), espejo(impacto + (fin - impacto) / 2, b, y2),
    espejo(fin, b, y2)];
  return {
    caras: [
      ...lecho([[0, b], [impacto, b], [fin, b]], y2),
      ...extruirTransversal([[inicio, 0], [inicio, dz], [0, dz], [0, 0]],
        -b / 2, b / 2, CONCRETO),
      ...canalInclinado([{ x: inicio, z: dz, muro: 1.25 * yc }, { x: 0, z: dz, muro: 1.25 * yc }], b),
      ...extruirTransversal([[fin, 0], [fin, escalonFinal], [salida, escalonFinal], [salida, 0]],
        -b / 2, b / 2, PLACA),
      ...superficie(agua), ...lamina, ...aguaDePoza(aguaPoza, 0),
      cara(plano(inicio, -b / 2, b / 2, dz, dz + yc), CORTE_AGUA),
    ],
    agua, rotulos: [
      rotulo(cota('b', b), cota('Desnivel', dz), cota('Ld', Ld)),
      rotulo(cota('Lj', Lj), cota('y₂', y2), cota('Escalón final', escalonFinal)),
      ...(horizontal < 1 ? [`Esc. V = ${num(1 / horizontal, 2)} × H`] : []),
    ],
  };
}

const RAPIDAS = { rapida: rapidaLisa, escalonada: rapidaEscalonada, caida: rapidaCaida };

function vista3dRapida(r, opciones) {
  const modelo = r.tipo === 'rapida' && r.colchon ? rapidaVillon
    : r.tipo === 'caida' && (r.transiciones || r.obstaculos) ? rapidaCaidaVillon : RAPIDAS[r.tipo];
  const { caras, rotulos, agua } = modelo(r);
  return vistaEscena(caras, { ...opciones, rotulos, agua, desdeAguasAbajo: true });
}

function vista3dTransicion({ secciones, tipo }, opciones = {}) {
  const sentido = tipo === 'expansion' ? 1 : -1;
  const estaciones = secciones.map(({ x, b, Z, dh_i, y, T, altura }) => {
    const pie = b / 2;
    const corona = pie + Z * altura;
    return {
      canal: seccionEn(sentido * x, [[-corona, altura - dh_i], [-pie, -dh_i],
        [pie, -dh_i], [corona, altura - dh_i]]),
      agua: seccionEn(sentido * x, [[-T / 2, y - dh_i], [T / 2, y - dh_i]]),
    };
  });
  const caras = estaciones.slice(1).flatMap((fin, i) => {
    const inicio = estaciones[i];
    return [...laterales(inicio.canal, fin.canal, CONCRETO), ...laterales(inicio.agua, fin.agua, LAMINA)];
  });
  const agua = estaciones.map((estacion) => estacion.agua);
  return vistaEscena(caras, { ...opciones, agua, desdeAguasAbajo: true });
}

function arcoDesarenador({ Lt, L, b, vertedero: { R, alfa } }) {
  return Array.from({ length: 41 }, (_, i) => {
    const angulo = alfa * RAD * i / 40;
    return [Lt + L + R * Math.sin(angulo), -b / 2 + 2 * R * Math.sin(angulo / 2) ** 2];
  });
}

function fondoDesarenador({ h, b, entrada: { taludFondo } }, semiancho = b / 2) {
  return [[-semiancho, -h + semiancho / taludFondo], [0, -h], [semiancho, -h + semiancho / taludFondo]];
}

function vista3dDesarenador(r, opciones = {}) {
  const { b, T2, Lt, LT, BL, H, h, l, deltaZ, vertedero, entrada: { S } } = r;
  const llegada = -Math.max(b, T2);
  const salida = LT + b;
  const coronacion = (x, ancho, caida) => seccionEn(x, [
    [-ancho / 2, BL], ...fondoDesarenador(r, ancho / 2).map(([y, z]) => [y, z - caida]),
    [ancho / 2, BL],
  ]);
  const estaciones = [[llegada, T2, 0], [0, T2, 0], [Lt, b, 0], [LT, b, deltaZ]];
  const secciones = estaciones.map(([x, ancho, caida]) => coronacion(x, ancho, caida));
  const caras = secciones.slice(1).flatMap((fin, i) => laterales(secciones[i], fin, CONCRETO));
  const arco = arcoDesarenador(r);
  for (let i = 1; i < arco.length; i++) {
    const [x0, y0] = arco[i - 1];
    const [x1, y1] = arco[i];
    caras.push(cara([[x0, y0, -h - S * (x0 - Lt)], [x0, y0, -vertedero.carga],
      [x1, y1, -vertedero.carga], [x1, y1, -h - S * (x1 - Lt)]], CONCRETO));
  }
  const porton = [[-l / 2, -H], [-l / 2, -H + l], [l / 2, -H + l], [l / 2, -H]];
  caras.push(cara(seccionEn(LT, porton), { relleno: OBRA }));
  caras.push(...laterales(seccionEn(LT, porton), seccionEn(salida, porton), CONCRETO).filter((_, i) => i !== 1));
  caras.push(...laterales(seccionEn(LT, [[-b / 2, -vertedero.carga], [b / 2, -vertedero.carga]]),
    seccionEn(salida, [[-b / 2, -vertedero.carga], [b / 2, -vertedero.carga]]), CORTE_AGUA));
  const agua = estaciones.map(([x, ancho]) => espejo(x, ancho, 0));
  // La transparencia deja ver el fondo y el vertedero bajo la lámina.
  caras.push(...superficie(agua, { ...LAMINA, relleno: AGUA_CLARA, opacidad: 0.36 }).map((f) => ({ ...f, orden: 1 })));
  const lineas = [{ puntos3d: arco.map(([x, y]) => [x, y, -vertedero.carga]), trazo: OBRA, orden: 2 }];
  return vistaEscena(caras, { ...opciones, agua, lineas, desdeAguasAbajo: true });
}

// Geometría esquemática compartida por el perfil y la vista 3D.
function pilasPuenteCanal(r) {
  const [, inicio, fin] = r.secciones;
  const L = fin.x - inicio.x;
  const ancho = Math.min(r.b / 2, L / 10);
  const base = fin.fondo - r.muros[0].altura;
  return [1 / 3, 2 / 3].map((fraccion) => {
    const eje = inicio.x + L * fraccion;
    const izq = eje - ancho / 2;
    const der = eje + ancho / 2;
    const piso = (x) => r.entrada.cota1 - r.entrada.S * x;
    return [[izq, base], [izq, piso(izq)], [der, piso(der)], [der, base]];
  });
}

function vista3dPuenteCanal(r, opciones = {}) {
  const { b, T1, entrada: { b_canal, Z, S, cota1 }, secciones, muros, BLcanal } = r;
  const [pared, transicion] = muros;
  const [s1, s2, s3, s4] = secciones;
  const estaciones = [
    { ...s1, x: -T1, ancho: b_canal, talud: Z, altura: transicion.altura },
    { ...s1, ancho: b_canal, talud: Z, altura: transicion.altura },
    { ...s2, ancho: b, talud: 0, altura: pared.altura },
    { ...s3, ancho: b, talud: 0, altura: pared.altura },
    { ...s4, ancho: b_canal, talud: Z, altura: s4.y + BLcanal },
    { ...s4, x: s4.x + T1, ancho: b_canal, talud: Z, altura: s4.y + BLcanal },
  ].map(({ x, ancho, talud, altura, y, T }) => {
    const fondo = -S * x;
    const pie = ancho / 2;
    const corona = pie + talud * altura;
    return {
      canal: seccionEn(x, [[-corona, fondo + altura], [-pie, fondo], [pie, fondo], [corona, fondo + altura]]),
      agua: espejo(x, T, fondo + y),
    };
  });
  const caras = estaciones.slice(1).flatMap((fin, i) => laterales(estaciones[i].canal, fin.canal, CONCRETO));
  for (const pila of pilasPuenteCanal(r)) {
    caras.push(...extruirTransversal(pila.map(([x, z]) => [x, z - cota1]), -b / 3, b / 3, CONCRETO));
  }
  const agua = estaciones.map((s) => s.agua);
  caras.push(...superficie(agua));
  return vistaEscena(caras, { ...opciones, agua, desdeAguasAbajo: true });
}

function vista3dSifon(r, opciones = {}) {
  const { D, d, T, perfilBarril, secciones, muros, entrada: { b, Z } } = r;
  const [s1, s2, , , s5, s6] = secciones;
  // Acortar el eje longitudinal en la isometría esquemática para mostrar las bocas.
  const kx = Math.min(1, 12 * Math.max(T, D) / s1.x);
  const z0 = r.recubrimiento.fondo;
  const caras = [];
  for (const [canal, muro, datosMuro, sentido] of [[s6, s5, muros[2], -1], [s1, s2, muros[3], 1]]) {
    const estaciones = [
      [canal.x + sentido * T, canal.fondo, b, Z, canal.y],
      [canal.x, canal.fondo, b, Z, canal.y],
      [muro.x, muro.fondo, D, 0, muro.y],
    ].map(([x, cotaFondo, ancho, talud, y]) => {
      const fondo = cotaFondo - z0;
      const corona = ancho / 2 + talud * datosMuro.altura;
      return {
        canal: seccionEn(x * kx, [[-corona, fondo + datosMuro.altura], [-ancho / 2, fondo],
          [ancho / 2, fondo], [corona, fondo + datosMuro.altura]]),
        agua: espejo(x * kx, ancho + 2 * talud * y, fondo + y),
      };
    });
    caras.push(...estaciones.slice(1).flatMap((fin, i) => laterales(estaciones[i].canal, fin.canal, CONCRETO)));
    caras.push(...superficie(estaciones.map((estacion) => estacion.agua)));
  }
  const anillos = perfilBarril.map(([x, cotaFondo], i) => {
    const alto = i === 0 || i === perfilBarril.length - 1 ? d : D;
    return seccionEn(x * kx, Array.from({ length: 25 }, (_, j) => {
      const angulo = j * Math.PI / 12;
      return [D / 2 * Math.cos(angulo), cotaFondo - z0 + alto / 2 * (1 + Math.sin(angulo))];
    }));
  });
  const barril = { relleno: LINEA, trazo: '#637774' };
  caras.push(...anillos.slice(1).flatMap((fin, i) => laterales(anillos[i], fin, barril)));
  for (const [muro, datosMuro] of [[s5, muros[0]], [s2, muros[1]]]) {
    const fondo = muro.fondo - z0;
    const x = muro.x * kx;
    caras.push(cara(plano(x, -D / 2, D / 2, fondo + d, fondo + datosMuro.altura), CONCRETO));
  }
  const centro = (perfilBarril[1][0] + perfilBarril[2][0]) / 2 * kx;
  const nivel = (r.entrada.cotaCauce ?? z0 + D + 1.5) - z0;
  const lineas = [{ puntos3d: [[centro, 0, D], [centro, 0, Math.max(nivel, D)]], trazo: OBRA }];
  return vistaEscena(caras, { ...opciones, lineas, desdeAguasAbajo: true });
}

function rasanteAlcantarilla({ L, LsinRedondear, cotaE, cotaF, entrada: { anchoCamino } }) {
  return [
    [(L - LsinRedondear) / 2, cotaE], [(L - anchoCamino) / 2, cotaF],
    [(L + anchoCamino) / 2, cotaF], [(L + LsinRedondear) / 2, cotaE],
  ];
}

function vista3dAlcantarilla(r, opciones = {}) {
  const { L, L1, L2, D, H, T, cotaA, cotaB, cotaC, cotaD, cotaF, NAEA, NASA,
    entrada: { b, zCanal, transicion } } = r;
  const z0 = cotaC;
  const anchoCorona = b + 2 * zCanal * H;
  const extension = Math.max(T, D);
  const material = transicion === 'concreto' ? CONCRETO : { relleno: '#C6AD91', trazo: '#806C59' };
  const caras = [];
  for (const [x, extremo, fondo, boca, nivel, sentido] of [
    [-L1, 0, cotaA, cotaB, NAEA, -1], [L + L2, L, cotaD, cotaC, NASA, 1],
  ]) {
    const perfil = [[-anchoCorona / 2, fondo + H - z0], [-b / 2, fondo - z0],
      [b / 2, fondo - z0], [anchoCorona / 2, fondo + H - z0]];
    const alero = seccionEn(extremo, [[-D / 2, cotaF - z0], [-D / 2, boca - z0],
      [D / 2, boca - z0], [D / 2, cotaF - z0]]);
    caras.push(...barrer(perfil, x + sentido * extension, x, material));
    caras.push(...laterales(seccionEn(x, perfil), alero, material));
    caras.push(...superficie([espejo(x + sentido * extension, T, nivel - z0),
      espejo(x, T, nivel - z0), espejo(extremo, D, boca + D - z0)]));
    caras.push(cara(plano(extremo, -D / 2, D / 2, boca + D - z0, cotaF - z0), CONCRETO));
  }
  const anillo = (x, fondo) => seccionEn(x, Array.from({ length: 25 }, (_, i) => {
    const a = i * Math.PI / 12;
    return [D / 2 * Math.cos(a), fondo - z0 + D / 2 * (1 + Math.sin(a))];
  }));
  caras.push(...laterales(anillo(0, cotaB), anillo(L, cotaC), { relleno: '#758994', trazo: '#41535D' }));
  // Superficie del terraplén con el frente abierto para mostrar el conducto.
  const camino = rasanteAlcantarilla(r).map(([x, cota]) => [x, cota - z0]);
  const bordeCercano = 0;
  const bordeLejano = -anchoCorona;
  for (let i = 1; i < camino.length; i++) {
    const [[x0, zInicio], [x1, zFin]] = camino.slice(i - 1, i + 1);
    caras.push(cara([[x0, bordeCercano, zInicio], [x1, bordeCercano, zFin],
      [x1, bordeLejano, zFin], [x0, bordeLejano, zInicio]], { relleno: '#C6BAAA', trazo: '#806C59' }));
  }
  const xCentro = L / 2;
  const zCentro = cotaF - z0;
  const lineas = [{
    puntos3d: [[xCentro, bordeCercano, zCentro], [xCentro, bordeLejano, zCentro]],
    trazo: '#FFFFFF', guiones: '4 3',
  }];
  return vistaEscena(caras, { ...opciones, lineas, desdeAguasAbajo: true });
}

// Estaciones comunes a la lámina y la isométrica. La longitud de la caja
// en el sentido del flujo se representa esquemáticamente con su ancho B.
function geometriaTomaCanal(r) {
  const { B, D, Lsalida, LHinds, T1, T2, BL1, cotaD, cotaE, SLAL, muros,
    entrada: { L, principal, lateral } } = r;
  const H1 = r.y1 + BL1;
  const anchoPrincipal = principal.b + 2 * principal.z * H1;
  const ejePrincipal = -B - anchoPrincipal / 2;
  const tramoPrincipal = Math.max(0.70 * anchoPrincipal, 2 * B);
  const salida = L + Lsalida;
  const fin = salida + Math.max(T2, D);
  const coronaLateral = lateral.b + 2 * lateral.z * muros[1].altura;
  const coronaSalida = cotaE + muros[1].altura;
  const ensanche = salida - Math.max(0, LHinds);
  const transicion = [
    { x: L, b: D, T: D, corona: D, fondo: cotaD },
    ...(ensanche > L && ensanche < salida ? [{
      x: ensanche, b: D, T: D, corona: D, fondo: cotaD + (cotaE - cotaD) * (ensanche - L) / Lsalida,
    }] : []),
    { x: salida, b: lateral.b, T: T2, corona: coronaLateral, fondo: cotaE },
    { x: fin, b: lateral.b, T: T2, corona: coronaLateral, fondo: cotaE },
  ];
  return { H1, anchoPrincipal, ejePrincipal, tramoPrincipal, salida, fin, coronaSalida,
    transicion, espejoPrincipal: T1, nivelSalida: SLAL };
}

function vista3dTomaCanal(r, opciones = {}) {
  const { B, D, cotaA, cotaB, cotaB2, cotaC, cotaD, SLAC, muros, entrada: { L, principal } } = r;
  const { H1, anchoPrincipal, ejePrincipal, tramoPrincipal, coronaSalida, transicion,
    espejoPrincipal, nivelSalida } = geometriaTomaCanal(r);
  const z = (cota) => cota - cotaC;
  const perfilPrincipal = [[-anchoPrincipal / 2, H1], [-principal.b / 2, 0],
    [principal.b / 2, 0], [anchoPrincipal / 2, H1]].map(([x, altura]) => [x, z(principal.fondo + altura)]);
  const orientarPrincipal = ({ puntos3d, ...estilo }) => ({
    ...estilo, puntos3d: puntos3d.map(([y, x, altura]) => [ejePrincipal + x, y, altura]),
  });
  const caras = [];
  for (const [inicio, fin] of [[-tramoPrincipal, -B / 2], [-B / 2, B / 2], [B / 2, tramoPrincipal]]) {
    const perfil = inicio === -B / 2 ? perfilPrincipal.slice(0, 3) : perfilPrincipal;
    caras.push(...barrer(perfil, inicio, fin, CONCRETO).map(orientarPrincipal));
    caras.push(...superficie([espejo(inicio, espejoPrincipal, z(SLAC)), espejo(fin, espejoPrincipal, z(SLAC))])
      .map(orientarPrincipal));
  }
  const labio = perfilPrincipal[2][0] + principal.z * Math.max(0, cotaA - principal.fondo);
  caras.push(...barrer([perfilPrincipal[2], [labio, z(cotaA)], [anchoPrincipal / 2, z(cotaA)]],
    -B / 2, B / 2, CONCRETO)
    .map(orientarPrincipal));
  caras.push(...barrer([[-B / 2, muros[0].altura], [-B / 2, 0], [B / 2, 0], [B / 2, muros[0].altura]],
    -B, 0, CONCRETO));
  caras.push(cara(plano(-B, -B / 2, B / 2, 0, z(cotaA)), CONCRETO));
  caras.push(cara(plano(0, -D / 2, D / 2, z(cotaB), z(cotaB2)), { relleno: '#A8571B' }));
  const anillo = (x, fondo) => seccionEn(x, Array.from({ length: 25 }, (_, i) => {
    const a = i * Math.PI / 12;
    return [D / 2 * Math.cos(a), z(fondo) + D / 2 * (1 + Math.sin(a))];
  }));
  caras.push(...laterales(anillo(0, cotaB), anillo(L, cotaD), { relleno: '#758994', trazo: '#41535D' }));
  // Bordo seccionado por el eje para exponer el tubo.
  const anchoBordo = Math.max(B, transicion.at(-1).corona);
  caras.push(cara([[0, 0, muros[0].altura], [L, 0, z(coronaSalida)],
    [L, anchoBordo / 2, z(coronaSalida)], [0, anchoBordo / 2, muros[0].altura]],
  { relleno: '#C6BAAA', trazo: '#806C59' }));
  const perfiles = transicion.map(({ x, corona, b, fondo }) => seccionEn(x,
    [[-corona / 2, z(coronaSalida)], [-b / 2, z(fondo)], [b / 2, z(fondo)], [corona / 2, z(coronaSalida)]]));
  caras.push(...superficie(perfiles, CONCRETO),
    ...superficie(transicion.map(({ x, T }) => espejo(x, T, z(nivelSalida)))));
  const lineas = [{ puntos3d: [[0, 0, z(cotaB2)], [0, 0, muros[0].altura + D / 2]], trazo: OBRA, grueso: 2 }];
  return vistaEscena(caras, { ...opciones, lineas });
}

function figuraIsometrica(svg) {
  return `<figure style="height:auto">${svg}<figcaption>Figura: vista isométrica esquemática (no a escala para construcción)</figcaption></figure>`;
}

module.exports = { svgGrupo, AGUA, AGUA_CLARA, OBRA, TINTA, LINEA, proyectarArmado, seccionInfiltracion, vista3dInfiltracion, svgCorteInfiltracion, geometriaRapidaVillon, geometriaCaidaVillon, geometriaTomaCanal, vista3dTomaCanal, vista3dSifon, vista3dAlcantarilla, rasanteAlcantarilla,
  GIRO_Z_GRADOS, ELEVACION_ISO, girarZ, isometrica, cara, escena, escenaDatos, extruir, geometriaGaleria, vista3dCanal, vista3dResalto, vista3dRemanso, vista3dAforo,
  vista3dToma, vista3dRapida, vista3dTransicion, vista3dDesarenador, arcoDesarenador, fondoDesarenador, figuraIsometrica,
  vista3dPuenteCanal, pilasPuenteCanal,
  perfilCimacio, perfilCrestaAncha, perfilLateral, perfilesPozaIII, posicionesBloquesPoza, estacionesParshall,
};

// Proyecta el acero en el mismo encuadre que las caras. Las líneas van
// al frente para leer la jaula a través de la envolvente de hormigón.
function proyectarArmado(v, caras, barras, { ancho = v.ancho, alto = v.alto - 16, cima = v.alto / 2 - 14, giro, elevacion } = {}) {
  const lineas = barras.map(puntos3d => ({ puntos3d, orden: 10, parte: 'acero' }));
  const escena = escenaDatos(caras, { ancho, alto, margen: 3, lineas, giro, elevacion });
  for (const { puntos, relleno, parte } of escena.poligonos) {
    const pts = puntos.map(([x, y]) => [x - ancho / 2, cima - y]);
    if (parte === 'acero') {
      v.linea(pts, 'S-CONC-RBAR');
      v.trazos.at(-1).contorno = '#B52323';
    } else {
      // Componer el hormigón al 45 % sobre papel blanco también en DXF,
      // donde el trazado de transparencia depende del equipo de impresión.
      const fondo = barras.length ? relleno.replace(/[a-f0-9]{2}/gi, canal =>
        Math.round(.45 * parseInt(canal, 16) + .55 * 255).toString(16)) : relleno;
      v.linea(pts, 'C-ANNO-ISOM', undefined, fondo);
      v.linea([...pts, pts[0]], 'C-ANNO-ISOM');
    }
  }
  return v;
}

function svgGrupo(v, dibujar) {
  const { ancho, alto, centro } = v;
  const proyectar = (x, y) => [ancho / 2 + x - centro[0], alto / 2 - y + centro[1]];
  // Conservan su marco las figuras que dibujan sus propios textos (Mezclas) y las vistas de Agua con escala abreviada.
  if (!v.trazos || v.rotulos.some(t => /^Esc\. 1:/.test(t.valor))) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ancho} ${alto}">${dibujar(v, proyectar)}</svg>`;
  }
  const base = [Infinity, Infinity, -Infinity, -Infinity];
  function incluir(caja, x, y, dx, dy) {
    caja[0] = Math.min(caja[0], x - dx);
    caja[1] = Math.min(caja[1], y - dy);
    caja[2] = Math.max(caja[2], x + dx);
    caja[3] = Math.max(caja[3], y + dy);
  }
  for (const { puntos, radio = 0 } of v.trazos) {
    for (const p of puntos) incluir(base, ...proyectar(...p), radio, radio);
  }
  if (!Number.isFinite(base[0])) return '';
  const textos = v.rotulos.filter((t, i) => (i || t.p[1] !== centro[1] + alto / 2 - 4) &&
    t.valor && !/^(Sin escala|Escala 1:)/i.test(t.valor));
  // Situar primero las cotas próximas al dibujo y después sus notas exteriores.
  textos.sort((a, b) => Math.abs(a.p[1] - centro[1]) - Math.abs(b.p[1] - centro[1]));
  // Medir en papel, sin modificar la lámina. El panel también limita la altura.
  let caja, rotulos;
  for (;;) {
    caja = base;
    for (let paso = 0; paso < 12; paso++) {
      const h = 9.2 * Math.max((caja[2] - caja[0] + 4) / 300,
        Math.min((caja[3] - caja[1] + 4) / 210, (base[3] - base[1] + 4) / 112));
      caja = [...base];
      const ocupadas = [];
      rotulos = textos.map(t => {
        const [x, y] = proyectar(...t.p);
        const mitad = h * (.15 + [...String(t.valor)].reduce((s, c) =>
          s + (/[il., ·]/.test(c) ? .29 : /[MWm@]/.test(c) ? .91 : .60), 0) / 2);
        const vertical = t.giro === 90;
        const dx = vertical ? .68 * h : mitad, dy = vertical ? mitad : .68 * h;
        // El ancla puede estar al inicio (0) o al final (2) del texto.
        const ancla = t.alineacion === 0 ? mitad : t.alineacion === 2 ? -mitad : 0;
        const x0 = vertical ? x : x + ancla, y0 = vertical ? y - ancla : y;
        let u = x0, w = y0;
        while (ocupadas.some(b => Math.abs(u - b.u) < dx + b.dx && Math.abs(w - b.w) < dy + b.dy)) {
          if (vertical) u += x < ancho / 2 ? -1.4 * h : 1.4 * h;
          else w += y < alto / 2 ? -1.4 * h : 1.4 * h;
        }
        ocupadas.push({ u, w, dx, dy });
        incluir(caja, u, w, dx + .3 * h, dy + .3 * h);
        return { ...t, h, p: [t.p[0] + u - x0, t.p[1] - w + y0] };
      });
      if (!textos.length || (h >= .03 * (caja[2] - caja[0] + 4) && h >= 9 / 210 * (caja[3] - caja[1] + 4))) break;
    }
    // Si los rótulos encogen el dibujo a menos de la mitad, sale el más largo: la lámina los conserva todos.
    const escala = c => Math.min(300 / (c[2] - c[0] + 4), 210 / (c[3] - c[1] + 4));
    const cabe = escala(caja) >= .45 * escala(base);
    if (cabe || textos.length < 2) break;
    const largo = t => String(t.valor).length;
    textos.splice(textos.indexOf(textos.reduce((m, t) => largo(t) > largo(m) ? t : m)), 1);
  }
  const [x, y, derecha, abajo] = caja;
  const marco = [x - 2, y - 2, derecha - x + 4, abajo - y + 4].join(' ');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${marco}" font-family="sans-serif">${dibujar({ ...v, rotulos }, proyectar)}</svg>`;
}
