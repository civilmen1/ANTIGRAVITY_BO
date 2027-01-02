const { cuantiaRetraccion } = require('./cuantiasPavimento');
const { cuentaGrupo } = require('../../../frava-canal/src/draw/controlDocumento');
const { unidades } = require('./cargasPiso');
const cita = 'TR34 · BarChip 4-1 a 4-27';

function pasador(pasos, v, junta, y) {
  const p = cuentaGrupo(pasos, 'Capacidad del pasador', v, cita);
  Object.assign(v, { db: junta.pasador, e: junta.e ?? 5 });
  p('Hormigón', 'fcd = fck/1.5', v.fck / 1.5, 'MPa');
  p('Acero', 'fyd = 500/1.15', 500 / 1.15, 'MPa');
  p('Efecto de abertura', 'α = 3·e·√(fcd/fyd)/db', (3 * v.e * Math.sqrt(v.fcd / v.fyd)) / v.db);
  p('Corte', 'Vc = 0.6·fyd·0.9·π·db²/4000', y.corte, 'kN');
  p('Aplastamiento', 'Va = db²·√(fcd·fyd)·(√(1 + α²) − α)/1000', y.aplastamiento, 'kN');
  p('Estallido', 'Ve = 0.035·mín(2; 1 + √(400/h))^1.5·√fck·(8·db + π·h/2)·h/2000', y.estallido, 'kN');
  p('Capacidad', 'Y = mín(Vc; Va; Ve)', y.capacidad, 'kN');
}

function puntual(pasos, v, c, junta) {
  const p = cuentaGrupo(pasos, 'Flexión · ' + c.ubicacion, v, cita);
  p('Lado efectivo', 'b = lado + 4·placa', c.b, 'mm');
  p('Radio individual', 'a = b/√(π)', c.b / Math.sqrt(Math.PI), 'mm');
  if (c.agrupada) p('Radio del par agrupado', 'ag = √((b² + 2·a·x)/π)', c.radio, 'mm');
  p('Radio relativo', c.agrupada ? 'r = ag/l' : 'r = a/l', c.radio / v.l);
  p('Peso de interpolación', 't = mín(r/0.2; 1)', Math.min(v.r / 0.2, 1));
  const { M, r, l, t, Mn } = v;
  function grupo(nombre, expresion, D) {
    const extra = expresion ? ' + 1.8·(' + expresion + ')/' : '';
    const p0 = p(
      'Extremo inicial · ' + nombre,
      'Pini = (2·π' + (extra ? extra + 'l' : '') + ')·M',
      (2 * Math.PI + (1.8 * D) / l) * M,
      'kN'
    );
    const p2 = p(
      'Extremo final · ' + nombre,
      'Pfin = (4·π/(1 − r/3)' + (extra ? extra + '(l − a/2)' : '') + ')·M',
      ((4 * Math.PI) / (1 - r / 3) + (1.8 * D) / (l - c.radio / 2)) * M,
      'kN'
    );
    p('Interpolación · ' + nombre, nombre + ' = Pini + t·(Pfin − Pini)', p0 + t * (p2 - p0), 'kN');
  }
  const varios = c.apoyos > 1 && !c.agrupada;
  grupo(varios ? 'simple' : 'Ci', '', 0);
  if (varios) {
    const cuatro = c.apoyos === 4;
    grupo('par', cuatro ? 'mín(x; y)' : 'x', cuatro ? Math.min(c.x, c.y) : c.x);
    if (cuatro) grupo('cuadro', 'x + y', c.x + c.y);
    p('Capacidad interior', cuatro ? 'Ci = mín(cuadro; 4·simple; 2·mín(par; 2·simple))' : 'Ci = mín(par; 2·simple)', c.interior, 'kN');
  }
  let capacidad = 'Ci';
  if (['borde', 'junta'].includes(c.ubicacion)) {
    const inicial = (Math.PI * M) / 2 + 2 * Mn;
    const final = (Math.PI * M + 4 * Mn) / (1 - (2 * r) / 3);
    p(
      'Borde libre',
      (varios ? 'libre' : 'X') + ' = π·M/2 + 2·Mn + t·((π·M + 4·Mn)/(1 − 2·r/3) − π·M/2 − 2·Mn)',
      inicial + t * (final - inicial),
      'kN'
    );
    if (varios) p('Borde del par', 'X = Ci·mín(1; libre/simple)', c.borde, 'kN');
    capacidad = 'X';
    if (c.ubicacion === 'junta') {
      v.s = (junta.separacion ?? 300) / 10;
      p(
        'Transferencia · ' + junta.tipo,
        junta.tipo === 'serrada' ? 'Cj = mín(X/0.85 + Y; Ci; 2·X)' : 'Cj = mín(X + Y·1.8·l/(10·s); Ci; 2·X)',
        c.capacidad,
        'kN'
      );
      capacidad = 'Cj';
    }
  } else if (c.ubicacion === 'esquina') {
    p('Esquina libre', 'Ce = 2·Mn + t·(4·Mn/(1 − r) − 2·Mn)', c.capacidad, 'kN');
    capacidad = 'Ce';
  }
  p('Demanda del grupo', 'Pd = apoyos·P', c.solicitacion, 'kN');
  p('Uso a flexión', 'Uf = Pd/' + capacidad, c.relacion);
  const q = cuentaGrupo(pasos, 'Punzonamiento por apoyo', v, cita);
  const u = c.punzonamiento;
  const [m, z, k1, k2] = c.ubicacion === 'interior' ? [4, 4, 1.4, 0.94] : c.ubicacion === 'esquina' ? [2, 1, 0, 0] : [3, 2, 2.4, 2.4];
  Object.assign(v, { m, z, k1, k2 });
  q('Canto efectivo', 'd = 0.75·h', 0.75 * v.h, 'mm');
  q('Perímetro en cara', 'u0 = m·b', m * c.b, 'mm');
  q('Perímetro a dos cantos', 'u1 = u0 + z·π·d', v.u0 + z * Math.PI * v.d, 'mm');
  q('Capacidad en cara', 'V0 = 0.3·fck/1.5·(1 − fck/250)·u0·d/1000', u.cara, 'kN');
  q('Capacidad a dos cantos', 'V1 = 0.035·mín(2; 1 + √(200/d))^1.5·√fck·u1·d/1000', u.perimetro, 'kN');
  q('Reacción del apoyo', v.a / l < 0.2 ? 'R = P·(k1·d² + k2·b·d)/l²' : 'R = P·k1·(d/l)²', u.reaccion, 'kN');
  q('Uso a punzonamiento', 'Up = máx(P/V0; (P − R)/V1)', u.relacion);
  q('Rige ' + c.rige, 'U = máx(Uf; Up)', c.maxima);
}

