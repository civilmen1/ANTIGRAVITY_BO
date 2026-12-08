const { elegirEscala, laminaA3Html } = require('../../../frava-canal/src/draw/laminaA3');
const { dxfLaminaComun } = require('../../../frava-canal/src/draw/dxfLamina');
const { datosRevision, esc } = require('../../../frava-canal/src/draw/controlDocumento');
const { formatoBO: fmt } = require('./perfilAduccion');
const { contornoAgua, proyeccionAgua } = require('./vista3dAgua');

const TEXTOS = {
  tanque: { titulo: 'Tanque de almacenamiento', codigo: 'TA-01' },
  rompePresion: { titulo: 'Cámara rompe-presión', codigo: 'CRP-01' },
};
const GRUESO = 'C-CANL-SECT', FINO = 'C-ANNO-DIMS', AGUA = 'C-CANL-AGUA';
const COLORES = { [GRUESO]: '#0E1B26', [FINO]: '#50626D', [AGUA]: '#0B6AA8' };
const GROSORES = { [GRUESO]: 0.70, [FINO]: 0.18, [AGUA]: 0.18 };
const ANCHO = 120, ALTO = 90;
const metros = (m) => `${fmt(m)} m`;
const diametro = (D) => D == null ? 'por definir' : `Ø ${fmt(D * 1000)} mm`;

function grupo(centro, factor, titulo) {
  const trazos = [], rotulos = [];
  const trasladar = ([x, y]) => [x + centro[0], y + centro[1]];
  const linea = (puntos, capa = GRUESO, trazo, relleno) => trazos.push({
    puntos: puntos.map(trasladar), capa, contorno: COLORES[capa], trazo, relleno, color: relleno,
  });
  const texto = (x, y, valor, h = 2.3, giro = 0) => rotulos.push({
    p: trasladar([x, y]), valor, capa: 'C-ANNO-TEXT', alineacion: 1, h, giro,
  });
  texto(0, 40, titulo, 3.1);
  return { centro, ancho: ANCHO, alto: ALTO, factor, trazos, rotulos, linea, texto };
}

function dimension(v, a, b, valor, vertical = false) {
  const punto = ([x, y]) => vertical ? [y, x] : [x, y];
  v.linea([a, b].map(punto), FINO);
  [a, b].forEach(([x, y]) => v.linea([[x - 1, y - 1], [x + 1, y + 1]].map(punto), FINO));
  const [x, y] = punto([(a[0] + b[0]) / 2, a[1]]);
  v.texto(x + (vertical ? 3 : 0), y + (vertical ? 0 : 2), valor, 2.3, vertical ? 90 : 0);
}

function planta(v, r, k) {
  const x = r.L * k / 2, y = r.B * k / 2;
  const borde = contornoAgua(r).map(([a, b]) => [a * k - x, b * k - y]);
  v.linea([...borde, borde[0]]);
  const divisor = r.L1 ? r.L1 * k - x : 0;
  if (r.L1) {
    v.linea([[divisor, -y], [divisor, y]]);
    v.texto((divisor - x) / 2, 4, '1');
    v.texto((divisor + x) / 2, 4, '2');
  }
  v.linea([[-x - 7, 0], [x + 7, 0]], FINO, [2, 1]);
  v.linea([[0, -y - 4], [0, y + 4]], FINO, [2, 1]);
  v.texto(-x - 10, 2, 'A');
  v.texto(x + 10, 2, 'A');
  v.texto(0, -y - 7, 'B');
  v.texto(0, y + 5, 'B');
  const tapa = Math.min(0.6 * k / 2, 8);
  const centroTapa = r.L1 ? (divisor - x) / 2 : 0;
  v.linea([[centroTapa - tapa, -tapa], [centroTapa + tapa, -tapa], [centroTapa + tapa, tapa],
    [centroTapa - tapa, tapa], [centroTapa - tapa, -tapa]], FINO, [2, 1]);
  dimension(v, [-x, -y - 14], [x, -y - 14], r.D ? `Ø ${metros(r.D)}` : metros(r.L));
  if (!r.D) dimension(v, [-y, x + 17], [y, x + 17], metros(r.B), true);
}

