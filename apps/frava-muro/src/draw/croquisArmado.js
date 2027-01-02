const { acerosMuro } = require('./acerosMuro');
const { RAD } = require('../calc/empujes');
const { enCm } = require('../../../frava-canal/src/draw/numero');

function armaduras(d, r, decimales = 2) {
  return acerosMuro(d, r).map(b => ({
    ...b, rotulo: b.e.barras ? b.e.barras + ' Ø ' + b.db : b.e.separacion > 0 ? `Ø${b.db} c/${enCm(b.e.separacion, decimales)} cm` : '—',
  }));
}

function croquisArmado(d, r) {
  const { H, B, puntera, espesorBase, espesorCorona, espesorZapata } = d;
  const barras = armaduras(d, r);
  const subida = r.talon * Math.tan(d.i * RAD);
  const D = d.dentellonProfundidad || 0, u = d.dentellonX ?? puntera;
  const escala = Math.min(228 / B, 260 / (H + Math.max(0, subida)));
  const mm = escala / 1000;
  const x = 12 + (228 - B * escala) / 2, fin = x + B * escala;
  const pie = x + puntera * escala, cara = pie + espesorBase * escala;
  const cima = 274 - H * escala, frente = cara - espesorCorona * escala;
  const z = 274 - espesorZapata * escala;
  const trazos = [];
  const fondo = 274 + D * escala;
  const pieU = D ? `H${x + u * escala} V${fondo} H${x + (u + d.dentellonAncho) * escala} V274 ` : '';
  const finY = D ? Math.max(386, fondo + 22) : 296;
  for (const { e, perfil, centros, color, db } of barras) {
    if ((!e.separacion && !e.barras) || perfil?.length === 0) continue;
    if (perfil) {
      const camino = perfil.map(([u, v]) => [x + u * escala, 274 - v * escala].join(' ')).join(' L');
      trazos.push(`<path d="M${camino}" stroke="${color}" stroke-width="${Math.max(.55, db * mm)}" fill="none"/>`);
    } else for (const [u, v] of centros) {
      trazos.push(`<circle cx="${x + u * escala}" cy="${274 - v * escala}" r="${Math.max(.3, db * mm / 2)}" fill="${color}"/>`);
    }
  }
  const leyenda = barras.map(({ nombre, color, rotulo }, j) => {
    const y = 24 + 45 * j;
    return `<text x="254" y="${y}" font-size="15" fill="#152c3b">${nombre}</text>
      <text x="254" y="${y + 20}" font-size="16" font-weight="bold" fill="${color}">${rotulo}</text>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 456 ${finY + 6}">
    <path d="M${cara} ${cima} L${fin} ${cima - subida * escala} V${z} H${cara} Z" fill="#efe6d2" stroke="#93764a" stroke-width="1"/>
    <path d="M${x} 274 ${pieU}H${fin} V${z} H${cara} V${cima} H${frente} L${pie} ${z} H${x} Z" fill="#e4ebef" stroke="#173749" stroke-width="1.5"/>
    ${trazos.join('')}
    <g font-family="sans-serif">${leyenda}
      <text x="12" y="${finY}" font-size="14" fill="#173749">Talón · cara ${r.talonZapata.cara}</text>
      <text x="254" y="${finY}" font-size="14" fill="#173749">Ø en mm, separación en cm</text>
    </g></svg>`;
}

module.exports = { croquisArmado, armaduras };
