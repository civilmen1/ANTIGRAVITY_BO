const { num: numeroVisible } = require('./numero');
const {grupoPasos, geometriaPasos, critico, normal, desarrolloCanalHtml} = require('./desarrolloHidraulico');
const {G} = require('../calc/canal');

function perfilRapida(pasos, r, v) {
  const p = grupoPasos(pasos, 'Pendiente y perfil', v);
  p('Inclinación', 'θ = atan(S0)', r.theta, 'rad');
  p('Caída', 'Z = S0·longitud', r.caida, 'm');
  const [a, b] = r.perfil, fin = r.perfil.at(-1);
  for (const f of new Set([a, b, fin])) {
    const {p: g} = geometriaPasos(
        pasos, 'Perfil · x = ' + numeroVisible(f.x) + ' m, d = ' + numeroVisible(f.d) + ' m', {...v, z: v.z ?? 0}, f.d);
    g('Velocidad', 'V = Q/A', f.V, 'm/s');
    g('Froude', 'F = V/√(g·A/T)', f.F);
    g('Energía', 'E = y·cos(theta) + alfa·V²/(2·g)', f.E, 'm');
    g('Fricción', 'Sf = (n·V/R^(2/3))²', f.Sf, 'm/m');
    g('Aireación', 'B = 10·√(máx(0; 0.2·V²/(g·R) − 1))', f['B%'], '%');
    g('Tirante aireado', 'da = y·(1 + B/100)', f.da, 'm');
    g('Muro claro', 'Hm = y + 0.60 + 0.037·V·y^(1/3)', f.muro, 'm');
    g('Muro aireado', 'Ha = da + 0.60 + 0.037·V·da^(1/3)', f.muroAire, 'm');
    if (f === b) {
      Object.assign(v, {Ea: a.E, Sa: a.Sf, Sb: b.Sf, paso: b.x});
      p('Comprobación del primer tramo', 'Eb = Ea + (S0 − (Sa + Sb)/2)·paso', b.E, 'm');
    }
  }
  if (r.colchon) {
    const c = r.colchon;
    Object.assign(v, c, {d: fin.d, Ef: fin.E, Vf: fin.V});
    const g = grupoPasos(pasos, 'Colchón · intersección de curvas', v, 'Villón');
    g('Energía al pie', v.z ? 'EGL0 = cotaFinRapida + Ef' : 'EGL0 = cotaFinRapida + d + (q/d)²/(2·g)', c.EGL0, 'm');
    g('Energía del canal', 'EGLn = cotaCanalAbajo + En', c.EGLn, 'm');
    g('Curva I', 'ZI = EGL0 − y1 − (q/y1)²/(2·g)', c.elevColchon, 'm');
    g('Curva II', 'ZII = EGLn − y2 − (q/y2)²/(2·g)', c.elevColchon, 'm');
    g('Profundidad', 'h = cotaCanalAbajo − ZI', c.h, 'm');
    g('Trayectoria', 'a = g·(1 + S0²)/(4.5·Vf²)', G * (1 + v.S0 ** 2) / (4.5 * fin.V ** 2), '1/m');
    g('Desnivel', 'dz = máx(0; cotaFinRapida − ZI)', Math.max(0, v.cotaFinRapida - c.elevColchon), 'm');
    g('Alcance', 'Lt = 2·dz/(S0 + √(S0² + 4·a·dz))', c.longitudTrayectoria, 'm');
    g('Sieñchin', 'Ls = 5·(y2 − y1)', c.longitudSienchin, 'm');
  }
}

