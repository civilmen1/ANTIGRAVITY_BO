const { num } = require('../../../frava-canal/src/draw/controlDocumento');
const { documentoColumna } = require('./documentoColumna');

function filasEsbeltez(r) {
  const filas = [['Esbeltez k·lu/r', num(r.esbeltez, 1)], ['Límite de esbeltez', num(r.limite, 1)],
    ['Momento mínimo M2,mín', num(r.M2min, 2), 'kN·m']];
  if (r.esbelta) filas.push(['Factor Cm', num(r.Cm)], ['Rigidez EI', num(r.EI, 0), 'kN·m²'], ['Carga crítica Pc', num(r.Pc, 0), 'kN']);
  return [...filas, ['Factor de amplificación δ', num(r.delta)], ['Momento amplificado Mc', num(r.Mc, 1), 'kN·m']];
}

function memoriaEsbeltezHtml(d, r, meta) {
  const circular = d.seccion === 'circular';
  const dimension = circular ? 'D' : 'h';
  const radio = circular ? 'r = 0,25·D (C.10.10.1.2, p. 164)' : 'r = 0.30·h';
  const inercia = circular ? 'π·D⁴/64' : 'b·h³/12';
  return documentoColumna('esbeltez', d, r, meta, [
    circular && 'En la verificación resistente, el bloque de compresiones es un segmento circular y C.10.9.2 (p. 160) exige al menos 4 barras con estribos o 6 con espiral. El cálculo de esbeltez utiliza la sección bruta.',
    `C.10.10, pp. 162–170. Sin desplazamiento lateral. ${radio}. Se omite la amplificación si k·lu/r ≤ mín(40, 34 − 12·M1/|M2|) (C.10-7). La razón es positiva en curvatura simple y se toma igual a 1 si M2 = 0.`,
    `C.10-17. M2,mín = Pu·(15 + 0.03·${dimension})/1000 en kN·m, con ${dimension} en mm.`,
    r.esbelta ? `C.8.5.1, p. 124 y C.10-13, C.10-15. Ec = 4700·√f′c, Ig = ${inercia}, EI = 0.4·Ec·Ig/(1 + βdns). Pc = π²·EI/(k·lu)², con EI en kN·m² y lu en m.`
      : 'Columna corta. δ = 1 y Mc = |M2|.',
    r.esbelta && 'C.10-11, C.10-12 y C.10-16. Cm = 0.6 + 0.4·M1/|M2|, o 1 con carga transversal o M2 = 0. Para Pu < 0.75·Pc, δ = máx(1, Cm/(1 − Pu/(0.75·Pc))). Mc = δ·máx(|M2|, M2,mín).',
  ], filasEsbeltez(r));
}

module.exports = { filasEsbeltez, memoriaEsbeltezHtml };
