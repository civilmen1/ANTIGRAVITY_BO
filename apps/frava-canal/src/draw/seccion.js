/*
 * Geometría de la sección típica del canal y sus salidas:
 *  - svgSeccion(): figura para la pantalla (escala libre, ajustada al cuadro)
 *  - laminaHtml(): lámina A3 horizontal a escala normalizada, con cuadro de datos,
 *    notas, detalle de junta y cajetín (para expo-print -> PDF)
 *  - dxfSeccion(): lámina A3 editable en DXF R2010, con modelo en metros
 */
const { propiedades } = require('../calc/secciones');

const ESCALAS = [10, 20, 25, 50, 75, 100, 200, 250, 500];
const fmt = (x, d = 2) => Number(x).toFixed(d);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Colores de src/ui/tema.js.
const TINTA = '#0E1B26';
const AGUA = '#0B6AA8';
const AGUA_CLARA = '#D8EAF6';
const OBRA = '#A8571B';
const PAPEL = '#F6F8F7';
const LINEA = '#C5D1CF';
const MATERIALES = {
  concreto: { relleno: LINEA, aci: 9 },
  mamposteria: { relleno: '#858D90', aci: 8 },
  ladrillo: { relleno: '#B9684D', aci: 32 },
  gaviones: { relleno: '#A7AFB0', aci: 253, discontinuo: true },
  geomembrana: { linea: '#000000', aci: 7 },
  tierra: { linea: OBRA, aci: 32 },
};
const NOMBRES_SECCION = {
  trapezoidal: 'Trapezoidal', rectangular: 'Rectangular', triangular: 'Triangular', circular: 'Circular',
  parabolica: 'Parabólica',
};
const nombreCanal = (tipo) => tipo === 'parabolica' ? 'parabólico' : NOMBRES_SECCION[tipo].toLowerCase();
// canal.js no exporta esta longitud de anclaje (m).
const ANCLAJE_GEOMEMBRANA = 0.50;

function arcoCircular(radio, centroY, angulo) {
  return Array.from({ length: 65 }, (_, i) => {
    const a = angulo * (i / 32 - 1);
    return [radio * Math.sin(a), centroY - radio * Math.cos(a)];
  });
}

function arcoParabolico(p, altura, espesor = 0) {
  const X = propiedades('parabolica', { p }, altura).T / 2;
  return Array.from({ length: 65 }, (_, i) => {
    const fraccion = i / 32 - 1;
    const x = X * fraccion;
    const y = altura * fraccion ** 2;
    const pendiente = x / p;
    const offset = espesor / Math.hypot(1, pendiente);
    return [x + pendiente * offset, y - offset];
  });
}

