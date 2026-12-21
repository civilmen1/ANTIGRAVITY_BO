const { elegirEscala, laminaA3Html } = require('../../../frava-canal/src/draw/laminaA3');
const { datosRevision } = require('../../../frava-canal/src/draw/controlDocumento');
const { dxfLaminaComun } = require('../../../frava-canal/src/draw/dxfLamina');
const { escenaDatos, extruir } = require('../../../frava-canal/src/draw/vista3d');
const { grupo, dimension, render } = require('../../../frava-agua/src/draw/planosAgua');
const { version } = require('../../app.json').expo;

const CONC = 'S-CONC', ACERO = 'S-CONC-RBAR', ISO = 'C-ANNO-ISOM', COTA = 'C-ANNO-DIMS';
const rectangulo = (x, y) => [[-x, -y], [x, -y], [x, y], [-x, y]];

function barra(v, puntos, superior) {
  v.linea(puntos, ACERO, superior ? [3, 1.5] : undefined);
  v.trazos.at(-1).contorno = '#B52323';
}

function planta({ d: { la, lb }, barras, continuos, diametro, extension }) {
  const escala = elegirEscala(Math.max(lb * 1000 / 120, la * 1000 / 98));
  const k = 1000 / escala, x = lb * k / 2, y = la * k / 2;
  const v = grupo([-44, 0], 1 / k, 'PLANTA', 178);
  v.ancho = 170;
  v.texto(0, 78, 'Escala 1:' + escala);
  v.linea(rectangulo(x, y), CONC);

  // Coordenadas locales: u recorre el borde de reparto y z sigue la barra.
  for (const { posicion, vertical, bordes, longitud, s } of barras) {
    const a = vertical ? x : y, b = vertical ? y : x;
    const punto = (u, z) => vertical ? [u, z] : [z, u];
    for (const lado of bordes) {
      const signo = lado === 'S' || lado === 'O' ? -1 : 1;
      const inicio = signo * b;
      const u = lado ? -signo * a * .42 : a * .16;
      const reparto = lado ? inicio - signo * longitud * k * .6 : -b * .17;
      if (continuos.includes(lado)) {
        v.linea([punto(-a, inicio + signo * 1.6), punto(a, inicio + signo * 1.6)], CONC);
      }
      barra(v, [punto(u, inicio), punto(u, inicio - signo * longitud * k)], !!lado);
      dimension(v, [-a, reparto], [a, reparto], '', !vertical);
      const margen = lado ? 8 : 16;
      const etiqueta = signo * (b + margen);
      // Dejar libre la franja del rótulo superior cuando pasa la guía de la barra inferior.
      v.linea([punto(u, inicio), punto(u, inicio + signo * 4.5)], COTA);
      if (!lado) v.linea([punto(u, inicio + 11), punto(u, etiqueta - 1.5)], COTA);
      v.texto(...punto(0, etiqueta), posicion + ': Ø' + diametro + ' c/' + s + ' mm', 2.2, vertical ? 0 : 90);
    }
  }
  for (const signo of [-1, 1]) {
    v.linea([[signo * x, -y - (x < 34 ? 11 : 2.5)], [signo * x, -y - 15]], COTA);
    v.linea([[-x - (y < 34 ? 12 : 2.5), signo * y], [-x - 16, signo * y]], COTA);
  }
  dimension(v, [-x, y + 22], [-x + extension * k, y + 22], 'Extensión ' + extension.toFixed(2), false, 2.5);
  dimension(v, [-x, -y - 14], [x, -y - 14], lb.toFixed(2), false, -5);
  dimension(v, [-y, -x - 15], [y, -x - 15], la.toFixed(2), true, -3);
  if (continuos.length) v.texto(-38, -76, 'Borde continuo · trazo doble');
  if (continuos.length < 4) v.texto(38, -76, 'Borde discontinuo · trazo simple');
  v.texto(0, -84, 'Acero inferior · línea continua     /     Acero superior · línea discontinua');
  return v;
}

function seccion({ d: { la, h, recubrimiento = 20 }, extension, diametro }) {
  const escala = elegirEscala(Math.max(la * 1000 / 80, h / 26));
  const x = la * 500 / escala, y = h / (2 * escala);
  const eje = y - (recubrimiento + diametro / 2) / escala;
  const largo = extension * 1000 / escala;
  const v = grupo([87, -48], escala / 1000, 'SECCIÓN POR LA LUZ CORTA', 82);
  v.ancho = 84;
  v.texto(0, 30, 'Escala 1:' + escala);
  v.linea(rectangulo(x, y), CONC);
  barra(v, [[-x, -eje], [x, -eje]], false);
  for (const lado of [-1, 1]) barra(v, [[lado * x, eje], [lado * (x - largo), eje]], true);
  for (const u of [-x, -x + largo]) v.linea([[u, y + 1], [u, y + 7]], COTA);
  dimension(v, [-x, y + 6], [-x + largo, y + 6], '');
  v.texto(Math.max(-29, -x + largo / 2), y + 10, extension.toFixed(2) + ' m');
  v.texto(0, -y - 8, 'h = ' + h + ' mm');
  v.texto(0, -y - 15, 'Recubrimiento ' + recubrimiento + ' mm');
  return v;
}

