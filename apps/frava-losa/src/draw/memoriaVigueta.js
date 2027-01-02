const { cuantiaLoseta } = require('./cuantiasLosa');
const { enCm } = require('../../../frava-canal/src/draw/numero');
const { deDetalle, num } = require('../../../frava-canal/src/draw/controlDocumento');
const { tablaVial } = require('../../../frava-vial/src/draw/documentoVial');
const { controlLosa, documentoLosa, cargasTramo } = require('./documentoLosa');

function resumenVigueta(d, r) {
  const momento = 'kN·m/m';
  const filas = [
    ['Vigueta', r.tipoVigueta], ['Selección', d.serie ? 'Manual' : 'Automática'],
    ['Serie elegida', r.serie ?? '—'], ['Serie mínima', r.serieMinima ?? '—'],
    ...cargasTramo(r), ['Momento mayorado Mu', num(r.Mu, 2), momento],
    ['Momento de la serie elegida', num(r.momentoSerie, 2), momento],
    ...Object.entries(r.series).map(([s, valor]) => ['Momento de tabla ' + s, num(valor.momento, 2), momento]),
    ['Carga por nervio wu', num(r.wu, 2), 'kN/m'], ['Cortante Vu', num(r.Vu, 1), 'kN'],
    ['Resistencia a cortante del nervio φVc', num(r.phiVc, 1), 'kN'],
    ['Resistencia a cortante de la sección maciza φVc', num(r.phiVcMacizo, 1), 'kN'],
    ['Macizado desde cada apoyo', num(r.macizado, 2), 'm'], ['Largo de vigueta', num(r.largoVigueta, 2), 'm'],
    ['Acero de la loseta', num(r.loseta.As, 0), 'mm²/m'],
    ['Cuantía mínima de la loseta', num(cuantiaLoseta(d, r)), '%'],
    ['Separación máxima del acero de la loseta', enCm(r.loseta.sMax), 'cm'],
    ['Hormigón de carpeta y nervios', num(r.cantidades.hormigon, 3), 'm³/m²'],
  ];
  const controles = [
    controlLosa('Flexión · ficha', r.momentoSerie, r.Mu, momento, r.cumpleFlexion, true, 2, 'Momento de ficha ≥ Mu = ' + num(r.Mu, 2) + ' ' + momento),
    controlLosa('Cortante estimado · C.11.2.1.1', r.Vu,
      r.macizado ? r.phiVcMacizo : r.phiVc, 'kN', r.cumpleCortante, false, 2,
      'Vu ≤ ' + num(r.macizado ? r.phiVcMacizo : r.phiVc, 2) + ' kN' + (r.macizado ? ' con macizado' : '')),
    deDetalle(controlLosa('Largo con entregas · SOBOPRET', r.largoVigueta, r.largoMaximo, 'm', r.cumpleLargo, false, 2, 'L ≤ ' + num(r.largoMaximo, 2) + ' m')),
  ];
  const alternativas = r.alternativas.map(a => [a.paso, a.h, a.tipo, a.serie ?? '—',
    num(a.pesoPropio, 2), num(a.hormigon, 3), a.paso === d.paso && a.h === d.h ? 'Elegida' : '']);
  return { filas, controles, alternativas };
}

function memoriaViguetaHtml(d, r, meta) {
  const resumen = resumenVigueta(d, r);
  resumen.alternativas = tablaVial(resumen.alternativas,
    ['Paso (mm)', 'h (mm)', 'Tipo', 'Serie mínima', 'Peso (kN/m²)', 'Hormigón (m³/m²)', 'Selección']);
  return documentoLosa('vigueta', d, r, meta, resumen, [
    'SOBOPRET, SOBOCE, diciembre de 2025, pp. 2, 4, 21 y 23. La carpeta tiene 50 mm. El largo incluye ambas entregas.',
    'Carga mayorada (C.9-2) qu = factorMuerta·(peso propio + carga muerta adicional) + factorViva·carga viva.',
    'En tramo simple, el momento mayorado por metro es Mu = qu·ln²/8. La serie mínima es la primera con momento de ficha ≥ Mu.',
    'Por nervio, wu = qu·paso/1000 y Vu = wu·ln/2. Se estima el cortante sin contar el pretensado (C.11.2.1.1). Con f’c de la carpeta y d = 0.80h, φVc = 0.75·0.17·√f’c·bw·d/1000 en kN.',
    'Si Vu supera φVc del nervio, se retiran complementos desde cada apoyo hasta cubrir (Vu − φVc)/wu en múltiplos de 5 cm. En esa zona se verifica el paso completo.',
    'Para retracción y temperatura en la carpeta (C.7.12), fy = 420 MPa, As = 0.0018·1000·50 y s ≤ min(5·50/10, 45) cm. La armadura de la vigueta pretensada se rige por la ficha del fabricante.',
  ]);
}

module.exports = { resumenVigueta, memoriaViguetaHtml };
