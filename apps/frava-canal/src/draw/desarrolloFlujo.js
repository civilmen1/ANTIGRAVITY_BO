const { grupoPasos, desarrolloCanalHtml, geometriaPasos, normal, critico, energia, bordo } =
    require('./desarrolloHidraulico');
const { tiranteNormal } = require('../calc/canal');
const { centroide, bMaxEficiencia, bMinInfiltracion } = require('../calc/secciones');

function dimensionar(pasos, r, e) {
  const { seccion, modo, z } = e;
  if (modo === 'fijo') {
    if (r.Tdiseno != null && r.Hdiseno != null && r.p === r.Tdiseno ** 2 / (8 * r.Hdiseno)) {
      grupoPasos(pasos, 'Parábola de diseño', { ...r })('Parámetro', 'p = Tdiseno²/(8·Hdiseno)', r.p, 'm');
    }
    return;
  }
  if (seccion === 'triangular') return;
  const circular = seccion === 'circular';
  const parabola = seccion === 'parabolica';
  const simbolo = circular ? 'D' : parabola ? 'p' : 'b';
  const v = { ...e };
  const p = grupoPasos(pasos, 'Dimensionamiento · ' + r.criterio, v);
  if (circular || parabola) {
    const { v: unidad } = geometriaPasos(pasos, 'Sección unitaria', { seccion, D: 1, p: 1 }, circular ? 0.75 : 1, 'APR');
    const { A, R } = unidad;
    Object.assign(v, { Au: A, Ru: R });
    p(circular ? 'D = 1 m, y/D = 0.75' : 'p = y = 1 m', 'F = Au·Ru^(2/3)', A * R ** (2 / 3));
    p('Dimensión teórica', 'u = (Q·n/(√(S)·F))^(3/8)', (v.Q * v.n / (Math.sqrt(v.S) * v.F)) ** (3 / 8), 'm');
  } else {
    // El resultado guarda solo la solera comercial. Recuperar el tirante previo con el motor.
    v.yo = tiranteNormal(e);
    const minima = modo === 'infiltracion';
    p('Solera óptima · yo por bisección', 'u = ' + (minima ? 4 : 2) + '·yo·(√(1 + z²) − z)',
      (minima ? bMinInfiltracion : bMaxEficiencia)(v.yo, z), 'm');
  }
  p('Adopción a 5 cm', simbolo + ' = ⌈u/0.05⌉·0.05', circular ? r.diametro : r[simbolo], 'm', undefined,
    f => Math.ceil(f(v.u) / 0.05) * 0.05);
  if (v.yo != null) normal(pasos, { ...e, b: v.u }, v.yo, 'Comprobación antes de redondear b');
}

function desarrolloCanal(r) {
  const pasos = [];
  const e = { ...r.entrada, D: r.diametro };
  dimensionar(pasos, r, e);
  const estado = normal(pasos, e, r.y);
  energia(estado, r);
  critico(pasos, e, r.yc);
  const circular = e.seccion === 'circular';
  const v = { ...e, y: r.y, H: r.H };
  if (!circular && e.criterioBL !== 'practico') v.BL = bordo(pasos, e.Q, r.y);
  const p = grupoPasos(pasos, 'Altura del canal', v);
  if (circular) {
    p('Llenado', 'f = y/D', r.y / r.diametro);
  } else {
    if (e.criterioBL === 'practico') p('Criterio práctico', 'BL = máx(0.15; y/3)', r.BLpractico, 'm');
    p('Altura necesaria', 'Ht = y + BL', r.y + v.BL, 'm');
    p('Altura a 5 cm', 'H = ⌈Ht/0.05⌉·0.05', r.H, 'm', undefined, f => Math.ceil(f(v.Ht) / 0.05) * 0.05);
  }
  p('Bordo adoptado', 'Ba = H − y', r.BL, 'm');
  const lamina = r.unidadRevestimiento === 'm²';
  const { p: q, v: u } = geometriaPasos(pasos, 'Cómputos por metro · y = H', e, r.H, circular ? 'P' : 'PT');
  if (r.unidadRevestimiento)
    q('Revestimiento', lamina ? 'Rev = P + 2·0.50' : 'Rev = P·espesor', r.cantidadRevestimientoPorM,
      r.unidadRevestimiento + '/m');
  u.e = lamina ? 0 : e.espesor;
  q('Altura de excavación', 'He = y + e', r.H + u.e, 'm');
  const excavacion = { circular: '(D + 2·e)·He', triangular: 'z·He²', parabolica: '4·√(2·(p + e)·He)·He/3' };
  q('Excavación', 'Exc = ' + (excavacion[e.seccion] ?? 'He·(b + 2·e + z·He)'), r.excavacionPorM, 'm³/m');
  return desarrolloCanalHtml(pasos, r.entrada);
}

