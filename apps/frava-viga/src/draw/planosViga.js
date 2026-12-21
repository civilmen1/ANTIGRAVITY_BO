const { elegirEscala, laminaA3Html } = require('../../../frava-canal/src/draw/laminaA3');
const { datosRevision } = require('../../../frava-canal/src/draw/controlDocumento');
const { dxfLaminaComun } = require('../../../frava-canal/src/draw/dxfLamina');
const { escenaDatos, extruir } = require('../../../frava-canal/src/draw/vista3d');
const { grupo, dimension, render } = require('../../../frava-agua/src/draw/planosAgua');
const { estado } = require('./documentoViga');
const { version } = require('../../app.json').expo;

const CONC = 'S-CONC', ACERO = 'S-CONC-RBAR', ISO = 'C-ANNO-ISOM', COTA = 'C-ANNO-DIMS';
const mmAMetros = mm => (mm / 1000).toFixed(2);

// Semiancho y semialto en mm de papel, con el centro en el origen de la vista.
function contorno(v, x, y, capa) {
  v.linea([[-x, -y], [x, -y], [x, y], [-x, y], [-x, -y]], capa);
}

function seccion({ d, rec, f, c }) {
  const escala = elegirEscala(Math.max(d.b / 72, d.h / 60));
  const v = grupo([-66, 35], escala / 1000, 'SECCIÓN', 114);
  v.texto(0, 46, 'Escala 1:' + escala);
  const x = d.b / (2 * escala), y = d.h / (2 * escala), r = rec / escala;
  contorno(v, x, y, CONC);
  if (c.s) contorno(v, x - r, y - r, ACERO);
  const eje = y - f.d / escala;
  for (let i = 0; i < f.barras; i++) {
    v.linea([[(i - (f.barras - 1) / 2) * f.separacion / escala, eje]], ACERO);
  }
  for (const lado of [-1, 1]) {
    v.linea([[lado * x, -y - 1], [lado * x, -y - 7]], COTA);
    v.linea([[x + 1, lado * y], [x + 7, lado * y]], COTA);
  }
  dimension(v, [-x, -y - 6], [x, -y - 6], mmAMetros(d.b), false, -4);
  dimension(v, [-y, x + 6], [y, x + 6], mmAMetros(d.h), true, 4);
  dimension(v, [-x, y + 5], [-x + r, y + 5], '');
  v.texto(-x + r / 2, y + 9, 'Rec. ' + rec + ' mm');
  v.texto(0, -46, f.barras + ' Ø' + d.diametro, 2.8);
  v.texto(0, -52, c.s ? `Estribos Ø${d.estribo} c/${c.s} mm` : 'Sin estribos por cálculo');
  return v;
}

function alzado({ luz, d, f, c, rec, cantidad }) {
  const escala = elegirEscala(Math.max(luz * 1000 / 240, d.h / 32));
  const v = grupo([0, -58], escala / 1000, 'ALZADO', 68);
  v.ancho = 258;
  v.texto(0, 23, 'Escala 1:' + escala);
  const x = luz * 500 / escala, y = d.h / (2 * escala), eje = y - f.d / escala;
  contorno(v, x, y, CONC);
  v.linea([[-x, eje], [x, eje]], ACERO);
  const extremo = y - rec / escala;
  for (let i = 0; i < cantidad; i++) {
    const a = (i - (cantidad - 1) / 2) * c.s / escala;
    v.linea([[a, -extremo], [a, extremo]], ACERO);
  }
  for (const a of [-x, x]) v.linea([[a, -y - 1], [a, -y - 8]], COTA);
  dimension(v, [-x, -y - 7], [x, -y - 7], luz.toFixed(2), false, -5);
  return v;
}

function isometrica({ luz, d }) {
  const v = grupo([66, 35], .01, 'VISTA ISOMÉTRICA', 114);
  v.texto(0, 46, 'Sin escala');
  const b = d.b / 1000, h = d.h / 1000;
  const caras = extruir([[0, 0], [b, 0], [b, h], [0, h]], 0, luz, {});
  const { poligonos } = escenaDatos(caras, { ancho: 124, alto: 96, margen: 4 });
  for (const { puntos, relleno } of poligonos) {
    const cara = puntos.map(([x, y]) => [x - 62, 42 - y]);
    v.linea(cara, ISO, undefined, relleno);
    v.linea([...cara, cara[0]], ISO);
  }
  return v;
}

