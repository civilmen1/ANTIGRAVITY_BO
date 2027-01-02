const {grupoPasos, normal, geometriaPasos, bordo} = require('./desarrolloHidraulico');
const {desarrolloHtml} = require('./controlDocumento');
const {G} = require('../calc/canal');

function parshall(pasos, r, v) {
  const p = grupoPasos(pasos, 'Parshall · garganta y caudal libre', v);
  const w = p('Garganta', 'w = W/0.3048', Number((v.W / 0.3048).toFixed(2)), 'pie');
  if (w >= 1) {
    p('Coeficiente inglés', 'C = 4·w', 4 * w);
    p('Exponente', 'm = 1.522·w^0.026', r.m);
  } else {
    // Tabla de gargantas pequeñas, en pies. El motor solo devuelve K convertido a SI.
    v.C = ({0.25: 0.992, 0.5: 2.06, 0.75: 3.07})[w];
  }
  p(w < 1 ? (w === 0.25 ? 'Coeficientes adoptados' : 'USBR, tabla 8-6') + ' · W = ' + w +
            ' pie, C = ' + Number(v.C.toFixed(3)) + ', m = ' + r.m :
            'Conversión a SI',
    'K = C·0.0283168/0.3048^m', r.K);
  if (r.recomendada) {
    normal(pasos, r.canal, r.yn);
    bordo(pasos, r.Q, r.yn);
    Object.assign(v, r.canal, r.recomendada, r.cotas);
    p('Carga de diseño', 'Ha = (Q/K)^(1/m)', r.Ha, 'm');
    p('Carga aguas abajo', 'Hb = St·Ha', v.Hb, 'm');
    p('Realce', 'X = máx(0; yn − Hb)', v.X, 'm');
    p('Tirante aguas arriba', 'ya = X + Ha', v.y_arriba, 'm');
    p('Remanso', 'p = ya − yn', v.p, 'm');
    p('Bordo disponible', 'BL = H − ya', v.BL, 'm');
    p('Cota de cresta', 'E2 = E1 + X', v.E2, 'm');
    p('Nivel de agua', 'NA = E2 + Ha', v.nivelAgua, 'm');
  }
  p(r.recomendada ? 'Comprobación del caudal libre' : 'Caudal libre', 'Ql = K·Ha^m', r.Q, 'm³/s');
  if (v.Hb != null) {
    p('Sumergencia', 'S = Hb/Ha', r.sumergencia);
    p('Límite USBR · W = ' + w + ' pie', 'Hlim = limiteSumergencia·Ha', r.limiteSumergencia * r.Ha, 'm');
    p('Exceso sobre el límite libre', 'ΔH = máx(0; Hb − Hlim)', Math.max(0, v.Hb - v.Hlim), 'm');
  }
}

function lateral(pasos, r, v) {
  const p = grupoPasos(pasos, 'Vertedero lateral · De Marchi', v);
  p('Velocidad', 'V = Q1/(B·y1)', v.Q1 / (v.B * v.y1), 'm/s');
  p('Froude', 'F1 = V/√(g·y1)', r.F1);
  if (r.entrada.Cm == null) p('Subramanya y Awasthy', 'Cm = 0.611·√(1 − 3·F1²/(F1² + 2))', r.Cm);
  p('Carga cinética', 'd1 = V²/(2·g)', v.V ** 2 / (2 * G), 'm');
  p('Energía', 'E = y1 + d1', r.E, 'm');
  p('Carga final', 'd2 = E − y2', r.E - r.y2, 'm');
  for (const i of [1, 2]) {
    const d = v['d' + i], u = d / (r.E - v.P);
    p('Función de sección ' + i,
      'φ' + i + ' = (2·E − 3·P)/(E − P)·√(d' + i + '/(E − P − d' + i + ')) − 3·asin(√(d' + i + '/(E − P)))',
      (2 * r.E - 3 * v.P) / (r.E - v.P) * Math.sqrt(u / (1 - u)) - 3 * Math.asin(Math.sqrt(u)));
  }
  p('Comprobación de longitud', 'Lc = 3·B·(φ2 − φ1)/(2·Cm)', r.L, 'm');
  p('Caudal restante', 'Q2 = B·y2·√(2·g·d2)', r.Q2, 'm³/s');
  p('Vertido', 'Qv = Q1 − Q2', r.Q, 'm³/s');
}