// Elementos en metros; origen en el centro del fondo interior del canal.
function geometria(r, extra = {}) {
  const { b, H, y } = r;
  const { z, revestimiento } = r.entrada;
  const parabolica = r.seccion === 'parabolica';
  const circular = r.seccion === 'circular';
  const membrana = revestimiento === 'geomembrana';
  const material = MATERIALES[revestimiento];
  const e = material.relleno ? Math.max(0, r.entrada.espesor) : 0;
  const banqueta = extra.banqueta ?? 0.6;
  const camino = extra.camino ?? 3.0;
  const xi = (yy) => b / 2 + z * yy;
  const xo = (yy) => xi(yy) + e * Math.hypot(1, z);
  const fondoExterior = r.seccion === 'triangular' ? -e * Math.hypot(1, z) / z : -e;
  const perfil = (ancho, alto, fondo, pie) => [
    [-ancho, alto], ...(pie > 0 ? [[-pie, fondo], [pie, fondo]] : [[0, fondo]]), [ancho, alto],
  ];
  const radio = r.diametro / 2;
  const interior = circular ? arcoCircular(radio, radio, Math.PI)
    : parabolica ? arcoParabolico(r.p, H) : perfil(xi(H), H, 0, b / 2);
  const exterior = !e ? [] : circular ? arcoCircular(radio + e, radio, Math.PI)
    : parabolica ? arcoParabolico(r.p, H, e)
      : perfil(xo(H), H, fondoExterior, b > 0 ? xo(fondoExterior) : 0);
  const mojada = circular ? arcoCircular(radio, radio, Math.acos(1 - y / radio))
    : parabolica ? arcoParabolico(r.p, y) : perfil(xi(y), y, 0, b / 2);
  const agua = [mojada[0], mojada[mojada.length - 1]];
  const corona = [interior[0], interior[interior.length - 1]];
  const anillo = e && !circular ? [...exterior, ...interior.slice().reverse()] : [];
  const extremo = parabolica ? (e ? exterior : interior).at(-1) : [xo(H), H];
  const borde = circular ? 0 : extremo[0];
  const anclaje = membrana ? ANCLAJE_GEOMEMBRANA : 0;
  const nivelTerreno = circular ? H + e : extremo[1];
  const terrenoIzq = [[-borde - banqueta - 0.8, nivelTerreno], [-borde, nivelTerreno]];
  const nivelCamino = nivelTerreno - camino * 0.02;
  const terrenoDer = circular ? [[0, nivelTerreno], [camino + 0.8, nivelTerreno]] : [
    [borde, nivelTerreno],
    ...(membrana ? [[borde + anclaje, H]] : []),
    [borde + camino, nivelCamino], [borde + camino + 0.8, nivelCamino],
  ];
  const perfilMembrana = membrana ? [[corona[0][0] - anclaje, H], ...interior, [corona[1][0] + anclaje, H]] : [];
  const rotulo = membrana ? 'geomembrana HDPE 1.5 mm' : material.relleno
    ? `${r.revestimiento.nombre.toLowerCase()} e = ${fmt(e * 100, 1)} cm` : '';
  return { b, H, y, p: r.p, z, e, xi, interior, exterior, corona, anillo, mojada, agua, terrenoIzq, terrenoDer,
    banqueta, camino, circular, material, perfilMembrana, rotulo, borde, T: r.T, Tcorona: r.Tcorona };
}

function posicionNivelAgua(g, ladoSimbolo, alturaTexto) {
  const [izquierda, derecha] = g.agua.map(([x]) => x);
  const espacioRotulo = ladoSimbolo * 1.4 + alturaTexto * 2.6;
  return Math.max(izquierda + ladoSimbolo, Math.min(derecha * 0.45, derecha - espacioRotulo));
}

