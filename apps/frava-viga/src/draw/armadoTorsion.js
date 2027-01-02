const { cantidadEstribos } = require('./acerosViga');
const { enCm, num } = require('../../../frava-canal/src/draw/numero');
const { estado } = require('../../../frava-muro/src/draw/documentoMuro');

const rotulo = 'Tramo típico; longitud según el diagrama de torsión';

function armadoTorsion(d, r) {
  if (!r.armado) return null;
  const { b, h, recubrimiento, estribo, ramas, diametroTorsion: db } = d;
  const luz = 1500, barras = [], filas = [], aros = [], caras = {};
  for (const [cara, signo] of [['superior', 1], ['inferior', -1]]) {
    const traccion = cara === d.caraTraccion;
    const sec = traccion ? r.traccion : r.opuesta;
    const n = traccion ? r.nTraccion : r.nCompresion;
    const z = signo * (sec.d - h / 2);
    caras[cara] = { z, marca: n + ' Ø' + sec.diametro };
    filas.push(['Cara ' + cara, sec.diametro, n, 1]);
    for (let i = 0; i < n; i++) barras.push({ y: sec.anchoUtil * (i / (n - 1) - 0.5), z, db: sec.diametro });
  }
  if (r.niveles) filas.push(['Laterales', db, 2 * r.niveles, 1]);
  for (let j = 1; j <= r.niveles; j++) {
    const z = caras.inferior.z + (caras.superior.z - caras.inferior.z) * j / (r.niveles + 1);
    for (const signo of [-1, 1]) barras.push({ y: signo * r.opuesta.anchoUtil / 2, z, db });
  }
  const cantidad = cantidadEstribos(luz / 1000, r.s);
  const posiciones = Array.from({ length: cantidad }, (_, i) => luz / 2 + (i - (cantidad - 1) / 2) * r.s);
  if (r.s) {
    const x = r.xo / 2, z = r.yo / 2;
    aros.push([[-x, -z], [x, -z], [x, z], [-x, z], [-x, -z]]);
    for (let j = 1; j < ramas - 1; j++) {
      const y = x * (2 * j / (ramas - 1) - 1);
      aros.push([[y, -z], [y, z]]);
    }
    // Consumo continuo por metro, sin duplicar el estribo de frontera.
    filas.push(['Estribo', estribo, 1000 / r.s, 2 * (b + h - 4 * recubrimiento) / 1000]);
    if (ramas > 2) filas.push(['Rama interior', estribo, (ramas - 2) * 1000 / r.s, (h - 2 * recubrimiento) / 1000]);
  }
  return { torsion: true, luz, d, r, caras, filas, aros, posiciones, rotulo,
    barras: barras.map(t => ({ ...t, inicio: 0, fin: luz, continua: true })) };
}

function laminaTorsion(a, vista) {
  const { d, r, caras } = a;
  return {
    titulo: 'VIGA · TORSIÓN, CORTANTE Y FLEXIÓN', subtitulo: 'Armado del tramo típico', escala: 'S/E',
    grupos: ['perfil', 'planta', 'seccion', '3d'].map(id => vista(a, id)),
    filas: [['Sección', d.b + ' × ' + d.h + ' mm'], ['Recubrimiento', d.recubrimiento + ' mm'],
      ['f′c / fy / fyt', [d.fc, d.fy, d.fyt].join(' / ') + ' MPa'], ['Origen', d.origen],
      ['Mu / Vu', d.Mu + ' kN·m / ' + d.Vu + ' kN'], ['Tu / Td', d.Tu + ' / ' + num(r.Td) + ' kN·m'],
      ['Resistencia φTn', r.considera ? num(r.phiTn) + ' kN·m' : 'Torsión despreciable'],
      ['Cara superior', caras.superior.marca], ['Cara inferior', caras.inferior.marca],
      ['Por lado', r.niveles ? r.niveles + ' Ø' + d.diametroTorsion : 'Sin intermedias'],
      ['Estribos', r.s ? d.ramas + ' ramas Ø' + d.estribo + ' c/' + enCm(r.s) + ' cm' : 'Sin estribos'],
      ['Esfuerzo / límite', num(r.esfuerzo) + ' / ' + num(r.esfuerzoMax) + ' MPa'],
      ['Cara en tracción', d.caraTraccion],
      ['NSR-10 · Veredicto global', estado(r.cumple)]],
    notas: [rotulo, 'Cotas en mm. Planilla de aceros por metro de viga, sin ganchos, empalmes ni anclajes.',
      ...(r.considera ? ['Estribos cerrados con gancho de 135° alrededor de una barra longitudinal.',
        'Prolongue ' + num(r.prolongacion) + ' mm más allá del punto requerido y ancle en los dos extremos.'] : []),
      'Grosores de línea según serie ISO 128 (0.18 / 0.35 / 0.70 mm).'],
  };
}

function cuadroAnclajes({ textos, lineas }, { d, r }) {
  textos.push({ p: [292, 193], valor: 'ANCLAJES EN AMBOS EXTREMOS · mm', h: 3.5, alineacion: 0 });
  const fila = (y, nombre, valores) => {
    textos.push({ p: [292, y], valor: nombre, h: 2.5, alineacion: 0 });
    valores.forEach((valor, i) => textos.push({ p: [350 + 27 * i, y], valor, h: 2.5, alineacion: 2 }));
    lineas.push([[290, y + 2], [406, y + 2]]);
  };
  fila(200, 'Posición', ['Recto', 'Superior', 'Gancho']);
  const longitudes = det => [det.ld, det.ldSuperior, det.ldh].map(x => num(x));
  fila(206, 'Tracción Ø' + d.diametro, longitudes(r.detalleTraccion));
  fila(212, 'Opuesta y lados Ø' + d.diametroTorsion, longitudes(r.detalleT));
}

module.exports = { armadoTorsion, laminaTorsion, cuadroAnclajes };
