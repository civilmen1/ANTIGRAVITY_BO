// Revisión del dibujo de un mapa de isovalores: números, tamaño de letra, solapes y borde. Lo mantiene Claude.
const revisarMapa = (nombre, svg, falla) => {
  if (/NaN|undefined|null|Infinity/.test(svg)) falla(nombre + ': valor no numérico en el SVG');
  if (!/viewBox="0 0 [\d.]+ [\d.]+"/.test(svg)) falla(nombre + ': sin viewBox');
  const textos = [...svg.matchAll(/<text\b([^>]*)>([^<]*)<\/text>/g)].map(([, at, t]) => {
    const n = k => Number(at.match(new RegExp(`\\b${k}="([-\\d.]+)"`))?.[1]);
    const alto = n('font-size'), ancho = t.length * alto * 0.5;
    if (!(alto >= 9)) falla(`${nombre}: texto de ${alto} en «${t}»`);
    if (/rotate/.test(at)) return null;
    const ancla = at.match(/text-anchor="(\w+)"/)?.[1] ?? 'start';
    const x = n('x') - (ancla === 'middle' ? ancho / 2 : ancla === 'end' ? ancho : 0);
    return { t, x, y: n('y') - alto * 0.75, u: x + ancho, v: n('y') };
  }).filter(Boolean);
  textos.forEach((a, i) => textos.slice(i + 1).forEach(b => {
    if (Math.min(a.u, b.u) - Math.max(a.x, b.x) > 1 && Math.min(a.v, b.v) - Math.max(a.y, b.y) > 1) falla(`${nombre}: «${a.t}» sobre «${b.t}»`);
  }));
  const [, , w, h] = svg.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
  for (const a of textos) if (a.x < -1 || a.u > w + 1 || a.y < -1 || a.v > h + 1) falla(`${nombre}: «${a.t}» fuera del dibujo`);
  return textos.map(a => a.t);
};
module.exports = { revisarMapa };
