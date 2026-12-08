const { cara, escena } = require('../../../frava-canal/src/draw/vista3d');
const { formatoBO: fmt } = require('./perfilAduccion');
const { ROTULO } = require('../calc/sanitario');

const DIVISIONES = 24;
const HORMIGON = { relleno: '#AAB9BF', opacidad: 0.32 };
const TUBO = { relleno: '#5C9DC0', opacidad: 0.8 };
const CAIDA = { relleno: '#BC7251', opacidad: 0.8 };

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

function geometriaCamara(r, id) {
  const camara = r.camaras.find((c) => c.id === id) ?? r.camaras[0];
  if (!camara) return { caras: [] };
  const { profundidad } = camara;
  const anillo = (radio, z) => circulo(radio, (x, y) => [x, y, z]);
  const base = anillo(0.6, 0);
  const hombro = anillo(0.6, profundidad - Math.min(0.35, profundidad / 3));
  const boca = anillo(0.3, profundidad);
  const borde = anillo(0.39, profundidad);
  const caras = [
    { ...cara(base, HORMIGON), parte: 'base' },
    ...unir(base, hombro, HORMIGON, 'cilindro'),
    ...unir(hombro, boca, HORMIGON, 'reductora'),
    ...unir(boca, borde, HORMIGON, 'boca'),
  ];
  const camaras = new Map(r.camaras.map((c) => [c.id, c]));
  for (const tramo of r.tramos) {
    const entrada = tramo.b === camara.id;
    if (!entrada && tramo.a !== camara.id) continue;
    const otra = camaras.get(entrada ? tramo.a : tramo.b);
    const dx = otra.x - camara.x, dy = otra.y - camara.y;
    const longitud = Math.hypot(dx, dy);
    const ux = longitud ? dx / longitud : entrada ? -1 : 1;
    const uy = longitud ? dy / longitud : 0;
    const radio = tramo.D / 2;
    const fondo = (entrada ? tramo.fondoB : tramo.fondoA) - camara.fondo;
    const extremo = (d, z) => circulo(radio, (u, v) => [d * ux - u * uy, d * uy + u * ux, z + radio + v]);
    caras.push(...unir(extremo(0.52, fondo), extremo(1.05, fondo), TUBO, entrada ? 'entrada' : 'salida'));
    const caida = camara.caidas.find((c) => c.tramo === tramo.id);
    const nivel = fondo - (caida?.caida ?? 0);
    if (caida?.caida) {
      caras.push(...unir(extremo(0.52, fondo), extremo(0.36, fondo), CAIDA, 'caída'));
      const vertical = (z) => circulo(radio, (x, y) => [0.36 * ux + x, 0.36 * uy + y, z]);
      caras.push(...unir(vertical(fondo + radio), vertical(nivel + radio), CAIDA, 'caída'));
    }
    const fondoCanal = (d, z) => [[d * ux - radio * uy, d * uy + radio * ux, z + radio],
      [d * ux, d * uy, z], [d * ux + radio * uy, d * uy - radio * ux, z + radio]];
    const origen = fondoCanal(0, 0);
    const llegada = fondoCanal(0.52, nivel);
    for (let i = 0; i < 2; i++) {
      caras.push({ ...cara([origen[i], origen[i + 1], llegada[i + 1], llegada[i]], TUBO), parte: 'canaleta' });
    }
  }
  return { camara, caras };
}

function vista3dCamara(r, id, opciones = {}) {
  const { camara, caras } = geometriaCamara(r, id);
  if (!camara) return '';
  const margen = 14;
  const zoom = Number.isFinite(opciones.zoom) && opciones.zoom > 0 ? opciones.zoom : 1;
  const svg = escena(caras, { ...opciones, margen, rotulos: [
    ROTULO, `Cámara ${camara.id} · profundidad ${fmt(camara.profundidad)} m`,
    'Ø interior 1,20 m · boca Ø 0,60 m · NB 688:2007, 2.5.8',
  ] });
  if (zoom === 1) return svg;
  return svg.replace(/viewBox="0 0 ([\d.]+) ([\d.]+)"/, (_, ancho, alto) => {
    const w = ancho / zoom, h = alto / zoom;
    return `viewBox="${(ancho - w) / 2} ${(alto - h) / 2} ${w} ${h}"`;
  });
}

module.exports = { geometriaCamara, vista3dCamara };
