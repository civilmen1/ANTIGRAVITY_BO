const { num } = require('../../../frava-canal/src/draw/controlDocumento');
const { tablaVial } = require('../../../frava-vial/src/draw/documentoVial');
const { documentoColumna, metodoSeccion, filasSeccion } = require('./documentoColumna');
const { diagramaSvg } = require('./diagramaSvg');

function filasDiagrama(r) {
  return [...filasSeccion(r), ['Área de acero Ast', num(r.Ast, 0), 'mm²']];
}

function tablaNotables(r) {
  return [['Punto', 'φPn (kN)', 'φMn (kN·m)'],
    ['Punto balanceado', num(r.balanceado.phiPn, 0), num(r.balanceado.phiMn, 1)],
    ['Tracción controlada', num(r.traccionControlada.phiPn, 0), num(r.traccionControlada.phiMn, 1)],
    ['Tracción pura', num(r.traccionPura.phiPn, 0), '0.0']];
}

function memoriaDiagramaHtml(d, r, meta) {
  const filas = filasDiagrama(r);
  for (const [nombre, p, m] of tablaNotables(r).slice(1)) {
    filas.push([nombre + ': φPn', p, 'kN'], [nombre + ': φMn', m, 'kN·m']);
  }
  const curva = r.curva.map((p, i) => ['Punto ' + (i + 1), num(p.c, 2), num(p.Pn, 0), num(p.Mn, 1),
    num(p.phi), num(p.phiPn, 0), num(p.phiMn, 1)]);
  return documentoColumna('diagrama', d, r, meta, metodoSeccion(d), filas,
    '<figure>' + diagramaSvg(r) + '</figure><h3>Curva sin recorte por φPn,máx</h3>' +
    tablaVial(curva, ['Punto', 'c (mm)', 'Pn (kN)', 'Mn (kN·m)', 'φ', 'φPn (kN)', 'φMn (kN·m)']));
}

module.exports = { filasDiagrama, tablaNotables, memoriaDiagramaHtml };
