const {grupoPasos, normal} = require('./desarrolloHidraulico');
const {desarrolloHtml} = require('./controlDocumento');
const {G} = require('../calc/canal');

// Nodos de la tabla 5.3 para documentar el intervalo usado por el motor.
const KOMOV = [
  [0.40, 0.990], [0.45, 0.986], [0.50, 0.980], [0.55, 0.970], [0.60, 0.960], [0.62, 0.955], [0.63, 0.950], [0.65, 0.940],
  [0.66, 0.930], [0.68, 0.921], [0.70, 0.906], [0.72, 0.889], [0.74, 0.869], [0.75, 0.858], [0.76, 0.846], [0.78, 0.820],
  [0.80, 0.790], [0.82, 0.756], [0.84, 0.719], [0.85, 0.699], [0.86, 0.672], [0.88, 0.629], [0.90, 0.575], [0.92, 0.515],
  [0.94, 0.449], [0.95, 0.412], [0.96, 0.369], [0.97, 0.318], [0.98, 0.254], [0.99, 0.138], [1.00, 0.000],
];

function ventana(pasos, r, v) {
  const p = grupoPasos(pasos, 'Ventana y reja', v, 'Krochin');
  p('Sumergencia', 'hsH = (H − Z)/H', r.hsH);
  const i = KOMOV.findIndex(([x]) => x >= r.hsH);
  if (i > 0) {
    const [[x0, s0], [x1, s1]] = KOMOV.slice(i - 1, i + 1);
    Object.assign(v, {x0, s0, x1, s1});
    p('Interpolación · Komov 5.3', 's = s0 + (s1 − s0)·(hsH − x0)/(x1 − x0)', r.s);
  }
  p(i ? 'Ancho libre' : 'Ancho libre · Komov 5.3, hs/H ≤ 0.40, s = ' + r.s, 'b = Q/(K·s·M·H^1.5)', r.b, 'm');
  p('Espacios', 'n = ⌈b/separacion⌉', r.n, '', undefined, f => Math.ceil(f(r.b) / f(v.separacion)));
  p('Barrotes', 'N = n − 1', r.barrotes);
  p('Ancho total', 'B = b + N·barrote', r.B, 'm');
  if (r.alfa != null) p('Ángulo', 'α = acos(Vr/Vc)·180/π', r.alfa, '°');
  if (r.transicion) {
    p('Transición', 'Lt = |B − anchoCanal|/(2·tan(12.5·π/180))', r.transicion.L, 'm');
    p('Radio', 'R = Lt/(2·sin(25·π/180))', r.transicion.radio, 'm');
  }
  if (!r.azud) return;
  const a = {...r.entrada.azud, ...r.azud, g: G};
  const az = grupoPasos(pasos, 'Azud · crecida', a);
  az('Carga de energía', 'H0 = (Q/(2.2·L))^(2/3)', a.H0, 'm');
  az('Comprobación de la carga estática', 'hc = H0 − (Q/(L·(P + h)))²/(2·g)', a.h, 'm');
  if (!a.colchon) return;
  az('Caudal unitario', 'q = Q/L', a.Q / a.L, 'm²/s');
  for (const [nombre, f] of Object.entries(a.colchon)) {
    const c = grupoPasos(pasos, 'Colchón · ' + nombre + ' pasada', a, 'Krochin 5.16');
    c('Energía disponible', nombre === 'primera' ? 'T0 = P + H0' : 'T0 = Ta + Ya', f.T0, 'm');
    Object.assign(a, {d1: f.d1, Ta: f.T0, Ya: f.Y});
    c('Comprobación de d1', 'dc = q/(0.95·√(2·g·(T0 − d1)))', f.d1, 'm');
    c('Conjugado', 'd2 = d1·(√(1 + 8·q²/(g·d1³)) − 1)/2', f.d2, 'm');
    c('Profundización', 'Y = 1.15·d2 − dn', f.Y, 'm');
    c('Longitud', 'Lj = 6.9·(d2 − d1)', f.longitud, 'm', 'Rocha 7-95');
  }
}