function villon(pasos, r) {
  const e = r.entrada, sup = r.regimen === 'supercritico', f = r.perfil[0];
  normal(pasos, e, r.yn);
  const {p, v} = geometriaPasos(pasos, 'Primer paso desde ' + r.perfilDesde, {...e, ...f, k: r.k}, f.y);
  p('Froude de control', 'F = Q/A/√(g·A/T)', f.Q / v.A / Math.sqrt(G * v.A / v.T));
  const h = p('Carga sobre la cresta', 'h = y − a', f.y - e.a, 'm');
  if (h > 0 && r.m != null) {
    const u = (h / f.y) ** 2;
    if (r.coeficienteM === 'teorica')
      p('Teórico', 'm = 0.434 + 0.21·(h/y)²', 0.434 + 0.21 * u);
    else if (r.coeficienteM === 'bazin')
      p('Bazin', 'm = (0.405 + 0.003/h)·(1 + 0.55·(h/y)²)', (0.405 + 0.003 / h) * (1 + 0.55 * u));
    else
      v.m = r.coeficienteM;
    v.dx = sup ? Math.min(e.dL, r.L) : e.dL;
    p('Tabla 5.1 · talud ' + e.taludCresta + ', k = ' + r.k.toFixed(4), 'dQ = ' + (sup ? '−' : '') + 'k·m·h·√(2·g·h)·dx',
      (sup ? -1 : 1) * r.k * v.m * h * Math.sqrt(2 * G * h) * v.dx, 'm³/s');
    p('Variación de tirante', 'dy = Q·dQ/(Q²·T/A − g·A²)', f.Q * v.dQ / (f.Q ** 2 * v.T / v.A - G * v.A ** 2), 'm');
    p('Caudal siguiente', 'Qs = Q + dQ', v.Q + v.dQ, 'm³/s');
    p('Tirante siguiente', 'ys = y + dy', v.y + v.dy, 'm');
  }
  Object.assign(v, r);
  p('Balance del perfil', 'Qv = Q0 − Q1', r.Qv, 'm³/s');
  if (r.comparacionPhi) {
    const c = r.comparacionPhi;
    p('Carga inicial', 'h0 = y0 − a', r.y0 - e.a, 'm');
    p('Carga final', 'h1 = y1 − a', r.y1 - e.a, 'm');
    if (Number.isFinite(c.K0)) p('Relación de cargas', 'K0 = h0/h1', c.K0);
    p('Relación', 'u = h1/h0', v.h1 / v.h0);
    if (Math.abs(1 - v.u) >= 1e-8) p('Factor de lámina', 'φ = 0.4·(1 − u^2.5)/(1 − u)', c.phi0);
    v.φ = c.phi0;
    v.mm = c.m;
    p('Carga media', 'hm = (h0 + h1)/2', (v.h0 + v.h1) / 2, 'm');
    p('Tirante medio', 'ym = (y0 + y1)/2', (r.y0 + r.y1) / 2, 'm');
    if (r.coeficienteM === 'teorica') p('Coeficiente medio', 'mm = 0.434 + 0.21·(hm/ym)²', c.m);
    if (r.coeficienteM === 'bazin') p('Bazin a carga media', 'mm = (0.405 + 0.003/hm)·(1 + 0.55·(hm/ym)²)', c.m);
    p('Contraste · m a carga media', 'Qc = mm·√(2·g)·L·φ·h0^1.5', c.Qv, 'm³/s');
    p('Diferencia', 'dif = 100·(Qc/Qv − 1)', c.diferenciaPorcentual, '%');
  }
}