function piso(pasos, d, r) {
  const v = { ...d, h: r.h, Y: 0 };
  const p = cuentaGrupo(pasos, 'Propiedades y momentos', v, cita);
  p('Resistencia media', 'fcm = fck + 8', d.fck + 8, 'MPa');
  p('Módulo del hormigón', 'Ecm = 22000·(fcm/10)^0.3', r.Ecm ?? 22000 * ((d.fck + 8) / 10) ** 0.3, 'MPa');
  p('Tracción media', 'fctm = 0.3·fck^(2/3)', r.fctm ?? 0.3 * d.fck ** (2 / 3), 'MPa');
  p('Reacción del apoyo', 'ks = k/1000', d.k / 1000, 'N/mm³');
  if (r.h == null) return;
  p('Producto elástico', 'Eh = Ecm·h³/10^9', v.Ecm * v.h ** 3 / 1e9, '10⁹ N·mm');
  p('Rigidez de placa', 'B = Eh/(12·(1 − 0.2²))', v.Eh / (12 * 0.96), '10⁹ N·mm');
  p('Radio de rigidez', 'l = (B·10^9/ks)^0.25', r.l, 'mm');
  p('Parámetro de rigidez', 'λ = 1000·(3·ks/(Eh·10^9))^0.25', r.lambda, '1/m');
  p('Factor de altura', 'Kh = 1.6 − h/1000', 1.6 - v.h / 1000);
  p('Tracción de diseño', 'fctdfl = fctm·Kh/1.5', r.fctdfl, 'MPa');
  p('Momento negativo', 'Mn = fctdfl·h²/6000', r.Mn, 'kN·m/m');
  p('Residual inicial', 's1 = 0.45·fR1', 0.45 * d.fR1, 'MPa');
  p('Residual final', 's4 = 0.37·fR4', 0.37 * d.fR4, 'MPa');
  p('Aporte de fibras', 'sf = 0.29·s4 + 0.16·s1', 0.29 * v.s4 + 0.16 * v.s1, 'MPa');
  p('Momento positivo', 'Mp = h²·sf/1500', r.Mp, 'kN·m/m');
  p('Suma de momentos', 'M = Mn + Mp', r.Mn + r.Mp, 'kN·m/m');
  if (r.aceroRetraccion != null) {
    Object.assign(v, { fy: 500, f: 1.5, ...d.retraccion });
    p('Retracción informativa', 'As = f·22.5·h·L/(2·0.75·fy)', r.aceroRetraccion, 'mm²/m', 'U. Nacional de Colombia');
    p('Cuantía equivalente de retracción (informativa)', 'ρ = 100·As/(1000·h)', cuantiaRetraccion(r), '%', 'U. Nacional de Colombia');
  }
  if (r.pasador) pasador(pasos, v, d.junta, r.pasador);
  const c = r.cargas[r.indice];
  Object.assign(v, { lado: 100, placa: 0, ...d.cargas[r.indice], apoyos: c.apoyos, γ: c.gamma });
  const a = cuentaGrupo(pasos, 'Carga que rige · ' + (r.indice + 1) + ' · ' + (c.nombre ?? c.tipo), v, cita);
  a('Demanda unitaria', 'P = γ·valor', c.gamma * c.valor, unidades[c.tipo]);
  if (c.tipo === 'puntual') return puntual(pasos, v, c, d.junta);
  a(
    'Capacidad · ' + c.tipo,
    c.tipo === 'uniforme' ? 'C = 5.95·λ²·Mn' : c.ubicacion === 'interior' ? 'C = 4·λ·Mn' : 'C = 3·λ·Mn',
    c.capacidad,
    unidades[c.tipo]
  );
  a('Uso a flexión', 'Uf = P/C', r.relacionMaxima);
}

module.exports = { piso };
