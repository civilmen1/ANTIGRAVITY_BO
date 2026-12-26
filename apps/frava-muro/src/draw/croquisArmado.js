const { RAD } = require('../calc/empujes');
const { num } = require('../../../frava-canal/src/draw/controlDocumento');

function armaduras(d, r) {
  return [
    ['Pantalla', r.pantalla, d.diametroPantalla, '#ad2929'],
    ['Refuerzo horizontal', r.horizontal, d.diametroHorizontal, '#175396'],
    ['Puntera', r.puntera, d.diametroZapata, '#884598'],
    ['Talón', r.talonZapata, d.diametroZapata, '#006852'],
    ['Refuerzo de temperatura', r.temperatura, d.diametroTemperatura, '#995100'],
  ].map(([nombre, e, db, color]) => ({
    nombre, e, db, color, rotulo: e.separacion == null ? '—' : `Ø ${db} c/ ${num(e.separacion, 0)}`,
  }));
}

function croquisArmado(d, r) {
  const { H, B, puntera, espesorBase, espesorCorona, espesorZapata } = d;
  const barras = armaduras(d, r);
  const subida = r.talon * Math.tan(d.i * RAD);
  const escala = Math.min(228 / B, 260 / (H + Math.max(0, subida)));
  const mm = escala / 1000;
  const x = 12 + (228 - B * escala) / 2, fin = x + B * escala;
  const pie = x + puntera * escala, cara = pie + espesorBase * escala;
  const cima = 274 - H * escala, frente = cara - espesorCorona * escala;
  const z = 274 - espesorZapata * escala;
  const xp = pie + r.pantalla.d * mm, abajo = z + r.puntera.d * mm;
  const arriba = 274 - r.talonZapata.d * mm;
  const yt = r.talonZapata.cara === 'superior' ? arriba : abajo;
  const rec = d.recubrimientoZapata * mm;
  const trazos = [];
  function barra(j, camino) {
    if (barras[j].e.separacion > 0) trazos.push(
      `<path d="${camino}" stroke="${barras[j].color}" stroke-width="2.5" fill="none"/>`);
  }
  barra(0, `M${xp} ${cima + d.recubrimientoPantalla * mm} V${z}`);
  if (pie > x + rec) barra(2, `M${x + rec} ${abajo} H${cara}`);
  if (fin - rec > cara) barra(3, `M${pie} ${yt} H${fin - rec}`);

  function puntos(j, inicio, final, posiciones) {
    const { e, color } = barras[j];
    // Limitar la densidad gráfica cuando la separación es menor que el símbolo.
    const paso = Math.max(4, e.separacion * mm);
    if (!(e.separacion > 0)) return;
    for (let a = inicio; a <= final; a += paso) {
      for (const [cx, cy] of posiciones(a)) trazos.push(`<circle cx="${cx}" cy="${cy}" r="1.7" fill="${color}"/>`);
    }
  }
  const margen = (d.recubrimientoPantalla + d.diametroHorizontal / 2) * mm;
  puntos(1, cima + margen, z - margen, y => {
    const izq = frente + (pie - frente) * (y - cima) / (z - cima);
    const fila = [[xp - 3, y]];
    if (r.horizontal.capas === 2) fila.push([izq + margen, y]);
    return fila;
  });
  puntos(4, x + rec, fin - rec, u => [[u, u > cara && yt === arriba ? arriba + 3 : abajo - 3]]);
  const leyenda = barras.map(({ nombre, color, rotulo }, j) => {
    const y = 32 + 51 * j;
    return `<text x="254" y="${y}" font-size="15" fill="#152c3b">${nombre}</text>
      <text x="254" y="${y + 20}" font-size="16" font-weight="bold" fill="${color}">${rotulo}</text>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 456 302">
    <path d="M${cara} ${cima} L${fin} ${cima - subida * escala} V${z} H${cara} Z" fill="#efe6d2" stroke="#93764a" stroke-width="1"/>
    <path d="M${x} 274 H${fin} V${z} H${cara} V${cima} H${frente} L${pie} ${z} H${x} Z" fill="#e4ebef" stroke="#173749" stroke-width="1.5"/>
    ${trazos.join('')}
    <g font-family="sans-serif">${leyenda}
      <text x="12" y="296" font-size="14" fill="#173749">Talón · cara ${r.talonZapata.cara}</text>
      <text x="254" y="296" font-size="14" fill="#173749">Ø y separación en mm</text>
    </g></svg>`;
}

module.exports = { croquisArmado, armaduras };
