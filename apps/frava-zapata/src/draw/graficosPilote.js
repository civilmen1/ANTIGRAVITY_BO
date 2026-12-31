const { num: numeroVisible } = require('../../../frava-canal/src/draw/numero');
const { leerPerfil } = require('../calc/pilote');
const { esfuerzoEfectivo } = require('../calc/esfuerzos');

const tinta = '#173749', agua = '#087cab', naranja = '#bd5015';
const svg = (alto, contenido) => `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="${alto}" viewBox="0 0 320 ${alto}">${contenido}</svg>`;
const texto = (x, y, t, ancla = 'middle') =>
  `<text x="${x}" y="${y}" text-anchor="${ancla}" fill="${tinta}" font-size="12">${t}</text>`;
const linea = (x, y, u, v, color = tinta, trazo = '') =>
  `<line x1="${x}" y1="${y}" x2="${u}" y2="${v}" stroke="${color}" stroke-width="1.5" ${trazo}/>`;

function perfilPilote(d) {
  const c = leerPerfil(d);
  const escala = 250 / c.total, y = z => 30 + z * escala;
  const sigma = z => esfuerzoEfectivo(c, z), max = sigma(c.total);
  const limites = [0, ...c.estratos.map(e => e.z2)];
  const criticas = [...new Set(c.estratos.map(e => e.coef.zCritica).filter(z => z != null))];
  const elementos = [texto(25, 17, 'z (m)'), texto(110, 17, 'Perfil'), texto(246, 17, 'σ′v (kPa)')];
  c.estratos.forEach((e, i) => {
    const h = escala * e.espesor;
    elementos.push(`<rect x="55" y="${y(e.z1)}" width="110" height="${h}" fill="${e.tipo === 'granular' ? '#f2d59b' : '#c3d2df'}" stroke="#748895"/>`);
    if (h > 15) elementos.push(texto(73, y(e.z1) + h / 2 + 4, i + 1));
  });
  let ultimo = -20;
  for (const z of limites) {
    if (y(z) - ultimo < 14 || (z < c.total && y(c.total) - y(z) < 14)) continue;
    elementos.push(texto(49, y(z) + 4, z.toFixed(2), 'end'));
    ultimo = y(z);
  }
  elementos.push(`<rect x="${110 - escala * c.d / 2}" y="${y(c.cabeza)}" width="${escala * c.d}" height="${escala * c.L}" fill="${tinta}" stroke="${tinta}"/>`,
    linea(185, 30, 185, 280), linea(185, 280, 305, 280), texto(185, 296, '0.0'), texto(305, 296, max.toFixed(1), 'end'));
  if (c.nf != null && c.nf <= c.total) {
    limites.push(c.nf);
    elementos.push(linea(55, y(c.nf), 305, y(c.nf), agua));
  }
  for (const z of criticas) if (z <= c.total) elementos.push(linea(55, y(z), 305, y(z), naranja, 'stroke-dasharray="5 4"'));
  const puntos = limites.sort((a, b) => a - b).map(z => [185 + 120 * sigma(z) / max, y(z)].join(','));
  elementos.push(`<polyline points="${puntos.join(' ')}" stroke="${tinta}" stroke-width="2" fill="none"/>`);
  const leyenda = ['Arcilla en gris y arena en ocre. Estratos numerados desde la superficie.',
    c.nf == null ? 'Sin nivel freático indicado.' : 'Azul · nivel freático a ' + c.nf + ' m.',
    criticas.length ? 'Naranja · profundidad crítica (m) ' + criticas.map(z => +numeroVisible(z)).join(' / ') : 'Sin profundidad crítica granular.'];
  return { xml: svg(305, elementos.join('')), leyenda: leyenda.join(' ') };
}

function curvaPilote(d, r) {
  const puntos = [...r.curva.filter(p => p.L !== d.L), { L: d.L, Qadm: r.Qadm }].sort((a, b) => a.L - b.L);
  const max = Math.max(...puntos.map(p => p.Qadm ?? 0)), largo = puntos.at(-1).L;
  const x = l => 65 + 235 * l / largo, y = q => 165 - 135 * q / max;
  const elementos = [texto(65, 15, 'Qadm (kN)', 'start'), texto(302, 199, 'L (m)', 'end'),
    linea(65, 30, 65, 165), linea(65, 165, 300, 165)];
  for (const t of [0, .25, .5, .75, 1]) {
    elementos.push(texto(59, y(t * max) + 4, (t * max).toFixed(1), 'end'), texto(x(t * largo), 181, (t * largo).toFixed(2)));
    if (t) elementos.push(linea(65, y(t * max), 300, y(t * max), '#c3d2df'));
  }
  let anterior;
  for (const p of puntos) {
    if (p.Qadm != null) {
      if (anterior?.Qadm != null) elementos.push(linea(x(anterior.L), y(anterior.Qadm), x(p.L), y(p.Qadm), agua));
      elementos.push(`<circle cx="${x(p.L)}" cy="${y(p.Qadm)}" r="${p.L === d.L ? 4 : 2}" fill="${p.L === d.L ? naranja : agua}"/>`);
    }
    anterior = p;
  }
  return svg(205, elementos.join(''));
}

module.exports = { perfilPilote, curvaPilote };