function pozaRapida(pasos, r, v) {
  const c = r.poza;
  const p = grupoPasos(pasos, 'Pie rectangular' + (c ? ' · ' + c.tipo : ''), v);
  p('Velocidad', 'V1 = Q/(b·y1)', r.V1, 'm/s');
  p('Froude', 'F1 = V1/√(g·y1)', r.F1);
  if (r.y2 != null) p('Bélanger', 'y2 = y1·(√(1 + 8·F1²) − 1)/2', r.y2, 'm');
  if (!c) return;
  v.k = c.relacionLongitud;
  const m = (nombre, formula, x) => p(nombre, formula, x, 'm');
  if (v.k != null)
    m((c.tipo === 'USBR III' ? 'EM-25, fig. 12' : 'French, fig. 9.32') + ' · F1 = ' + numeroVisible(r.F1), 'LB = k·y2', c.LB);
  if (c.tipo === 'SAF') {
    m('Longitud', 'LB = 4.5·y2/F1^0.76', c.LB);
    m('Tirante requerido',
      r.F1 <= 5.5    ? 'yr = (1.10 − F1²/120)·y2' :
          r.F1 <= 11 ? 'yr = 0.85·y2' :
                       'yr = (1 − F1²/800)·y2',
      c.tiranteRequerido);
    m('Ancho y separación de dientes', 'a = 0.75·y1', c.bloques.ancho);
    m('Posición de dentellones', 'x = LB/3', c.dentellones.posicion);
    m('Umbral', 'u = 0.07·y2', c.umbral.altura);
    m('Bordo', 'BL = y2/3', c.bordo);
  } else if (c.tipo === 'USBR II') {
    m('Tirante requerido', 'yr = 1.05·y2', c.tiranteRequerido);
    m('Retiro de bloques', 'x = 0.5·y1', c.bloques.retiroPared);
    m('Umbral', 'u = 0.2·y2', c.umbral.altura);
    m('Ancho y separación de dientes', 'a = 0.15·y2', c.umbral.ancho);
  } else if (c.tipo === 'USBR III') {
    const a = c.amortiguadores;
    m('Bloques · lado y separación', 'l = máx(y1; 0.20)', c.bloques.ancho);
    p('Bloques de entrada', 'N = ⌊b/(2·l)⌋', c.bloques.cantidad, '', undefined,
      f => Math.floor(f(v.b) / (2 * f(c.bloques.ancho))));
    m('Amortiguadores', 'h3 = y1·(1.30 + 0.164·(F1 − 4))', a.altura);
    m('Ancho y separación', 'a = 0.75·h3', a.ancho);
    p('Cantidad de amortiguadores', 'Na = ⌊b/(2·a)⌋', a.cantidad, '', undefined, f => Math.floor(f(v.b) / (2 * f(a.ancho))));
    m('Posición', 'x = 0.8·y2', a.posicion);
    m('Corona', 't = 0.2·h3', a.corona);
    m('Umbral', 'h4 = y1·(1.25 + 0.056·(F1 − 4))', c.umbral.altura);
  } else {
    m('Longitud', 'LB = 6.9·(y2 − y1)', c.LB);
    m('Tirante requerido', 'yr = 1.10·y2', c.tiranteRequerido);
    m('Altura de bloques', 'h = 2·y1', c.bloques.altura);
    m('Ancho de bloques', 'a = mín(y1; b/(3 + 2·2.5))', c.bloques.ancho);
    m('Separación', 's = 2.5·a', c.bloques.separacion);
  }
  v.yr = c.tiranteRequerido;
  v.dn = r.entrada.dn ?? r.canalNormal?.yn;
  if (r.deltaZ != null) m('Profundización', 'ΔZ = máx(0; yr − dn)', r.deltaZ);
}

