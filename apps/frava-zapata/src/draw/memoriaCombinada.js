const { filasCuantia } = require('./cuantiasZapata');
const { filasUnion, controlesUnion, pasosUnion } = require('./memoriaUnion');
const { COMBINACIONES, materiales } = require('../calc/armado');
const { desarrollo, pasosCantos, pasosCorte, pasosPunzon, pasosFlexion } = require('./desarrolloArmado');
const { deDetalle, control, num } = require('../../../frava-canal/src/draw/controlDocumento');
const { documentoZapata, metodoArmado, filasCorte, filasArmado, comprobarArmado } = require('./documentoZapata');

function resumenCombinada(d, r) {
  const cortes = [['Cortante', r.cortante], ['Punzonamiento de la columna 1', r.punzonamiento1],
    ['Punzonamiento de la columna 2', r.punzonamiento2]];
  const flexiones = [['Longitudinal inferior', r.longitudinalInferior], ['Longitudinal superior', r.longitudinalSuperior],
    ['Franja transversal 1', r.transversal1], ['Franja transversal 2', r.transversal2]];
  const filas = [
    ['Posición de la resultante', num(r.xResultante, 3), 'm'],
    ['Largo para presión uniforme', num(r.LIdeal, 2), 'm'],
    ['Excentricidad de la resultante', num(r.excentricidad, 3), 'm'],
    ['Carga total de servicio', num(r.Ptotal, 1), 'kN'],
    ['Presión máxima de servicio', num(r.qmax, 1), 'kPa'],
    ['Presión mínima de servicio', num(r.qmin, 1), 'kPa'],
    ['Presión de diseño qu', num(r.qu, 1), 'kPa'], ['Combinación para qu', r.combinacion],
  ];
  for (const [nombre, c] of cortes) {
    if (c.borde != null) filas.push([nombre, c.borde ? 'De borde' : 'Interior']);
    filas.push(...filasCorte(nombre, c));
  }
  for (const [nombre, f] of flexiones) {
    if (f.ancho != null) filas.push([nombre + ': ancho', num(f.ancho, 2), 'm']);
    filas.push(...filasArmado(nombre, f));
  }
  filas.push(['Acero transversal fuera de las franjas', num(r.transversalMinimo, 0), 'mm²/m']);
  filas.push(...filasUnion(r));
  const verificaciones = [
    ...controlesUnion(r),
    control('Presión máxima · C.15.2.2', r.qmax, d.qadm, 'kPa', r.cumplePresion, false, 1, 'qmax ≤ ' + num(d.qadm, 1) + ' kPa'),
    ...comprobarArmado(cortes, flexiones),
    deDetalle(control('Altura mínima · C.15.7', r.dT, 150, 'mm', r.cumpleAltura, true, 0, 'dT ≥ 150 mm')),
  ];
  verificaciones.push(...filasCuantia(d, r));
  return { filas, verificaciones };
}

function memoriaCombinadaHtml(d, r, meta) {
  const metodo = [
    'NSR-10 C.15.10, pp. 305–306. Se adopta una zapata rígida con presión lineal. La norma no fija el procedimiento. El proyectista valida esta hipótesis con el estudio geotécnico.',
    'C.15.2.2, p. 299. Se miden las abscisas desde el borde izquierdo. Los pesos de suelo y hormigón se consideran centrados. La longitud ideal corresponde a presión uniforme.',
    'Para cada combinación mayorada se integra w(x) = B·qu(x) lineal. V = ∫w dx − ΣPi y M = ∫V dx desde el borde hasta la sección. Las caras se numeran de izquierda a derecha. En la última se integra desde el extremo derecho. También se revisa el punto con V = 0 entre columnas.',
    'Punzonamiento por columna, Vu = Pu − q local media·A interior. α = 40 en interior y 30 en borde con perímetro abierto. Franja transversal de ancho cx + d recortado al borde, salvo ancho ingresado. Mu = (Pu/B)·[(B − cy)/2]²/2.',
    ...metodoArmado,
  ];
  const { filas, verificaciones } = resumenCombinada(d, r);
  const { pasos, diagramas } = desarrolloCombinada(d, r);
  return documentoZapata(d, r, meta, metodo, filas, verificaciones, 'combinada', '', null, pasos, diagramas);
}

module.exports = { diagramasLongitudinales, resumenCombinada, memoriaCombinadaHtml };

