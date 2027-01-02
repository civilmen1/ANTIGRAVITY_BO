const { cuantiaAmarre } = require('./cuantiasPavimento');
const { cuentaGrupo, num } = require('../../../frava-canal/src/draw/controlDocumento');

function radio(pasos, d, r) {
  const v = { E: 28, nu: 0.15, alphaT: 10.8, ...d, ...r };
  const p = cuentaGrupo(pasos, 'Rigidez de la losa', v, 'MAR pp. 13–15');
  p('Módulo del hormigón', 'Ek = E·10^6', v.E * 1e6, 'kPa');
  p('Reacción del apoyo', 'kk = k·1000', v.k * 1000, 'kN/m³');
  p('Radio de rigidez relativa', 'l = (Ek·h³/(12·(1 − nu²)·kk))^0.25', r.l, 'm');
  return v;
}

function juntas(pasos, d, r) {
  const v = { epsilon: 0.00045, gammaC: 22.5, f: 1.5, ...radio(pasos, d, r) };
  const p = cuentaGrupo(pasos, 'Juntas transversales', v, 'MAR pp. 37–39');
  p('Longitud relativa', 'rel = L/l', r.relacion);
  p('Longitud máxima', 'Lmax = mín(5·l; 4.5)', r.longitudMaxima, 'm');
  p(
    'Restricción · base ' + (d.base ?? 'granular'),
    'deform = c·(alphaT·dT/10^6 + epsilon)',
    r.c * ((v.alphaT * d.dT) / 1e6 + v.epsilon)
  );
  p('Abertura', 'ab = deform·L·1000', r.abertura, 'mm');
  p('Longitud para 1 mm', 'L1 = 0.001/deform', r.longitudPorAbertura, 'm');
  p('Tracción por fricción', 'fr = L·gammaC·f/2', r.friccion, 'kPa', 'MAR p. 29');
}

function amarre(pasos, d, r) {
  const v = { diametro: 12.7, fy: 414, gammaC: 22.5, f: 1.5, factorFr: 0.75, ...d, tabla: r.longitudFHWA };
  const p = cuentaGrupo(pasos, 'Barras de amarre', v, 'MAR pp. 32–35');
  p('Tracción', 'T = h·W·gammaC·f', r.traccion, 'kN/m');
  p('Esfuerzo de trabajo', 'fr = factorFr·fy', v.factorFr * v.fy, 'MPa');
  p('Acero requerido', 'Ar = T·1000/fr', r.Ar, 'mm²/m');
  p('Separación teórica', 'st = 100·π·diametro²/(4·Ar)', r.separacionCalculada * 100, 'cm');
  p('Separación adoptada', 's = mín(120; 5·⌊st/5⌋)', r.separacion * 100, 'cm', 'FHWA · MAR p. 35', red =>
    Math.min(120, 5 * Math.floor(red(v.st) / 5))
  );
  const q = cuantiaAmarre(d, r);
  p('Acero colocado', 'As = 100·π·diametro²/(4·s)', q.As, 'mm²/m');
  p('Cuantía colocada', 'ρ = 100·As/(1000·1000·h)', q.colocada, '%', 'MAR p. 32');
  p('Cuantía mínima', 'ρmin = 100·Ar/(1000·1000·h)', q.minima, '%', 'MAR p. 32');
  p('Fuerza por perímetro', 'F = 2·T·s·10/(π·diametro)', (2 * r.traccion * r.separacion * 1000) / (Math.PI * v.diametro), 'kN/m');
  p('Longitud por adherencia', 'ta = F/2400', r.longitudAdherencia, 'm');
  p(
    v.tabla ? 'Tabla FHWA · fy = ' + v.fy + ' MPa, Ø' + v.diametro + ' mm' : 'Sin fila FHWA · por adherencia',
    v.tabla ? 't = máx(tabla; 0.05·⌈ta/0.05⌉)' : 't = 0.05·⌈ta/0.05⌉',
    r.longitud,
    'm',
    'FHWA T5040.30',
    red => Math.max(v.tabla ?? 0, 0.05 * Math.ceil(red(v.ta) / 0.05))
  );
  p('Adherencia', 'u = F/t', r.adherencia, 'kPa');
}

