const { num: numeroVisible } = require('./numero');
const { grupoPasos, desarrolloCanalHtml, geometriaPasos, normal, energia, bordo } = require('./desarrolloHidraulico');
const { G } = require('../calc/canal');

function desarrolloTransicion(r) {
  const pasos = [];
  const e = r.entrada;
  const canal = { ...e, b: e.bc, z: e.Zc };
  const { v: c } = e.yc == null ? normal(pasos, canal, r.yc, 'Canal trapezoidal') :
                                  geometriaPasos(pasos, 'Canal trapezoidal · tirante dado', canal, r.yc, 'AT');
  const { LsinRedondear, L, N, nb } = r.alabeada;
  const v = { ...e, ...r, Ac: c.A, g: G, N };
  const p = grupoPasos(pasos, 'Longitudes · Tc = T del canal, Tf = bf', v, 'Villón, cap. 1');
  p('Recta práctica', 'Lp = |Tc − Tf|/(2·tan(22.5·π/180))', r.recta.L, 'm');
  p('Recta de Hinds', 'Lh = |Tc − Tf|/(2·tan(12.5·π/180))', r.recta.LHinds, 'm');
  p('Alabeada', 'Lo = 4.7·(bc − bf)/2 + 1.65·Zc·yc', LsinRedondear, 'm');
  p('Longitud adoptada', 'L = ⌊Lo⌋ + 1', L, 'm', undefined, f => Math.floor(f(LsinRedondear)) + 1);
  if (L <= 5) p('Número de tramos', 'N = 2·L', N);
  p('Exponente', 'nb = 0.8 − 0.26·√(Zc)', nb);
  const expansion = r.tipo === 'expansion';
  const q = grupoPasos(pasos, 'Extremo rectangular · Tf = bf', v);
  q('Coeficiente de energía', 'C1 = (1 ' + (expansion ? '−' : '+') + ' K)·Q²/(2·g)',
    (1 + (expansion ? -r.K : r.K)) * r.Q ** 2 / (2 * G), 'm⁵');
  q('Energía objetivo', 'Cf = yc + C1/Ac² − dh', r.yc + v.C1 / v.Ac ** 2 - e.dh, 'm');
  q('Área rectangular', 'Af = bf·yf', e.bf * r.yf, 'm²');
  q('Comprobación de yf · comparar con Cf', 'Ef = yf + C1/Af²', r.yf + v.C1 / v.Af ** 2, 'm');
  const [anterior, s] = r.secciones;
  const BLf = bordo(pasos, r.Q, r.yf, 'Bordo rectangular');
  const BLc =
      e.canalTierra && r.yc <= 1.5 ? r.secciones.find(f => f.i === N).BL : bordo(pasos, r.Q, r.yc, 'Bordo trapezoidal', true);
  Object.assign(v, { i: s.i, ya: anterior.y, Aa: anterior.A, ha: anterior.dh_i, BLf, BLc });
  const grupo = 'Sección ' + s.i + ' · desde la sección ' + anterior.i;
  const a = grupoPasos(pasos, grupo, v);
  a('Fracción de longitud', 't = i/N', s.i / N);
  a('Solera', 'b = bf + (bc − bf)·t·(1 − (1 − t)^nb)', s.b, 'm');
  a('Talud', 'z = Zc·(1 − √(1 − t))', s.Z);
  a('Desnivel', 'Δh = dh·t', s.dh_i, 'm');
  a('Energía desde la anterior', 'Ci = ya + C1/Aa² + Δh − ha', anterior.y + v.C1 / v.Aa ** 2 + s.dh_i - anterior.dh_i, 'm');
  const estado = geometriaPasos(pasos, grupo, v, s.y, 'AT');
  energia(estado, { V: s.V, E: s.E });
  estado.p('Comprobación de y · comparar con Ci', 'Ei = y + C1/A²', s.y + v.C1 / s.A ** 2, 'm');
  const fuente = e.canalTierra && r.yc <= 1.5 ? 'Villón p. 23 · tierra, yc = ' + numeroVisible(r.yc) + ' m' : 'USBR';
  estado.p('Bordo interpolado', 'BL = BLf + t·(BLc − BLf)', s.BL, 'm', fuente);
  estado.p('Altura del muro', 'H = y + BL', s.altura, 'm');
  for (const f of r.secciones) {
    grupoPasos(pasos, 'Régimen por sección', { ...f, g: G })('Sección ' + f.i, 'Fr = V/√(g·A/T)', f.Fr);
  }
  return desarrolloCanalHtml(pasos, r.entrada);
}

module.exports = { desarrolloTransicion };
