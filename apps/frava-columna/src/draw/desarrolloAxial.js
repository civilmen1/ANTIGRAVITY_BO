const { desarrollo, grupoPasos } = require('../../../frava-muro/src/draw/desarrolloArmado');
const { seccionArmada, E } = require('../calc/seccionArmada');
const { grupos } = require('../calc/madera');

const inercia = '10⁶ mm⁴';

function propiedades(filas, d, r, v) {
  const p = grupoPasos(filas, 'Perfil y sección armada', v);
  const geo = 'Geometría', ejes = 'Ejes paralelos';
  const { b, h, t, a, tf, tw } = v;
  const canal = d.forma === 'dos-canales', interior = d.orientacion !== 'alas-afuera';
  let paredes;
  if (d.forma === 'cuatro-angulares') {
    v.S = p('Rama completa', geo, 'S = a·t', a * t, 'mm²');
    v.U = p('Rama restante', geo, 'U = (a − t)·t', (a - t) * t, 'mm²');
    v.Ap = p('Área del angular', geo, 'Ap = S + U', r.area / 4, 'mm²');
    v.c = p('Centroide desde el dorso', geo, 'c = (S·a + U·t)/(2·Ap)', (v.S * a + v.U * t) / (2 * v.Ap), 'mm');
    const { S, U, c } = v;
    v.I = p('Inercia del angular', ejes, 'I = ((S·a² + U·t²)/12 + S·(a/2 − c)² + U·(t/2 − c)²)/10^6',
      ((S * a ** 2 + U * t ** 2) / 12 + S * (a / 2 - c) ** 2 + U * (t / 2 - c) ** 2) / 1e6, inercia);
    v.Ixy = p('Producto de inercia', geo, 'Ixy = (t/2 − c)·(S·(a/2 − c) + U·((a + t)/2 − c))/10^6',
      (t / 2 - c) * (S * (a / 2 - c) + U * ((a + t) / 2 - c)) / 1e6, inercia);
    p('Radio mínimo', geo, 'ri = √((I − |Ixy|)·10^6/Ap)', v.ri, 'mm');
    p('Área armada', geo, 'A = 4·Ap', r.area, 'mm²');
    p('Inercia X', ejes, 'Ix = 4·I + A·(h/2 − c)²/10^6', v.Ix, inercia);
    p('Inercia Y', ejes, 'Iy = 4·I + A·(b/2 − c)²/10^6', v.Iy, inercia);
    paredes = { ala: ['a/t', '0.45'] };
  } else if (canal) {
    p('Radio del canal de catálogo', geo, 'ri = √(inerciaMenor/area)', v.ri, 'mm');
    p('Área de ambos canales', geo, 'A = 2·area', r.area, 'mm²');
    p('Inercia X', ejes, 'Ix = 2·inerciaMayor/10^6', v.Ix, inercia);
    p('Inercia Y', ejes, 'Iy = (2·inerciaMenor + A·(b/2 ' + (interior ? '−' : '+') + ' centroide)²)/10^6', v.Iy, inercia);
    paredes = { ala: ['a/tf', '0.56'], alma: ['(h − 2·tf)/tw', '1.49'] };
  } else {
    const cajon = d.forma === 'cajon';
    v.hi = p('Altura interior', geo, cajon ? 'hi = h − 2·t' : 'hi = h − 2·tf', h - 2 * (cajon ? t : tf), 'mm');
    if (cajon) v.bi = p('Ancho interior', geo, 'bi = b − 2·t', b - 2 * t, 'mm');
    const alma = cajon ? t : tw, ala = cajon ? t : tf;
    v.Af = p('Área de un ala', geo, cajon ? 'Af = b·t' : 'Af = b·tf', b * ala, 'mm²');
    v.Aw = p('Área de un alma', geo, cajon ? 'Aw = hi·t' : 'Aw = hi·tw', v.hi * alma, 'mm²');
    v.z = p('Centroide del ala desde el eje X', geo, cajon ? 'z = (h − t)/2' : 'z = (h − tf)/2', (h - ala) / 2, 'mm');
    v.If = p('Inercia local del ala', geo, cajon ? 'If = b·t³/12/10^6' : 'If = b·tf³/12/10^6', b * ala ** 3 / 12e6, inercia);
    v.Iw = p('Inercia local del alma', geo, cajon ? 'Iw = t·hi³/12/10^6' : 'Iw = tw·hi³/12/10^6', alma * v.hi ** 3 / 12e6, inercia);
    p('Área armada', geo, cajon ? 'A = 2·(Af + Aw)' : 'A = 2·Af + Aw', r.area, 'mm²');
    p('Inercia X', ejes, 'Ix = 2·(If + Af·z²/10^6) + ' + (cajon ? '2·Iw' : 'Iw'), v.Ix, inercia);
    v.Iyf = p('Inercia Y del ala', geo, cajon ? 'Iyf = t·b³/12/10^6' : 'Iyf = tf·b³/12/10^6', ala * b ** 3 / 12e6, inercia);
    v.Iyw = p('Inercia Y del alma', geo, cajon ? 'Iyw = hi·t³/12/10^6' : 'Iyw = hi·tw³/12/10^6', v.hi * alma ** 3 / 12e6, inercia);
    if (cajon) v.x = p('Centroide del alma desde Y', geo, 'x = (b − t)/2', (b - t) / 2, 'mm');
    p('Inercia Y', ejes, cajon ? 'Iy = 2·(Iyf + Iyw + Aw·x²/10^6)' : 'Iy = 2·Iyf + Iyw', v.Iy, inercia);
    if (!cajon) v.kc = p('Coeficiente del ala', 'B4.1a', 'kc = mín(0.76; máx(0.35; 4/√(hi/tw)))', Math.min(0.76, Math.max(0.35, 4 / Math.sqrt(v.hi / tw))));
    paredes = cajon ? { ancho: ['bi/t', '1.4'], alto: ['hi/t', '1.4'] }
      : { ala: ['b/(2·tf)', '0.64'], alma: ['hi/tw', '1.49'] };
  }
  for (const [nombre, [razon, coef]] of Object.entries(paredes)) {
    const pared = r.paredes[nombre];
    p('Ancho/espesor · ' + nombre, 'B4.1a', 'λp = ' + razon, pared.relacion);
    p('Límite · ' + nombre, 'B4.1a', 'λr = ' + coef + '·√(' + (v.kc && nombre === 'ala' ? 'kc·' : '') + 'E/Fy)', pared.limite);
  }
  p('Radio X', geo, 'rx = √(Ix·10^6/A)', r.rx, 'mm');
  p('Radio Y', geo, 'ry = √(Iy·10^6/A)', r.ry, 'mm');
}

