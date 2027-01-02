const { svgGrupo, escenaDatos } = require('../../../frava-canal/src/draw/vista3d');
const { componerLamina, elegirEscala, laminaA3Html } = require('../../../frava-canal/src/draw/laminaA3');
const { dxfLaminaComun } = require('../../../frava-canal/src/draw/dxfLamina');
const { datosRevision, esc } = require('../../../frava-canal/src/draw/controlDocumento');
const { formatoBO: fmt } = require('./perfilAduccion');
const { contornoAgua, proyeccionAgua } = require('./vista3dAgua');

const TEXTOS = {
  bombeo: { titulo: 'Estación de bombeo', codigo: 'EB-01' },
  camarasPurga: { titulo: 'Cámaras de purga', codigo: 'CP-01' },
  tanque: { titulo: 'Tanque de almacenamiento', codigo: 'TA-01' },
  rompePresion: { titulo: 'Cámara rompe-presión', codigo: 'CRP-01' },
};
const GRUESO = 'C-CANL-SECT', FINO = 'C-ANNO-DIMS', AGUA = 'C-CANL-AGUA';
const COLORES = { 'C-ANNO-ISOM': '#345367', 'S-STEL': '#0E1B26', 'S-STEL-BRAC': '#076958', 'S-WOOD': '#854722', [GRUESO]: '#0E1B26', [FINO]: '#50626D', [AGUA]: '#0B6AA8' };
const GROSORES = { 'C-ANNO-ISOM': .13, 'S-STEL': .70, 'S-STEL-BRAC': .35, 'S-WOOD': .70, [GRUESO]: 0.70, [FINO]: 0.18, [AGUA]: 0.18 };
for (const capa of ['C-CANL-HTCH', 'C-CANL-JNTA', 'C-TOPO-EXST']) {
  COLORES[capa] = '#50626D';
  GROSORES[capa] = capa === 'C-TOPO-EXST' ? .18 : .13;
}
const ANCHO = 126, ALTO_PLANTA = 114, ALTO_CORTE = 74;
const metros = (m) => `${fmt(m)} m`;
const diametro = (D) => D == null ? 'por definir' : `Ø ${fmt(D * 1000)} mm`;

function formatoAlturaSalida({ alturaMin, alturaMax }) {
  const minimo = fmt(alturaMin);
  if (alturaMax == null) return `≥ ${minimo}`;
  const maximo = fmt(alturaMax);
  return minimo === maximo ? minimo : `${minimo}–${maximo}`;
}

function grupo(centro, factor, titulo, alto) {
  const trazos = [], rotulos = [];
  const trasladar = ([x, y]) => [x + centro[0], y + centro[1]];
  const linea = (puntos, capa = GRUESO, trazo, relleno) => trazos.push({
    puntos: puntos.map(trasladar), capa, contorno: COLORES[capa], trazo, relleno, color: relleno,
  });
  const texto = (x, y, valor, h = 2.3, giro = 0) => rotulos.push({
    p: trasladar([x, y]), valor, capa: 'C-ANNO-TEXT', alineacion: 1, h, giro,
  });
  texto(0, alto / 2 - 4, titulo, 3.1);
  return { centro, ancho: ANCHO, alto, factor, trazos, rotulos, linea, texto };
}

function vistasEstructura(escala, altoCorte = 74) {
  return [
    grupo([-66, 41], escala / 1000, 'PLANTA', 112),
    grupo([62, 41], escala / 1000, '3D sin escala', 112),
    grupo([-66, -52], escala / 1000, 'CORTE A-A', altoCorte),
    grupo([62, -52], escala / 1000, 'CORTE B-B', altoCorte),
  ];
}

function dibujarIsometria(vista, caras) {
  const { poligonos } = escenaDatos(caras, { ancho: 112, alto: 88, margen: 4 });
  for (const { puntos, relleno } of poligonos) {
    const vertices = puntos.map(([x, y]) => [x - 56, 40 - y]);
    vista.linea(vertices, AGUA, undefined, relleno);
    vista.linea([...vertices, vertices[0]], AGUA);
  }
}

