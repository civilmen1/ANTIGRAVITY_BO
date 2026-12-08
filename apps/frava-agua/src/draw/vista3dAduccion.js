const { cara, extruir, escena } = require('../../../frava-canal/src/draw/vista3d');
const { particionar } = require('./laminaAduccion');
const { formatoBO } = require('./perfilAduccion');

function vista3dAduccion(r, { zoom = 1, ...opciones } = {}) {
  const [hoja] = particionar(r);
  if (!hoja) return '';
  const { exageracion } = hoja;
  const inicio = r.puntos[0];
  const fin = r.puntos.at(-1);
  const longitud = fin.x - inicio.x;
  const x = (valor) => (valor - inicio.x) / longitud;
  const z = (valor) => (valor - inicio.terreno) * exageracion / longitud;
  const caja = (u, v, ancho, alto, relleno) => extruir(
    [[-ancho, v], [ancho, v], [ancho, v + alto], [-ancho, v + alto]],
    u - ancho, u + ancho, { relleno },
  );
  const caras = r.puntos.slice(1).flatMap((b, i) => {
    const a = r.puntos[i];
    if (a.x === b.x) return [];
    const u = x(a.x), w = x(b.x);
    const v = z(a.tubo + a.D / 2), t = z(b.tubo + b.D / 2);
    const semiancho = 0.005;
    const prisma = extruir(
      [[-semiancho, v - semiancho], [semiancho, v - semiancho],
        [semiancho, v + semiancho], [-semiancho, v + semiancho]], u, w, { relleno: '#0B6AA8' },
    ).map((f) => ({ ...f, puntos3d: f.puntos3d.map(([px, py, pz]) => [px, py, pz + (px === w ? t - v : 0)]) }));
    // Se abre una franja central para que el eje enterrado sea visible.
    const terreno = [[-0.055, -0.009], [0.009, 0.055]].map(([izq, der]) =>
      cara([[u, izq, z(a.terreno)], [w, izq, z(b.terreno)], [w, der, z(b.terreno)], [u, der, z(a.terreno)]],
        { relleno: '#C8B89A', trazo: '#866342' }));
    return [...terreno, ...prisma];
  });
  caras.push(...caja(0, z(inicio.terreno), 0.025, 0.044, '#496479'),
    ...caja(1, z(fin.terreno), 0.029, 0.052, '#496479'),
    ...r.camaras.flatMap((p) => caja(x(p.x), z(p.cota), 0.013, 0.029, '#A8571B')));
  const lineas = [[r.valvulasAire, '#0B6AA8', 1], [r.purgas, '#0E7C4A', -1]].flatMap(([lista, trazo, signo]) =>
    lista.map((p) => ({ puntos3d: [[x(p.x), 0, z(p.cota)], [x(p.x), 0, z(p.cota) + 0.03 * signo]], trazo })));
  const ancho = 520, alto = 280;
  const svg = escena(caras, {
    ancho, alto, ...opciones, lineas,
    rotulos: [`Exageración vertical ≈ ${formatoBO(exageracion, 1)}× · sección de tubería exagerada`,
      `Captación y ${r.entrada.destino === 'red' ? 'red' : 'tanque'} · CRP ocre · VA azul · VP verde`],
  });
  const factor = Math.max(1, Math.min(6, zoom));
  return factor === 1 ? svg : svg.replace(`viewBox="0 0 ${ancho} ${alto}"`,
    `viewBox="${ancho * (1 - 1 / factor) / 2} ${alto * (1 - 1 / factor) / 2} ${ancho / factor} ${alto / factor}"`);
}

module.exports = { vista3dAduccion };
