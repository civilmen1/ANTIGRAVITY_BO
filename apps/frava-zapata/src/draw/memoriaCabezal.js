const { filasCuantia } = require('./cuantiasZapata');
const { filasUnion, controlesUnion, pasosUnion } = require('./memoriaUnion');
const { COMBINACIONES, materiales } = require('../calc/armado');
const { desarrollo, pasosCantos, pasosCorte, pasosPunzon, pasosFlexion } = require('./desarrolloArmado');
const { deDetalle, control, num } = require('../../../frava-canal/src/draw/controlDocumento');
const { documentoZapata, estado, metodoArmado, filasCorte, filasArmado, comprobarArmado } = require('./documentoZapata');

function plantaCabezal(d, { B, L }) {
  const pilotes = [];
  for (let i = 0; i < d.nx; i++) {
    for (let j = 0; j < d.ny; j++) {
      const x = d.borde + i * (d.sx ?? 0), y = d.borde + j * (d.sy ?? 0);
      pilotes.push(`<circle cx="${x}" cy="${y}" r="${d.dp / 2}" fill="#b9dfed"/>`);
    }
  }
  const margen = Math.max(B, L) * 0.04;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="200"
    viewBox="${-margen} ${-margen} ${B + 2 * margen} ${L + 2 * margen}">
    <g stroke="#173749" stroke-width="${margen / 5}">
      <rect width="${B}" height="${L}" fill="#f4f7f8"/>
      ${pilotes.join('')}
      <rect x="${(B - d.cx) / 2}" y="${(L - d.cy) / 2}" width="${d.cx}" height="${d.cy}" fill="#e59a38" fill-opacity="0.65"/>
    </g></svg>`;
}

function resumenCabezal(d, r, memoria = false) {
  const cortes = [['Cortante en X', r.cortanteX], ['Cortante en Y', r.cortanteY],
    ['Punzonamiento de la columna', r.punzonamientoColumna], ['Punzonamiento del pilote', r.punzonamientoPilote]];
  const flexiones = [['Flexión en X', r.flexionX], ['Flexión en Y', r.flexionY]];
  const filas = [
    ['Ancho B', num(r.B, 2), 'm'], ['Largo L', num(r.L, 2), 'm'],
    ['Número de pilotes', num(r.pilotes, 0)], ['Peso del cabezal', num(r.W, 1), 'kN'],
    ['Reacción máxima de servicio', num(r.Rmax, 1), 'kN'], ['Reacción mínima de servicio', num(r.Rmin, 1), 'kN'],
    ['Reacción máxima mayorada', num(r.RuMax, 1), 'kN'], ['Combinación para Ru máxima', r.combinacion],
    ...cortes.flatMap(([nombre, c]) => filasCorte(nombre, c)),
    ['Punzonamiento del pilote: perímetro', num(r.punzonamientoPilote.bo, 0), 'mm'],
    ...flexiones.flatMap(([nombre, f]) => filasArmado(nombre, f)),
    ['Esfuerzo del pilote: límite de servicio', num(r.pilote.limiteServicio, 1), 'kN'],
    ['Esfuerzo del pilote: límite mayorado', num(r.pilote.limiteMayorado, 1), 'kN'],
  ];
  filas.push(...filasUnion(r, memoria));
  const verificaciones = [
    ...controlesUnion(r),
    control('Capacidad admisible · C.15.2.2', r.Rmax, d.Radm, 'kN', r.cumpleCapacidad, false, 1, 'Rmax ≤ ' + num(d.Radm, 1) + ' kN'),
    ['Sin tracción · criterio de proyecto', num(r.Rmin, 1) + ' kN', 'Rmin ≥ 0 kN', estado(r.sinTraccion)],
    ...comprobarArmado(cortes, flexiones),
    control('Pilote en servicio · C.15.11.3', r.Rmax, r.pilote.limiteServicio, 'kN', r.Rmax <= r.pilote.limiteServicio,
      false, 1, '0.25f′c·Ag = ' + num(r.pilote.limiteServicio, 1) + ' kN'),
    control('Pilote mayorado · C.15.11.3', r.RuMax, r.pilote.limiteMayorado, 'kN', r.RuMax <= r.pilote.limiteMayorado,
      false, 1, '0.35f′c·Ag = ' + num(r.pilote.limiteMayorado, 1) + ' kN'),
    deDetalle(control('Altura mínima · C.15.7', r.dX + (d.diametro ?? 16) / 2, 300, 'mm', r.cumpleAltura, true, 0, 'h − empotramiento − recubrimiento ≥ 300 mm')),
  ];
  verificaciones.push(...filasCuantia(d, r));
  return { filas, verificaciones, criterio: 'Rmax ≤ 0.25f′c·Ag y Ru máx ≤ 0.35f′c·Ag · C.15.11.3' };
}

function memoriaCabezalHtml(d, r, meta) {
  const metodo = [
    'NSR-10 C.15.2.2–3, p. 299. La capacidad admisible del pilote proviene del estudio geotécnico. Cabezal rígido, B = (nx − 1)sx + 2·borde y L = (ny − 1)sy + 2·borde.',
    'En servicio se incluye el peso propio. Las reacciones se evalúan en los ejes de los pilotes. Al sumar cada fila se anula el efecto del momento ortogonal. Por simetría se comprueba el lado más cargado en cada combinación.',
    'C.15.5.3 y C.15.5.4, pp. 301–302. Método seccional. Vu = ΣRu·min(1, max(0, 0.5 + x/dp)), con x positiva fuera de la sección. Para el pilote más cargado Vu = Ru máxima. α = 40 en interior y 20 para el perímetro recortado del pilote.',
    'C.15.7, p. 302. Se descuentan empotramiento y recubrimiento al verificar la altura sobre el refuerzo. NSR-10 C.15.11.3, pp. 306–309, C.15-2 y C.15-3. Ag = π·dp²/4. Límites axiales de servicio y diseño de 0.25 y 0.35 veces f′c del pilote por Ag.',
    ...metodoArmado,
  ];
  const { filas, verificaciones } = resumenCabezal(d, r, true);
  const croquis = '<figure style="break-inside:avoid">' + plantaCabezal(d, r) +
    '<figcaption>Planta · B horizontal y L vertical. Los círculos indican pilotes y el rectángulo central, la columna.</figcaption></figure>';
  return documentoZapata(d, r, meta, metodo, filas, verificaciones, 'cabezal', croquis, null, desarrolloCabezal(d, r));
}

module.exports = { resumenCabezal, memoriaCabezalHtml, plantaCabezal };

function desarrolloCabezal(datos, r) {
  const { nx, ny, sx = 0, sy = 0, borde, dp, h, cx, cy, empotramiento = 100,
    PD, PL = 0, gammaHormigon = 24, MxD = 0, MxL = 0, MyD = 0, MyL = 0 } = datos;
  const { B, L, d, dX, dY, pilotes: n } = r, mat = materiales(datos);
  const filas = [];
  let grupo = 'Geometría y servicio';
  const paso = (nombre, formula, cuenta, valor, unidad = 'kN', cita = 'C.15.2.3') =>
    filas.push([grupo, nombre, cita, formula, cuenta, valor, unidad]);
  paso('Ancho', 'B = (nx − 1)·sx + 2·borde', `(${nx} − 1)·${sx} + 2·${borde}`, B, 'm');
  paso('Longitud', 'L = (ny − 1)·sy + 2·borde', `(${ny} − 1)·${sy} + 2·${borde}`, L, 'm');
  paso('Pilotes', 'n = nx·ny', `${nx}·${ny}`, n, '');
  paso('Peso del cabezal', 'W = γ·B·L·h', `${gammaHormigon}·${B}·${L}·${h}`, r.W);
  const Ps = PD + PL + r.W;
  paso('Carga de servicio', 'Ps = PD + PL + W', `${PD} + ${PL} + ${r.W}`, Ps);
  const ejes = [
    { eje: 'X', m: nx, filas: ny, s: sx, c: cx, di: dX, ancho: L, MD: MxD, ML: MxL },
    { eje: 'Y', m: ny, filas: nx, s: sy, c: cy, di: dY, ancho: B, MD: MyD, ML: MyL },
  ];
  // En retículas centradas de hasta tres líneas, solo las dos extremas contribuyen a Σx².
  for (const a of ejes) {
    a.radio = (a.m - 1) * a.s / 2;
    a.suma = 2 * a.filas * a.radio ** 2;
    if (a.m > 1) {
      paso('Distancia extrema ' + a.eje, 'u = (m − 1)·s/2', `(${a.m} − 1)·${a.s}/2`, a.radio, 'm');
      paso('Suma de cuadrados ' + a.eje, 'S = 2·nf·u²', `2·${a.filas}·${a.radio}²`, a.suma, 'm²');
    }
  }
  function reacciones(P, fd, fl, servicio) {
    const incrementos = ejes.map(({ eje, radio, suma, MD, ML }) => {
      if (!suma || !(MD || ML)) return 0;
      const inc = Math.abs(fd * MD + fl * ML) * radio / suma;
      paso('Incremento extremo ' + eje, 'ΔR = |fd·MD + fl·ML|·u/S',
        `|${fd}·${MD} + ${fl}·${ML}|·${radio}/${suma}`, inc);
      return inc;
    });
    const [ix, iy] = incrementos, max = P / n + ix + iy;
    paso('Pilote más cargado', 'Rmáx = P/n + ΔRx + ΔRy', `${P}/${n} + ${ix} + ${iy}`, servicio ? r.Rmax : max);
    if (servicio) paso('Pilote menos cargado', 'Rmín = P/n − ΔRx − ΔRy', `${P}/${n} − ${ix} − ${iy}`, r.Rmin);
    return { P, incrementos, max };
  }
  reacciones(Ps, 1, 1, true);
  const cargas = COMBINACIONES.map(([nombre, fd, fl]) => {
    grupo = 'Reacciones · ' + nombre;
    const P = fd * PD + fl * PL;
    paso('Axial mayorado', fl ? 'P = 1.2·PD + 1.6·PL' : 'P = 1.4·PD', `${fd}·${PD}` + (fl ? ` + ${fl}·${PL}` : ''), P, 'kN', 'C.9.2.1');
    return reacciones(P, fd, fl, false);
  });
  grupo = 'Envolvente de cargas';
  paso('Axial de diseño', 'Pu = máx(P1; P2)', `máx(${cargas.map(c => c.P).join('; ')})`, r.Pu);
  paso('Pilote mayorado', 'Ru = máx(R1; R2)', `máx(${cargas.map(c => c.max).join('; ')})`, r.RuMax);
  pasosCantos(filas, h, mat.rec, mat.db, dX, dY, d, empotramiento);
  function fraccion(nombre, distancia) {
    const f = Math.min(1, Math.max(0, 0.5 + distancia / dp));
    paso(nombre + (f === 0 ? ' · dentro' : f === 1 ? ' · fuera' : ' · parcial'),
      'f = mín(1; máx(0; 0.5 + t/dp))', `mín(1; máx(0; 0.5 + ${distancia}/${dp}))`, f, '', 'C.15.5.4');
    return f;
  }
  for (const [i, { eje, m, filas: nf, radio, c, di, ancho }] of ejes.entries()) {
    grupo = 'Cortante en ' + eje;
    const corte = r['cortante' + eje], flexion = r['flexion' + eje];
    const seccion = c / 2 + di / 1000;
    paso('Sección crítica', 'ucrit = 0.5·c + di/1000', `${c}/2 + ${di}/1000`, seccion, 'm', 'C.15.5');
    const signos = m === 1 ? [0] : m === 2 ? [1, -1] : [1, 0, -1];
    const factores = signos.map(signo => {
      const t = signo * radio - seccion;
      const linea = signo === 1 ? 'Exterior más cargada' : signo === -1 ? 'Exterior opuesta' : 'Central';
      paso(linea, 't = u − ucrit', `${signo * radio} − ${seccion}`, t, 'm', 'C.15.5.4');
      return fraccion(linea + ' (' + nf + ')', t);
    });
    // Al sumar una línea se cancela el momento ortogonal. Gobierna el lado de mayor reacción.
    const valores = cargas.map(({ P, incrementos }, j) => {
      const lineas = signos.map(signo => nf * (P / n + signo * incrementos[i]));
      const V = lineas.reduce((sum, R, k) => sum + R * factores[k], 0);
      paso('Fila crítica · ' + COMBINACIONES[j][0], 'F = nf·(P/n + ΔR)', `${nf}·(${P}/${n} + ${incrementos[i]})`, lineas[0]);
      paso('Corte · ' + COMBINACIONES[j][0], 'V = ΣFi·fi', lineas.map((R, k) => `${R}·${factores[k]}`).join(' + '), V, 'kN', 'C.15.5.4');
      return { V, F: lineas[0] };
    });
    paso(factores.every(f => !f) ? 'Ningún pilote fuera de la sección' : 'Cortante crítico', 'Vu = máx(0; V1; V2)',
      `máx(0; ${valores.map(v => v.V).join('; ')})`, corte.Vu, 'kN', 'C.15.5');
    pasosCorte(filas, grupo, corte, ancho, di, mat.fc, { limite: true });
    grupo = 'Flexión en ' + eje;
    paso('Momento en la cara', 'Mu = máx(F1; F2)·máx(0; u − 0.5·c)',
      `máx(${valores.map(v => v.F).join('; ')})·máx(0; ${radio} − ${c}/2)`, flexion.Mu, 'kN·m', 'C.15.4');
    pasosFlexion(filas, grupo, flexion, ancho, di, h, mat);
  }
  grupo = 'Punzonamiento de la columna';
  const pc = r.punzonamientoColumna, pp = r.punzonamientoPilote;
  paso('Perímetro crítico', 'bo = 2·[(cx + cy)·1000 + 2·d]', `2·[(${cx} + ${cy})·1000 + 2·${d}]`, pc.bo, 'mm', 'C.11.11');
  // Cada conjunto simétrico tiene reacción media Pu/n, incluso con momentos biaxiales.
  const clases = a => a.m === 1 ? [[0, 1]] : a.m === 2 ? [[a.radio, 2]] : [[a.radio, 2], [0, 1]];
  const terminos = [];
  for (const [x, mx] of clases(ejes[0])) for (const [y, my] of clases(ejes[1])) {
    const t = Math.max(x - (cx + d / 1000) / 2, y - (cy + d / 1000) / 2);
    paso('Distancia al perímetro', 't = máx(|x| − (cx + d/1000)/2; |y| − (cy + d/1000)/2)',
      `máx(${x} − (${cx} + ${d}/1000)/2; ${y} − (${cy} + ${d}/1000)/2)`, t, 'm', 'C.15.5.4');
    terminos.push(`${mx * my}·${fraccion(mx * my + (mx * my === 1 ? ' pilote' : ' pilotes'), t)}`);
  }
  paso('Cortante por simetría', 'Vu = Pu/n·Σni·fi', `${r.Pu}/${n}·(${terminos.join(' + ')})`, pc.Vu, 'kN', 'C.15.5.4');
  pasosPunzon(filas, grupo, pc, cx, cy, d, mat.fc);
  grupo = 'Punzonamiento del pilote más cargado';
  const interior = pp.tipo === 'interior', linea = Math.min(nx, ny) === 1;
  const circ = Math.PI * (dp + d / 1000);
  paso('Circunferencia', 'C = π·(dp + d/1000)', `π·(${dp} + ${d}/1000)`, circ, 'm', 'CR15.5');
  paso('Perímetro ' + pp.tipo, interior ? 'bo = C·1000' : `bo = mín(C; C/4 + 2·b${linea ? '; 2·b' : ''})·1000`,
    interior ? `${circ}·1000` : `mín(${circ}; ${circ}/4 + 2·${borde}${linea ? '; 2·' + borde : ''})·1000`, pp.bo, 'mm', 'CR15.5');
  pasosPunzon(filas, grupo, pp, dp, dp, d, mat.fc, interior ? 40 : 20);
  grupo = 'Capacidad axial del pilote';
  const Ag = Math.PI * (dp * 1000) ** 2 / 4;
  paso('Área bruta', 'Ag = π·(dp·1000)²/4', `π·(${dp}·1000)²/4`, Ag, 'mm²', 'C.15.11.3');
  for (const [nombre, k, valor] of [['Servicio', 0.25, r.pilote.limiteServicio], ['Mayorado', 0.35, r.pilote.limiteMayorado]]) {
    paso(nombre, `Plim = ${k}·f′c,p·Ag/1000`, `${k}·${datos.fcPilote ?? mat.fc}·${Ag}/1000`, valor, 'kN', 'C.15.11.3');
  }
  pasosUnion(filas, datos, r);
  return desarrollo(filas, datos, r);
}
