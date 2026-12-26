const { num } = require('../../../frava-canal/src/draw/controlDocumento');
const { calcularDiagrama } = require('../calc/diagrama');

function diagramaSvg(r, carga) {
  const { balanceado, traccionControlada, traccionPura, phiPnMax } = r;
  const puntos = [...r.curva, balanceado, traccionControlada].sort((a, b) => b.c - a.c);
  const nominal = [[0, r.Po], ...puntos.map(p => [p.Mn, p.Pn]), [0, traccionPura.Pn]];
  const diseno = [[0, phiPnMax]];
  // Interpolar el encuentro con el tope sin recortar los valores de la tabla.
  puntos.forEach(({ phiMn: m, phiPn: p }, i) => {
    const anterior = puntos[i - 1];
    if (p < phiPnMax && anterior?.phiPn > phiPnMax) {
      const t = (phiPnMax - p) / (anterior.phiPn - p);
      diseno.push([m + t * (anterior.phiMn - m), phiPnMax]);
    }
    diseno.push([m, Math.min(p, phiPnMax)]);
  });
  diseno.push([0, traccionPura.phiPn]);

  const mu = Math.abs(carga?.Mu ?? 0);
  const maxM = Math.max(mu, ...nominal.map(([m]) => m));
  const maxP = Math.max(carga?.Pu ?? 0, ...nominal.map(([, p]) => p));
  const minP = traccionPura.Pn;
  const x = m => 78 + 436 * m / maxM;
  const y = p => 52 + 310 * (maxP - p) / (maxP - minP);
  const tinta = '#0E1B26', verde = '#076958', rojo = '#B42318', gris = '#536679';
  const linea = (a, b, c, d, color) =>
    `<line x1="${a}" y1="${b}" x2="${c}" y2="${d}" stroke="${color}" />`;
  const texto = (a, b, s, ancla = 'start', color = tinta) =>
    `<text x="${a}" y="${b}" text-anchor="${ancla}" fill="${color}" font-size="16">${s}</text>`;
  const curva = (pares, color, ancho) =>
    `<polyline points="${pares.map(([m, p]) => x(m) + ',' + y(p)).join(' ')}" stroke="${color}" stroke-width="${ancho}" stroke-linejoin="round" fill="none"/>`;
  const marca = (a, b, s, color) =>
    `<circle cx="${a}" cy="${b}" r="11" fill="${color}" stroke="white"/>` + texto(a, b + 5, s, 'middle', 'white');
  let svg = texto(10, 23, 'φPn (kN)') + texto(514, 408, 'φMn (kN·m)', 'end');
  for (let i = 0; i <= 4; i++) {
    const m = i * maxM / 4, p = i * maxP / 4;
    svg += linea(x(m), 52, x(m), 368, i ? '#CDD8DB' : tinta) + texto(x(m), 388, num(m, 1), 'middle');
    svg += linea(72, y(p), 518, y(p), i ? '#CDD8DB' : tinta) + texto(61, y(p) + 5, num(p, 0), 'end');
  }
  if (y(minP) - y(0) > 18) svg += texto(61, y(minP) + 5, num(minP, 0), 'end');
  svg += curva(nominal, gris, 2) + curva(diseno, verde, 5);
  svg += linea(192, 18, 228, 18, gris) + texto(235, 23, 'Nominal', 'start', gris)
    + `<path d="M350 18 h36" stroke="${verde}" stroke-width="5"/>` + texto(393, 23, 'Diseño', 'start', verde);
  [balanceado, traccionControlada, traccionPura].forEach((p, i) => {
    svg += marca(x(p.phiMn ?? 0), y(p.phiPn), i + 1, verde);
  });
  svg += texto(12, 437, '1  Balanceado') + texto(154, 437, '2  Tracción controlada') + texto(378, 437, '3  Tracción pura');
  if (carga) {
    const a = x(mu), b = y(carga.Pu);
    svg += `<path d="M${a} ${b - 8} l8 8 -8 8 -8 -8 Z" fill="${rojo}" stroke="white"/>`;
    svg += `<path d="M22 398 l7 7 -7 7 -7 -7 Z" fill="${rojo}"/>`;
    svg += texto(38, 410, `(Mu, Pu) = (${num(mu, 1)}, ${num(carga.Pu, 1)})`, 'start', rojo);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 540 454">${svg}</svg>`;
}

function croquisCircular({ D, armado }) {
  const { barras, recubrimiento, estribo, diametro } = armado;
  const radio = D / 2 - recubrimiento - estribo - diametro / 2;
  const acero = Array.from({ length: barras }, (_, i) => {
    const angulo = 2 * Math.PI * i / barras;
    return `<circle cx="${radio * Math.sin(angulo)}" cy="${-radio * Math.cos(angulo)}" r="${diametro / 2}" fill="#0E1B26"/>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-55 -55 110 110">
    <g transform="scale(${100 / D})">
      <circle r="${D / 2}" fill="#EDF3F4" stroke="#536679" stroke-width="${D / 160}"/>
      <circle r="${D / 2 - recubrimiento - estribo / 2}" fill="none" stroke="#076958" stroke-width="${estribo}"/>
      ${acero.join('')}
    </g></svg>`;
}

function graficoVerificacion(d, r) {
  return diagramaSvg(calcularDiagrama(d).resultado, { Mu: r?.Mu ?? d.Mux, Pu: d.Pu });
}

module.exports = { diagramaSvg, graficoVerificacion, croquisCircular };
