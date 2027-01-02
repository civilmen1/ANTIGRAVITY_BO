const { enCm } = require('../../../frava-canal/src/draw/numero');
const { dimension } = require('../../../frava-agua/src/draw/planosAgua');

function planoUnaDireccion({ d, ancho, barras, diametro, extension }, { seccion, barra, circulo, rectangulo }) {
  const { ln, h, tramo, recubrimiento = 20 } = d;
  const vuelo = tramo === 'voladizo';
  const perfil = rectangulo(ln / 2, h / 2000);
  const { v, k } = seccion(ln + (vuelo ? extension : 0), h);
  const x = u => (u - ln / 2 + (vuelo ? extension / 2 : 0)) * k;
  const y = h * k / 2000;
  const eje = y - (recubrimiento + diametro / 2) * k / 1000;
  v.linea(perfil.map(([u, z]) => [x(u + ln / 2), z * k]), 'S-CONC');
  const cota = (a, b, arriba) => {
    const base = arriba ? y : -y, nivel = arriba ? y + 10 : -y - 17;
    for (const u of [a, b]) v.linea([[x(u), base], [x(u), nivel]], 'C-ANNO-DIMS');
    dimension(v, [x(a), nivel], [x(b), nivel], (b - a).toFixed(2) + ' m', false, arriba ? 4 : -5);
  };
  cota(0, ln, false);
  for (const z of [-y, y]) v.linea([[x(ln), z], [x(ln) + 8, z]], 'C-ANNO-DIMS');
  dimension(v, [-y, x(ln) + 7], [y, x(ln) + 7], 'h = ' + h + ' mm', true, 5);
  for (const u of vuelo ? [0] : [0, ln]) {
    const a = x(u), b = a + (u ? 5 : -5);
    v.linea([[a, -y], [b, -y], [b, -y - 6], [a, -y - 6], [a, -y]], 'S-CONC');
    const apoyo = vuelo ? 'Empotramiento' : tramo === 'simple' ? 'Simple' : u || tramo === 'interior' ? 'Interior' : 'Exterior';
    v.texto(a + (u ? 1 : -1) * (vuelo ? 13 : 8), -y - 11, apoyo);
  }
  for (const { trazos, superior, cantidad, s } of barras) {
    if (trazos) {
      const z = superior ? eje : -eje;
      for (const [a, b] of trazos) {
        barra(v, [[x(a), z], [x(b), z]], false);
        if (superior && !vuelo) cota(a, b, true);
      }
    } else {
      const z = (vuelo ? 1 : -1) * (eje - diametro * k / 1000);
      for (let i = 0; i < cantidad; i++) {
        const u = ln / 2 + (i - (cantidad - 1) / 2) * s / 1000;
        circulo(v, x(u), z, diametro);
      }
    }
  }
  if (vuelo && barras.some(b => b.superior)) {
    barra(v, [[x(-extension), eje], [x(0), eje]], true);
    cota(-extension, 0, true);
  }
  return {
    titulo: 'LOSA MACIZA EN UNA DIRECCIÓN', subtitulo: 'Sección longitudinal y armado por metro',
    perfil, profundidad: ancho, corte: v,
    rotulos: barras.map(b => b.posicion + ': Ø' + diametro + ' c/' + enCm(b.s) + ' cm'),
    notas: ['La longitud de las barras superiores es dato del calculista.',
      ...(vuelo ? ['La barra superior se ancla en el tramo vecino.'] : []),
      'En planta, el trazo discontinuo indica el acero superior.',
      'Los apoyos son esquemáticos. El calculista define los empalmes y ganchos.'],
  };
}

module.exports = { planoUnaDireccion };
