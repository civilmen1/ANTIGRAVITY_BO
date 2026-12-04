const VILLON = 'Villón (HCanales 3.0), Consideraciones prácticas';

function anchoSoleraSugerido(Q) {
  if (!Number.isFinite(Q) || Q <= 0) return null;
  let b = 1.00;
  if (Q < 0.1) b = 0.30;
  else if (Q < 0.2) b = 0.50;
  else if (Q <= 0.4) b = 0.75;
  return { b, fuente: VILLON };
}

module.exports = { anchoSoleraSugerido, VILLON };