function desarrolloCombinada(datos, r) {
  const { L, B, h, a1, s, c1x, c1y, c2x, c2y, PD1, PL1 = 0, PD2, PL2 = 0,
    gammaHormigon = 24, gammaSuelo = 18, Df = h } = datos;
  const mat = materiales(datos), { d, dL, dT, Ptotal } = r;
  const filas = [];
  let grupo = 'Servicio · geometría y cargas';
  const paso = (nombre, formula, cuenta, valor, unidad = 'kN', cita = 'C.15.2.2') =>
    filas.push([grupo, nombre, cita, formula, cuenta, valor, unidad]);
  const x2 = a1 + s, Ps = PD1 + PL1 + PD2 + PL2, e = Ps * r.excentricidad / Ptotal;
  paso('Eje de columna 2', 'x2 = a1 + s', `${a1} + ${s}`, x2, 'm');
  paso('Área de apoyo', 'A = B·L', `${B}·${L}`, B * L, 'm²');
  paso('Carga de columnas', 'Ps = PD1 + PL1 + PD2 + PL2', `${PD1} + ${PL1} + ${PD2} + ${PL2}`, Ps);
  paso('Hormigón y suelo', 'W = γh·A·h + γs·(A − cx1·cy1 − cx2·cy2)·(Df − h)',
    `${gammaHormigon}·${B * L}·${h} + ${gammaSuelo}·(${B * L} − ${c1x}·${c1y} − ${c2x}·${c2y})·(${Df} − ${h})`, r.W);
  paso('Total', 'P = Ps + W', `${Ps} + ${r.W}`, Ptotal);
  paso('Resultante', 'xR = (P1·a1 + P2·x2)/Ps', `((${PD1} + ${PL1})·${a1} + (${PD2} + ${PL2})·${x2})/${Ps}`, r.xResultante, 'm');
  paso('Largo para presión uniforme', 'Lideal = 2·xR', `2·${r.xResultante}`, r.LIdeal, 'm');
  paso('Excentricidad de columnas', 'ex = xR − L/2', `${r.xResultante} − ${L}/2`, r.excentricidad, 'm');
  paso('Con pesos centrados', 'e = Ps·ex/P', `${Ps}·${r.excentricidad}/${Ptotal}`, e, 'm');
  for (const [signo, nombre, q] of [['+', 'máxima', r.qmax], ['−', 'mínima', r.qmin]]) {
    paso('Presión ' + nombre, `q = P/A·(1 ${signo} 6·|e|/L)`, `${Ptotal}/${B * L}·(1 ${signo} 6·|${e}|/${L})`, q, 'kPa');
  }
  pasosCantos(filas, h, mat.rec, mat.db, dL, dT, d, 0, ['dL', 'dT']);
  const caras = [a1 - c1x / 2, a1 + c1x / 2, x2 - c2x / 2, x2 + c2x / 2];
  const secciones = caras.map((x, i) => x + (i % 2 ? 1 : -1) * dL / 1000);
  const cortes = secciones.filter(x => x > 0 && x < L &&
    (secciones[1] <= secciones[2] + 1e-9 || x <= caras[1] || x >= caras[2]));
  const momentos = [], fuerzas = [], presiones = [], cargas = [];
  for (const [nombre, fd, fl] of COMBINACIONES) {
    grupo = 'Diseño · ' + nombre;
    const P1 = fd * PD1 + fl * PL1, P2 = fd * PD2 + fl * PL2, R = P1 + P2;
    const eu = (P1 * a1 + P2 * x2) / R - L / 2;
    const q0 = R / (B * L) * (1 - 6 * eu / L), q1 = R / (B * L) * (1 + 6 * eu / L);
    const w = B * q0, k = B * (q1 - q0) / L;
    cargas.push({ P1, P2, q0, q1, w, k, nombre });
    presiones.push(q0, q1);
    for (const [i, PD, PL, P] of [[1, PD1, PL1, P1], [2, PD2, PL2, P2]]) {
      paso('Columna ' + i, `P${i} = ${fd}·D` + (fl ? ' + 1.6·L' : ''), `${fd}·${PD}` + (fl ? ` + 1.6·${PL}` : ''), P, 'kN', 'C.9.2.1');
    }
    paso('Resultante mayorada', 'R = P1 + P2', `${P1} + ${P2}`, R, 'kN', 'C.9.2.1');
    const integrar = (concepto, formula, cuenta, valor, unidad) => paso(concepto, formula, cuenta, valor, unidad, 'Presión lineal');
    integrar('Excentricidad', 'eu = (P1·a1 + P2·x2)/R − L/2', `(${P1}·${a1} + ${P2}·${x2})/${R} − ${L}/2`, eu, 'm');
    integrar('Borde izquierdo', 'q0 = R/A·(1 − 6·eu/L)', `${R}/${B * L}·(1 − 6·${eu}/${L})`, q0, 'kPa');
    integrar('Borde derecho', 'q1 = R/A·(1 + 6·eu/L)', `${R}/${B * L}·(1 + 6·${eu}/${L})`, q1, 'kPa');
    integrar('Carga lineal inicial', 'w0 = B·q0', `${B}·${q0}`, w, 'kN/m');
    integrar('Pendiente', 'k = B·(q1 − q0)/L', `${B}·(${q1} − ${q0})/${L}`, k, 'kN/m²');
    for (const x of cortes) {
      const i = secciones.indexOf(x);
      const signo = i % 2 ? '+' : '−';
      integrar('Sección junto a cara ' + (i + 1), `x = xeje ${signo} cx/2 ${signo} dL/1000`,
        `${i < 2 ? a1 : x2} ${signo} ${i < 2 ? c1x : c2x}/2 ${signo} ${dL}/1000`, x, 'm');
      const P = (x >= a1 ? P1 : 0) + (x >= x2 ? P2 : 0);
      const V = w * x + k * x ** 2 / 2 - P;
      // Integrar desde la presión media evita redondear w0 antes de restar las cargas puntuales.
      integrar('Corte a dL de la cara', 'V(x) = R·x/L + k·x·(x − L)/2 − ΣPi',
        `${R}·${x}/${L} + ${k}·${x}·(${x} − ${L})/2 − ${P}`, V, 'kN');
      fuerzas.push(Math.abs(V));
    }
    const x0 = 2 * P1 / (w + Math.sqrt(Math.max(0, w ** 2 + 2 * k * P1)));
    const puntos = [...caras];
    if (a1 < x0 && x0 < x2) {
      integrar('Sección de cortante nulo', 'x0 = 2·P1/(w0 + √(w0² + 2·k·P1))',
        `2·${P1}/(${w} + √(${w}² + 2·${k}·${P1}))`, x0, 'm');
      puntos.push(x0);
    }
    cargas.at(-1).puntos = puntos;
    for (const [i, x] of puntos.entries()) {
      // Desde el borde libre más próximo en los voladizos para evitar restas de términos grandes.
      const brazo = i === 3 ? L - x : x, wi = i === 3 ? B * q1 : w, ki = i === 3 ? -k : k;
      const entre = i !== 0 && i !== 3;
      const M = wi * brazo ** 2 / 2 + ki * brazo ** 3 / 6 - (entre ? P1 * (x - a1) : 0);
      integrar(i === 4 ? 'Momento con V nulo' : 'Momento en cara ' + (i + 1),
        i === 3 ? 'M = B·q1·(L − x)²/2 − k·(L − x)³/6' : 'M = w0·x²/2 + k·x³/6' + (entre ? ' − P1·(x − a1)' : ''),
        i === 3 ? `${B}·${q1}·(${L} − ${x})²/2 − (${k})·(${L} − ${x})³/6` :
          `${w}·${x}²/2 + ${k}·${x}³/6` + (entre ? ` − ${P1}·(${x} − ${a1})` : ''), M, 'kN·m');
      momentos.push(M);
    }
  }
  grupo = 'Envolvente longitudinal';
  paso('Presión de diseño', 'qu = máx(q0; q1) de ambas combinaciones', `máx(${presiones.join('; ')})`, r.qu, 'kPa', 'C.15.10');
  paso(cortes.length ? 'Cortante crítico' : 'Sin secciones a dL dentro de la base', 'Vu = máx(0; |Vi|)',
    cortes.length ? `máx(0; ${fuerzas.join('; ')})` : `0·${r.qu}`, r.cortante.Vu, 'kN', 'C.15.5');
  pasosCorte(filas, grupo, r.cortante, B, dL, mat.fc, { limite: true });
  for (const [lado, f, signo] of [['inferior', r.longitudinalInferior, 1], ['superior', r.longitudinalSuperior, -1]]) {
    grupo = 'Longitudinal ' + lado;
    paso('Momento crítico', signo > 0 ? 'Mu = máx(0; Mi)' : 'Mu = máx(0; −Mi)',
      `máx(0; ${momentos.map(m => signo * m).join('; ')})`, f.Mu, 'kN·m', 'C.15.4');
    pasosFlexion(filas, grupo, f, B, dL, h, mat);
  }
  for (const [i, x, cx, cy] of [[1, a1, c1x, c1y], [2, x2, c2x, c2y]]) {
    grupo = 'Punzonamiento · columna ' + i;
    const p = r['punzonamiento' + i], f = r['transversal' + i], Pu = r['Pu' + i];
    const izq = Math.max(0, x - cx / 2 - d / 2000), der = Math.min(L, x + cx / 2 + d / 2000);
    const b1 = der - izq, b2 = cy + d / 1000, centro = (izq + der) / 2;
    const punzon = (nombre, formula, cuenta, valor, unidad = 'm') => paso(nombre, formula, cuenta, valor, unidad, 'C.15.5');
    punzon('Longitud interior', 'b1 = mín(L; x + cx/2 + d/2000) − máx(0; x − cx/2 − d/2000)',
      `mín(${L}; ${x} + ${cx}/2 + ${d}/2000) − máx(0; ${x} − ${cx}/2 − ${d}/2000)`, b1);
    punzon('Ancho interior', 'b2 = cy + d/1000', `${cy} + ${d}/1000`, b2);
    punzon('Centro del área', 'xm = (xi + xd)/2', `(${izq} + ${der})/2`, centro);
    punzon(p.borde ? 'Perímetro abierto' : 'Perímetro cerrado', p.borde ? 'bo = (2·b1 + b2)·1000' : 'bo = 2·(b1 + b2)·1000',
      p.borde ? `(2·${b1} + ${b2})·1000` : `2·(${b1} + ${b2})·1000`, p.bo, 'mm');
    const valores = cargas.map(({ q0, q1, ...P }, j) => {
      const V = P['P' + i] - (q0 + (q1 - q0) * centro / L) * b1 * b2;
      punzon(COMBINACIONES[j][0], 'V = Pi − [q0 + (q1 − q0)·xm/L]·b1·b2',
        `${P['P' + i]} − [${q0} + (${q1} − ${q0})·${centro}/${L}]·${b1}·${b2}`, V, 'kN');
      return V;
    });
    punzon('Cortante crítico', 'Vu = máx(0; V1; V2)', `máx(0; ${valores.join('; ')})`, p.Vu, 'kN');
    pasosPunzon(filas, grupo, p, cx, cy, d, mat.fc, p.borde ? 30 : 40);
    grupo = 'Franja transversal ' + i;
    paso('Carga mayorada', 'Pu = máx(Pi,1; Pi,2)', `máx(${cargas.map(c => c['P' + i]).join('; ')})`, Pu, 'kN', 'C.9.2.1');
    paso('Momento en la cara', 'Mu = Pu/B·[(B − cy)/2]²/2', `${Pu}/${B}·[(${B} − ${cy})/2]²/2`, f.Mu, 'kN·m', 'C.15.4');
    pasosFlexion(filas, grupo, f, f.ancho, dT, h, mat);
  }
  grupo = 'Fuera de las franjas';
  paso('Acero transversal', 'As/m = As,mín,1/bfranja', `${r.transversal1.AsMin}/${r.transversal1.ancho}`, r.transversalMinimo, 'mm²/m', 'C.7.12.2.1');
  pasosUnion(filas, datos, r);
  return { pasos: desarrollo(filas, datos, r), diagramas: diagramasCombinada(cargas, L, a1, x2, cortes, r) };
}

