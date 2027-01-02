const { documentoConGraficas } = require('./graficasMuro');

function memoriaVoladizoHtml(d, r, meta) {
  return documentoConGraficas('voladizo', d, r, meta, [
    'Rankine (MI-DER p. 5 y 7–8) sobre el plano vertical del extremo del talón. Hv = H + talón·tan i. A = √(cos²i − cos²φ), Ka = cos i (cos i − A)/(cos i + A).',
    r.agua && 'NHI-06-089 p. 10-14. Se suma la presión horizontal del agua al empuje efectivo inclinado del suelo.',
    r.agua && 'Hipótesis de cálculo. Sin agua delante, la subpresión varía linealmente desde cero en la puntera hasta γw·hw en el talón y su momento vuelca.',
    r.agua && 'Hipótesis de cálculo. Bajo el nivel horizontal se usa γsat para el peso sobre el talón y γsat − γw para el empuje.',
    r.agua && 'Hipótesis de cálculo. También se verifica el estado drenado porque al bajar el nivel puede aumentar la presión en la puntera.',
    r.agua && r.sismo && 'Hipótesis de cálculo. El sismo se verifica solo en estado drenado, sin presión dinámica del agua.',
    r.dentellon && 'NHI-06-089 p. 10-39 y 10-43. El pasivo del dentellón solo resiste el deslizamiento, con FSd = (μN + Pp)/Hh.',
    r.dentellon && 'NHI-11-032 p. 11-29. El deslizamiento considera el pasivo y contempla el activo detrás del dentellón.',
    r.dentellon && 'Hipótesis de cálculo. El activo tras el dentellón se calcula con la tensión efectiva en el talón y la fricción de fundación, sin incremento sísmico, y ' +
      (d.activoDentellon === false ? 'se excluye de Hh.' : 'se suma solo a Hh.'),
    r.dentellon && r.sismo && 'Hipótesis de cálculo. En sismo se toma una fracción del pasivo estático drenado, sin coeficiente sísmico de empuje pasivo.',
    r.dentellon && 'Hipótesis de cálculo. Se omiten el peso del dentellón, la fricción en sus caras y su efecto sobre la filtración.',
    (r.agua ? 'En estado drenado, ' : '') + 'MAN-4 p. 4. Ea = γ Ka Hv²/2 + Ka q Hv. Los componentes actúan a Hv/3 y Hv/2. ' + (r.dentellon ? '' : 'FSd = μN/Hh. ') + 'El peso incluye el relleno sobre el talón y excluye la sobrecarga.',
    r.sismo && 'En las ecuaciones sísmicas H = Hv, β = 90° y δ = i. ' +
      (d.inerciaRelleno ? 'Se incluye' : 'Se excluye') + ' la inercia del relleno sobre el talón.',
  ]);
}

module.exports = { memoriaVoladizoHtml };