function dimension(v, a, b, valor, vertical = false, separacion = 2) {
  const punto = ([x, y]) => vertical ? [y, x] : [x, y];
  v.linea([a, b].map(punto), FINO);
  [a, b].forEach(([x, y]) => v.linea([[x - 1, y - 1], [x + 1, y + 1]].map(punto), FINO));
  const [x, y] = punto([(a[0] + b[0]) / 2, a[1]]);
  if (valor) v.texto(x + (vertical ? separacion : 0), y + (vertical ? 0 : separacion), valor, 2.3, vertical ? 90 : 0);
}

// Mismo fondo gris de la CRP, con líneas de sección visibles en SVG y DXF.
function seccionRayada(vista, puntos, capa = 'C-CANL-SECT', color = '#CED4D9', paso = 3, trama = FINO) {
  vista.linea(puntos, trama === FINO ? capa : trama, undefined, color);
  const contorno = [...puntos, puntos[0]];
  const diagonales = puntos.map(([x, y]) => y - x);
  for (let d = Math.ceil(Math.min(...diagonales) / paso) * paso; d < Math.max(...diagonales); d += paso) {
    const cortes = [];
    for (const [i, b] of contorno.slice(1).entries()) {
      const a = contorno[i];
      const desde = diagonales[i], hasta = b[1] - b[0];
      if (d < Math.min(desde, hasta) || d >= Math.max(desde, hasta)) continue;
      cortes.push(a[0] + (b[0] - a[0]) * (d - desde) / (hasta - desde));
    }
    cortes.sort((a, b) => a - b);
    for (let i = 0; i + 1 < cortes.length; i += 2) {
      const [a, b] = cortes.slice(i, i + 2);
      if (b > a) vista.linea([[a, a + d], [b, b + d]], trama);
    }
  }
  vista.linea(contorno, capa);
}

function planta(v, r, k) {
  const x = r.L * k / 2, y = r.B * k / 2;
  const borde = contornoAgua(r).map(([a, b]) => [a * k - x, b * k - y]);
  v.linea([...borde, borde[0]]);
  const divisor = r.L1 ? r.L1 * k - x : 0;
  if (r.L1) {
    v.linea([[divisor, -y], [divisor, y]]);
    dimension(v, [-x, y + 8], [divisor, y + 8], `L₁ ${metros(r.L1)}`);
    dimension(v, [divisor, y + 8], [x, y + 8], `L₂ ${metros(r.L2)}`);
  }
  v.linea([[-x - 3, 0], [x + 3, 0]], FINO, [2, 1]);
  v.linea([[0, -y], [0, y + 1]], FINO, [2, 1]);
  v.texto(-x - 6, 2, 'A');
  v.texto(x + 5, 2, 'A');
  v.texto(r.D ? -4 : 4, -y + 3, 'B');
  v.texto(4, y - 4, 'B');
  const tapa = Math.min(0.6 * k / 2, 8);
  const centroTapa = r.L1 ? (divisor - x) / 2 : 0;
  v.linea([[centroTapa - tapa, -tapa], [centroTapa + tapa, -tapa], [centroTapa + tapa, tapa],
    [centroTapa - tapa, tapa], [centroTapa - tapa, -tapa]], FINO, [2, 1]);
  dimension(v, [-x, -y - 4], [x, -y - 4], r.D ? `Ø ${metros(r.D)}` : metros(r.L), false, -4);
  if (!r.D) dimension(v, [-y, x + 10], [y, x + 10], metros(r.B), true, 3.5);
}