function pasadores(pasos, d, r, factores, espesorCalculado) {
  const v = {
    ancho: 3.6,
    separacion: 0.3,
    diametro: r.diametroTabla,
    Ed: 200000,
    Kc: 409,
    abertura: 2.5,
    fc: 28,
    ...radio(pasos, d, r),
  };
  const p = cuentaGrupo(pasos, 'Reparto · ' + (d.posicion ?? 'borde'), v, 'MAR p. 64');
  const cociente = v.ancho / v.separacion;
  v.s = 100 * v.separacion;
  p(
    'Cantidad · empate al par',
    r.pasadores < cociente && cociente % 1 === 0.5 ? 'N = ⌊100·ancho/s⌋' : 'N = ⌊100·ancho/s + 0.5⌋',
    r.pasadores
  );
  p('Alcance', 'L = 1.8·l', r.alcance, 'm');
  const indice = factores.indexOf(1);
  const muestra = indice === 0 ? 1 : indice - 1;
  p('Reparto · pasador ' + (muestra + 1) + ' junto al crítico', 'F' + (muestra + 1) + ' = máx(0; 1 − s/(100·L))', factores[muestra]);
  const suma = factores.map((f, i) => {
    v['F' + (i + 1)] = f;
    return 'F' + (i + 1);
  });
  p('Suma de la tabla de reparto', 'ΣF = ' + suma.join(' + '), r.sumaFactores);
  p('Pasador crítico', 'Pt = 0.5·P/ΣF', r.Pt, 'kN');
  const a = cuentaGrupo(pasos, 'Pasador · Friberg', v, 'MAR pp. 62–63');
  a(
    d.diametro == null ? 'Tabla PCA 1975 para h = ' + (espesorCalculado ? num(d.h) : d.h) + ' m' : 'Diámetro ingresado',
    'db = diametro/1000',
    v.diametro / 1000,
    'm',
    'MAR p. 66'
  );
  a('Rigidez a flexión', 'EI = Ed·1000·π·db^4/64', (v.Ed * 1000 * Math.PI * v.db ** 4) / 64, 'kN·m²');
  a('Rigidez relativa', 'β = (Kc·10^6·db/(4·EI))^0.25', r.beta, '1/m');
  a('Deflexión', 'y0 = Pt·(2 + β·abertura/1000)·1000/(4·β³·EI)', r.y0, 'mm');
  a('Esfuerzo portante', 'σb = Kc·y0', r.esfuerzo, 'MPa');
  a('Admisible', 'fb = (4 − diametro/25.4)·fc/3', r.admisible, 'MPa', 'ACI · MAR p. 62');
}

function fatiga(p, SR, N) {
  if (N != null)
    p(
      'Repeticiones por fatiga',
      SR >= 0.55 ? 'Nf = 10^(11.737 − 12.077·SR)' : 'Nf = (4.2577/(SR − 0.4325))^3.268',
      N,
      'ejes',
      'PCA · MAR p. 53 y 55'
    );
}