function resistencia(p, v, Fcr, capacidad, barra) {
  const elastico = v.Fy / v.Fe > 2.25;
  p(elastico ? 'Pandeo elástico' : 'Pandeo inelástico', 'E.3', elastico ? 'Fcr = 0.877·Fe' : 'Fcr = Fy·0.658^(Fy/Fe)', Fcr, 'MPa');
  v.Fcr = Fcr;
  p('Resistencia de diseño', 'E.3', barra ? 'Rd = 0.90·Fcr·anchoBarra·espesorBarra/1000' : 'φPn = 0.90·Fcr·A/1000', capacidad, 'kN');
}

function acero(filas, d, r, v) {
  const caras = r.caras ?? r.tramos;
  const doble = d.celosia === 'doble', normal = d.union === 'pernos-apriete-normal';
  for (const c of caras) {
    const x = c.eje === 'x';
    const u = { ...v, w: c.lineas, paso: c.paso, λ: x ? r.esbeltezX : r.esbeltezY, q: c.paso / v.ri };
    const p = grupoPasos(filas, 'Nudos · cara ' + c.eje.toUpperCase(), u);
    p('Entre líneas de unión', 'E.6', x ? 'w = h − a' : d.orientacion === 'alas-afuera' ? 'w = b + a' : 'w = b − a', c.lineas, 'mm');
    p('Paso teórico', 'E.6', 'paso = ' + (doble ? '' : '2·') + 'w/tan(angulo·π/180)', c.paso, 'mm');
    p(!normal && u.q <= 40 ? 'Componente · q ≤ 40, se conserva λ' : 'Esbeltez del componente', 'E.6.2', 'q = paso/ri', u.q);
    if (normal || u.q > 40) p('Esbeltez modificada', normal ? 'E6-1' : 'E6-2',
      normal ? 'λm = √(λ² + q²)' : 'λm = √(λ² + (0.86·q)²)', x ? v.λmx : v.λmy);
  }
  const p = grupoPasos(filas, 'Pandeo del miembro', v);
  v.λ = p('Esbeltez que rige', 'E.6', 'λ = máx(λmx; λmy)', Math.max(v.λmx, v.λmy));
  if (caras.length) p('Límite del componente', 'E.6.2', 'qlim = 0.75·λ', r.limiteComponente);
  v.Fef = p('Pandeo flexional', 'E.3', r.FeTorsion != null ? 'Fef = π²·E/λ²' : 'Fe = π²·E/λ²', Math.PI ** 2 * E / v.λ ** 2, 'MPa');
  if (r.FeTorsion != null) {
    const { b, h, tf, tw } = v;
    v.Cw = p('Alabeo', 'E4-4', 'Cw = Iy·(h − tf)²/4/10^6', r.Iy * (h - tf) ** 2 / 4e12, '10¹² mm⁶');
    v.J = p('Torsión uniforme', 'E4-4', 'J = (2·b·tf³ + (h − tf)·tw³)/3/10^6', (2 * b * tf ** 3 + (h - tf) * tw ** 3) / 3e6, inercia);
    v.Fet = p('Pandeo torsional', 'E4-4', 'Fet = (π²·E·Cw·10^6/(Kz·L)² + 77200·J)/(Ix + Iy)', r.FeTorsion, 'MPa');
    p('Esfuerzo que rige', 'E.4', 'Fe = mín(Fef; Fet)', r.Fe, 'MPa');
  }
  if (r.Fcr != null) {
    resistencia(p, v, r.Fcr, r.phiPn, false);
    p('Uso axial', 'E.3/E.4', 'Uso = Pu/φPn', r.relacion);
  }
  for (const c of caras) {
    const u = { ...v, w: c.lineas, l: c.longitud, λb: c.esbeltez, Rd: c.phiPn, T: c.fuerza };
    const paso = grupoPasos(filas, 'Celosía · cara ' + c.eje.toUpperCase(), u);
    paso('Longitud de barra', 'E.6.2', 'l = w/sin(angulo·π/180)', c.longitud, 'mm');
    paso('Esbeltez de barra', 'E.6.2', 'λb = ' + (doble ? '0.7·' : '') + 'l·√12/espesorBarra', c.esbeltez);
    if (c.fuerza == null) continue;
    paso('Fuerza por diagonal', 'E.6.2', 'T = 0.01·φPn·l/w' + (doble ? '/2' : ''), c.fuerza, 'kN');
    u.Fe = paso('Euler de la barra', 'E.3', 'Fe = π²·E/λb²', Math.PI ** 2 * E / c.esbeltez ** 2, 'MPa');
    resistencia(paso, u, c.phiPn * 1000 / (0.9 * d.anchoBarra * d.espesorBarra), c.phiPn, true);
    paso('Uso de la barra', 'E.6.2', 'Uso = T/Rd', c.relacion);
  }
}