function corte(v, r, k, longitudinal) {
  const ancho = (longitudinal ? r.L : r.B) * k / 2;
  const fondo = -6 - r.alturaTotal * k / 2;
  const techo = fondo + r.alturaTotal * k;
  const agua = fondo + r.H * k;
  const espesor = Math.min(3, Math.max(1, 0.15 * k));
  const subida = r.unidades ? (r.entrada.pendienteFondo / 100) * 2 * ancho : 0;
  const fondoIzq = longitudinal ? fondo : fondo + subida;
  const caja = (puntos) => {
    v.linea(puntos, GRUESO, undefined, '#CED4D9');
    v.linea([...puntos, puntos[0]]);
  };
  caja([[-ancho - espesor, fondo - espesor], [-ancho - espesor, techo],
    [-ancho, techo], [-ancho, fondoIzq], [ancho, fondo],
    [ancho, techo], [ancho + espesor, techo], [ancho + espesor, fondo - espesor]]);
  v.linea([[-ancho, techo], [ancho, techo]], FINO, [2, 1]);
  v.linea([[-ancho, agua], [ancho, agua]], AGUA, [3, 1]);
  const derecha = ancho + espesor + 8;
  const izquierda = -ancho - espesor - 6;
  for (const y of [fondo, techo]) v.linea([[ancho + espesor + 1, y], [derecha + 1, y]], FINO);
  for (const y of [fondo, agua]) v.linea([[izquierda - 1, y], [-ancho - espesor - 1, y]], FINO);
  dimension(v, [fondo, derecha], [techo, derecha], metros(r.alturaTotal), true, 4);
  dimension(v, [fondo, izquierda], [agua, izquierda], `H ${metros(r.H)}`, true, -3);
  const cotaRevancha = derecha - 4;
  dimension(v, [agua, cotaRevancha], [techo, cotaRevancha], '', true);
  v.linea([[cotaRevancha, techo], [cotaRevancha, techo + 4], [23, techo + 4]], FINO);
  v.texto(15, techo + 6, `Revancha ${metros(r.alturaTotal - r.H)}`, 2);
  if (longitudinal && r.L1) {
    const divisor = r.L1 * k - ancho;
    const cresta = fondo + r.cotaCresta * k;
    caja([[divisor - espesor / 2, fondo], [divisor - espesor / 2, cresta],
      [divisor + espesor / 2, cresta], [divisor + espesor / 2, fondo]]);
    v.linea([[divisor, cresta], [divisor - 5, techo + 2], [divisor - 18, techo + 2]], FINO);
    v.texto(divisor - 24, techo + 4, `Cresta +${metros(r.cotaCresta)}`, 2);
  }
  // Cotas relativas al fondo. Para diámetros conocidos se dibuja el
  // perímetro de cada conducto; sin diámetro se indica solo su eje.
  const { entrada, rebose, salida, limpieza } = r.tuberias;
  const umbral = Math.max(0, r.H - r.entrada.cargaRebose);
  const tuberias = longitudinal
    ? [['Entrada', entrada, -1, umbral + 0.05, 18],
      ['Salida', salida, 1, salida.alturaMin ?? 0, -33]]
    : [['Rebose', rebose, -1, umbral, 18], ['Limpieza', limpieza, 1, 0, -33]];
  for (const [nombre, tubo, lado, cota, etiquetaY] of tuberias) {
    const x = lado * (ancho + espesor + 3);
    const y = fondo + (cota + (tubo.D ?? 0) / 2) * k;
    const borde = lado * ancho;
    const radio = (tubo.D ?? 0) * k / 2;
    const niveles = radio ? [y - radio, y + radio] : [y];
    for (const nivel of niveles) v.linea([[borde, nivel], [x, nivel]], AGUA);
    const etiquetaX = lado * 29;
    const guiaY = etiquetaY + (etiquetaY < y ? 5 : -2);
    v.linea([[x, y], [x, guiaY], [etiquetaX, guiaY]], FINO);
    v.texto(etiquetaX, etiquetaY, `${nombre} ${diametro(tubo.D)}`, 2);
  }
  if (!longitudinal && r.unidades) {
    v.texto(0, fondo - espesor - 4, `Pendiente ${fmt(r.entrada.pendienteFondo)} % →`, 2);
  }
}