/* Dibuja la sección en un sistema de papel (mm) dado por P(x,y) y alturas de texto th. */
function dibujo(r, P, th, opts = {}) {
  const g = geometria(r, opts);
  const out = [];
  const pl = (pts, attrs) => out.push(`<polyline points="${pts.map((p) => P(...p).map((v) => fmt(v, 2)).join(',')).join(' ')}" ${attrs}/>`);
  const ln = (a, b2, attrs) => { const [x1, y1] = P(...a); const [x2, y2] = P(...b2); out.push(`<line x1="${fmt(x1)}" y1="${fmt(y1)}" x2="${fmt(x2)}" y2="${fmt(y2)}" ${attrs}/>`); };
  const tx = (p, s, { h = th, anchor = 'middle', rot = 0, peso = 400, color = TINTA, dx = 0, dy = 0 } = {}) => {
    let [x, yy] = P(...p);
    x += dx; yy += dy;
    const tr = rot ? ` transform="rotate(${rot} ${fmt(x)} ${fmt(yy)})"` : '';
    out.push(`<text x="${fmt(x)}" y="${fmt(yy)}" font-size="${fmt(h, 2)}" text-anchor="${anchor}" font-weight="${peso}" fill="${color}" font-family="JetBrains Mono, monospace"${tr}>${esc(s)}</text>`);
  };
  const lw = th * 0.09;
  const tinta = `fill="none" stroke="${TINTA}" stroke-width="${fmt(lw * 2.2)}" stroke-linejoin="round"`;

  const puntos = (pts) => pts.map((p) => P(...p).map((v) => fmt(v)).join(',')).join(' ');
  if (g.e) {
    if (g.circular) {
      const lazo = (pts) => `M ${puntos(pts)} Z`;
      out.push(`<path d="${lazo(g.exterior)} ${lazo(g.interior)}" fill="${g.material.relleno}" fill-rule="evenodd"/>`);
    } else {
      out.push(`<polygon points="${puntos(g.anillo)}" fill="${g.material.relleno}"/>`);
    }
  }
  out.push(`<polygon points="${puntos(g.mojada)}" fill="${opts.colorAgua || AGUA_CLARA}"/>`);
  const tintaTerreno = `fill="none" stroke="${OBRA}" stroke-width="${fmt(lw * 1.6)}"`;
  pl(g.terrenoIzq, tintaTerreno);
  pl(g.terrenoDer, tintaTerreno);
  const contorno = g.material.discontinuo ? `${tinta} stroke-dasharray="${fmt(th)} ${fmt(th / 2)}"` : tinta;
  if (g.e && !g.circular) pl([...g.anillo, g.anillo[0]], contorno);
  else if (!g.perfilMembrana.length) pl(g.interior, g.material.linea ? tintaTerreno : contorno);
  if (g.e && g.circular) pl(g.exterior, contorno);
  if (g.perfilMembrana.length) {
    pl(g.perfilMembrana, `fill="none" stroke="${g.material.linea}" stroke-width="${fmt(lw * 3.5)}" stroke-linejoin="round"`);
  }
  ln(...g.agua, `stroke="${AGUA}" stroke-width="${fmt(lw * 1.4)}"`);

  // símbolo de nivel de agua (triángulo invertido)
  const s = th * 0.9;
  const u = opts.metrosPorMm || 0.02;
  const xNivel = posicionNivelAgua(g, s * u, th * 0.8 * u);
  const [nx, ny] = P(xNivel, g.y);
  out.push(`<polygon points="${fmt(nx - s / 2)},${fmt(ny - s)} ${fmt(nx + s / 2)},${fmt(ny - s)} ${fmt(nx)},${fmt(ny)}" fill="none" stroke="${AGUA}" stroke-width="${fmt(lw * 1.4)}"/>`);
  tx([xNivel, g.y], `N.A.`, { h: th * 0.8, anchor: "start", color: AGUA, dx: s * 0.9, dy: -s * 0.2 });

  if (opts.cotas !== false) {
    const dcol = TINTA;
    const dim = `stroke="${dcol}" stroke-width="${fmt(lw)}"`;
    const cota = (a, b2, off, texto, vertical = false, lado = null) => {
      // a, b2 en metros; off en metros (desplazamiento perpendicular)
      const A = vertical ? [a[0] + off, a[1]] : [a[0], a[1] + off];
      const B = vertical ? [b2[0] + off, b2[1]] : [b2[0], b2[1] + off];
      ln(a, A, dim); ln(b2, B, dim); ln(A, B, dim);
      for (const p of [A, B]) {
        const [cx, cy] = P(...p);
        const t = th * 0.35;
        out.push(`<line x1="${fmt(cx - t)}" y1="${fmt(cy + t)}" x2="${fmt(cx + t)}" y2="${fmt(cy - t)}" stroke="${dcol}" stroke-width="${fmt(lw * 2)}"/>`);
      }
      const m = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
      if (lado === 'der') tx(m, texto, { anchor: 'start', color: dcol, h: th * 0.85, dx: th * 0.7, dy: th * 0.3 });
      else if (lado === 'abajo') tx(m, texto, { color: dcol, h: th * 0.85, dy: th * 1.25 });
      else if (vertical) tx(m, texto, { rot: -90, color: dcol, h: th * 0.85, dx: -th * 0.45 });
      else tx(m, texto, { color: dcol, h: th * 0.85, dy: -th * 0.45 });
    };
    anotarSeccion(g, u, cota, (p, texto, { factor, ...estilo }) =>
      tx(p, texto, { ...estilo, h: th * factor }), opts.compacto);
  }
  return { svg: out.join('\n'), g };
}