// Conservar ambos lados de cada salto de V y las abscisas exactas usadas en el desarrollo.
function diagramasCombinada(cargas, L, x1, x2, cortes, r) {
  const curvas = cargas.map(({ w, k, P1, P2, puntos }) => {
    const xs = [...new Set([...puntos, ...cortes, x1, x2, ...Array.from({ length: 81 }, (_, i) => L * i / 80)])].sort(
        (a, b) => a - b);
    return xs.flatMap(x => {
      const V = w * x + k * x * x / 2 - (x >= x1 ? P1 : 0) - (x >= x2 ? P2 : 0);
      const M = w * x * x / 2 + k * x ** 3 / 6 - P1 * Math.max(0, x - x1) - P2 * Math.max(0, x - x2);
      const salto = x === x1 ? P1 : x === x2 ? P2 : 0;
      return salto ? [{ x, V: V + salto, M }, { x, V, M }] : [{ x, V, M }];
    });
  });
  return diagramasLongitudinales(curvas, cargas, L, cortes, r);
}

function diagramasLongitudinales(curvas, cargas, L, cortes, r, enlace = false) {
  const { AGUA, OBRA, TINTA, LINEA } = require('../../../frava-canal/src/draw/vista3d');
  const colores = [AGUA, OBRA];
  const texto = (x, y, t, color = TINTA, ancla = 'middle') =>
      `<text x="${x}" y="${y}" font-size="10" fill="${color}" text-anchor="${ancla}">${t}</text>`;
  const X = x => 52 + 285 * x / L;
  return ['V', 'M']
      .map(id => {
        const esV = id === 'V', unidad = esV ? 'kN' : 'kN·m';
        const valores = curvas.flat().map(p => p[id]);
        const min = Math.min(...valores), max = Math.max(...valores);
        const Y = v => 145 - 118 * (v - min) / (max - min);
        const rotulo = enlace ? (esV ? 'Vu de diseño ' + num(r.cortante.Vu) :
          'Mu superior ' + num(r.superior.Mu) + ' · inferior ' + num(r.inferior.Mu)) : esV ? 'Vu máx. a dL de las caras · ' + r.cortante.Vu.toFixed(1) :
                             'Mu máx. inferior ' + r.longitudinalInferior.Mu.toFixed(1) + ' · superior ' +
                r.longitudinalSuperior.Mu.toFixed(1);
        const svg = [texto(12, 13, id + ' (' + unidad + ')', TINTA, 'start'), texto(337, 13, 'x (m)', TINTA, 'end')];
        for (let i = 0; i <= 4; i++) {
          const v = min + (max - min) * i / 4, x = L * i / 4;
          svg.push(
              texto(48, Y(v) + 3, v.toFixed(1), TINTA, 'end'), texto(X(x), 159, x.toFixed(2)),
              `<path d="M52 ${Y(v)}H337M${X(x)} 27V145" stroke="${LINEA}" fill="none"/>`);
        }
        svg.push(`<path d="M52 ${Y(0)}H337" stroke="${TINTA}"/>`);
        curvas.forEach((curva, i) => {
          const pts = curva.map(p => X(p.x).toFixed(2) + ',' + Y(p[id]).toFixed(2));
          svg.push(
              `<polyline points="${pts.join(' ')}" fill="none" stroke="${colores[i]}" stroke-width="1.6"/>`,
              texto(110 + i * 140, 177, cargas[i].nombre, colores[i]));
          const secciones = esV ? cortes : cargas[i].puntos;
          for (const p of curva) {
            if (!secciones.includes(p.x)) continue;
            const demanda = esV ? r.cortante.Vu : enlace ? r.superior.Mu : p.M > 0 ? r.longitudinalInferior.Mu : r.longitudinalSuperior.Mu;
            if (demanda > 0 && Math.abs(Math.abs(p[id]) - demanda) < demanda * 1e-8) {
              svg.push(`<circle cx="${X(p.x)}" cy="${Y(p[id])}" r="3.2" fill="${colores[i]}" stroke="white"/>`);
            }
          }
        });
        return `<figure><h3>${esV ? 'Cortante' : 'Momento'} longitudinal</h3>
      <svg xmlns="http://www.w3.org/2000/svg" width="500" viewBox="0 0 360 205">${svg.join('')}${
            texto(180, 196, rotulo + ' ' + unidad)}</svg>
      <figcaption>Geometría fija. Abscisa desde el borde izquierdo. Los puntos indican las secciones que rigen el diseño. ${
            enlace ? 'Estática desde el lindero con tracción superior positiva. El peso del tramo libre se verifica aparte.' :
            esV ? 'Los saltos corresponden a las cargas de las columnas.' :
                  'El diseño considera las caras y el punto de cortante nulo entre ejes.'}</figcaption></figure>`;
      })
      .join('');
}