function render(v, P) {
  return v.trazos.map(({ puntos, capa, contorno, trazo, relleno }) => {
    const pts = puntos.map((p) => P(...p).join(',')).join(' ');
    const estilo = `stroke="${contorno}" stroke-width="${GROSORES[capa]}"`;
    return relleno ? `<polygon points="${pts}" fill="${relleno}" ${estilo}/>`
      : `<polyline points="${pts}" fill="none" ${estilo}${trazo ? ` stroke-dasharray="${trazo.join(' ')}"` : ''}/>`;
  }).join('') + v.rotulos.map(({ p, valor, h, giro }) => {
    const [x, y] = P(...p);
    const rotacion = giro ? ` transform="rotate(${-giro} ${x} ${y})"` : '';
    return `<text x="${x}" y="${y}" font-size="${h}" text-anchor="middle"${rotacion}>${esc(valor)}</text>`;
  }).join('');
}

function escalaObra(r) {
  const minimo = Math.max(r.L / 98, r.B / (r.D ? 97 : 76), r.alturaTotal / 38) * 1000;
  return [1, 2, 5, 10, 20, 25, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000]
    .find((escala) => escala >= minimo) ?? elegirEscala(minimo);
}

function datosPlanoAgua(r, meta = {}) {
  if (r.obra === 'bombeo' && r.ok) return require('./planosBombeo').planoBombeo(r, meta);
  if (r.obra === 'camarasPurga' && r.ok) return require('./planoPurga').planoPurga(r, meta);
  if (!r.ok) throw new RangeError('Corrige las entradas antes de generar el plano.');
  const { titulo, codigo } = TEXTOS[r.obra];
  const escala = escalaObra(r);
  const factor = escala / 1000;
  const k = 1 / factor;
  const vistas = [
    grupo([-66, 41], factor, 'PLANTA', ALTO_PLANTA),
    grupo([62, 41], factor, '3D sin escala', ALTO_PLANTA),
    grupo([-66, -52], factor, 'CORTE A-A', ALTO_CORTE),
    grupo([62, -52], factor, 'CORTE B-B', ALTO_CORTE),
  ];
  vistas[0].circular = Boolean(r.D);
  planta(vistas[0], r, k);
  for (const { puntos, relleno } of proyeccionAgua(r)) {
    const pts = puntos.map(([x, y]) => [x - 60, 39 - y]);
    if (relleno) vistas[1].linea(pts, AGUA, undefined, relleno);
    vistas[1].linea(relleno ? [...pts, pts[0]] : pts, AGUA);
  }
  vistas[1].texto(0, -46, `Altura de muros en cortes A-A y B-B: ${metros(r.alturaTotal)}`);
  corte(vistas[2], r, k, true);
  corte(vistas[3], r, k, false);
  const filas = [
    ['Capacidad', `${fmt(r.volumen)} m³`, true],
    ['Altura de muros', metros(r.alturaTotal)],
    ...(r.unidades ? [['Unidades de esta geometría', r.unidades], ['Capacidad por unidad', `${fmt(r.volumenUnidad)} m³`]]
      : [['Carga de Francis', `${fmt(r.cargaFrancis, 4)} m`], ['Desnivel de aducción', r.desnivel == null ? 'Por definir' : metros(r.desnivel)]]),
    ...['entrada', 'salida', 'rebose', 'limpieza'].map((nombre) => [nombre[0].toUpperCase() + nombre.slice(1), diametro(r.tuberias[nombre].D)]),
  ];
  if (r.unidades) filas.push(['Pendiente del fondo', `${fmt(r.entrada.pendienteFondo)} %`],
    ['Cota de salida sobre fondo', `${formatoAlturaSalida(r.tuberias.salida)} m`]);
  const notas = r.unidades
    ? [`Capacidad: ${r.citas.capacidad}. Tuberías y fondo: ${r.citas.tuberias}.`,
      `Inspección 0,60 × 0,60 m. ${r.citas.acceso}.`,
      ...(r.volumen > 50 ? ['Prever cámara de limpieza.'] : []),
      ...(r.alturaTotal > 1.2 ? ['Prever escalera interior.'] : [])]
    : [`Dos cámaras con vertedero sumergido. ${r.citas.camara}.`,
      `Inspección 0,60 × 0,60 m. ${r.citas.inspeccion}.`,
      `Tuberías: ${r.citas.tuberias}.`, `Carga de referencia: ${r.citas.carga}.`];
  return {
    titulo: titulo.toUpperCase(), subtitulo: 'Dimensiones hidráulicas · cotas en m', escala,
    grupos: vistas, figura: (P) => vistas.map((v) => render(v, P)).join(''), filas,
    notas: [...notas, 'Espesores, tapa y trazado exterior esquemáticos.', 'Diseño estructural no incluido. Grosores de línea ISO 128.'],
    cajetin: { proyecto: meta.proyecto || 'Sistema de agua potable', elaborado: meta.usuario,
      fecha: meta.fecha, lamina: codigo, contenido: titulo, ...datosRevision({ ...meta, hoja: 1, hojas: 1 }) },
  };
}

