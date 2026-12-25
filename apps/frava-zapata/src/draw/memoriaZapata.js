const { COMBINACIONES, materiales } = require('../calc/armado');
const { deDetalle, control, num, desarrolloHtml } = require('../../../frava-canal/src/draw/controlDocumento');
const { documentoZapata, comprobarArmado, minimo, filasCorte } = require('./documentoZapata');

const resistencia = a => Math.min(a.phiPnbColumna, a.phiPnbZapata);
const cortantes = [['Cortante en X', 'cortanteX'], ['Cortante en Y', 'cortanteY'], ['Punzonamiento', 'punzonamiento']];

function filasZapata(r) {
  const filas = [];
  if (r.B != null) filas.push(['Ancho B', num(r.B, 2), 'm'], ['Largo L', num(r.L, 2), 'm'], ['Altura h', num(r.h, 2), 'm']);
  filas.push(['Carga total de servicio', num(r.Ptotal, 1), 'kN'],
    ['Presión máxima de servicio', num(r.qmax, 1), 'kPa'], ['Presión mínima de servicio', num(r.qmin, 1), 'kPa'],
    ['Presión de diseño qu', num(r.qu, 1), 'kPa'], ['Combinación para qu', r.combinacion]);
  for (const [nombre, k] of cortantes) {
    filas.push(...filasCorte(nombre, r[k]));
  }
  for (const eje of ['X', 'Y']) {
    const f = r['flexion' + eje];
    filas.push(['Momento de diseño en ' + eje, num(f.Mu, 1), 'kN·m'],
      ['Acero en ' + eje, num(f.As, 0), 'mm²'], ['Barras en ' + eje, num(f.barras, 0)],
      ['Separación en ' + eje, num(f.separacion, 0), 'mm']);
  }
  filas.push(['Axial de diseño Pu', num(r.Pu, 1), 'kN'],
    ['Aplastamiento: φPnb', num(resistencia(r.aplastamiento), 0), 'kN'],
    ['Acero mínimo de pasadores', num(r.aplastamiento.AsPasadores, 0), 'mm²'],
    ['Canto útil dy', num(r.dy, 1), 'mm'], ['Longitud de desarrollo', num(r.desarrollo.ld, 0), 'mm'],
    ['Disponible en X', num(r.desarrollo.disponibleX, 0), 'mm'], ['Disponible en Y', num(r.desarrollo.disponibleY, 0), 'mm']);
  return filas;
}

function verificacionesZapata(d, r) {
  return [
    control('Presión máxima · C.15.2.2', r.qmax, d.qadm, 'kPa', r.cumplePresion, false, 1, 'qmax ≤ ' + num(d.qadm, 1) + ' kPa'),
    control('Contacto total · criterio de proyecto', r.ex / (r.B ?? d.B) + r.ey / (r.L ?? d.L), 1/6, '', r.contactoTotal, false, 5, 'ex/B + ey/L ≤ 1/6'),
    ...comprobarArmado(cortantes.map(([nombre, k]) => [nombre, r[k]]), [['Flexión en X', r.flexionX], ['Flexión en Y', r.flexionY]], d, true),
    control('Aplastamiento', r.Pu, resistencia(r.aplastamiento), 'kN', r.aplastamiento.cumple, false, 1, 'Pu ≤ ' + num(resistencia(r.aplastamiento), 1) + ' kN'),
    deDetalle(control('Altura mínima · C.15.7', r.dy, 150, 'mm', r.cumpleAltura, true, 0, 'dy ≥ 150 mm')),
    control('Desarrollo recto · C.15.6', Math.min(r.desarrollo.disponibleX, r.desarrollo.disponibleY), r.desarrollo.ld, 'mm',
      r.desarrollo.cumple ? 'Cumple' : 'Aviso', true, 0, 'Disponible en ambos ejes ≥ ' + num(r.desarrollo.ld, 0) + ' mm' + (r.desarrollo.cumple ? '' : ' · Requiere gancho')),
  ];
}

