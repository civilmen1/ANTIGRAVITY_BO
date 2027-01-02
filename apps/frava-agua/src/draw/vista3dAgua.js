const { cara, escena, escenaDatos } = require('../../../frava-canal/src/draw/vista3d');

const DIVISIONES = 24;
function circulo(radio, proyectar) {
  return Array.from({ length: DIVISIONES }, (_, i) => {
    const a = 2 * Math.PI * i / DIVISIONES;
    return proyectar(radio * Math.cos(a), radio * Math.sin(a));
  });
}

function unir(a, b, material, parte) {
  return a.map((p, i) => {
    const siguiente = (i + 1) % a.length;
    return { ...cara([p, a[siguiente], b[siguiente], b[i]], material), parte };
  });
}

function contornoAgua(r) {
  if (!r.D) return [[0, 0], [r.L, 0], [r.L, r.B], [0, r.B]];
  return Array.from({ length: 48 }, (_, i) => {
    const a = i * 2 * Math.PI / 48;
    return [r.D / 2 * (1 + Math.cos(a)), r.D / 2 * (1 + Math.sin(a))];
  });
}

function escenaObra(r, opciones, generar) {
  if (r.obra === 'bombeo') return generar(require('./planosBombeo').modeloBombeo(r), opciones);
  if (r.obra === 'camarasPurga') return generar(require('./modeloPurga').modeloPurga(r), opciones);
  const borde = contornoAgua(r);
  const nivel = (z) => borde.map(([x, y]) => [x, y, z]);
  const inferior = nivel(0), superior = nivel(r.alturaTotal);
  const muro = { relleno: '#8096A6', trazo: '#283C49', opacidad: 0.45 };
  const caras = [
    cara(inferior, { relleno: '#8096A6' }),
    ...borde.map((_, i) => {
      const j = (i + 1) % borde.length;
      return cara([inferior[i], inferior[j], superior[j], superior[i]], muro);
    }),
    cara(nivel(r.H), { relleno: '#53ABDA', trazo: '#0B6AA8', opacidad: 0.55 }),
  ];
  if (r.L1) caras.push(cara([[r.L1, 0, 0], [r.L1, r.B, 0],
    [r.L1, r.B, r.cotaCresta], [r.L1, 0, r.cotaCresta]], muro));
  const y = r.B / 2;
  const extension = r.L * 0.13;
  const lineas = [
    [[-extension, y, r.H], [0, y, r.H]],
    [[r.L, y, r.tuberias.salida.alturaMin ?? 0], [r.L + extension, y, r.tuberias.salida.alturaMin ?? 0]],
    [[r.L / 2, 0, r.H], [r.L / 2, -extension, r.H]],
    [[r.L / 2, r.B, 0], [r.L / 2, r.B + extension, 0]],
  ].map((puntos3d) => ({ puntos3d, trazo: '#0B6AA8' }));
  return generar(caras, { ...opciones, lineas });
}

function vista3dAgua(r, { zoom = 1, ...opciones } = {}) {
  if (!r.ok && !Number.isFinite(r.alturaTotal)) return '';
  const ancho = 520, alto = 280;
  const svg = escenaObra(r, { ancho, alto, ...opciones }, escena);
  const factor = Math.max(1, Math.min(6, zoom));
  return factor === 1 ? svg : svg.replace(`viewBox="0 0 ${ancho} ${alto}"`,
    `viewBox="${ancho * (1 - 1 / factor) / 2} ${alto * (1 - 1 / factor) / 2} ${ancho / factor} ${alto / factor}"`);
}

function proyeccionAgua(r) {
  return escenaObra(r, { ancho: 120, alto: 84, margen: 9 }, escenaDatos).poligonos;
}

module.exports = { circulo, unir, contornoAgua, vista3dAgua, proyeccionAgua };