function anotarSeccion(g, u, cota, tx, compacto) {
  const { xmin: izq, xmax: der, ymin, ymax } = extensionGeometria(g);
  if (g.b > 0) cota([-g.b / 2, -g.e], [g.b / 2, -g.e], -6 * u, `b = ${fmt(g.b)}`, false, 'abajo');
  // Deja la línea de cota por encima del símbolo N.A., también en pantalla.
  if (g.circular || !compacto) {
    cota(...g.agua, (compacto ? 12 : 4) * u, `T = ${fmt(g.T)}`);
  }
  if (g.circular) {
    cota([izq, 0], [izq, g.H], -6 * u, `Ø D = ${fmt(g.H)} m`, true);
  } else {
    cota(...g.corona, Math.max(ymax + 6 * u, g.y + 10 * u) - g.H, `Tc = ${fmt(g.Tcorona)}`);
    cota([izq, 0], [izq, g.H], -6 * u, `H = ${fmt(g.H)}`, true);
  }
  cota([der, 0], [der, g.y], 8 * u, `y = ${fmt(g.y)}`, true, 'der');
  cota([der, g.y], [der, g.H], 8 * u, `BL = ${fmt(g.H - g.y)}`, true, 'der');
  if (g.z > 0) {
    const altura = g.H * 0.55;
    const factor = 0.85;
    const alturaTexto = (compacto ? 10 : 3) * factor * u;
    // Deja el extremo derecho del texto fuera del revestimiento hasta la parte alta del rótulo.
    const x = -g.xi(altura + alturaTexto) - g.e * Math.hypot(1, g.z) - 3 * u;
    tx([x, altura], `1 : ${fmt(g.z)}`, { anchor: 'end', factor });
  }
  if (g.p) tx([0, ymin - 10 * u], `x² = 2p·y, p = ${fmt(g.p)} m`, { factor: 0.8 });
  if (g.rotulo) tx([0, ymin - (g.p ? 21 : 16) * u], g.rotulo, { factor: 0.8 });
  if (!compacto && !g.circular) {
    tx([g.borde + g.camino / 2, g.H + 2.5 * u], `camino de servicio ${fmt(g.camino, 1)} m · 2%`, { factor: 0.75 });
    tx([-g.borde - g.banqueta / 2, g.H + 2.5 * u], 'banqueta', { factor: 0.75 });
  }
}

function extensionGeometria(g) {
  const puntos = [...g.interior, ...g.exterior, ...g.perfilMembrana, ...g.terrenoIzq, ...g.terrenoDer];
  const xmin = Math.min(...puntos.map(([x]) => x));
  const xmax = Math.max(...puntos.map(([x]) => x));
  const ymin = Math.min(...puntos.map(([, y]) => y), 0);
  const ymax = Math.max(...puntos.map(([, y]) => y));
  return { xmin, xmax, ymin, ymax, w: xmax - xmin, h: ymax - ymin };
}

function extension(r, opts = {}) {
  return extensionGeometria(geometria(r, opts));
}

/* Figura para pantalla: viewBox en "mm" ficticios, escala libre. */
function svgSeccion(r, { ancho = 360, alto = 210, colorAgua } = {}) {
  const geo = { camino: 1.2, banqueta: 0.4 };
  const ex = extension(r, geo);
  const mi = 34, md = 78, ms = 26, mb = 34;   // márgenes: izq, der (rótulos y/BL), sup, inf
  const k = Math.min((ancho - mi - md) / ex.w, (alto - ms - mb) / ex.h);
  const holgura = (alto - ms - mb - ex.h * k) / 2;
  const P = (x, y) => [mi + (x - ex.xmin) * k, alto - mb - holgura - (y - ex.ymin) * k];
  const { svg } = dibujo(r, P, 10, { ...geo, metrosPorMm: 1 / k, colorAgua, compacto: true });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ancho} ${alto}" width="100%" height="100%">${svg}</svg>`;
}