function madera(filas, d, r, v) {
  const p = grupoPasos(filas, 'Compresión de servicio', v);
  const cita = 'Hoyos · UAGRM';
  Object.assign(v, grupos[d.grupo], { λc: r.esbeltezCritica, fa: r.fcAdmisible });
  v.λ = p('Esbeltez que rige', cita, 'λ = máx(λx; λy)', Math.max(v.λx, v.λy));
  p('Esbeltez crítica', cita, 'λc = 2.22·√(Emin/fc)', r.esbeltezCritica);
  if (r.clase === 'corta') {
    v.ref = Math.round(v.fc / 0.0980665);
    p('Columna corta · kgf/cm² a MPa', 'ONUDI · tabla 2', 'fa = ref·0.0980665', r.fcAdmisible, 'MPa');
  } else p('Columna ' + r.clase, cita, r.clase === 'larga' ? 'fa = π²·Emin/(3·λ²)' : 'fa = fc·(1 − (λ/λc)^4/3)', r.fcAdmisible, 'MPa');
  p('Carga admisible', cita, 'Nadm = fa·A/1000', r.Nadm, 'kN');
  p('Uso axial', cita, 'Uso = N/Nadm', r.relacion);
  if (r.apoyo) p('Apoyo perpendicular', 'ONUDI', 'σ = 1000·N/areaApoyo', r.apoyo.esfuerzo, 'MPa');
}

function desarrolloAxial(d, r) {
  const filas = [];
  const v = { ...d, ...r, A: r.area, λx: r.esbeltezX, λy: r.esbeltezY, φPn: r.phiPn };
  if (d.forma) {
    Object.assign(v, { b: d.ancho, h: d.alto ?? d.altura, t: d.espesor, a: d.ala, area: d.area,
      tf: d.espesorAla, tw: d.espesorAlma, E, ri: seccionArmada(d).ri, Ix: r.Ix / 1e6, Iy: r.Iy / 1e6,
      λmx: r.esbeltezModificadaX, λmy: r.esbeltezModificadaY });
    propiedades(filas, d, r, v);
  } else {
    const p = grupoPasos(filas, 'Sección de madera', v);
    const circ = d.seccion === 'circular';
    p('Área', 'Geometría', circ ? 'A = π·diametro²/4' : 'A = b·h', r.area, 'mm²');
    p('Radio X', 'Geometría', circ ? 'rx = diametro/4' : 'rx = h/√12', r.rx, 'mm');
    p('Radio Y', 'Geometría', circ ? 'ry = diametro/4' : 'ry = b/√12', r.ry, 'mm');
  }
  const p = grupoPasos(filas, 'Longitudes de pandeo y peso', v);
  p('Esbeltez X', 'Eje X', d.forma ? 'λx = Kx·L/rx' : 'λx = Kx·Lx/rx', r.esbeltezX);
  p('Esbeltez Y', 'Eje Y', d.forma ? 'λy = Ky·L/ry' : 'λy = Ky·Ly/ry', r.esbeltezY);
  if (r.peso != null) p('Peso lineal', 'Densidad', d.forma ? 'peso = A·7850/10^6' : 'peso = A·densidad/10^6', r.peso, 'kg/m');
  if (r.pesoTotal != null) p('Peso total', 'Longitud física', d.forma ? 'P = peso·L/1000' : 'P = peso·longitudFisica/1000', r.pesoTotal, 'kg');
  if (d.forma) acero(filas, d, r, v);
  else madera(filas, d, r, v);
  return desarrollo(filas, d);
}

module.exports = { desarrolloAxial };
