const { grupoPasos, desarrolloCanalHtml, normal, bordo } = require('./desarrolloHidraulico');
const { G } = require('../calc/canal');
const { DIAMETROS } = require('../calc/sifon');

function tubo(pasos, r, z) {
  const e = r.entrada;
  const sifon = r.yn != null;
  const { p, v } = normal(pasos, { ...e, z }, r.yn ?? r.y);
  p('Velocidad del canal', 'Vc = Q/A', r.vCanal ?? r.v1, 'm/s');
  Object.assign(v, r);
  const q = grupoPasos(pasos, 'Conducto lleno', v);
  if (sifon) q('Diámetro teórico', 'Dt = √(4·Q/(π·vSupuesta))', r.teorico, 'm');
  if (!sifon || e.D == null) {
    v.pulgadas = r.pulgadas ?? Math.round(r.D / 0.0254);
    const fuente = sifon ?
        'Serie más próxima a Dt · ' + DIAMETROS.map(d => Math.round(d / 0.0254)).join(', ') + ' pulgadas' :
        'Villón, tabla 9.1 · ' + e.transicion + ' · Q = ' + e.Q + ' m³/s';
    q('Diámetro comercial', 'D = pulgadas·0.0254', r.D, 'm', fuente);
  }
  q('Área del tubo', 'At = π·D²/4', r.area ?? r.A, 'm²');
  q('Velocidad del tubo', 'v = Q/At', r.v, 'm/s');
  q('Carga de velocidad', 'hv = v²/(2·g)', r.hv ?? r.v ** 2 / (2 * G), 'm');
  return v;
}

function desarrolloAlcantarilla(r) {
  const pasos = [];
  const v = tubo(pasos, r, r.entrada.zCanal);
  const automatico = r.coeficientes.some(c => c.dato === 'C de bordo libre');
  if (automatico) bordo(pasos, v.Q, r.y);
  const p = grupoPasos(pasos, 'Camino y tubo · cota A de entrada', v, 'Villón, cap. 9');
  if (automatico)
    p('Altura del canal', 'H = y + BL', r.H, 'm');
  else
    p('Bordo disponible', 'BL = H − y', r.BL, 'm');
  p('Nivel de entrada', 'NAEA = cotaA + y', r.NAEA, 'm');
  p('Solera de entrada', 'cotaB = NAEA − 1.5·hv − D', r.cotaB, 'm');
  p('Rasante', 'cotaF = cotaB + D + cobertura', r.cotaF, 'm');
  p('Corona', 'cotaE = cotaA + H', r.cotaE, 'm');
  p('Longitud necesaria', 'Lo = 2·zCamino·(cotaF − cotaE) + anchoCamino', r.LsinRedondear, 'm');
  p('Longitud comercial', 'L = ⌈Lo/longitudTubo⌉·longitudTubo', r.L, 'm', undefined,
    f => Math.ceil(f(v.Lo) / f(v.longitudTubo)) * f(v.longitudTubo));
  p('Caída', 'ΔZ = L·So', r.deltaZ, 'm');
  p('Solera de salida', 'cotaC = cotaB − ΔZ', r.cotaC, 'm');
  const q = grupoPasos(pasos, 'Pérdidas y transiciones', v, 'Villón, cap. 9');
  q('Pendiente de energía', 'SE = (v·nTubo/(D/4)^(2/3))²', r.SE, 'm/m');
  q('Fricción', 'hfE = L·SE', r.hfE, 'm');
  q('Pérdida supuesta', 'hT1 = 1.5·hv + hfE', r.hT1, 'm');
  q('Nivel de salida', 'NASA = NAEA − hT1', r.NASA, 'm');
  q('Canal de salida', 'cotaD = NASA − y', r.cotaD, 'm');
  q('Transición de entrada', 'L1 = máx(3·D; 1.524)', r.L1, 'm');
  q('Transición de salida', 'L2 = máx(4·D; 1.524)', r.L2, 'm');
  q('Hinds', 'Lh = (T − D)/(2·tan(π/8))', r.LHinds, 'm');
  // Diferencias locales equivalentes a A − B y D − C, sin restar cotas grandes redondeadas.
  if (r.taludTransicion.entrada != null)
    q('Talud de entrada', 'ze = L1/(D + 1.5·hv − y)', r.taludTransicion.entrada, 'H:1V');
  if (r.taludTransicion.salida != null)
    q('Talud de salida', 'zs = L2/(D + ΔZ − y − hfE)', r.taludTransicion.salida, 'H:1V');
  q('Pérdida real', 'hT2 = Q²·(0.0828·(1 + Ke)/D^4 + 10.2907·nTubo²·L/D^(16/3))', r.hT2, 'm', 'Villón 9.2');
  q('Límite de pérdidas', 'Hsup = 1000·hT1', 1000 * r.hT1, 'mm');
  q('Pérdidas a verificar', 'Hreal = 1000·hT2', 1000 * r.hT2, 'mm');
  q('Muro de entrada', 'He = D + cobertura', r.muros[0].altura, 'm');
  q('Muro de salida', 'Hs = He + ΔZ', r.muros[1].altura, 'm');
  return desarrolloCanalHtml(pasos, r.entrada);
}

