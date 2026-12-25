const { grupo, dimension } = require('../../../frava-agua/src/draw/planosAgua');
const { proyectarArmado, extruir } = require('../../../frava-canal/src/draw/vista3d');
const { componerLamina, elegirEscala, laminaA3Html } = require('../../../frava-canal/src/draw/laminaA3');
const { datosRevision } = require('../../../frava-canal/src/draw/controlDocumento');
const { personalizar, figuraPavimento, dxfPavimento, PAVE, FINO } = require('./planosPavimento');
const { RETIRO } = require('./planillaJuntas');
const { version } = require('../../app.json').expo;

const JOIN = 'C-ROAD-JOIN', RBAR = 'C-ROAD-RBAR';
const metros = m => m.toFixed(2) + ' m';

function losa(v, x, y, largo, alto) {
  v.linea([[x, y], [x + largo, y], [x + largo, y + alto], [x, y + alto], [x, y]], PAVE);
}

function plantaJuntas({ carriles, anchoCarril, L, pasador, barra, escalaMinima }) {
  const escala = elegirEscala(escalaMinima);
  const k = 1000 / escala;
  const v = grupo([-6, 31], 1 / k, 'PLANTA', 124);
  v.ancho = 248;
  v.texto(0, 53, 'Escala 1:' + escala);
  const largo = L * k, ancho = anchoCarril * k;
  const x0 = -1.5 * largo, y0 = -6 - carriles * ancho / 2;
  const arriba = y0 + carriles * ancho;
  losa(v, x0, y0, 3 * largo, carriles * ancho);
  for (const x of [x0 + largo, x0 + 2 * largo]) {
    v.linea([[x, y0], [x, arriba]], JOIN);
    const mitad = pasador.longitud * k / 2;
    for (let c = 0; c < carriles; c++) {
      for (let i = 0; i < pasador.cantidad; i++) {
        const y = y0 + c * ancho + (i + 0.5) * pasador.separacion * k;
        v.linea([[x - mitad, y], [x + mitad, y]], RBAR);
      }
    }
  }
  const inicio = (L - (barra.cantidad - 1) * barra.separacion) / 2;
  for (let c = 1; c < carriles; c++) {
    const y = y0 + c * ancho;
    v.linea([[x0, y], [-x0, y]], JOIN);
    const mitad = barra.longitud * k / 2;
    for (let j = 0; j < 3; j++) {
      for (let i = 0; i < barra.cantidad; i++) {
        const x = x0 + j * largo + (inicio + i * barra.separacion) * k;
        v.linea([[x, y - mitad], [x, y + mitad]], RBAR);
      }
    }
  }
  dimension(v, [x0, arriba + 6], [x0 + largo, arriba + 6], metros(L));
  for (const x of [x0, x0 + largo]) v.linea([[x, arriba + 1], [x, arriba + 7]], FINO);
  dimension(v, [y0, -x0 + 6], [y0 + ancho, -x0 + 6], metros(anchoCarril), true, 4);
  for (const y of [y0, y0 + ancho]) v.linea([[-x0 + 1, y], [-x0 + 7, y]], FINO);
  if (carriles > 1) {
    const x = x0 + largo, fin = x + RETIRO * k;
    dimension(v, [x, y0 - 6], [fin, y0 - 6]);
    for (const a of [x, fin]) v.linea([[a, y0 - 1], [a, y0 - 7]], FINO);
    v.linea([[fin, y0 - 6], [fin + 6, y0 - 6]], FINO);
    v.texto(fin + 19, y0 - 7, metros(RETIRO) + ' mínimo');
  }
  return v;
}

function detalleJunta(x, h, titulo, nombre, { longitud, diametro, separacion }) {
  const escala = elegirEscala(Math.max(h * 1000 / 28, longitud * 1000 / 88));
  const k = 1000 / escala;
  const v = grupo([x, -63], 1 / k, titulo, 60);
  v.texto(0, 20, 'Escala 1:' + escala + ' · h = ' + metros(h));
  const mitad = longitud * k / 2, alto = h * k;
  const y = -1 - alto / 2;
  losa(v, -50, y, 100, alto);
  v.linea([[0, y], [0, y + alto]], JOIN);
  v.linea([[-mitad, -1], [mitad, -1]], RBAR);
  dimension(v, [y, 54], [y + alto, 54], metros(h), true, 4);
  v.texto(0, -21, nombre + ' Ø' + diametro.toFixed(1) + ' mm c/' + metros(separacion) + ', L = ' + metros(longitud));
  return v;
}