function desarrolloRapida(r) {
  const pasos = [], v = {...r.entrada, ...r, ...r.canalNormal, g: G};
  const p = grupoPasos(pasos, 'Sección de control', v);
  p('Caudal unitario', 'q = Q/b', r.q, 'm²/s');
  if (v.z)
    critico(pasos, v, r.yc);
  else
    p('Tirante crítico', 'yc = (q²/g)^(1/3)', r.yc, 'm');
  if (r.canalNormal) {
    const canal = normal(pasos, {...v.canal, Q: v.Q}, v.yn);
    canal.p('Velocidad normal', 'vn = Q/A', v.vn, 'm/s');
    canal.p('Energía normal', 'En = y + vn²/(2·g)', v.En, 'm');
    if (r.anchos?.bEmin != null) p('Ancho por energía mínima', 'be = √(27·Q²/(8·En³·g))', r.anchos.bEmin, 'm');
    if (r.transiciones)
      p('Transiciones de entrada y salida', 'L = (Tn − b)/(2·tan(22.5·π/180))', r.transiciones.entrada.L, 'm');
  }
  if (r.anchos) {
    p('Ancho de Dadenkov', 'bd = 0.765·Q^0.4', r.anchos.bDadenkov, 'm');
    p('Ancho empírico', 'bp = 18.78·√Q/(10.11 + Q)', r.anchos.bEmpirica, 'm');
  }
  if (r.tipo === 'rapida') {
    perfilRapida(pasos, r, v);
    pozaRapida(pasos, r, v);
  } else if (r.tipo === 'caida') {
    const c = grupoPasos(pasos, 'Caída vertical', v, 'Rand');
    c('Número de caída', 'D = (yc/dz)³', r.D);
    c('Tirante inicial', 'y1 = 0.54·dz·D^0.425', r.y1, 'm');
    c('Tirante final', 'y2 = 1.66·dz·D^0.27', r.y2, 'm');
    c('Longitud de caída', 'Ld = 4.30·dz·D^0.27', r.Ld, 'm');
    c('Tirante de la poza', 'yp = dz·D^0.22', r.yp, 'm');
    c('Resalto', r.criterioResalto === 'rocha' ? 'Lj = 6.9·(y2 − y1)' : 'Lj = 5·(y2 − y1)', r.Lj, 'm', r.criterioResalto);
    c('Longitud total', 'Lt = Ld + Lj', r.Lt, 'm');
    c('Escalón final', 'e = y2/6', r.escalonFinal, 'm');
    if (r.obstaculos)
      for (const [k, f] of Object.entries({
             Lmin: 'Ld + 2.55·yc',
             Lob: 'Ld + 0.8·yc',
             y2min: '2.15·yc',
             altura: '0.8·yc',
             ancho: '0.4·yc',
             espaciamiento: '0.4·yc',
             umbralFinal: '0.4·yc'
           })) {
        c('Obstáculos · ' + k, k + ' = ' + f, r.obstaculos[k], 'm', 'USBR · Villón p. 72');
      }
  } else {
    const c = grupoPasos(pasos, 'Escalonada', v, 'Chanson');
    c('Inclinación', 'θ = atan(h/l)', r.theta, 'rad');
    c('Rugosidad', 'ks = h·cos(θ)', r.ks, 'm');
    c('Inicio del régimen rasante', 'dc = h·(1.057 − 0.465·h/l)', r.dc_onset, 'm');
    c('Froude rugoso', 'Fr = q/√(g·sin(θ)·ks³)', r.Fstar);
    c('Inicio de aireación', 'LI = 9.719·sin(θ)^0.0796·Fr^0.713·ks', r.LI, 'm');
    c('Tirante inicial', 'di = 0.4034·sin(θ)^(−0.04)·Fr^0.592·ks', r.di, 'm');
    if (r.longitudInclinada != null) c('Longitud inclinada', 'L = alturaTotal/sin(θ)', r.longitudInclinada, 'm');
    c('Tirante claro', 'd = (fe·q²/(8·g·sin(θ)))^(1/3)', r.do, 'm');
    c('Tirante aireado', 'y90 = d/(1 − ce)', r.y90, 'm');
    c('Velocidad', 'V = q/d', r.V, 'm/s');
    c('Muro', 'Hm = factorMuro·y90', r.muro, 'm');
    c('Energía residual', 'Hres = d·cos(θ) + V²/(2·g)', r.Hres, 'm');
  }
  return desarrolloCanalHtml(pasos, r.entrada);
}
module.exports = {desarrolloRapida};