function tirolesa(pasos, r, v) {
  const p = grupoPasos(pasos, 'Rejilla tirolesa', v, 'Krochin');
  p('Fracción libre', 'ε = a/(a + t)', v.a / (v.a + v.t));
  p('Inclinación', 'x = alfa·π/180', v.alfa * Math.PI / 180, 'rad');
  p('Captación', 'c = 0.6·ε·cos(x)^1.5', r.c);
  p('Reducción', 'k = 0.88·cos(x)', r.k);
  p('Tirante crítico', 'hcr = ((Qdis/b)²/g)^(1/3)', r.hcr, 'm');
  p('Carga', 'h = k·hcr', r.h, 'm');
  p('Longitud necesaria', 'Ln = Qdis/(2/3·c·mu·b·√(2·g·h))', r.Lnec, 'm');
  p('Longitud de diseño', 'Ld = Ln/(1 − obstruccion)', r.Ldiseno, 'm');
  p('Crecida', 'H = (Qmax/(1.7·Brio))^(2/3)', r.Hcrecida, 'm');
  p('Crítico en crecida', 'hc = 2·H/3', r.hcrCrecida, 'm');
  p('Carga en crecida', 'hm = k·hc', r.hCrecida, 'm');
  p('Capacidad', 'Qcap = 2/3·c·mu·b·L·√(2·g·hm)', r.Qcap, 'm³/s');
  p('Interpolación', 'CD = 0.497 + (0.435 − 0.497)·mín(tan(x)/0.2; 1)', r.CD, '', 'French y Chow');
  p('Energía', 'E = 1.5·hcr', 1.5 * r.hcr, 'm');
  p('Longitud de contraste', 'Lf = E/(ε·CD)·(hcr/E)·√(1 − hcr/E)', r.L_FC, 'm', 'French 6.4.28');
  for (const [i, f] of r.galeria.entries()) {
    if (!i) continue;
    v.i = i;
    const g = grupoPasos(pasos, 'Galería · estación ' + i, v);
    g('Abscisa', 'X = b·i/5', f.x, 'm');
    g('Caudal', 'Q = Qdis·i/5', f.Q, 'm³/s');
    g('Velocidad', 'V = V0 + (V1 − V0)·i/5', f.V, 'm/s');
    g('Tirante', 'd = Q/(V·anchoGaleria)', f.d, 'm');
    g('Radio', 'R = anchoGaleria·d/(anchoGaleria + 2·d)', f.R, 'm');
    g('Pendiente', 'S = (V·n/R^(2/3))²', f.S, 'm/m');
    if (i === 5) g('Froude de salida', 'Fr = V1/√(g·d)', r.Fr);
  }
}

