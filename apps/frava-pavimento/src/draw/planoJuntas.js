const { grupo } = require('../../../frava-agua/src/draw/planosAgua');
const { proyectarArmado, extruir } = require('../../../frava-canal/src/draw/vista3d');
const { componerLamina, laminaA3Html } = require('../../../frava-canal/src/draw/laminaA3');
const { datosRevision } = require('../../../frava-canal/src/draw/controlDocumento');
const { personalizar, figuraPavimento, dxfPavimento, plantaJuntas, detalleJunta, JOIN, RBAR } = require('./planosPavimento');
const { version } = require('../../app.json').expo;

const metros = m => m.toFixed(2) + ' m';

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
      ...(carriles > 1 ? ['Ninguna barra de amarre a menos de 0.40 m de una junta transversal.'] : []),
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