function perfil(pasos, r, v) {
  const c = r.recubrimiento;
  const q = grupoPasos(pasos, 'Perfil del barril', v);
  q('Cota mínima', 'Zmin = (Z5 + Z2 − L·sin(δ))/2', c.cotaMinima, 'm');
  const limites = [];
  if (c.laderas != null) limites.push('cotaTerreno − 1 − D');
  if (c.cauce != null) limites.push('cotaCauce − 1.5 − D');
  if (limites.length) q('Cota máxima', 'Zmax = mín(' + limites.join('; ') + ')', c.cotaMaxima, 'm');
  if (v.fondoBarril == null) {
    q('Extremo inferior', 'Zo = mín(Z5; Z2)', Math.min(v.Z5, v.Z2), 'm');
    q('Margen', 'm = mín(D; (Zo − Zmin)/3)', Math.min(r.D, (v.Zo - v.Zmin) / 3), 'm');
    q('Fondo esquemático', limites.length ? 'Zb = máx(Zmin; mín(Zo − m; Zmax))' : 'Zb = máx(Zmin; Zo − m)', c.fondo, 'm');
  } else
    v.Zb = v.fondoBarril;
  if (c.laderas != null) q('Recubrimiento en laderas', 'Rl = cotaTerreno − Zb − D', c.laderas, 'm');
  if (c.cauce != null) q('Recubrimiento en cauce', 'Rc = cotaCauce − Zb − D', c.cauce, 'm');
  for (const [i, muro] of r.muros.entries()) {
    const a = grupoPasos(pasos, muro.nombre, v, 'USBR');
    if (i >= 2) a('Tirante mayor', i === 2 ? 'ym = máx(y6; y5)' : 'ym = máx(y1; y2)', muro.tirante, 'm');
    const y = ['y5', 'y2', 'ym', 'ym'][i];
    v.BL = bordo(pasos, v.Q, muro.tirante, muro.nombre, i > 0);
    a('Altura del muro', 'Hm = ' + y + ' + BL', muro.altura, 'm');
  }
}

function desarrolloSifon(r) {
  const pasos = [];
  const v = tubo(pasos, r, r.entrada.Z);
  const p = grupoPasos(pasos, 'Geometría y pérdidas del barril', v, 'Villón, cap. 8');
  p('Transición exterior', 'Le = (T − D)/(2·tan(π/8))', r.Le, 'm');
  p('Transición interior', 'Li = 1.5·D', r.Li, 'm');
  p('Inclinación', 'δ = atan(1/talud)', r.delta, 'rad');
  p('Abertura vertical', 'd = D/cos(δ)', r.d, 'm');
  p('Fricción', 'hf = L·(v·nBarril/(0.3969·D^(2/3)))²', r.hf, 'm');
  p('Codos', 'hcodos = quiebres·0.25·√(δ/(π/2))·hv', r.hcodos, 'm');
  p('Entrada al barril', 'he = Ke·hv', r.he, 'm');
  if (v.An != null) {
    p('Fracción libre', 'a = An/Ag', v.An / v.Ag);
    p('Rejilla', 'hrejilla = (1.45 − 0.45·a − a²)·(Q/An)²/(2·g)', r.hrejilla, 'm');
  }
  const balance =
        [null, 'Z1 + y1 + v1²/(2·g)', 'H1 + hts', 'H2 + hs', 'H3 + hf + hcodos', 'H4 + he', 'H5 + hte + hrejilla'];
  for (const { numero: i, v: vel, H, piezometrica, fondo, y } of r.secciones) {
    const q = grupoPasos(pasos, 'Energía · sección ' + i, v);
    if (i === 2 || i === 5) q('Velocidad rectangular', `v${i} = Q/(D·y${i})`, vel, 'm/s');
    if (i === 6) q('Velocidad del canal', 'v6 = Q/(y6·(b + Z·y6))', vel, 'm/s');
    if (i === 2) q('Transición de salida', 'hts = 0.20·(v2² − v1²)/(2·g)', r.hts, 'm');
    if (i === 3) q('Salida · Archer', 'hs = 0.0508·|v − v2|^1.919', r.hs, 'm');
    if (i === 6) q('Transición de entrada', 'hte = 0.10·(v5² − v6²)/(2·g)', r.hte, 'm');
    q('Energía total', `H${i} = ` + balance[i], H, 'm');
    if ([2, 5, 6].includes(i))
      q('Comprobar y' + i + ' por bisección frente a H' + i, `Hlibre = Z${i} + y${i} + v${i}²/(2·g)`,
        fondo + y + vel ** 2 / (2 * G), 'm');
    q('Cota piezométrica', `Hp = H${i} − ${i === 3 || i === 4 ? 'v' : 'v' + i}²/(2·g)`, piezometrica, 'm');
  }
  const q = grupoPasos(pasos, 'Balance y ahogamientos', v);
  q('Pérdida total', 'hT = hte + he + hf + hcodos + hs + hts + hrejilla + hvalvulas', r.hT, 'm');
  q('Desnivel disponible', 'ΔZ = Z6 − Z1', r.deltaZ, 'm');
  q('Fricción con margen', 'F = 1.25·hf', 1.25 * r.hf, 'm');
  q('Ahogamiento de entrada', 'ae = 100·(y5 − d)/d', r.ahogamientoEntrada, '%');
  q('Ahogamiento de salida', 'as = 100·(y2 − d)/d', r.ahogamientoSalida, '%');
  q('Remanso', 'Δy = y6 − y1', r.remanso, 'm');
  perfil(pasos, r, v);
  return desarrolloCanalHtml(pasos, r.entrada);
}

module.exports = {
  desarrolloAlcantarilla,
  desarrolloSifon
};