function isometrica({ d: { la, lb, h } }) {
  const v = grupo([87, 42], .01, 'VISTA ISOMÉTRICA', 94);
  v.ancho = 84;
  v.texto(0, 36, 'Sin escala');
  const caras = extruir(rectangulo(la / 2, h / 2000), 0, lb, { relleno: '#CED4D9' });
  const { poligonos } = escenaDatos(caras, { ancho: 82, alto: 74, margen: 3 });
  for (const { puntos, relleno } of poligonos) {
    const vertices = puntos.map(([x, y]) => [x - 41, 32 - y]);
    v.linea(vertices, ISO, undefined, relleno);
    v.linea([...vertices, vertices[0]], ISO);
  }
  return v;
}

function datosPlanoLosa(modelo, meta = {}) {
  const { d, r, barras } = modelo;
  const grupos = [planta(modelo), seccion(modelo), isometrica(modelo)];
  const subtitulo = 'Armado del panel sobre vigas o muros';
  return {
    titulo: 'LOSA EN DOS DIRECCIONES', subtitulo, escala: 'S/E', grupos,
    figura: P => grupos.map(v => {
      // El render común conoce las cotas y los rótulos. Asignar los grosores estructurales en papel.
      const anchos = { [CONC]: .70, [ACERO]: .35, [ISO]: .13 };
      const dibujo = v.trazos.filter(t => t.capa !== COTA).map(({ puntos, capa, relleno, trazo, contorno }) => {
        const pts = puntos.map(p => P(...p).join(',')).join(' ');
        if (relleno) return `<polygon points="${pts}" fill="${relleno}"/>`;
        const tipo = capa === CONC && puntos.length === 4 ? 'polygon' : 'polyline';
        const patron = trazo ? ` stroke-dasharray="${trazo.join(' ')}"` : '';
        return `<${tipo} points="${pts}" fill="none" stroke="${contorno ?? '#0E1B26'}" stroke-width="${anchos[capa]}"${patron}/>`;
      }).join('');
      return dibujo + render({ ...v, trazos: v.trazos.filter(t => t.capa === COTA) }, P);
    }).join(''),
    filas: [
      ["Hormigón f'c / acero fy", (d.fc ?? 21) + ' / ' + (d.fy ?? 420) + ' MPa'],
      ['Caso de bordes', String(d.caso)], ['Carga mayorada qu', r.qu.toFixed(2) + ' kN/m²', true],
      ...barras.map(b => ['M · ' + b.posicion, b.M.toFixed(2) + ' kN·m/m']),
      ['Acero mínimo', r.AsMin.toFixed(2) + ' mm²/m'], ['Espesor mínimo', r.hMinimo.toFixed(2) + ' mm'],
      ['Verificación global', r.cumple ? 'Cumple' : 'No cumple'], ['Norma', 'ACI 318-08, según NSR-10 Título C'],
    ],
    notas: ['Cotas en metros. Grosores de línea según serie ISO 128 (0.18 / 0.35 / 0.70 mm).',
      'Armado de la franja central por el método de coeficientes (NSR-10 C.13.9).',
      'La longitud de las barras superiores es un dato del proyectista.',
      'Anclajes, empalmes, ganchos y el armado de las franjas de borde los define el calculista.'],
    cajetin: { proyecto: meta.proyecto || 'Losas', contenido: subtitulo, elaborado: meta.usuario,
      fecha: meta.fecha, lamina: 'LO-01', ...datosRevision({ ...meta, version }) },
  };
}

function personalizar(texto) {
  return texto.replaceAll('FRAVA Canal v', 'FRAVA Losa v')
    .replace('CUADRO DE DATOS HIDRÁULICOS', 'CUADRO DE DATOS DE DISEÑO')
    .replace('>S/E<', '>Indicadas<').replace('\nS/E\n', '\nIndicadas\n');
}

function planoLosaHtml(...args) {
  return personalizar(laminaA3Html(datosPlanoLosa(...args)).html);
}

function planoLosaDxf(...args) {
  // Solo los contornos de cuatro vértices requieren cierre nativo en el escritor común.
  return personalizar(dxfLaminaComun(datosPlanoLosa(...args)).dxf)
    .replace(/(  8\nS-CONC\n100\nAcDbPolyline\n 90\n4\n 70\n)0\n/g, (_, cabecera) => cabecera + '1\n');
}

module.exports = { datosPlanoLosa, planoLosaHtml, planoLosaDxf };