function isometricaJuntas({ L, anchoCarril, carriles, pasadores: { h } }, planta) {
  const v = grupo([197, -36], .01, 'VISTA ISOMÉTRICA', 110);
  v.ancho = 114;
  v.texto(0, 46, 'Sin escala');
  const caras = [];
  for (let c = 0; c < carriles; c++) {
    const y = (c - carriles/2) * anchoCarril;
    const perfil = [[y,0],[y+anchoCarril,0],[y+anchoCarril,h],[y,h]];
    for (const i of [-1,0,1]) caras.push(...extruir(perfil, (i-.5)*L, (i+.5)*L, { relleno: '#CED4D9' }));
  }
  const barras = planta.trazos.filter(t => t.capa === RBAR).map(t => t.puntos.map(([x,y]) =>
    [(x-planta.centro[0])*planta.factor, (y-planta.centro[1]+6)*planta.factor, h/2]));
  proyectarArmado(v, caras, barras);
  for (const t of v.trazos) t.capa = 'C-ANNO-ISOM';
  return v;
}

function datosPlanoJuntas(r, meta = {}) {
  const { carriles, pasadores: { h, k, P, fc = 28 }, amarre: { fy = 414 }, rp, ra } = r;
  const grupos = [plantaJuntas(r), detalleJunta(carriles > 1 ? -65 : 0, h, 'JUNTA TRANSVERSAL', 'Pasadores lisos', r.pasador)];
  grupos[1].texto(0, -27, 'Esfuerzo portante ' + rp.esfuerzo.toFixed(1) + ' MPa · Admisible '
    + rp.admisible.toFixed(1) + ' MPa · ' + (rp.cumple ? 'Cumple' : 'No cumple'));
  if (carriles > 1) grupos.push(detalleJunta(65, h, 'JUNTA LONGITUDINAL', 'Barras de amarre corrugadas', r.barra));
  const subtitulo = 'Planta y detalles de juntas';
  grupos.push(isometricaJuntas(r, grupos[0]));
  return componerLamina({
    titulo: 'JUNTAS DE PAVIMENTO RÍGIDO', subtitulo, escala: 'S/E', grupos,
    filas: [
      ['Espesor de losa', 'h = ' + metros(h), true], ['Reacción k', k + ' MN/m³'],
      ['Carga de rueda', P + ' kN'], ["Resistencia f'c", fc + ' MPa'],
      ['Radio de rigidez relativa', metros(rp.l)],
      ['Esfuerzo portante', rp.esfuerzo.toFixed(1) + ' MPa', true],
      ['Admisible ACI', rp.admisible.toFixed(1) + ' MPa'],
      ...(carriles > 1 ? [['Fluencia fy de amarre', fy + ' MPa'], ['Tracción en la junta', ra.traccion.toFixed(2) + ' kN/m']] : []),
    ],
    notas: [
      'Pasadores a media altura de la losa, con una mitad engrasada.',
      'Ninguna barra de amarre a menos de 0.40 m de una junta transversal.',
      'El corte y el sello de las juntas los define la especificación del proyecto.',
      'La fuente no da una regla para decidir cuándo se exigen pasadores; lo decide el calculista.',
      'Cotas en metros. Grosores de línea según serie ISO 128 (0.18 / 0.35 / 0.70 mm).',
    ],
    cajetin: { proyecto: meta.proyecto || 'Pavimentos', contenido: subtitulo, elaborado: meta.usuario,
      fecha: meta.fecha, lamina: 'PJ-01', ...datosRevision({ ...meta, version }) },
  }, figuraPavimento);
}

function planoJuntasHtml(...args) {
  return personalizar(laminaA3Html(datosPlanoJuntas(...args)).html);
}

function planoJuntasDxf(...args) {
  // Reutilizar las dos capas de 0,35 mm de la sección y los handles de sus segmentos.
  return dxfPavimento(datosPlanoJuntas(...args))
    .replace('  2\nC-ROAD-BASE\n', '  2\n' + JOIN + '\n')
    .replace('  2\nC-ROAD-SUBB\n', '  2\n' + RBAR + '\n')
    .replace(/^  0\nLWPOLYLINE\n([\s\S]*?)(?=^  0\n)/gm, (registro, cuerpo) => {
      if (!cuerpo.includes('  8\n' + JOIN + '\n') && !cuerpo.includes('  8\n' + RBAR + '\n')) return registro;
      return '  0\nLINE\n' + cuerpo.replace('AcDbPolyline\n 90\n2\n 70\n0\n', 'AcDbLine\n')
        .replace(/ 10\n([^\n]+)\n 20\n([^\n]+)\n$/, ' 30\n0\n 11\n$1\n 21\n$2\n 31\n0\n');
    });
}

module.exports = { datosPlanoJuntas, planoJuntasHtml, planoJuntasDxf };
