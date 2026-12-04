/* Vistas esquemáticas en SVG, compartidas por la vista previa y el PDF. */
const { geometria } = require('./seccion');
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

function escena(caras, { ancho = 360, alto = 220, margen = 12, rotulos = [], lineas = [], flujo } = {}) {
  // (-1, 1, 1) apunta hacia la cámara y es perpendicular al plano de proyección.
  const elementos = [...caras, ...lineas].map((elemento) => {
    const { puntos3d } = elemento;
    const profundidad = puntos3d.reduce((suma, [x, y, z]) => suma - x + y + z, 0) / puntos3d.length;
    return { ...elemento, profundidad, proyectados: puntos3d.map((p) => isometrica(p)) };
  }).sort((a, b) =>
    // Las referencias de nivel se anotan sobre la pared, incluso bajo la lámina.
    Number(Boolean(a.guiones)) - Number(Boolean(b.guiones)) || a.profundidad - b.profundidad);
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
  const pie = flujo ? 16 : 0;
  const k = Math.min(
    (ancho - 2 * margen) / (uMax - uMin || 1),
    (alto - 2 * margen - cabecera - pie) / (vMax - vMin || 1),
  );
  const encajar = ([u, v]) => [
    num(ancho / 2 + (u - (uMin + uMax) / 2) * k, 2),
    num((alto + cabecera - pie) / 2 + (v - (vMin + vMax) / 2) * k, 2),
  ].join(',');
  const dibujo = elementos.map(({ proyectados, puntos3d, relleno, trazo, opacidad, guiones }) => {
    const pts = proyectados.map(encajar).join(' ');
    if (guiones) {
      return `<polyline points="${pts}" fill="none" stroke="${esc(trazo)}" stroke-dasharray="${guiones}"/>`;
    }
    return `<polygon points="${pts}" fill="${esc(sombrear(puntos3d, relleno))}" stroke="${esc(trazo)}" stroke-width="0.5" stroke-linejoin="round" fill-opacity="${opacidad}"/>`;
  }).join('');
  const texto = (s, y) => `<text x="${margen}" y="${y}" fill="${TINTA}" font-family="sans-serif" font-size="11">${esc(s)}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${ancho}" height="${alto}" viewBox="0 0 ${ancho} ${alto}">${dibujo}${rotulos.map((s, i) => texto(s, margen + i * 13)).join('')}${flujo ? texto('Flujo ↗', alto - margen / 2) : ''}</svg>`;
}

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
const superficie = (estaciones) => estaciones.slice(1).flatMap((fin, i) =>
  laterales(estaciones[i], fin, LAMINA));

function vista3dCanal(r, opciones) {
  const g = geometria(r);
  const largo = Math.max(4 * r.Tcorona, 3);
  const revestimiento = { relleno: g.material.relleno || OBRA };
  const perfil = g.perfilMembrana.length ? g.perfilMembrana : g.interior;
  // Retira la parte superior próxima de la tubería para mostrar su interior.
  const visible = (puntos) => g.circular ? puntos.filter(([y, z]) => y <= 0 || z <= r.y) : puntos;
  const terrenoDer = g.circular
    ? [[Math.min(r.diametro / 2 + g.e, g.terrenoDer[1][0]), g.terrenoDer[0][1]], g.terrenoDer[1]]
    : g.terrenoDer;
  const caras = [
    ...barrer(visible(perfil), 0, largo, revestimiento),
    ...barrer(g.terrenoIzq, 0, largo, { relleno: OBRA, opacidad: 0.6 }),
    ...barrer(terrenoDer, 0, largo, { relleno: OBRA, opacidad: 0.6 }),
    ...barrer(g.agua, 0, largo, LAMINA),
    cara(seccionEn(0, g.mojada), CORTE_AGUA),
  ];
  if (g.anillo.length) {
    caras.push(cara(seccionEn(0, g.anillo), revestimiento));
    caras.push(...barrer(g.exterior, 0, largo, revestimiento));
    for (const corona of [0, g.interior.length - 1]) {
      caras.push(...barrer([g.interior[corona], g.exterior[corona]], 0, largo, revestimiento));
    }
  } else if (g.exterior.length) {
    // El anillo cerrado circular se divide en dovelas para conservar el hueco.
    for (let i = 1; i < g.interior.length; i++) {
      caras.push(cara(seccionEn(0, [g.exterior[i - 1], g.exterior[i], g.interior[i], g.interior[i - 1]]), revestimiento));
    }
  }
  const dimension = g.circular ? cota('D', r.diametro) : g.b ? cota('b', g.b) : cota('Tc', r.Tcorona);
  const rotulos = [rotulo(cota('y', r.y), dimension)];
  if (g.perfilMembrana.length) rotulos.push(g.rotulo);
  return escena(caras, { ...opciones, rotulos, flujo: true });
}