function galeria(pasos, r, v) {
  const p = grupoPasos(pasos, r.metodo.nombre, v, r.metodo.fuente);
  if (r.weber) p('Weber', 'R = 3·√(K·tEquilibrio·s/porosidad)', r.R, 'm');
  const formulas = {
    dosCaras: 'K·(H − h)·(H + h)/R',
    unaCara: 'K·(H − h)·(H + h)/(2·R)',
    ribera: 'K·(H − h)·(H + h)/(2·D)',
    maximo: 'H·K·i',
    superior: 'π·K·s/ln(R/r)',
    superiorRibera: 'π·K·s/ln(D/r)',
    hooghoudt: 'qp·Dd',
    lecho: '2·π·K·(z + a)/(4·ln(1.1·f))',
    moodyRibbens: '2·K·pd/(√A·exp(−B) − 2/π·ln(exp(C) − exp(−C)))',
  };
  if (r.caso === 'superior') p('Comprobación del radio', 'Rc = √(q·s/(π·K))/i', r.R, 'm');
  if (r.caso === 'hooghoudt') {
    p('Profundidad', 'Hd = mín(H − s; Dd/3.18)', r.Hd, 'm');
    p('Factor de profundidad', 'Fh = (Dd − Hd·√2)²/(8·Hd·Dd)', r.Fh);
    p('Factor de radio', 'Fr = ln(Hd/(√2·r))/π', r.Fr);
    p('Profundidad equivalente', 'd = Dd/(8·(Fh + Fr))', r.d, 'm');
    p('Aporte superficial', 'qp = (8·K·d·s + 4·K·s²)/Dd²', r.qPrima, 'm/s');
  }
  if (r.caso === 'lecho') {
    if (r.bSobreZ != null) p('Espesor relativo', 'bz = b/z', r.bSobreZ);
    const limitado = r.bSobreZ != null && r.bSobreZ < 10;
    p('Factor geométrico', limitado ? 'f = z·(z + b)/(r·b)' : 'f = z/r',
      limitado ? v.z * (v.z + v.b) / (v.r * v.b) : v.z / v.r);
    p('Caudal teórico', 'qt = 2·π·K·(z + a)/ln(2·f)', r.qTeorico, 'm²/s');
  }
  if (r.caso === 'moodyRibbens') {
    p('Factor temporal', 'A = 4·K·t/(π·H·porosidad)', 4 * v.K * v.t / (Math.PI * v.H * v.porosidad));
    p('Exponente', 'B = r²·porosidad/(4·K·H·t)', v.r ** 2 * v.porosidad / (4 * v.K * v.H * v.t));
    p('Argumento hiperbólico', 'C = π·r/(2·H)', Math.PI * v.r / (2 * v.H));
  }
  p('Aporte unitario', 'q = ' + formulas[r.caso], r.q, 'm²/s');
  if (r.Lnecesaria != null) p('Longitud necesaria', 'Ln = Qdis/q', r.Lnecesaria, 'm');
  p('Caudal total', 'Q = q·Ldis', r.Q, 'm³/s');
  if (!r.conducto) return;
  const c = r.conducto, o = r.orificios;
  const {p: t} = normal(pasos, {...c, seccion: 'circular'}, c.y, 'Dren comercial');
  t('Velocidad', 'V = Q/A', c.V, 'm/s');
  t('Llenado', 'rel = y/D', c.ySobreD);
  const z = {...v, ...c, ...o, ...r.zanja, esp: r.forro.espesorTotalMin, fuste: r.camaras.fuste};
  const g = grupoPasos(pasos, 'Aberturas y zanja', z);
  g('Ancho mínimo de geomembrana', 'Bg = 2·anchoZanja', r.zanja.anchoGeomembranaMin, 'm');
  g('Área por metro', 'A = Qu/(Ve·Cc)', o.A, 'm²/m');
  g('Área abierta', 'porc = 100·A/(π·D)', o.porcentaje, '%');
  g('Perforaciones', 'N = ⌈4·A/(π·diametroAgujero²)⌉', o.nPorMetro, '1/m');
  g('Ranuras', 'Nr = ⌈A/(anchoRanura·largoRanura)⌉', o.nRanurasPorMetro, '1/m');
  g('Grava para agujeros', 'Dg = 2·diametroAgujero', o.D85gravaMin, 'm');
  g('Grava para ranuras', 'Dr = 2·anchoRanura', o.D85gravaMinRanuras, 'm');
  if (r.forro.D15exteriorMax != null) g('Filtro exterior', 'Df = 5·D85acuifero', r.forro.D15exteriorMax, 'mm');
  if (r.zanja.fondoFinal != null) {
    g('Clave inicial', 'clave = NEestiaje + 0.30', r.zanja.claveInicio, 'm');
    g('Fondo del dren', 'fd = clave + D', r.zanja.fondoDrenInicio, 'm');
    g('Fondo inicial', 'fi = fd + esp', r.zanja.fondoInicio, 'm');
    g('Fondo final', 'ff = fi + S·Ldis', r.zanja.fondoFinal, 'm');
    const camara = r.camaras.inspeccion[0];
    if (camara) {
      z.x = camara.progresiva;
      g('Primera cámara', 'hc = fi + S·x + 0.60 − esp', camara.profundidad, 'm');
      g('Muro de cámara', 'Hc = hc + fuste', r.muros[0].altura, 'm');
    }
    g('Pozo', 'hp = ff − esp + 0.60', r.pozo.profundidad, 'm');
    g('Muro del pozo', 'Hp = hp + fuste', r.muros.at(-1).altura, 'm');
  }
}

function desarrolloToma(r) {
  const pasos = [];
  ({lateral: ventana, tirolesa, galeria})[r.tipo](pasos, r, {...r.entrada, ...r, g: G});
  return desarrolloHtml(pasos, r.entrada);
}
module.exports = {desarrolloToma};
