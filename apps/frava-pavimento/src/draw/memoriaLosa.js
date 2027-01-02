const { num } = require('../../../frava-canal/src/draw/controlDocumento');
const { documentoPavimento, radio, ecuacionRadio } = require('./documentoPavimento');

function filasLosa(r) {
  const { esquina, interior, borde, alabeo: a, fatiga: f } = r;
  const esfuerzo = (nombre, valor) => [nombre, num(valor, 0), 'kPa'];
  const deflexion = (nombre, valor) => [nombre, num(valor, 3), 'mm'];
  const filas = [
    radio(r),
    esfuerzo('Esquina: esfuerzo (Westergaard)', esquina.sigma),
    deflexion('Esquina: deflexión (Westergaard)', esquina.delta),
    esfuerzo('Esquina: esfuerzo (Ioannides)', esquina.sigmaIoannides),
    deflexion('Esquina: deflexión (Ioannides)', esquina.deltaIoannides),
    ['Interior: radio equivalente b', num(interior.b, 3), 'm'],
    esfuerzo('Interior: esfuerzo', interior.sigma),
    deflexion('Interior: deflexión', interior.delta),
    esfuerzo('Borde: esfuerzo (círculo)', borde.sigma),
    deflexion('Borde: deflexión (círculo)', borde.delta),
    esfuerzo('Borde: esfuerzo (semicírculo)', borde.sigmaSemicirculo),
    deflexion('Borde: deflexión (semicírculo)', borde.deltaSemicirculo),
  ];
  if (a) filas.push(
    ['Diferencial térmico ΔTa', num(a.dTa, 1), '°C'],
    ['Coeficiente de Bradbury Cx', num(a.Cx, 3)],
    ['Coeficiente de Bradbury Cy', num(a.Cy, 3)],
    esfuerzo('Alabeo: σx en el interior', a.sigmaXInterior),
    esfuerzo('Alabeo: σy en el interior', a.sigmaYInterior),
    esfuerzo('Alabeo: σx en el borde', a.sigmaXBorde),
    esfuerzo('Alabeo: σy en el borde', a.sigmaYBorde),
  );
  if (f) filas.push(['Relación de esfuerzos SR', num(f.SR, 3)],
    ['Repeticiones admisibles', f.ilimitada ? 'ilimitadas' : num(f.repeticiones, 0)]);
  return filas;
}

function memoriaLosaHtml(e, r, meta) {
  return documentoPavimento('losa', e, r, meta, [
    ecuacionRadio,
    'MAR p. 44. Se comparan Westergaard e Ioannides en la esquina. Los esfuerzos se dan en kPa y las deflexiones en mm.',
    'MAR p. 46. El radio interior equivalente coincide con a desde a ≥ 1.724h. MAR p. 48 distingue entre área circular y semicircular en el borde.',
    r.alabeo && 'Bradbury, MAR pp. 19–21. ΔTa = (ΔTsuperior−ΔTinferior)/2. Para L y W, λ = dimensión/(l·√8) y C = 1−2·[sin λ·cosh λ+cos λ·sinh λ]/[sin(2λ)+sinh(2λ)].',
    r.alabeo && 'MAR p. 20. A = E·αt·ΔTa/(1−ν²), con αt en 1/°C. Interior σx = A·(Cx+ν·Cy), σy = A·(Cy+ν·Cx). Borde σx = A·Cx, σy = A·Cy.',
    r.fatiga && 'PCA, MAR p. 53 y p. 55. SR = σ de borde circular / Sc en unidades iguales. Si SR ≥ 0.55, Nf = 10^(11.737−12.077·SR). Si 0.45 < SR < 0.55, Nf = [4.2577/(SR−0.4325)]^3.268. Si SR ≤ 0.45, las repeticiones son ilimitadas.',
  ], filasLosa(r), 'El lado equivalente 1.772·a es menor que l. MAR p. 50 compara las deflexiones con elementos finitos. No se verifica una resistencia admisible global.');
}

module.exports = { filasLosa, memoriaLosaHtml };
