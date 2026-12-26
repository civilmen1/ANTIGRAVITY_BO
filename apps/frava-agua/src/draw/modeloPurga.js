const { extruir, cara } = require('../../../frava-canal/src/draw/vista3d');
const { circulo, unir } = require('./vista3dAgua');

// Coordenadas locales en metros. Piso z = 0, salida hacia +x.
function modeloPurga(r, dibujar) {
  const { entrada: e, d, ejePiso: z, Hint: H } = r;
  const b = r.B / 2, s = r.exterior / 2, D = e.D, aire = r.tipo === 'aire';
  const hormigon = { relleno: '#B8C8CE', opacidad: .32 };
  const metal = { relleno: '#1E789D' }, valvula = { relleno: '#DA833C' }, acero = { relleno: '#536C76' };
  const caras = [];
  function bloque(parte, x, X, y, Y, a, A, material = hormigon) {
    const piezas = extruir([[y, a], [Y, a], [Y, A], [y, A]], x, X, material);
    caras.push(...piezas.map(f => ({ ...f, parte })));
    dibujar?.(parte, [[x,y],[X,y],[X,Y],[x,Y]], [[x,a],[X,a],[X,A],[x,A]], material);
  }
  function tubo(parte, dir, inicio, fin, diam, otro = diam, material = metal) {
    const anillo = ([x,y,h], radio) => circulo(radio, (u, v) =>
      dir === 'z' ? [x+u,y+v,h] : dir === 'y' ? [x+u,y,h+v] : [x,y+u,h+v]);
    const a = anillo(inicio, diam/2), c = anillo(fin, otro/2);
    caras.push(...unir(a, c, material, parte), { ...cara(c, material), parte });
    const perfil = j => {
      const par = p => [p[0], p[j]];
      if (dir === (j === 1 ? 'z' : 'y')) return c.map(par);
      const i = dir === 'x' ? a.length / 4 : 0;
      const k = dir === 'x' && j === 1 ? 0 : i;
      return [a[k], c[k], c[k+a.length/2], a[k+a.length/2]].map(par);
    };
    dibujar?.(parte, perfil(1), perfil(2), material);
  }
  const w = s + e.vuelo, a = H + e.eTapa;
  bloque('Base', -w,w,-w,w,-e.eLosa-e.ePobre,-e.eLosa, { relleno: '#BDAE99' });
  bloque('Losa', -s,s,-s,s,-e.eLosa,0);
  for (const signo of [-1,1]) {
    const lo = signo < 0 ? -s : b, hi = signo < 0 ? -b : s;
    bloque('Muro lateral', lo,hi,-s,s,0,H);
    bloque('Muro frontal', -b,b,lo,hi,0,H);
    const u = signo < 0 ? -s : .3, v = signo < 0 ? -.3 : s;
    bloque('Cubierta', u,v,-s,s,H,a);
    bloque('Cubierta', -.3,.3,u,v,H,a);
  }
  bloque('Tapa sanitaria', -.3,.3,-.3,.3,a,a+.035, { ...acero, opacidad: .55 });
  const h = r.terreno - r.piso + r.ventilacion;
  tubo('Ventilación', 'z', [-b+.07,b-.07,H], [-b+.07,b-.07,h], .075);
  bloque('Sombrerete', -b,-b+.14,b-.14,b,h,h+.035, acero);
  tubo('Drenaje', 'x', [-s-.24,-b+.1,0], [0,-b+.1,e.drenaje/2], e.drenaje);
  if (H > 1.2) for (let i = .3; i < H; i += .3) bloque('Peldaño', -.14,.14,b-.09,b,i,i+.025, acero);
  const x = aire ? 0 : -b*.55;
  if (aire) {
    tubo('Aducción', 'x', [-s-.25,0,z], [s+.25,0,z], D);
    const u = (e.alturaEquipo || Math.min(.65,H-z-.1)) - D/2;
    const t = z + D/2;
    tubo('Collarín', 'z', [0,0,z], [0,0,t+u*.5], d);
    tubo('Cierre', 'z', [0,0,t+u*.15], [0,0,t+u*.38], d*1.8,d*1.8,valvula);
    tubo('Ventosa', 'z', [0,0,t+u*.45], [0,0,t+u], d*2.4,d*1.7,acero);
  } else {
    const solera = z-D/2, eje = solera+d/2, salida = solera-e.bajada+d/2;
    tubo('Aducción', 'y', [x,-s-.22,z], [x,s+.22,z], D);
    tubo('Tee', 'x', [x,0,z], [x+b*.32,0,z], D);
    tubo('Reducción excéntrica', 'x', [x+b*.32,0,z], [0,0,eje], D,d);
    tubo('Descarga', 'x', [0,0,eje], [s,0,eje], d);
    // Solo la lámina acorta el tramo exterior para mantener legible la cámara.
    const fin = s + (dibujar ? Math.min(e.longitudDescarga, 1) : e.longitudDescarga);
    tubo('Salida', 'x', [s,0,eje], [fin,0,salida], d);
    bloque('Compuerta', .32*b,.65*b,-d,d,solera-.02,eje+d,valvula);
    tubo('Vástago', 'z', [.48*b,0,eje], [.48*b,0,eje+.25], .024,.024,acero);
    tubo('Volante', 'z', [.48*b,0,eje+.25], [.48*b,0,eje+.28], .18,.18,valvula);
    bloque('Cabezal', fin-.1,fin,-.32,.32,salida-d,salida+.23);
    bloque('Protección contra erosión', fin,fin+.42,-.35,.35,salida-d-.08,salida-d,acero);
  }
  return caras;
}

module.exports = { modeloPurga };