function corte(v, r, k, longitudinal) {
  const ancho = (longitudinal ? r.L : r.B) * k / 2;
  const fondo = -r.alturaTotal * k / 2;
  const techo = -fondo;
  const agua = fondo + r.H * k;
  v.linea([[-ancho, techo], [-ancho, fondo], [ancho, fondo], [ancho, techo]]);
  v.linea([[-ancho, techo], [ancho, techo]], FINO, [2, 1]);
  v.linea([[-ancho, agua], [ancho, agua]], AGUA, [3, 1]);
  dimension(v, [fondo, ancho + 9], [techo, ancho + 9], metros(r.alturaTotal), true);
  v.texto(0, 31, `Altura útil ${metros(r.H)}`);
  if (longitudinal && r.L1) {
    const divisor = r.L1 * k - ancho;
    const cresta = fondo + r.cotaCresta * k;
    v.linea([[divisor, fondo], [divisor, cresta], [divisor + 3, cresta]]);
    v.texto(0, fondo - 8, `L₁ ${metros(r.L1)} · L₂ ${metros(r.L2)}`);
    v.texto(-19, -34, 'Vertedero sumergido');
  }
  const tuberias = longitudinal
    ? [['Entrada', -1, agua, 12], ['Salida', 1, fondo + (r.tuberias.salida.alturaMin ?? 0) * k, -32]]
    : [['Rebose', -1, agua, 12], ['Limpieza', 1, fondo, -22]];
  for (const [nombre, lado, y, etiquetaY] of tuberias) {
    const clave = nombre.toLowerCase();
    v.linea([[lado * ancho, y], [lado * (ancho + 7), y]], AGUA);
    const x = lado * (ancho + 7);
    v.linea([[x, y], [x, etiquetaY + (etiquetaY < y ? 3 : -2)], [lado * 27, etiquetaY + (etiquetaY < y ? 3 : -2)]], FINO);
    v.texto(lado * 27, etiquetaY, `${nombre} ${diametro(r.tuberias[clave].D)}`);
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
  return elegirEscala(Math.max(r.L / 66, r.B / 38, r.alturaTotal / 39) * 1000);
}

function datosPlanoAgua(r, meta = {}) {
  if (!r.ok) throw new RangeError('Corrige las entradas antes de generar el plano.');
  const { titulo, codigo } = TEXTOS[r.obra];
  const escala = escalaObra(r);
  const factor = escala / 1000;
  const k = 1 / factor;
  const vistas = [
    grupo([-66, 46], factor, 'PLANTA'),
    grupo([62, 46], factor, '3D · S/E'),
    grupo([-66, -48], factor, 'CORTE A-A'),
    grupo([62, -48], factor, 'CORTE B-B'),
  ];
  planta(vistas[0], r, k);
  for (const { puntos, relleno } of proyeccionAgua(r)) {
    const pts = puntos.map(([x, y]) => [x - 60, 39 - y]);
    if (relleno) vistas[1].linea(pts, AGUA, undefined, relleno);
    vistas[1].linea(relleno ? [...pts, pts[0]] : pts, AGUA);
  }
  corte(vistas[2], r, k, true);
  corte(vistas[3], r, k, false);
  const filas = [
    ['Capacidad', `${fmt(r.volumen)} m³`, true],
    ['Altura de muros', metros(r.alturaTotal)],
    ...(r.unidades ? [['Unidades de esta geometría', r.unidades], ['Capacidad por unidad', `${fmt(r.volumenUnidad)} m³`]]
      : [['Carga de Francis', `${fmt(r.cargaFrancis, 4)} m`], ['Desnivel de aducción', r.desnivel == null ? 'Por definir' : metros(r.desnivel)]]),
    ...['entrada', 'salida', 'rebose', 'limpieza'].map((nombre) => [nombre.toUpperCase(), diametro(r.tuberias[nombre].D)]),
  ];
  if (r.unidades) filas.push(['Pendiente del fondo', `${fmt(r.entrada.pendienteFondo)} %`],
    ['Cota de salida sobre fondo', r.tuberias.salida.alturaMax == null ? '≥ 0,10 m'
      : `${fmt(r.tuberias.salida.alturaMin)}–${fmt(r.tuberias.salida.alturaMax)} m`]);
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
    notas: [...notas, 'Tapa y tuberías representadas esquemáticamente.', 'Diseño estructural no incluido. Grosores de línea ISO 128.'],
    cajetin: { proyecto: meta.proyecto || 'Sistema de agua potable', elaborado: meta.usuario,
      fecha: meta.fecha, lamina: codigo, contenido: titulo, ...datosRevision({ ...meta, hoja: 1, hojas: 1 }) },
  };
}

function vistaOrtogonalAgua(r, tipo) {
  if (!r.ok) return '';
  const factor = escalaObra(r) / 1000;
  const v = grupo([0, 0], factor, tipo === 'planta' ? 'PLANTA' : 'CORTE A-A');
  if (tipo === 'planta') planta(v, r, 1 / factor);
  else corte(v, r, 1 / factor, true);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ANCHO} ${ALTO}">${render(v, (x, y) => [x + ANCHO / 2, ALTO / 2 - y])}</svg>`;
}

const marcaAgua = (texto) => texto.replace('FRAVA Canal v', 'FRAVA Agua v');
const laminaAguaHtml = (r, meta) => marcaAgua(laminaA3Html(datosPlanoAgua(r, meta)).html);
function dxfAgua(r, meta) {
  const { dxf } = dxfLaminaComun(datosPlanoAgua(r, meta));
  return marcaAgua(dxf).replace(/^  0\nATTRIB\n[\s\S]*?(?=^  0\n)/gm, (atributo) => {
    // El código CRP-01 necesita más espacio antes del rótulo fijo «· REV.» del cajetín.
    return atributo.includes('  2\nLAMINA\n') && r.obra === 'rompePresion'
      ? atributo.replace(/( 40\n)[^\n]+/, (_, grupoAltura) => grupoAltura + '2.3')
      : atributo;
  });
}

module.exports = { TEXTOS, datosPlanoAgua, laminaAguaHtml, dxfAgua, vistaOrtogonalAgua };