function memoriaZapataHtml(d, r, meta) {
  const metodo = [
    'ACI 318-08, según el texto de NSR-10 Título C. Zapata aislada rectangular con columna rectangular centrada. Solo cargas muerta y viva, sin viento ni sismo. Se excluyen zapatas combinadas.',
    'Servicio · NSR-10 C.15.2.2, p. 299. Se compara qmax con qadm bruto del estudio geotécnico.',
    'MAN-4 pp. 6–7 y MI-CIC p. 3. El contacto total exige ex/B + ey/L ≤ 1/6 por criterio de proyecto (EST-016 §2.11, p. 32). Con despegue uniaxial la presión es triangular con qmin = 0. Se excluye el despegue biaxial.',
    'NSR-10 C.15.2.1 y C.9.2.1, pp. 299 y 133. C.9-1 y C.9-2 aplicadas al axial y momentos de columna, sin peso propio. Pueden gobernar combinaciones distintas para Pu y qu. Se aplica qu uniformemente.',
    'Cantos en mm, barras X abajo. Resistencias en N con MPa y mm. NSR-10 C.9.3.2, pp. 135–137.',
    'Cortante · NSR-10 C.15.5 y C.11-3, pp. 301 y 180. Se verifica a un canto útil de la cara en cada eje.',
    'Punzonamiento · NSR-10 C.11.11.2.1 (C.11-31 a C.11-33), pp. 215–217. Columna interior, β es la razón entre lados mayor y menor. Si el perímetro a d/2 de la cara no cabe en la base, se toma Vu nulo.',
    'Flexión en la cara · NSR-10 C.15.4, pp. 300–301 y C.10.2.7. Se supone control por tracción, φ = 0.90. Se resuelve Mu = φ·As·fy·(di − a/2), con a = As·fy/(0.85·f′c·b).',
    minimo + ' En planta rectangular, la fracción central del acero corto es γs = 2/(lado largo/lado corto + 1) = ' + num(r.gammaS) + '.',
    'Aplastamiento · NSR-10 C.10.14.1 y C.15.8, pp. 174 y 302. Se considera el área máxima concéntrica y semejante a la columna. Rige la menor resistencia.',
    'NSR-10 C.15.7, p. 302 y C.15.6, tabla C.12.2.2, pp. 230–236. dy ≥ 150 mm. Caso favorable, ψ = 1. K = 2.1 para db ≤ 20 mm y 1.7 para diámetros mayores. Si vuelo − rec < ℓd se requiere gancho, sin afectar el veredicto.',
  ];
  if (r.B != null) metodo.push('Tanteo en pasos de 5 cm desde hMin hasta 2 m. Para cada altura se toma el menor B hasta 10 m con presión y contacto admisibles, redondeando L hacia arriba y usando Df efectiva = max(Df, h). Se aumenta h por cortante, punzonamiento, flexión o altura mínima. El aplastamiento se verifica aparte.');
  const { B = d.B, L = d.L, h = d.h, Ptotal, ex, ey, qu, dx, dy, d: canto } = r;
  const { cx, cy, PD, PL = 0, MxD = 0, MyD = 0, MxL = 0, MyL = 0,
    gammaHormigon = 24, gammaSuelo = 18, Df = h } = d;
  const { fc, fy, rec, db } = materiales(d);
  const servicio = 'Carga de servicio', contacto = 'Excentricidades y contacto';
  const filas = [
    [servicio, 'Peso propio', 'C.15.2.2', 'Wz = γh·B·L·h', `${gammaHormigon}·${B}·${L}·${h}`, num(r.Wzapata), 'kN'],
    [servicio, 'Peso del suelo', 'C.15.2.2', 'Ws = γs·(B·L − cx·cy)·(Df − h)',
      `${gammaSuelo}·(${B}·${L} − ${cx}·${cy})·(${Math.max(Df, h)} − ${h})`, num(r.Wsuelo), 'kN'],
    [servicio, 'Carga total', 'C.15.2.2', 'P = PD + PL + Wz + Ws',
      `${PD} + ${PL} + ${r.Wzapata} + ${r.Wsuelo}`, num(Ptotal), 'kN'],
    [contacto, 'Excentricidad X', 'MAN-4', 'ex = |MxD + MxL|/P', `|${MxD} + ${MxL}|/${Ptotal}`, num(ex, 6), 'm'],
    [contacto, 'Excentricidad Y', 'MAN-4', 'ey = |MyD + MyL|/P', `|${MyD} + ${MyL}|/${Ptotal}`, num(ey, 6), 'm'],
    [contacto, 'Contacto total', 'EST-016 §2.11', 'i = ex/B + ey/L', `${ex}/${B} + ${ey}/${L}`, num(ex / B + ey / L, 6), ''],
  ];
  if (r.contactoTotal) {
    for (const [nombre, signo, valor] of [['máxima', '+', r.qmax], ['mínima', '−', r.qmin]]) {
      filas.push([contacto, 'Presión ' + nombre, 'MI-CIC', `q = P/(B·L)·[1 ${signo} (6·ex/B + 6·ey/L)]`,
        `${Ptotal}/(${B}·${L})·[1 ${signo} (6·${ex}/${B} + 6·${ey}/${L})]`, num(valor), 'kPa']);
    }
  } else {
    filas.push([contacto, 'Presión máxima triangular', 'MI-CIC',
      ey === 0 ? 'qmáx = 2·P/[3·L·(B/2 − ex)]' : 'qmáx = 2·P/[3·B·(L/2 − ey)]',
      `2·${Ptotal}/[3·${ey === 0 ? L : B}·(${ey === 0 ? B : L}/2 − ${ey === 0 ? ex : ey})]`, num(r.qmax), 'kPa']);
  }

  const cargas = 'Combinaciones de diseño';
  const combinaciones = [];
  for (const [nombre, fd, fl] of COMBINACIONES) {
    const acciones = { nombre };
    combinaciones.push(acciones);
    for (const [magnitud, muerto, vivo, unidad] of [['P', PD, PL, 'kN'], ['Mx', MxD, MxL, 'kN·m'], ['My', MyD, MyL, 'kN·m']]) {
      acciones[magnitud] = fd * muerto + fl * vivo;
      filas.push([cargas, nombre + ' · ' + magnitud, fl ? 'C.9-2' : 'C.9-1',
        `${magnitud} = ${fd}·${magnitud}D` + (fl ? ` + ${fl}·${magnitud}L` : ''),
        `${fd}·${muerto}` + (fl ? ` + ${fl}·${vivo}` : ''), num(acciones[magnitud], 5), unidad]);
    }
  }
  filas.push([cargas, 'Axial de diseño', 'C.15.2.1', 'Pu = máx(P1; P2)', `máx(${combinaciones.map(c => c.P).join('; ')})`, num(r.Pu), 'kN']);
  // El motor identifica la combinación que rige qu. Su contacto puede diferir del de servicio.
  const { P, Mx: mx, My: my } = combinaciones.find(c => c.nombre === r.combinacion);
  const contactoDiseno = Math.abs(mx) / P / B + Math.abs(my) / P / L;
  const total = contactoDiseno <= 1/6 + 1e-12;
  filas.push([cargas, 'Contacto · ' + r.combinacion, 'MAN-4', 'i = |Mx|/P/B + |My|/P/L',
    `|${mx}|/${P}/${B} + |${my}|/${P}/${L}`, num(contactoDiseno, 6), '']);
  filas.push([cargas, 'Presión · ' + r.combinacion, 'C.15.2.1',
    total ? 'qu = (P + 6·|Mx|/B + 6·|My|/L)/(B·L)' : my === 0 ? 'qu = 2·P/[3·L·(B/2 − |Mx|/P)]' : 'qu = 2·P/[3·B·(L/2 − |My|/P)]',
    total ? `(${P} + 6·|${mx}|/${B} + 6·|${my}|/${L})/(${B}·${L})`
      : `2·${P}/[3·${my === 0 ? L : B}·(${my === 0 ? B : L}/2 − |${my === 0 ? mx : my}|/${P})]`, num(qu, 5), 'kPa']);

  for (const [nombre, factor, valor] of [['dx', 0.5, dx], ['dy', 1.5, dy], ['d', 1, canto]]) {
    filas.push(['Cantos útiles', nombre, 'Geometría', `${nombre} = h·1000 − rec − ${factor}·db`,
      `${h}·1000 − ${rec} − ${factor}·${db}`, num(valor), 'mm']);
  }
  const ejes = [
    { eje: 'X', lado: 'B', largo: B, columna: cx, ancho: L, di: dx, vuelo: (B - cx) / 2 },
    { eje: 'Y', lado: 'L', largo: L, columna: cy, ancho: B, di: dy, vuelo: (L - cy) / 2 },
  ];
  for (const { eje, lado, largo, columna, ancho, di, vuelo } of ejes) {
    const grupo = 'Cortante en ' + eje, corte = r['cortante' + eje];
    filas.push(
      [grupo, 'Vuelo', 'Geometría', `v = (${lado} − c${eje.toLowerCase()})/2`, `(${largo} − ${columna})/2`, num(vuelo, 5), 'm'],
      [grupo, 'Cortante de diseño', 'C.15.5', 'Vu = qu·b·máx(0; v − di/1000)',
        `${num(qu, 6)}·${ancho}·máx(0; ${vuelo} − ${di}/1000)`, num(corte.Vu), 'kN'],
      [grupo, 'Resistencia', 'C.11-3', 'φVc = 0.75·0.17·√f′c·(b·1000)·di/1000',
        `0.75·0.17·√${fc}·(${ancho}·1000)·${di}/1000`, num(corte.phiVc), 'kN']);
  }
  const punzon = 'Punzonamiento', { bo, Vu, phiVc } = r.punzonamiento;
  const cabe = cx + canto / 1000 < B && cy + canto / 1000 < L;
  const beta = Math.max(cx, cy) / Math.min(cx, cy);
  const base = 0.75 * Math.sqrt(fc) * bo * canto / 1000;
  const limites = [0.17 * (1 + 2 / beta) * base, 0.083 * (40 * canto / bo + 2) * base, 0.33 * base];
  filas.push(
    [punzon, 'Perímetro crítico', 'C.11.11.2.1', 'bo = 2·[(cx + cy)·1000 + 2·d]',
      `2·[(${cx} + ${cy})·1000 + 2·${canto}]`, num(bo), 'mm'],
    [punzon, cabe ? 'Cortante de diseño' : 'Perímetro fuera de la base', 'C.15.5',
      cabe ? 'Vu = qu·máx(0; B·L − (cx + d/1000)·(cy + d/1000))' : 'Vu = qu·0',
      cabe ? `${num(qu, 6)}·máx(0; ${B}·${L} − (${cx} + ${canto}/1000)·(${cy} + ${canto}/1000))` : `${num(qu, 6)}·0`, num(Vu), 'kN'],
    [punzon, 'Relación de lados', 'C.11-31', 'β = máx(cx; cy)/mín(cx; cy)',
      `máx(${cx}; ${cy})/mín(${cx}; ${cy})`, num(beta, 6), ''],
    [punzon, 'Producto común', 'C.11.11.2.1', 'F = 0.75·√f′c·bo·d/1000',
      `0.75·√${fc}·${bo}·${canto}/1000`, num(base, 5), 'kN'],
    [punzon, 'Por forma', 'C.11-31', 'V1 = 0.17·(1 + 2/β)·F',
      `0.17·(1 + 2/${beta})·${base}`, num(limites[0]), 'kN'],
    [punzon, 'Por perímetro', 'C.11-32', 'V2 = 0.083·(40·d/bo + 2)·F',
      `0.083·(40·${canto}/${bo} + 2)·${base}`, num(limites[1]), 'kN'],
    [punzon, 'Límite superior', 'C.11-33', 'V3 = 0.33·F', `0.33·${base}`, num(limites[2]), 'kN'],
    [punzon, 'Resistencia', 'C.11.11.2.1', 'φVc = mín(V1; V2; V3)',
      `mín(${limites.map(v => num(v, 5)).join('; ')})`, num(phiVc), 'kN']);

  for (const { eje, ancho, di, vuelo } of ejes) {
    const grupo = 'Flexión en ' + eje, f = r['flexion' + eje];
    const b = ancho * 1000;
    filas.push([grupo, 'Momento en la cara', 'C.15.4', 'Mu = qu·b·v²/2',
      `${num(qu, 6)}·${ancho}·${vuelo}²/2`, num(f.Mu, 5), 'kN·m']);
    if (f.AsReq != null) {
      const k = fy / (1.7 * fc * b); // mm⁻¹, se muestra en m⁻¹ para conservar precisión.
      const disc = di ** 2 - 4 * k * (f.Mu * 1e6 / 0.9) / fy;
      filas.push(
        [grupo, 'Coeficiente del bloque', 'C.10.2.7', 'k = fy/(1.7·f′c·b)',
          `${fy}/(1.7·${fc}·${ancho})`, num(k * 1000, 6), '1/m'],
        [grupo, 'Discriminante', 'C.10.2.7', 'Δ = di² − 4·(k/1000)·Mu·10^6/(0.90·fy)',
          `${di}² − 4·(${num(k * 1000, 6)}/1000)·${num(f.Mu, 6)}·10^6/(0.90·${fy})`, num(disc, 6), 'mm²'],
        [grupo, 'Acero requerido', 'C.10.2.7', 'As,req = (di − √Δ)/(2·k/1000)',
          `(${di} − √(${num(disc, 6)}))/(2·${num(k * 1000, 6)}/1000)`, num(f.AsReq), 'mm²']);
    }
    const rho = fy < 420 ? '0.0020' : `máx(0.0014; 0.0018·420/${fy})`;
    filas.push([grupo, 'Acero mínimo', 'C.7.12.2.1', 'As,mín = ρmín·h·1000·b·1000',
      `${rho}·${h}·1000·${ancho}·1000`, num(f.AsMin), 'mm²']);
    if (f.barras == null) continue;
    filas.push(
      [grupo, 'Acero adoptado', 'C.10.5.4', 'As = máx(As,req; As,mín)', `máx(${num(f.AsReq, 6)}; ${f.AsMin})`, num(f.As), 'mm²'],
      [grupo, 'Número de barras', 'Una capa por eje', 'n = máx(2; ⌈As/(π·db²/4)⌉; ⌈(b·1000 − 2·rec − db)/mín(3·h·1000; 450)⌉ + 1)',
        `máx(2; ⌈${num(f.As, 6)}/(π·${db}²/4)⌉; ⌈(${ancho}·1000 − 2·${rec} − ${db})/mín(3·${h}·1000; 450)⌉ + 1)`, f.barras, ''],
      [grupo, 'Acero provisto', 'C.15.4', 'As,p = n·π·db²/4',
        `${f.barras}·π·${db}²/4`, num(f.barras * Math.PI * db ** 2 / 4), 'mm²'],
      [grupo, 'Separación', 'Geometría', 's = (b·1000 − 2·rec − db)/(n − 1)',
        `(${ancho}·1000 − 2·${rec} − ${db})/(${f.barras} − 1)`, num(f.separacion), 'mm']);
  }

  const apoyo = 'Aplastamiento', a = r.aplastamiento, A1 = cx * cy * 1e6;
  const anclaje = 'Desarrollo del refuerzo', ld = r.desarrollo;
  filas.push(
    [apoyo, 'Área cargada', 'C.10.14.1', 'A1 = cx·cy·10^6', `${cx}·${cy}·10^6`, num(A1), 'mm²'],
    [apoyo, 'Columna', 'C.10.14.1', 'φPnb = 0.65·0.85·f′c,col·A1/1000',
      `0.65·0.85·${d.fcColumna ?? fc}·${A1}/1000`, num(a.phiPnbColumna), 'kN'],
    [apoyo, 'Zapata', 'C.10.14.1', 'φPnb = 0.65·0.85·f′c·A1·mín(2; B/cx; L/cy)/1000',
      `0.65·0.85·${fc}·${A1}·mín(2; ${B}/${cx}; ${L}/${cy})/1000`, num(a.phiPnbZapata), 'kN'],
    [apoyo, 'Pasadores', 'C.15.8.2.1', 'As,pas = 0.005·A1', `0.005·${A1}`, num(a.AsPasadores), 'mm²'],
    [anclaje, 'Longitud requerida', 'Tabla C.12.2.2', 'ℓd = máx(300; fy·db/(K·√f′c))',
      `máx(300; ${fy}·${db}/(${db <= 20 ? 2.1 : 1.7}·√${fc}))`, num(ld.ld), 'mm']);
  for (const { eje, vuelo } of ejes) {
    filas.push([anclaje, 'Disponible en ' + eje, 'C.15.6', 'ℓdisp = v·1000 − rec',
      `${vuelo}·1000 − ${rec}`, num(ld['disponible' + eje]), 'mm']);
  }
  const pasos = filas.map(([grupo, concepto, cita, formula, sustitucion, valor, unidad]) =>
    ({ grupo, concepto, cita, formula, sustitucion, valor, unidad }));
  return documentoZapata(d, r, meta, metodo, filasZapata(r), verificacionesZapata(d, r),
    undefined, '', null, desarrolloHtml(pasos));
}

module.exports = { memoriaZapataHtml, filasZapata, verificacionesZapata };