function desarrolloAforo(r, nombre) {
  const pasos = [], v = {...r.entrada, ...r, g: G};
  const p = grupoPasos(pasos, nombre, v);
  switch (r.tipo) {
    case 'orificio':
      p('Área', v.forma === 'circular' ? 'A = π·diametro²/4' : 'A = ancho·alto', r.A, 'm²');
      p('Descarga', 'Q = Cd·A·√(2·g·h)', r.Q, 'm³/s');
      break;
    case 'compuerta':
      p('Velocidad relativa', 'Cv = 0.960 + 0.0979·a/y1', r.Cv);
      p('Descarga', 'Cd = Cc·Cv/√(1 + Cc·a/y1)', r.Cd);
      p('Tirante contraído', 'y2 = Cc·a', r.y2, 'm');
      p('Caudal', 'Q = Cd·b·a·√(2·g·y1)', r.Q, 'm³/s');
      break;
    case 'francis':
      p('Longitud efectiva', 'Le = L − 0.1·N·h', r.Le, 'm');
      p('Caudal', 'Q = 1.84·Le·h^1.5', r.Q, 'm³/s');
      break;
    case 'thomson':
      p('Potencia de la carga', 'f = h^2.5', r.h ** 2.5, 'm²·⁵');
      p('Caudal', 'Q = 1.4·f', r.Q, 'm³/s');
      break;
    case 'parshall':
      parshall(pasos, r, v);
      break;
    case 'lateral':
      lateral(pasos, r, v);
      break;
    case 'lateralVillon':
      villon(pasos, r);
      break;
    case 'creager':
    case 'crestaAncha': {
      const creager = r.tipo === 'creager';
      v.H = r.He ?? r.H;
      if (v.P != null) {
        v.ancho = creager ? v.L : v.b;
        p('Velocidad de llegada', 'V = Q/(ancho·(P + h))', r.Q / (v.ancho * (v.P + r.h)), 'm/s');
        p('Comprobación de carga', 'Hc = h + V²/(2·g)', v.H, 'm');
      }
      p('Coeficiente de velocidad', 'Cv = (H/h)^1.5', r.Cv);
      if (creager) {
        if (v.P != null) p('USBR fig. 9-23 · C = ' + v.C, 'u = P/Hd', v.P / r.Hd);
        p('USBR fig. 9-24', 'w = H/Hd', v.H / r.Hd);
        p('Cresta efectiva', 'Le = L − 2·(N·Kp + Ka)·H', r.Le, 'm');
        p('Caudal', 'Q = C·Le·H^1.5', r.Q, 'm³/s');
        for (let i = 4; i < r.perfil.length; i += 4) {
          v.i = i;
          p('Perfil WES · abscisa', 'x = 1.6·Hd·i/16', r.perfil[i].x, 'm');
          p('Perfil WES · ordenada', 'y = x^1.85/(2·Hd^0.85)', r.perfil[i].y, 'm');
        }
      } else {
        p('Carga relativa', 'u = H/Lc', r.relacionHL);
        if (r.entrada.Cd == null) p('Bos', 'Cd = 0.93 + 0.10·u', r.Cd);
        if (v.h2 != null) p('Sumergencia', 's = h2/h', v.h2 / v.h);
        p('Caudal', 'Q = Cd·2/3·√(2·g/3)·b·H^1.5', r.Q, 'm³/s');
      }
    }
  }
  return desarrolloHtml(pasos, r.entrada) +
      (r.tipo === 'parshall' && v.Hb > r.limiteSumergencia * r.Ha ?
           '<p>Flujo sumergido. Q es el caudal libre. Para obtener el caudal corregido, reste la corrección USBR correspondiente a W, Ha y Hb/Ha. El cálculo no cuantifica esa corrección.</p>' :
           '');
}
module.exports = {desarrolloAforo};
