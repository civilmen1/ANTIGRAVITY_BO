const { elegirEscala, laminaA3Html } = require('../../../frava-canal/src/draw/laminaA3');
const { datosRevision } = require('../../../frava-canal/src/draw/controlDocumento');
const { dxfLaminaComun } = require('../../../frava-canal/src/draw/dxfLamina');
const { escenaDatos, extruir } = require('../../../frava-canal/src/draw/vista3d');
const { grupo, dimension, render } = require('../../../frava-agua/src/draw/planosAgua');
const { armadoZapata } = require('./acerosZapata');
const { version } = require('../../app.json').expo;

const CONC = 'S-CONC', ACERO = 'S-CONC-RBAR', ISO = 'C-ANNO-ISOM', COTA = 'C-ANNO-DIMS';
const gris = '#CED4D9', rojo = '#B52323';
const rect = (x, base, cima) => [[-x, base], [x, base], [x, cima], [-x, cima]];

// Ejes de barra en mm de papel, simétricos respecto al centro de la zapata.
function posiciones({ cantidad, separacion }, escala) {
  return Array.from({ length: cantidad }, (_, i) => (i - (cantidad - 1) / 2) * separacion / escala);
}

function plantaZapata({ B, L, cx, cy, barras, db }) {
  const escala = elegirEscala(Math.max(B * 1000 / 104, L * 1000 / 114));
  const k = 500 / escala, x = B * k, y = L * k;
  const v = grupo([-61, 0], escala / 1000, 'PLANTA', 178);
  v.ancho = 136;
  v.texto(0, 78, 'Escala 1:' + escala);
  v.linea(rect(x, -y, y), CONC);
  for (const [i, barra] of barras.entries()) {
    const a = barra.longitud * k;
    for (const p of posiciones(barra, escala)) {
      v.linea(i ? [[p, -a], [p, a]] : [[-a, p], [a, p]], ACERO);
    }
    v.texto(0, -76 - 7 * i, `Barras en ${barra.eje}: ${barra.cantidad} Ø${db} c/${barra.separacion.toFixed(0)} mm`, 2.7);
  }
  v.linea(rect(cx * k, -cy * k, cy * k), CONC);
  v.linea([[-x - 6, 0], [x + 6, 0]], COTA, [5, 1, 1, 1]);
  v.trazos.at(-1).linetype = 'CENTER';
  for (const lado of [-1, 1]) {
    v.texto(lado * (x + 4), 2, 'A');
    v.linea([[lado * x, -y - 1], [lado * x, -y - 8]], COTA);
    v.linea([[x + 1, lado * y], [x + 10, lado * y]], COTA);
  }
  dimension(v, [-x, -y - 7], [x, -y - 7], B.toFixed(2), false, -5);
  dimension(v, [-y, x + 9], [y, x + 9], L.toFixed(2), true, 4);
  return v;
}

function corteZapata({ B, h, cx, Df, rec, db, barras }, arranque) {
  const escala = elegirEscala(Math.max(B * 1000 / 84, arranque * 1000 / 52));
  const k = 1000 / escala, x = B * k / 2, c = cx * k / 2;
  const base = -4 - arranque * k / 2, cima = base + h * k, suelo = base + Df * k;
  const v = grupo([70, -45], 1 / k, 'CORTE A-A', 88);
  v.ancho = 118;
  v.texto(0, 33, 'Escala 1:' + escala);
  const losa = rect(x, base, cima);
  v.linea(losa, 'C-CANL-HTCH', undefined, gris);
  v.linea(losa, CONC);
  v.linea(rect(c, cima, base + arranque * k), CONC);
  for (const lado of [-1, 1]) v.linea([[lado * c, suelo], [lado * (x + 5), suelo]], 'C-TOPO-EXST');
  v.texto(0, 26, 'Nivel del terreno · Df = ' + Df.toFixed(2) + ' m');
  const radio = db / (2 * escala), y = base + rec / escala + radio;
  const a = barras[0].longitud * k / 2;
  v.linea([[-a, y], [a, y]], ACERO);
  for (const p of posiciones(barras[1], escala)) {
    const punto = Array.from({ length: 16 }, (_, i) => {
      const angulo = i * Math.PI / 8;
      return [p + radio * Math.cos(angulo), y + 2 * radio + radio * Math.sin(angulo)];
    });
    v.linea(punto, ACERO, undefined, rojo);
  }
  for (const z of [base, cima]) v.linea([[-x - 8, z], [-x - 1, z]], COTA);
  dimension(v, [base, -x - 7], [cima, -x - 7], h.toFixed(2), true, -3);
  for (const z of [base, base + rec / escala]) v.linea([[x + 1, z], [x + 8, z]], COTA);
  dimension(v, [base, x + 7], [base + rec / escala, x + 7], '', true);
  v.linea([[x + 7, base], [x + 7, -37], [19, -37]], COTA);
  v.texto(0, -38, 'Recubrimiento ' + rec + ' mm');
  return v;
}

