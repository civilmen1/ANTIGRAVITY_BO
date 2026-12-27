const { documentoConGraficas } = require('./graficasMuro');

function memoriaVoladizoHtml(d, r, meta) {
  return documentoConGraficas('voladizo', d, r, meta, [
    'Rankine (MI-DER p. 5 y 7–8) sobre el plano vertical del extremo del talón. Hv = H + talón·tan i. A = √(cos²i − cos²φ), Ka = cos i (cos i − A)/(cos i + A).',
    'MAN-4 p. 4. Ea = γ Ka Hv²/2 + Ka q Hv. Los componentes actúan a Hv/3 y Hv/2. FSd = μN/Hh. El peso incluye el relleno sobre el talón y excluye la sobrecarga.',
    r.sismo && 'En las ecuaciones sísmicas H = Hv, β = 90° y δ = i. ' +
      (d.inerciaRelleno ? 'Se incluye' : 'Se excluye') + ' la inercia del relleno sobre el talón.',
  ]);
}

module.exports = { memoriaVoladizoHtml };
