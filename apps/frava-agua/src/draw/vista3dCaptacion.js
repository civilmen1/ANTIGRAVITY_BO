const { escena, extruir, vista3dToma } = require('../../../frava-canal/src/draw/vista3d');

function geometriaVertiente(r) {
  const s = r.lado / 2, e = 0.12, h = r.alturaTotal;
  const concreto = { relleno: '#CED4D9' };
  const prisma = (x0, x1, y0, y1, z0, z1, material = concreto) =>
    extruir([[y0, z0], [y1, z0], [y1, z1], [y0, z1]], x0, x1, material);
  const caras = [
    ...prisma(-s - e, s + e, -s - e, s + e, -e, 0),
    ...prisma(-s - e, s + e, s, s + e, 0, h),
    ...prisma(-s - e, -s, -s, s, 0, h),
    ...prisma(s, s + e, -s, s, 0, h),
    ...prisma(-0.30, 0.30, -0.30, 0.30, h, h + 0.06),
    ...prisma(-s, s, -s, s, 0, r.A + r.B + r.H, { relleno: '#7EC7EA' }),
  ];
  if (r.pantalla) {
    caras.push(...prisma(-s - 0.5, -s - e, -s, s, 0, r.A + r.B + r.H, { relleno: '#AC9972' }));
  }
  const salida = r.B / 2;
  const perfil = Array.from({ length: 20 }, (_, i) => {
    const a = 2 * Math.PI * i / 20;
    return [Math.cos(a) * salida, r.A + (1 + Math.sin(a)) * salida];
  });
  caras.push(...extruir(perfil, s + e, s + e + 0.35, { relleno: '#1979A9' }));
  return caras;
}

function vista3dCaptacion(r, opciones = {}) {
  const svg = r.requisitos
    ? vista3dToma(r, opciones).replaceAll('FRAVA Canal', 'FRAVA Agua')
    : escena(geometriaVertiente(r), opciones);
  const { zoom = 1 } = opciones;
  if (!Number.isFinite(zoom) || zoom <= 0 || zoom === 1) return svg;
  return svg.replace(/viewBox="0 0 ([\d.]+) ([\d.]+)"/, (_, ancho, alto) => {
    const w = ancho / zoom, h = alto / zoom;
    return `viewBox="${(ancho - w) / 2} ${(alto - h) / 2} ${w} ${h}"`;
  });
}

module.exports = { geometriaVertiente, vista3dCaptacion };