function escalaNormalizada(r, anchoMm, altoMm) {
  const ex = extension(r);
  return ESCALAS.find((s) => (ex.w * 1000) / s <= anchoMm && ((ex.h * 1000) / s) <= altoMm) || ESCALAS[ESCALAS.length - 1];
}

function notasLamina(r) {
  const espesor = fmt(r.entrada.espesor * 100, 1);
  const verificar = 'Valores de n y velocidad adoptados: verificar con ficha técnica del fabricante.';
  const mortero = 'Juntas y mortero según especificaciones técnicas del proyecto.';
  const material = {
    concreto: [`Revestimiento: concreto, espesor ${espesor} cm.`,
      'Juntas de contracción cada 3.00 m con sello elastomérico (ver detalle).'],
    mamposteria: [`Revestimiento de mampostería de piedra, espesor ${espesor} cm.`, mortero],
    ladrillo: [`Revestimiento de ladrillo con mortero, espesor ${espesor} cm.`, mortero],
    geomembrana: [`Geomembrana HDPE 1.5 mm anclada ${fmt(ANCLAJE_GEOMEMBRANA)} m en cada corona.`, verificar],
    gaviones: [`Colchón de gaviones, espesor ${espesor} cm.`, verificar],
    tierra: ['Canal en tierra sin revestimiento: perfilar y compactar taludes y fondo.', 'Sin juntas de contracción.'],
  };
  return [
    'Cotas y niveles en metros, salvo indicación.',
    ...material[r.entrada.revestimiento],
    'Subrasante compactada al 95 % del Proctor modificado.',
    'Ajustar a topografía y estudio de suelos del tramo.',
    'Plano tipo referencial: requiere revisión y firma de ingeniero civil habilitado.',
  ];
}

function filasLamina(r) {
  return [
    ['Sección', NOMBRES_SECCION[r.seccion]],
    ['Criterio de diseño', r.criterio],
    ['Caudal de diseño Q', `${fmt(r.entrada.Q, 3)} m³/s`],
    ['Pendiente S', `${fmt(r.entrada.S * 1000, 2)} ‰ (${fmt(r.entrada.S * 100, 2)} %)`],
    ['Rugosidad n (Manning)', fmt(r.entrada.n, 3)],
    ['Talud z (H:V)', ['trapezoidal', 'triangular'].includes(r.seccion) ? fmt(r.entrada.z, 2) : '—'],
    r.seccion === 'circular' ? ['Diámetro D', `${fmt(r.diametro)} m`]
      : r.seccion === 'parabolica' ? ['Parámetro p', `${fmt(r.p)} m`]
        : ['Ancho de fondo b', r.b > 0 ? `${fmt(r.b)} m` : '—'],
    ['Tirante normal y', `${fmt(r.y, 3)} m`],
    ['Tirante crítico yc', r.yc == null ? '—' : `${fmt(r.yc, 3)} m`],
    ['Bordo libre BL', `${fmt(r.BL)} m`],
    ['Altura total H', `${fmt(r.H)} m`],
    ['Velocidad V', `${fmt(r.V)} m/s`],
    ['Froude Fr', fmt(r.Fr, 2)],
    ['Régimen', r.regimen],
  ];
}

function contenidoLamina(r) {
  return `SECCIÓN TÍPICA DE CANAL ${nombreCanal(r.seccion)} · ${r.revestimiento.nombre}`.toUpperCase();
}