function vistaOrtogonalAgua(r, tipo) {
  if (r.obra === 'bombeo' && r.ok) return svgGrupo(require('./planosBombeo').planoBombeo(r, {}, tipo), render);
  if (r.obra === 'camarasPurga' && r.ok) {
    const v = require('./planoPurga').planoPurga(r, {}, tipo);
    return svgGrupo(v, render);
  }
  if (!r.ok && !Number.isFinite(r.alturaTotal)) return '';
  const factor = escalaObra(r) / 1000;
  const alto = tipo === 'planta' ? ALTO_PLANTA : ALTO_CORTE;
  const v = grupo([0, 0], factor, tipo === 'planta' ? 'PLANTA' : 'CORTE A-A', alto);
  if (tipo === 'planta') planta(v, r, 1 / factor);
  else corte(v, r, 1 / factor, true);
  return svgGrupo(v, render);
}

// Mantener el formato local de las pantallas y usar punto en las dos exportaciones.
function componerAgua(datos, dibujar = render) {
  const decimal = valor => typeof valor === 'string' ? valor.replace(/(\d),(?=\d)/g, '$1.') : valor;
  const grupos = datos.grupos.map((v, i) => {
    const rotulos = v.rotulos.map(t => ({ ...t, valor: decimal(t.giro === 90 ? t.valor.replace(/^Muros /, '') : t.valor) }));
    if (rotulos[0].valor === '3D sin escala') {
      rotulos[0].valor = 'VISTA ISOMÉTRICA';
      rotulos.push({ ...rotulos[0], p: [v.centro[0], rotulos[0].p[1] - 6], valor: '3D sin escala' });
    }
    if (datos.distribucionPropia || datos.grupos.length !== 4) return { ...v, rotulos };
    // Planta y corte A-A arriba, corte B-B e isométrica abajo.
    const centro = [[-67, 41], [168, -40], [64, 51], [v.desplazamientoX ?? -14, -56]][i];
    const mover = ([x, y], k = 1) => [centro[0] + (x - v.centro[0]) * k, centro[1] + (y - v.centro[1]) * k];
    const iso = i === 1;
    const trazos = v.trazos.map(t => ({ ...t, puntos: t.puntos.map(p => mover(p, iso ? 1.32 : 1)) }));
    for (const t of rotulos) t.p = mover(t.p);
    if (!iso && !rotulos[0].valor.includes('1:')) {
      const inferior = Math.min(...trazos.flatMap(t => t.puntos.map(p => p[1])), ...rotulos.map(t => t.p[1]));
      const yEscala = i === 3 && datos.grupos[0].circular ? -89 : inferior - 6;
      rotulos.push({ ...rotulos[0], p: [centro[0], yEscala], valor: 'Esc. 1:' + datos.escala });
      if (i === 0) for (const { p: [x, y], valor } of rotulos) {
        if (valor !== 'A' && valor !== 'B') continue;
        const punto = (u, w) => valor === 'A' ? [x + u, y - 7 + w] : [x + 2 + w, y + u + 1];
        trazos.push({ capa: FINO, contorno: COLORES[FINO],
          puntos: [[0, 0], [0, 5], [-1, 3], [0, 5], [1, 3]].map(([u, w]) => punto(u, w)) });
      }
    }
    if (iso) {
      rotulos[0].p[1] = centro[1] + 61;
      rotulos.at(-1).p[1] = centro[1] + 55;
      if (rotulos.length > 2) rotulos[1].p[1] = centro[1] - 59;
    }
    return { ...v, centro, rotulos, trazos, ancho: iso ? 180 : 130, alto: iso ? 144 : v.alto + (i === 0 ? 14 : 10) };
  });
  if (!datos.distribucionPropia && grupos.length === 4) {
    const corte = grupos[3];
    // Escala gráfica común a los dos cortes y a la planta.
    const paso = 25 * corte.factor;
    const circular = grupos[0].circular;
    const [cx, cy] = corte.centro;
    const escalaPlanta = grupos[0].rotulos.at(-1).p[1];
    const nivel = circular ? cy - 42 : Math.min(cy + 47, escalaPlanta - (corte.separacionRegla ?? 8));
    corte.alto = 106;
    corte.centro[1] += circular ? 3 : 5;
    corte.ancho = 220;
    for (let i = 0; i <= 8; i++) {
      const x = cx - 100 + 25 * i;
      const y = nivel;
      corte.trazos.push({ capa: FINO, contorno: COLORES[FINO], puntos: [[x, y - 1], [x, y + 1]] });
      if (i % 2 === 0) corte.rotulos.push({ p: [x, y + 2], valor: (paso * i).toFixed(2) + ' m',
        capa: 'C-ANNO-TEXT', alineacion: 1 });
    }
    corte.trazos.push({ capa: FINO, contorno: COLORES[FINO], puntos: [[cx - 100, nivel], [cx + 100, nivel]] });
  }
  return componerLamina({ ...datos, grupos, subtitulo: decimal(datos.subtitulo),
    notas: datos.notas.map(decimal), filas: datos.filas.map(f => f.map(decimal)) }, dibujar);
}