function canalPerfil(seccion, dims, H, estaciones, { vertical = 1, transversal = 1, referencias = [] } = {}) {
  const geometriaPerfil = (y) => geometria({
    seccion, H, y, b: dims.b ?? 0, p: dims.p, diametro: dims.D,
    entrada: { z: dims.z ?? 0, revestimiento: 'tierra' },
  });
  const g = geometriaPerfil(estaciones[0].y);
  const x0 = estaciones[0].x;
  const x1 = estaciones.at(-1).x;
  const escalar = (puntos) => puntos.map(([y, z]) => [transversal * y, vertical * z]);
  // El corte longitudinal de la pared cercana permite ver el perfil del agua.
  const pared = escalar(g.interior.filter(([y, z]) => y <= 0 || z === 0));
  const agua = estaciones.map(({ x, y }) =>
    espejo(x, transversal * propiedades(seccion, dims, y).T, vertical * y));
  const lineas = referencias.filter(({ y }) => Number.isFinite(y)).map(({ y, guiones }) => {
    const semiancho = transversal * propiedades(seccion, dims, y).T / 2;
    return { puntos3d: [[x0, -semiancho, vertical * y], [x1, -semiancho, vertical * y]], trazo: TINTA, guiones };
  });
  return {
    caras: [
      ...estaciones.slice(1).flatMap(({ x }, i) => barrer(pared, estaciones[i].x, x, { ...CONCRETO, trazo: 'none' })),
      ...superficie(agua),
      cara(seccionEn(x0, escalar(g.mojada)), CORTE_AGUA),
      cara(seccionEn(x1, escalar(geometriaPerfil(estaciones.at(-1).y).mojada)), CORTE_AGUA),
    ],
    lineas,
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
  const { caras } = canalPerfil(seccion, dims, H, estaciones);
  const rotulos = [rotulo(cota('y₁', y1), cota('y₂', y2), L == null ? 'L = —' : cota('L', L)), 'Resalto esquemático'];
  return escena(caras, { ...opciones, rotulos, flujo: true });
}

function vista3dRemanso(r, opciones) {
  const { seccion, dims } = r.entrada;
  const estaciones = [...r.filas].sort((a, b) => a.x - b.x);
  const origen = estaciones[0].x;
  const largo = estaciones.at(-1).x - origen;
  const altura = estaciones.reduce((maximo, { y }) => Math.max(maximo, y), Math.max(r.yn ?? 0, r.yc));
  const H = dims.D ?? 1.15 * altura;
  const k = Math.max(1, Math.round(largo / (5 * altura)));
  const referencias = [{ y: r.yn, guiones: '6 4' }, { y: r.yc, guiones: '1 3' }];
  const { caras, lineas } = canalPerfil(seccion, dims, H,
    estaciones.map(({ x, y }) => ({ x: x - origen, y })),
    { vertical: k, transversal: k, referencias });
  const rotulos = [
    rotulo(Number.isFinite(r.yn) ? cota('yn', r.yn) : 'yn = —', cota('yc', r.yc), cota('L', largo)),
    `Esc. V = ${k} × H longitudinal · ancho esquemático`,
  ];
  return escena(caras, { ...opciones, lineas, rotulos, flujo: true });
}

function lecho(estaciones, alto) {
  return estaciones.slice(1).flatMap(([x1, w1], i) => {
    const [x0, w0] = estaciones[i];
    const perfil = (w) => [[-w / 2, alto], [-w / 2, 0], [w / 2, 0], [w / 2, alto * 0.15]];
    return laterales(seccionEn(x0, perfil(w0)), seccionEn(x1, perfil(w1)), CONCRETO);
  });
}

const espejo = (x, ancho, z) => seccionEn(x, [[-ancho / 2, z], [ancho / 2, z]]);
const plano = (x, y0, y1, z0, z1) => seccionEn(x, [[y0, z0], [y1, z0], [y1, z1], [y0, z1]]);
const PLACA = { relleno: OBRA };

function aforoParshall({ W, Ha }) {
  // Proporciones gráficas sin relación con las dimensiones normalizadas USBR.
  const planta = [[0, 2.5], [1, 2.5], [2.5, 1], [3.6, 1], [5.4, 2]];
  return {
    caras: [...lecho(planta, 0.85), ...superficie(planta.map(([x, w]) => espejo(x, w, 0.42)))],
    rotulos: [rotulo(cota('W', W), cota('Ha', Ha)), 'Parshall esquemático, sin escala'],
  };
}

function aforoCompuerta({ b, y1, a, Cc }) {
  const alto = 1.3 * y1;
  const largo = 3 * Math.max(b, y1);
  const x = largo / 2;
  const y2 = Cc * a;
  return {
    caras: [
      ...lecho([[0, b], [x, b], [largo, b]], alto),
      ...superficie([espejo(0, b, y1), espejo(x * 0.8, b, y1), espejo(x, b, a),
        espejo(x * 1.25, b, y2), espejo(largo, b, y2)]),
      ...extruir([[-b / 2, a], [b / 2, a], [b / 2, alto], [-b / 2, alto]], x, x + largo * 0.015, PLACA),
      cara(plano(0, -b / 2, b / 2, 0, y1), CORTE_AGUA),
    ],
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
  const lamina = perfilPlaca.slice(4, francis ? 6 : 5);
  return {
    caras: [
      ...lecho([[0, ancho], [x, ancho], [2 * x, ancho]], alto),
      ...superficie([espejo(0, ancho, cresta + h), espejo(0.85 * x, ancho, cresta + h),
        espejo(x, anchoLamina, cresta + h), espejo(1.22 * x, anchoLamina, cresta + 0.7 * h),
        espejo(1.5 * x, anchoLamina * 0.9, 0.15 * h)]),
      cara(seccionEn(x, perfilPlaca), PLACA),
      cara(seccionEn(x, [[anchoLamina / 2, cresta + h], ...lamina, [-anchoLamina / 2, cresta + h]]), CORTE_AGUA),
    ],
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
      ...superficie([espejo(0, 2 * mitad, centro + h), espejo(x, 2 * mitad, centro + h)]),
      ...laterales(seccionEn(x, cierre(perfiles)), seccionEn(x, cierre(borde)), PLACA),
      ...laterales(seccionEn(x, cierre(perfiles)), seccionEn(1.65 * x, cierre(chorro)), LAMINA),
      cara(seccionEn(x, perfiles), CORTE_AGUA),
    ],
    rotulos: [rotulo(cota('h', h), circular ? cota('Ø', w) : rotulo(cota('Ancho', w), cota('alto', d)))],
  };
}

const AFOROS = {
  francis: aforoVertedero, thomson: aforoVertedero, compuerta: aforoCompuerta,
  orificio: aforoOrificio, parshall: aforoParshall,
};

function vista3dAforo(r, opciones) {
  const { caras, rotulos } = AFOROS[r.tipo](r.entrada);
  return escena(caras, { ...opciones, rotulos, flujo: true });
}

function figuraIsometrica(svg) {
  return `<figure style="height:auto">${svg}<figcaption>Figura: vista isométrica esquemática (no a escala para construcción)</figcaption></figure>`;
}

module.exports = { isometrica, cara, escena, extruir, vista3dCanal, vista3dResalto, vista3dRemanso, vista3dAforo, figuraIsometrica };
