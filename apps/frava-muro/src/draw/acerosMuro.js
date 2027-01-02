const { num: numeroVisible } = require('../../../frava-canal/src/draw/numero');
const { familia, perfilGancho } = require('../../../frava-zapata/src/draw/acerosZapata');
const { doblez } = require('../../../frava-zapata/src/calc/union');
const { areaBarra } = require('../../../frava-viga/src/calc/seccion');
const { inicial } = require('../ui/datos');

// Perfiles y centros en metros en el plano de la sección. La misma lista alimenta el despiece y las vistas.
function acerosMuro(entrada, r) {
  const { B, H, puntera: p, espesorBase: tb, espesorCorona: tc, espesorZapata: z,
    recubrimientoPantalla: rp, recubrimientoZapata: rz, diametroPantalla: dp,
    diametroHorizontal: dh, diametroZapata: dz, diametroTemperatura: dt } = { ...inicial.armado, ...entrada };
  const cara = p + tb, cima = H - rp / 1000;
  const frontal = y => p + (tb - tc) * (y - z) / (H - z);
  const barras = [];
  function vertical(nombre, e, db, x, sentido, longitud, color) {
    const frente = e === r.frente;
    const perfil = [[frente ? frontal(cima) + x - p : x, cima]];
    if (frente) perfil.push([x, z]);
    if (sentido) {
      const y = (rz + dz + dt + doblez(db).exterior) / 1000;
      for (const [u, v] of perfilGancho(db)) perfil.push([x + sentido * v / 1000, y - u / 1000]);
    } else perfil.push([x, z]);
    barras.push({ nombre, e, db, perfil, longitud: longitud / 1000, color });
  }
  const a = r.pantalla.anclaje;
  vertical('Pantalla', r.pantalla, dp, cara - (rp + dp / 2) / 1000,
    a.sentido === 'puntera' ? -1 : a.sentido ? 1 : 0, a.longitud, '#ad2929');
  if (r.frente) vertical('Cara frontal', r.frente, dh, p + (rp + dh / 2) / 1000, 1, r.frente.longitud, '#7d4900');

  function cortes(nombre, e, db, color, inicio, fin, posiciones) {
    const centros = [];
    if (e.separacion > 0) {
      const n = Math.floor((fin - inicio) * 1000 / e.separacion + 1e-9);
      for (let j = 0; j <= n; j++) centros.push(...posiciones(inicio + j * e.separacion / 1000));
    }
    barras.push({ nombre, e, db, color, centros, longitud: 1 });
  }
  const mh = (rp + dh / 2) / 1000;
  cortes('Refuerzo horizontal', r.horizontal, dh, '#175396', z + mh, H - mh, y => {
    const fila = [[cara - mh - dp / 1000, y]];
    if (r.frente) fila.push([frontal(y) + mh + dh / 1000, y]);
    return fila;
  });
  for (const [nombre, e, color] of [['Puntera', r.puntera, '#884598'], ['Talón', r.talonZapata, '#006852']]) {
    const extremos = [e.anclaje, e.anclajeInterior];
    if (e === r.talonZapata) extremos.reverse();
    const f = familia(nombre, e, B, rz, dz, ...extremos);
    const perfil = f.perfil.map(([u, v]) => {
      const y = (rz + dz / 2 + v) / 1000;
      return [B / 2 + u / 1000, e.cara === 'superior' ? z - y : y];
    });
    barras.push({ nombre, e, db: dz, color, perfil, longitud: f.longitud });
  }
  const mt = (rz + dt / 2) / 1000, y = mt + dz / 1000;
  cortes('Refuerzo de temperatura', r.temperatura, dt, '#995100', mt, B - mt,
    x => [[x, y], [x, z - y]].slice(0, r.temperatura.capas));
  if (r.dentellon) {
    const { dentellonX: x = p, dentellonAncho: w, diametroDentellon: db = 12 } = entrada;
    const e = r.dentellon, a = e.anclaje, l = e.longitudinal;
    const { radio, exterior, alto } = doblez(db);
    const y = -a.disponibleAbajo + db / 2;
    const curva = perfilGancho(db);
    // Cada rama recorre el doblez inferior desde el fondo hasta la vertical.
    function rama(signo) {
      const u = (x + w / 2) * 1000 + signo * (w * 500 - rz - db / 2);
      const puntos = curva.slice(0, -1).map(([i, j]) => [u + signo * (i - radio), y + j]);
      if (a.arriba === 'gancho') {
        const sentido = u + signo * alto >= rz && u + signo * alto <= B * 1000 - rz ? signo : -signo;
        for (const [i, j] of curva) puntos.push([u + sentido * j, a.disponibleArriba - exterior + i]);
      } else puntos.push([u, a.disponibleArriba]);
      return puntos.map(([i, j]) => [i / 1000, j / 1000]);
    }
    const perfil = a.cumple ? [...rama(-1).reverse(), ...rama(1)] : [];
    barras.push({ nombre: 'Dentellón', e, db, perfil, longitud: e.longitud / 1000, color: '#a52d59' });
    const centros = [], n = l.barras / 2;
    const margen = rz + db + dt / 2;
    const inferior = y + radio;
    if (a.cumple) for (let j = 0; j < n; j++) {
      const v = (inferior + j * (-dt / 2 - inferior) / (n - 1)) / 1000;
      centros.push([x + margen / 1000, v], [x + w - margen / 1000, v]);
    }
    barras.push({ nombre: 'Longitudinal del dentellón', e: l, db: dt, centros, longitud: 1, color: '#125781' });
  }
  return barras;
}

function despieceMuro(entrada, r) {
  const barras = acerosMuro(entrada, r);
  if (!r.pantalla.anclaje.sentido || (r.dentellon && !r.dentellon.anclaje.cumple) ||
      barras.some(b => !b.e.barras && !b.e.separacion)) return null;
  let total = 0;
  const filas = barras.map(({ nombre, e, db, centros, longitud }) => {
    const cantidad = centros?.length ?? 1000 / e.separacion;
    const peso = cantidad * longitud * areaBarra(db / 1000) * 7850;
    total += peso;
    const posicion = e === r.horizontal ? 'Horizontal' : e === r.temperatura ? 'Temperatura' : nombre;
    return [posicion, db, e.separacion ? e.separacion / 10 : '', cantidad.toFixed(2), numeroVisible(longitud), peso.toFixed(2)];
  });
  return { filas: [...filas, ['Total', '', '', '', '', total.toFixed(2)]], total };
}

function planillaMuro(entrada, r) {
  return despieceMuro(entrada, r)?.filas ?? null;
}

function acerosMuroCsv(filas) {
  return 'Posicion,Diametro_mm,Separacion_cm,Barras_por_m,Longitud_m,Peso_kg_m\n' +
    filas.map(f => f.join(',')).join('\n') + '\n';
}

module.exports = { acerosMuro, despieceMuro, planillaMuro, acerosMuroCsv };