function marcaAgua(texto, r) {
  const salida = texto.replace('FRAVA Canal v', 'FRAVA Agua v');
  return r.obra === 'camarasPurga' ? salida.replace('CUADRO DE DATOS HIDRÁULICOS', 'CUADRO DE CANTIDADES') : salida;
}
const laminaAguaHtml = (r, meta) => marcaAgua(laminaA3Html(componerAgua(datosPlanoAgua(r, meta))).html, r);
function dxfAgua(r, meta) {
  const { dxf } = dxfLaminaComun(componerAgua(datosPlanoAgua(r, meta)));
  return marcaAgua(dxf, r).replace(/^  0\nATTRIB\n[\s\S]*?(?=^  0\n)/gm, (atributo) => {
    // El código CRP-01 necesita más espacio antes del rótulo fijo «· REV.» del cajetín.
    return atributo.includes('  2\nLAMINA\n') && r.obra === 'rompePresion'
      ? atributo.replace(/ 40\n[^\n]+/, ' 40\n2.5\n 41\n0.85')
      : atributo;
  });
}

module.exports = { vistasEstructura, dibujarIsometria, seccionRayada, componerAgua, grupo, dimension, render, TEXTOS, datosPlanoAgua, laminaAguaHtml, dxfAgua, vistaOrtogonalAgua, formatoAlturaSalida };