function figura(v, P, radio) {
  const cotas = v.trazos.filter(t => t.capa === COTA);
  const dibujo = v.trazos.filter(t => t.capa !== COTA).map(({ puntos, capa, relleno }) => {
    const pts = puntos.map(p => P(...p));
    if (puntos.length === 1) {
      const [[x, y]] = pts;
      return `<circle cx="${x}" cy="${y}" r="${radio / v.factor}" fill="#B52323"/>`;
    }
    const serie = pts.map(p => p.join(',')).join(' ');
    if (relleno) return `<polygon points="${serie}" fill="${relleno}"/>`;
    const ancho = capa === CONC ? .70 : capa === ACERO ? .35 : .13;
    const color = capa === ACERO ? '#B52323' : '#0E1B26';
    return `<polyline points="${serie}" fill="none" stroke="${color}" stroke-width="${ancho}"/>`;
  }).join('');
  return dibujo + render({ ...v, trazos: cotas }, P);
}

function datosPlanoViga(armado, meta = {}) {
  const { d, f, c, Mu, Vu } = armado;
  const grupos = [seccion(armado), alzado(armado), isometrica(armado)];
  const subtitulo = 'Sección, alzado y vista isométrica';
  return {
    titulo: 'ARMADO DE VIGA', subtitulo, escala: 'S/E', grupos,
    figura: P => grupos.map(v => figura(v, P, d.diametro / 2000)).join(''),
    filas: [
      ["f'c", d.fc + ' MPa'], ['fy', d.fy + ' MPa'],
      ['Mu', Mu + ' kN·m'], ['φMn', f.phiMn.toFixed(2) + ' kN·m'],
      ['Vu', Vu + ' kN'], ['φVn', c.phiVn.toFixed(2) + ' kN'],
      ['Acero provisto', f.AsProvisto.toFixed(1) + ' mm²'],
      ['Longitud de desarrollo', f.ld.toFixed(1) + ' mm'],
      ['Flexión', estado(f.cumple)], ['Cortante', estado(c.cumple)],
      ['Norma', 'ACI 318-08, según NSR-10 Título C'],
    ],
    notas: [
      'Armado de la sección de momento y cortante máximos; el despiece a lo largo de la viga lo define el calculista.',
      'El acero superior y los portaestribos no se calculan.',
      'Cotas en metros salvo indicación. Grosores de línea según serie ISO 128 (0.18 / 0.35 / 0.70 mm).',
    ],
    cajetin: { proyecto: meta.proyecto || 'Vigas', contenido: subtitulo, elaborado: meta.usuario,
      fecha: meta.fecha, lamina: 'V-01', ...datosRevision({ ...meta, version }) },
  };
}

function personalizar(texto) {
  return texto.replace('FRAVA Canal v', 'FRAVA Viga v')
    .replace('CUADRO DE DATOS HIDRÁULICOS', 'CUADRO DE DATOS DE DISEÑO')
    .replace('>S/E<', '>Indicadas<').replace('\nS/E\n', '\nIndicadas\n');
}

function planoVigaHtml(armado, meta) {
  return personalizar(laminaA3Html(datosPlanoViga(armado, meta)).html);
}

function planoVigaDxf(armado, meta) {
  const { dxf } = dxfLaminaComun(datosPlanoViga(armado, meta));
  // Conservar los identificadores y la transformación de la plantilla. Los trazos
  // de un punto marcan centros de barras y los de cinco son rectángulos cerrados.
  return personalizar(dxf).replace(/^  0\nLWPOLYLINE\n[\s\S]*?(?=^  0\n)/gm, entidad => {
    if (!/  8\nS-CONC(-RBAR)?\n/.test(entidad)) return entidad;
    if (entidad.includes(' 90\n1\n')) {
      return entidad.replace('LWPOLYLINE', 'CIRCLE')
        .replace('AcDbPolyline\n 90\n1\n 70\n0', 'AcDbCircle') + ' 30\n0\n 40\n' + armado.d.diametro / 2000 + '\n';
    }
    return entidad.replace(' 90\n5\n 70\n0\n', ' 90\n4\n 70\n1\n')
      .replace(/( 70\n1\n[\s\S]*) 10\n[^\n]+\n 20\n[^\n]+\n$/, '$1');
  });
}

module.exports = { datosPlanoViga, planoVigaHtml, planoVigaDxf };