/* Lámina A3 horizontal (420 x 297 mm). Devuelve HTML listo para expo-print. */
function laminaHtml(r, meta = {}) {
  const W = 420, Hh = 297, m = 10;
  const zona = { x: m + 8, y: m + 30, w: 262, h: 150 };
  const s = escalaNormalizada(r, zona.w - 30, zona.h - 45);
  const ex = extension(r);
  const k = 1000 / s;                     // mm de papel por metro
  const ox = zona.x + (zona.w - ex.w * k) / 2 - ex.xmin * k;
  const oy = zona.y + zona.h / 2 + (ex.ymin + ex.h / 2) * k;
  const P = (x, y) => [ox + x * k, oy - y * k];
  const { svg: figura } = dibujo(r, P, 3.0, { metrosPorMm: 1 / k });

  const tabla = filasLamina(r).map(([a, v], i) => {
    const yy = m + 26 + i * 6.2;
    return `<text x="${W - m - 118}" y="${yy}" font-size="2.6">${esc(a)}</text><text x="${W - m - 6}" y="${yy}" font-size="2.6" text-anchor="end" font-weight="700">${esc(v)}</text><line x1="${W - m - 120}" y1="${yy + 1.8}" x2="${W - m - 4}" y2="${yy + 1.8}" stroke="${TINTA}" stroke-width="0.12"/>`;
  }).join('');

  const notas = notasLamina(r).map((t, i) => `<text x="${m + 6}" y="${Hh - m - 40 + i * 5.2}" font-size="2.5">${i + 1}. ${esc(t)}</text>`).join('');

  // detalle de junta (sin escala)
  const jx = W - m - 118, jy = m + 128;
  const junta = r.entrada.revestimiento !== 'concreto' ? '' : `
    <text x="${jx}" y="${jy - 6}" font-size="3" font-weight="700">DETALLE DE JUNTA</text>
    <text x="${jx + 62}" y="${jy - 6}" font-size="2.3">S/E</text>
    <rect x="${jx}" y="${jy}" width="50" height="12" fill="${MATERIALES.concreto.relleno}" stroke="${TINTA}" stroke-width="0.35"/>
    <rect x="${jx + 52}" y="${jy}" width="50" height="12" fill="${MATERIALES.concreto.relleno}" stroke="${TINTA}" stroke-width="0.35"/>
    <rect x="${jx + 50}" y="${jy}" width="2" height="4" fill="${TINTA}"/>
    <line x1="${jx + 51}" y1="${jy + 4}" x2="${jx + 51}" y2="${jy + 12}" stroke="${TINTA}" stroke-width="0.2" stroke-dasharray="0.8 0.6"/>
    <line x1="${jx + 51}" y1="${jy + 2}" x2="${jx + 70}" y2="${jy - 2}" stroke="${TINTA}" stroke-width="0.2"/>
    <text x="${jx + 71}" y="${jy - 1.5}" font-size="2.3" fill="${TINTA}">sello elastomérico 1 cm</text>
    <text x="${jx}" y="${jy + 17}" font-size="2.3">losa e = ${fmt(r.entrada.espesor * 100, 1)} cm · junta c/3.00 m</text>`;

  const fecha = meta.fecha || new Date().toLocaleDateString('es-BO');
  const cx = W - m - 180, cy = Hh - m - 34;
  const cajetin = `
    <rect x="${cx}" y="${cy}" width="180" height="34" fill="#fff" stroke="${TINTA}" stroke-width="0.5"/>
    <rect x="${cx}" y="${cy}" width="38" height="34" fill="${TINTA}"/>
    <text x="${cx + 19}" y="${cy + 16}" font-size="8" fill="${PAPEL}" text-anchor="middle" font-weight="900" font-family="Archivo Black, sans-serif">FRAVA</text>
    <text x="${cx + 19}" y="${cy + 23}" font-size="2.3" fill="${PAPEL}" text-anchor="middle">app 01 de 10</text>
    <line x1="${cx + 38}" y1="${cy + 17}" x2="${cx + 180}" y2="${cy + 17}" stroke="${TINTA}" stroke-width="0.3"/>
    <line x1="${cx + 100}" y1="${cy + 17}" x2="${cx + 100}" y2="${cy + 34}" stroke="${TINTA}" stroke-width="0.3"/>
    <line x1="${cx + 140}" y1="${cy + 17}" x2="${cx + 140}" y2="${cy + 34}" stroke="${TINTA}" stroke-width="0.3"/>
    <text x="${cx + 41}" y="${cy + 6}" font-size="2.2">PROYECTO</text>
    <text x="${cx + 41}" y="${cy + 11.5}" font-size="3.4" font-weight="700">${esc((meta.proyecto || 'CANAL DE RIEGO').toUpperCase().slice(0, 60))}</text>
    <text x="${cx + 41}" y="${cy + 15.5}" font-size="2.4">${esc(contenidoLamina(r))}</text>
    <text x="${cx + 41}" y="${cy + 21.5}" font-size="2.2">ELABORADO</text>
    <text x="${cx + 41}" y="${cy + 28}" font-size="2.8">${esc((meta.usuario || '').slice(0, 34))}</text>
    <text x="${cx + 103}" y="${cy + 21.5}" font-size="2.2">ESCALA</text>
    <text x="${cx + 103}" y="${cy + 29}" font-size="4.2" font-weight="700">1:${s}</text>
    <text x="${cx + 143}" y="${cy + 21.5}" font-size="2.2">LÁMINA · FECHA</text>
    <text x="${cx + 143}" y="${cy + 26.5}" font-size="3.6" font-weight="700">CR-01</text>
    <text x="${cx + 143}" y="${cy + 31.5}" font-size="2.4">${esc(fecha)}</text>`;

  // escala gráfica: 1 m
  const sbx = zona.x + 6, sby = Math.min(oy - ex.ymin * k + 30, zona.y + zona.h + 20);
  const escalaGrafica = [0, 1, 2, 3, 4].map((i) => `<rect x="${sbx + i * k * 0.25}" y="${sby}" width="${k * 0.25}" height="1.6" fill="${i % 2 ? '#fff' : TINTA}" stroke="${TINTA}" stroke-width="0.2"/>`).slice(0, 4).join('')
    + `<text x="${sbx}" y="${sby + 5}" font-size="2.2">0</text><text x="${sbx + k}" y="${sby + 5}" font-size="2.2" text-anchor="middle">1 m</text>`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}mm" height="${Hh}mm" viewBox="0 0 ${W} ${Hh}" font-family="JetBrains Mono, monospace">
    <rect x="${m}" y="${m}" width="${W - 2 * m}" height="${Hh - 2 * m}" fill="none" stroke="${TINTA}" stroke-width="0.7"/>
    <text x="${zona.x}" y="${m + 12}" font-size="6" font-weight="900" font-family="Archivo Black, sans-serif">SECCIÓN TÍPICA</text>
    <text x="${zona.x}" y="${m + 18}" font-size="2.8">Canal ${nombreCanal(r.seccion)} · flujo uniforme · Manning · Esc. 1:${s}</text>
    <text x="${W - m - 118}" y="${m + 16}" font-size="3" font-weight="700">CUADRO DE DATOS HIDRÁULICOS</text>
    ${tabla}
    ${figura}
    ${escalaGrafica}
    ${junta}
    <text x="${m + 6}" y="${Hh - m - 46}" font-size="3" font-weight="700">NOTAS</text>
    ${notas}
    ${cajetin}
  </svg>`;
  return {
    escala: s,
    html: `<!doctype html><html><head><meta charset="utf-8"><style>@page{size:A3 landscape;margin:0}html,body{margin:0;padding:0}svg{display:block}</style></head><body>${svg}</body></html>`,
  };
}

function dxfSeccion(r, meta) {
  return require('./dxfLamina').dxfLamina(r, meta).dxf;
}

module.exports = {
  svgSeccion, laminaHtml, dxfSeccion, escalaNormalizada, geometria, extension, anotarSeccion, notasLamina, filasLamina, contenidoLamina, NOMBRES_SECCION, nombreCanal, ESCALAS,
  posicionNivelAgua,
};
