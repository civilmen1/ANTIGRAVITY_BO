const { documentoConGraficas } = require('./graficasMuro');

const coulomb = [
  'Coulomb (MAN-4 p. 3, ec. 5.2–5.3). El plano del talón a la arista superior del trasdós forma β con la horizontal. Para la abscisa superior a, H = [h + (B − a) tan α] cos α.',
  'Ka = sen²(β+φ)/{sen²β sen(β−δ) [1+√(sen(φ+δ) sen(φ−i)/(sen(β−δ) sen(β+i)))]²}.',
  'MAN-4 p. 4–6. hs = q/γ, Ea = Ka γ H²(1+2hs/H)/2. Eh = Ea cos(90°+δ−β), Ev = Ea sen(90°+δ−β). z = H(H+3hs)/[3(H+2hs)].',
  'Brazos físicos corregidos. Mr = W·S″ + Ev·S′, S″ = Xg cos α + Yg sen α, S′ = B cos α − z/tan β. Mv = Eh(z − B sen α).',
  'Con las fuerzas totales vertical V y horizontal Hh, N = V cos α + Hh sen α. FSd = (μN + V sen α)/(Hh cos α), con μ ingresado y C = 0 (ec. 5.7).',
];

function memoriaGravedadHtml(d, r, meta) {
  return documentoConGraficas('gravedad', d, r, meta, ['Sección trapecial con base horizontal, α = 0°. W = γmuro H(B + corona)/2.', ...coulomb]);
}

module.exports = { coulomb, memoriaGravedadHtml };