function losa(pasos, d, r) {
  const v = radio(pasos, d, r);
  const { a, h, P } = d;
  const p = cuentaGrupo(pasos, 'Términos comunes y esquina', v, 'MAR p. 44');
  p('Lado equivalente', 'lado = 1.772·a', 1.772 * a, 'm');
  p('Radio relativo', 'q = a/l', a / r.l);
  p('Esfuerzo base', 'S = 3·P/h²', (3 * P) / h ** 2, 'kPa');
  p('Deflexión base', 'D = P·1000/(kk·l²)', (P * 1000) / (v.kk * r.l ** 2), 'mm');
  p('Westergaard', 'x = √2·q', Math.SQRT2 * v.q);
  p('Esfuerzo', 'σe = S·(1 − x^0.6)', r.esquina.sigma, 'kPa');
  p('Deflexión', 'δe = D·(1.1 − 0.88·x)', r.esquina.delta, 'mm');
  p('Ioannides', 'y = 1.772·q', 1.772 * v.q);
  p('Esfuerzo', 'σi = S·(1 − y^0.72)', r.esquina.sigmaIoannides, 'kPa');
  p('Deflexión', 'δi = D·(1.205 − 0.69·y)', r.esquina.deltaIoannides, 'mm');
  const i = cuentaGrupo(pasos, 'Interior', v, 'MAR p. 46');
  if (a < 1.724 * h) i('Radio equivalente', 'b = √(1.6·a² + h²) − 0.675·h', r.interior.b, 'm');
  else v.b = a;
  i(a < 1.724 * h ? 'Esfuerzo' : 'Esfuerzo · b = a', 'σint = S·(1 + nu)·(ln(l/b) + 0.6159)/(2·π)', r.interior.sigma, 'kPa');
  i('Deflexión', 'δint = D·(1 + (ln(q/2) − 0.673)·q²/(2·π))/8', r.interior.delta, 'mm');
  const b = cuentaGrupo(pasos, 'Borde', v, 'MAR p. 48');
  b('Escala de esfuerzos', 'F = S·(1 + nu)/(π·(3 + nu))', (v.S * (1 + v.nu)) / (Math.PI * (3 + v.nu)), 'kPa');
  b('Término logarítmico', 'B = ln(Ek·h³/(100·kk·a^4)) − 4·nu/3', Math.log((v.Ek * h ** 3) / (100 * v.kk * a ** 4)) - (4 * v.nu) / 3);
  b(
    'Escala de deflexiones',
    'G = √(2 + 1.2·nu)·P·1000/√(Ek·h³·kk)',
    (Math.sqrt(2 + 1.2 * v.nu) * P * 1000) / Math.sqrt(v.Ek * h ** 3 * v.kk),
    'mm'
  );
  b('Esfuerzo · círculo', 'σb = F·(B + 1.84 + (1 − nu)/2 + 1.18·(1 + 2·nu)·q)', r.borde.sigma, 'kPa');
  b('Deflexión · círculo', 'δb = G·(1 − (0.76 + 0.4·nu)·q)', r.borde.delta, 'mm');
  b('Esfuerzo · semicírculo', 'σs = F·(B + 3.84 + (1 + 2·nu)·q/2)', r.borde.sigmaSemicirculo, 'kPa');
  b('Deflexión · semicírculo', 'δs = G·(1 − (0.323 + 0.17·nu)·q)', r.borde.deltaSemicirculo, 'mm');
  if (r.fatiga) {
    b(r.fatiga.ilimitada ? 'Fatiga ilimitada' : 'Relación de esfuerzos', 'SR = σb/(Sc·1000)', r.fatiga.SR, '', 'MAR p. 53');
    fatiga(b, v.SR, r.fatiga.repeticiones);
  }
  if (r.alabeo) {
    Object.assign(v, r.alabeo);
    const t = cuentaGrupo(pasos, 'Alabeo · Bradbury', v, 'MAR pp. 19–21');
    t('Diferencial térmico', 'Ta = (dTsuperior − dTinferior)/2', v.dTa, '°C');
    t('Escala térmica', 'At = Ek·alphaT·Ta/(10^6·(1 − nu²))', (v.Ek * v.alphaT * v.Ta) / (1e6 * (1 - v.nu ** 2)), 'kPa');
    t('Interior X', 'σx = At·(Cx + nu·Cy)', v.sigmaXInterior, 'kPa');
    t('Interior Y', 'σy = At·(Cy + nu·Cx)', v.sigmaYInterior, 'kPa');
    t('Borde X', 'σbx = At·Cx', v.sigmaXBorde, 'kPa');
    t('Borde Y', 'σby = At·Cy', v.sigmaYBorde, 'kPa');
  }
}

module.exports = { amarre, juntas, pasadores, losa, fatiga };