function isometricaZapata({ B, L, h, cx, cy }, arranque) {
  const v = grupo([70, 46], .01, 'VISTA ISOMÉTRICA', 86);
  v.ancho = 118;
  v.texto(0, 32, 'Sin escala');
  const caras = [
    ...extruir(rect(L / 2, 0, h), -B / 2, B / 2, { relleno: gris }),
    ...extruir(rect(cy / 2, h, arranque), -cx / 2, cx / 2, { relleno: gris }),
  ];
  const { poligonos } = escenaDatos(caras, { ancho: 112, alto: 70, margen: 2 });
  for (const { puntos, relleno } of poligonos) {
    const vertices = puntos.map(([x, y]) => [x - 56, 29 - y]);
    v.linea(vertices, ISO, undefined, relleno);
    v.linea([...vertices, vertices[0]], ISO);
  }
  return v;
}

function figuraZapata(v, P) {
  const otros = v.trazos.filter(t => t.capa !== COTA);
  return otros.map(({ puntos, capa, relleno }) => {
    const pts = puntos.map(p => P(...p).join(',')).join(' ');
    if (relleno) return `<polygon points="${pts}" fill="${relleno}"/>`;
    const tipo = capa === CONC ? 'polygon' : 'polyline';
    const ancho = capa === CONC ? .70 : capa === ACERO ? .35 : capa === ISO ? .13 : .18;
    return `<${tipo} points="${pts}" fill="none" stroke="${capa === ACERO ? rojo : '#0E1B26'}" stroke-width="${ancho}"/>`;
  }).join('') + render({ ...v, trazos: v.trazos.filter(t => t.capa === COTA) }, P);
}

function datosPlanoZapata(caso, meta = {}) {
  const { entrada: d, resultado: r } = caso;
  const armado = armadoZapata(caso);
  const arranque = armado.Df + armado.cx / 2;
  const grupos = [plantaZapata(armado), corteZapata(armado, arranque), isometricaZapata(armado, arranque)];
  const subtitulo = 'Planta y corte de armado';
  return {
    titulo: 'ZAPATA AISLADA', subtitulo, grupos, escala: 'S/E',
    figura: P => grupos.map(v => figuraZapata(v, P)).join(''),
    filas: [
      ["Hormigón f'c", (d.fc ?? 21) + ' MPa'], ['Acero fy', (d.fy ?? 420) + ' MPa'],
      ['Presión admisible qadm', d.qadm + ' kPa'], ['Carga muerta PD', d.PD + ' kN'],
      ['Carga viva PL', (d.PL ?? 0) + ' kN'], ['Presión máxima de servicio', r.qmax.toFixed(2) + ' kPa', true],
      ['Presión de diseño qu', r.qu.toFixed(2) + ' kPa'], ['Recubrimiento', armado.rec + ' mm'],
      ['Norma', 'ACI 318-08, según NSR-10 Título C'],
    ],
    notas: ['Cotas en metros. Grosores de línea según serie ISO 128 (0.18 / 0.35 / 0.70 mm).',
      'qadm según el estudio geotécnico.',
      ...(!r.desarrollo.cumple ? ['Las barras llevan gancho normal en los extremos.'] : [])],
    cajetin: { proyecto: meta.proyecto || 'Cimentaciones', contenido: subtitulo, elaborado: meta.usuario,
      fecha: meta.fecha, lamina: 'ZA-01', ...datosRevision({ ...meta, version }) },
  };
}

function personalizar(texto) {
  return texto.replaceAll('FRAVA Canal v', 'FRAVA Zapata v')
    .replace('CUADRO DE DATOS HIDRÁULICOS', 'CUADRO DE DATOS DE DISEÑO')
    .replace('>S/E<', '>Indicadas<').replace('\nS/E\n', '\nIndicadas\n');
}

function planoZapataHtml(...args) {
  return personalizar(laminaA3Html(datosPlanoZapata(...args)).html);
}

function planoZapataDxf(...args) {
  // Todos los trazos S-CONC son rectángulos de cuatro vértices. El escritor común los abre.
  return personalizar(dxfLaminaComun(datosPlanoZapata(...args)).dxf)
    .replace(/(  8\nS-CONC\n100\nAcDbPolyline\n 90\n4\n 70\n)0\n/g, (_, cabecera) => cabecera + '1\n');
}

module.exports = { datosPlanoZapata, planoZapataHtml, planoZapataDxf };