function desarrolloResalto(r) {
  const pasos = [];
  const { seccion, dims } = r.entrada;
  const formulas = {
    rectangular: 'y/2',
    triangular: 'y/3',
    parabolica: '2·y/5',
    trapezoidal: 'y·(3·b + 2·z·y)/(6·(b + z·y))',
    circular: 'y − D/2 + T³/(12·A)',
  };
  for (const i of [1, 2]) {
    const y = r['y' + i];
    const estado = geometriaPasos(
        pasos, 'Sección ' + i + (r.entrada['y' + i] == null ? ' · conjugado por bisección' : ' · dato'), r.entrada, y,
        'AT');
    const { p } = estado;
    const somero = seccion === 'circular' && y / dims.D < 1e-4;
    p('Profundidad del centroide', 'h = ' + (somero ? 'y·(2/5 + 6·y/(175·D))' : formulas[seccion]),
      centroide(seccion, dims, y), 'm');
    energia(estado, { V: r['V' + i], Fr: r['Fr' + i], E: r['E' + i] });
    p('Fuerza específica', 'M' + i + ' = Q²/(g·A) + A·h', r['M' + i], 'm³');
  }
  critico(pasos, r.entrada, r.yc);
  const v = { ...r, K: r.L == null ? null : r.L / r.altura };
  const p = grupoPasos(pasos, 'Balance del resalto', v);
  p('Residuo relativo', 'Error = 100·|M1 − M2|/M1', 100 * Math.abs(r.M1 - r.M2) / r.M1, '%');
  p('Pérdida', 'ΔE = E1 − E2', r.dE, 'm');
  p('Eficiencia', 'η = E2/E1', r.eficiencia);
  p('Altura', 'a = y2 − y1', r.altura, 'm');
  if (r.L != null)
    p('Longitud', 'L = K·a', r.L, 'm', seccion === 'rectangular' ? 'Fórmula práctica' : 'Sieñchin · z = ' + dims.z);
  return desarrolloCanalHtml(pasos, r.entrada);
}

function desarrolloRemanso(r) {
  const pasos = [];
  const e = { ...r.entrada, S: r.entrada.S0 };
  if (r.yn != null) normal(pasos, e, r.yn);
  critico(pasos, e, r.yc);
  const [a, b] = r.filas;
  for (const [i, f] of r.filas.slice(0, 2).entries()) {
    const estado = geometriaPasos(pasos, 'Primer tramo · sección ' + (i + 1), e, f.y, 'APR');
    energia(estado, f);
    estado.p('Pendiente de fricción', 'Sf = 1000·(V·n)²/R^(4/3)', 1000 * f.Sf, '‰');
  }
  if (b) {
    const v = { S: e.S, E1: a.E, E2: b.E, S1: 1000 * a.Sf, S2: 1000 * b.Sf, dx: b.dx };
    const p = grupoPasos(pasos, 'Primer tramo · aguas ' + (b.dx < 0 ? 'arriba' : 'abajo'), v);
    p('Pendiente media', 'Sm = (S1 + S2)/2', 500 * (a.Sf + b.Sf), '‰');
    if (r.metodo === 'directo')
      p('Paso directo', 'Δx = (E2 − E1)/(S − Sm/1000)', b.dx, 'm');
    else
      p('Comprobación del paso fijo', 'Eprevista = E1 + dx·(S − Sm/1000)', b.E, 'm');
    // Limitar la altura de cada fila para perfiles largos.
    let suma = 0;
    for (let i = 1; i < r.filas.length; i += 10) {
      const tramo = r.filas.slice(i, i + 10);
      const datos = { inicio: suma };
      const terminos = tramo.map(({ dx }, j) => {
        datos['dx' + (i + j)] = dx;
        return 'dx' + (i + j);
      });
      suma = tramo.at(-1).x;
      const fin = i + tramo.length === r.filas.length;
      grupoPasos(pasos, 'Longitud según la tabla', datos)(
          fin ? 'Longitud total' : 'Progresiva acumulada',
          (fin ? 'L = |' : 'x = ') + 'inicio + ' + terminos.join(' + ') + (fin ? '|' : ''), fin ? r.L : suma, 'm');
    }
  }
  return desarrolloCanalHtml(pasos, r.entrada);
}

module.exports = {
  desarrolloCanal,
  desarrolloResalto,
  desarrolloRemanso
};
