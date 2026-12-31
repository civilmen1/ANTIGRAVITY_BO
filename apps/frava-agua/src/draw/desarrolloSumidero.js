const { desarrolloCanalHtml, grupoPasos } = require('../../../frava-canal/src/draw/desarrolloHidraulico');
const { nombreDato } = require('./documentoAgua');
const { bisecar } = require('../calc/colector');
const { G } = require('../../../frava-canal/src/calc/canal');

// Recuperar el tirante intermedio que Hsiung–Li no devuelve para comprobar la energía.
function ventanaPendiente(p, v) {
  const { y, depresion, rebaje, z, Qo, g } = v;
  p('Energía disponible', 'E = y + depresion + v²/(2·g)', y + depresion + v.v ** 2 / (2 * g), 'm');
  p('Quiebre', 'b = rebaje/z + depresion', rebaje / z + depresion, 'm');
  const ancho = h => h <= v.b ? h * rebaje / v.b : rebaje + (h - v.b) * z;
  const area = h => h <= v.b ? ancho(h) * h / 2 : (rebaje * v.b + (rebaje + ancho(h)) * (h - v.b)) / 2;
  const energia = h => h + (Qo / area(h)) ** 2 / (2 * g);
  const hc = bisecar(h => g * area(h) ** 3 / ancho(h), Qo ** 2, 0, v.E);
  const h = v.h = v.v ** 2 > g * y / 2 ? bisecar(x => -energia(x), -v.E, 0, hc) : bisecar(energia, v.E, hc, v.E);
  p('Ancho en el rebaje', h <= v.b ? 'B = h·rebaje/b' : 'B = rebaje + (h − b)·z', ancho(h), 'm');
  p('Sección deprimida', h <= v.b ? 'A = B·h/2' : 'A = (rebaje·b + (rebaje + B)·(h − b))/2', area(h), 'm²');
  p('Comprobación del tirante', 'Eh = h + (Qo/A)²/(2·g)', v.E, 'm');
  p('Pendiente efectiva', 'tg = rebaje/(rebaje·z + depresion)', rebaje / (rebaje * z + depresion));
  p('Froude al cuadrado', 'F2 = máx(0; 2·(E/h − 1))', Math.max(0, 2 * (v.E / h - 1)));
  p('Exponente', 'M = Bv·F2/(depresion·tg)', v.ventana * v.F2 / (depresion * v.tg));
  v.K = z <= 12 ? 0.23 : 0.20;
  if (z > 12 && z < 24) p('Interpolación', 'K = 0.23 + (0.20 − 0.23)·(z − 12)/12', 0.23 - 0.03 * (z - 12) / 12);
  p('Ventana · Hsiung–Li', 'Qv = Bv·(K + 0.45/1.12^M)·√(g·h³)', v.Qventana, 'm³/s');
}

function desarrolloSumidero(r) {
  const pasos = [], d = r.entrada, v = { ...d, ...r, g: G, Qv: r.Qventana, Qr: r.Qreja, Fs: r.seguridad, Bv: d.ventana, hv: d.alturaVentana, Lg: d.longitudReja, Bg: d.anchoReja,
    Al: d.areaLibre, Bt: d.anchoTributario, Dt: r.distanciaTabla, Dv: r.distanciaCalle };
  const p = grupoPasos(pasos, 'Cuneta · Izzard', v);
  if (d.z == null) p('Talud', 'z = 1/transversal', r.z);
  p('Caudal', 'Qo = 0.375·√(I)·z/n·y^(8/3)', r.Qo, 'm³/s');
  p('Caudal admisible', 'Qa = F·Qo', r.Qadm, 'm³/s');
  p('Ancho inundado', 'T = z·y', r.T, 'm');
  p('Velocidad', 'v = Qo/(T·y/2)', r.v, 'm/s');
  const q = grupoPasos(pasos, nombreDato(r.tipo) + (d.puntoBajo ? ' · punto bajo' : ' · pendiente'), v);
  if (r.regimenVentana) {
    if (!d.puntoBajo) ventanaPendiente(q, v);
    else {
      q('Carga', 'h = y + depresion', d.y + d.depresion, 'm');
      q('Ventana · ' + r.regimenVentana, r.regimenVentana === 'Orificio' ?
        'Qv = Bv·3.101·hv·√(h − hv/2)' : 'Qv = Bv·1.703·h^1.5', r.Qventana, 'm³/s');
    }
  }
  if (r.regimenReja && d.puntoBajo) {
    const vert = '1.655·2·(Lg + Bg)·y^1.5', orif = '2.91·Al·√(y)';
    q('Reja · ' + r.regimenReja, 'Qr = ' + (d.y <= 0.12 ? vert : d.y >= 0.42 ? orif : 'mín(' + vert + '; ' + orif + ')'), r.Qreja, 'm³/s');
  } else if (r.regimenReja) {
    v.factor = d.transversalBarras ? 2 : 1;
    q('Reja · tirante para Qr', 'yr = (Qr/(0.375·√(I)·z/n))^(3/8)', (r.Qreja / (0.375 * Math.sqrt(d.I) * r.z / d.n)) ** (3/8), 'm');
    q('Velocidad incidente', 'vr = Qr/(z·yr²/2)', r.Qreja / (r.z * v.yr ** 2 / 2), 'm/s');
    q('Aproximación', 'La = 4·vr·√(yr/g)·factor', 4 * v.vr * Math.sqrt(v.yr / G) * v.factor, 'm');
    q('Entrada lateral', 'Ll = 0.326·(z/n·√(I))^0.75·√(√(Qr)·máx(0; yr − Bg/z))',
      0.326 * (r.z / d.n * Math.sqrt(d.I)) ** 0.75 * Math.sqrt(Math.sqrt(r.Qreja) * Math.max(0, v.yr - d.anchoReja / r.z)), 'm');
    q('Reja · comprobar longitud ≤ ' + d.longitudReja + ' m', 'Lr = máx(La; Ll)', Math.max(v.La, v.Ll), 'm');
  }
  const teorica = r.tipo !== 'combinado' ? '(Qv + Qr)' : d.puntoBajo ? '0.67·Qr' : '0.67·(Qv + Qr)';
  q('Captación · FS de Tabla 4', 'Qc = ' + teorica + '/Fs', r.captacion, 'm³/s');
  q('Aporte lineal', 'q = C·i·Bt/3600', r.qMetro * 1000, 'L/(s·m)');
  q('Por cuneta', 'Dc = Qa·1000/q', r.distanciaCuneta, 'm');
  q('Por captación', 'Ds = Qc·1000/q', r.distanciaCaptacion, 'm');
  q('Adoptada · Tabla 3 para I = ' + d.I, 'D = mín(Dc; Ds; Dt' +
    (Number.isFinite(r.distanciaCalle) ? '; Dv' : '') + ')', r.espaciamiento, 'm');
  return desarrolloCanalHtml(pasos, r.entrada);
}

module.exports = { desarrolloSumidero };
