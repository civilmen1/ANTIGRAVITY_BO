const { desarrollo, pasosCantos, pasosCorte, pasosPunzon, pasosFlexion } = require('./desarrolloArmado');
const { COMBINACIONES, materiales } = require('../calc/armado');
const { deDetalle, control, num } = require('../../../frava-canal/src/draw/controlDocumento');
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
    [servicio, 'Peso propio', 'C.15.2.2', 'Wz = γh·B·L·h', `${gammaHormigon}·${B}·${L}·${h}`, r.Wzapata, 'kN'],
    [servicio, 'Peso del suelo', 'C.15.2.2', 'Ws = γs·(B·L − cx·cy)·(Df − h)',
      `${gammaSuelo}·(${B}·${L} − ${cx}·${cy})·(${Math.max(Df, h)} − ${h})`, r.Wsuelo, 'kN'],
    [servicio, 'Carga total', 'C.15.2.2', 'P = PD + PL + Wz + Ws',
      `${PD} + ${PL} + ${r.Wzapata} + ${r.Wsuelo}`, Ptotal, 'kN'],
    [contacto, 'Excentricidad X', 'MAN-4', 'ex = |MxD + MxL|/P', `|${MxD} + ${MxL}|/${Ptotal}`, ex, 'm'],
    [contacto, 'Excentricidad Y', 'MAN-4', 'ey = |MyD + MyL|/P', `|${MyD} + ${MyL}|/${Ptotal}`, ey, 'm'],
    [contacto, 'Contacto total', 'EST-016 §2.11', 'i = ex/B + ey/L', `${ex}/${B} + ${ey}/${L}`, ex / B + ey / L, ''],
  ];
  if (r.contactoTotal) {
    for (const [nombre, signo, valor] of [['máxima', '+', r.qmax], ['mínima', '−', r.qmin]]) {
      filas.push([contacto, 'Presión ' + nombre, 'MI-CIC', `q = P/(B·L)·[1 ${signo} (6·ex/B + 6·ey/L)]`,
        `${Ptotal}/(${B}·${L})·[1 ${signo} (6·${ex}/${B} + 6·${ey}/${L})]`, valor, 'kPa']);
    }
  } else {
    filas.push([contacto, 'Presión máxima triangular', 'MI-CIC',
      ey === 0 ? 'qmáx = 2·P/[3·L·(B/2 − ex)]' : 'qmáx = 2·P/[3·B·(L/2 − ey)]',
      `2·${Ptotal}/[3·${ey === 0 ? L : B}·(${ey === 0 ? B : L}/2 − ${ey === 0 ? ex : ey})]`, r.qmax, 'kPa']);
  }

  const cargas = 'Combinaciones de diseño';
  const combinaciones = [];
  for (const [nombre, fd, fl] of COMBINACIONES) {
    const acciones = { nombre };
    combinaciones.push(acciones);
    for (const [magnitud, muerto, vivo, unidad] of [['P', PD, PL, 'kN'], ['Mx', MxD, MxL, 'kN·m'], ['My', MyD, MyL, 'kN·m']]) {
      acciones[magnitud] = fd * muerto + fl * vivo;
      if (magnitud !== 'P' && !(MxD || MxL || MyD || MyL)) continue;
      filas.push([cargas, nombre + ' · ' + magnitud, fl ? 'C.9-2' : 'C.9-1',
        `${magnitud} = ${fd}·${magnitud}D` + (fl ? ` + ${fl}·${magnitud}L` : ''),
        `${fd}·${muerto}` + (fl ? ` + ${fl}·${vivo}` : ''), acciones[magnitud], unidad]);
    }
  }
  filas.push([cargas, 'Axial de diseño', 'C.15.2.1', 'Pu = máx(P1; P2)', `máx(${combinaciones.map(c => c.P).join('; ')})`, r.Pu, 'kN']);
  // El motor identifica la combinación que rige qu. Su contacto puede diferir del de servicio.
  const { P, Mx: mx, My: my } = combinaciones.find(c => c.nombre === r.combinacion);
  const contactoDiseno = Math.abs(mx) / P / B + Math.abs(my) / P / L;
  const total = contactoDiseno <= 1/6 + 1e-12;
  filas.push([cargas, 'Contacto · ' + r.combinacion, 'MAN-4', 'i = |Mx|/P/B + |My|/P/L',
    `|${mx}|/${P}/${B} + |${my}|/${P}/${L}`, contactoDiseno, '']);
  filas.push([cargas, 'Presión · ' + r.combinacion, 'C.15.2.1',
    total ? 'qu = (P + 6·|Mx|/B + 6·|My|/L)/(B·L)' : my === 0 ? 'qu = 2·P/[3·L·(B/2 − |Mx|/P)]' : 'qu = 2·P/[3·B·(L/2 − |My|/P)]',
    total ? `(${P} + 6·|${mx}|/${B} + 6·|${my}|/${L})/(${B}·${L})`
      : `2·${P}/[3·${my === 0 ? L : B}·(${my === 0 ? B : L}/2 − |${my === 0 ? mx : my}|/${P})]`, qu, 'kPa']);

  pasosCantos(filas, h, rec, db, dx, dy, canto);
  const ejes = [
    { eje: 'X', lado: 'B', largo: B, columna: cx, ancho: L, di: dx, vuelo: (B - cx) / 2 },
    { eje: 'Y', lado: 'L', largo: L, columna: cy, ancho: B, di: dy, vuelo: (L - cy) / 2 },
  ];
  for (const { eje, lado, largo, columna, ancho, di, vuelo } of ejes) {
    const grupo = 'Cortante en ' + eje, corte = r['cortante' + eje];
    filas.push(
      [grupo, 'Vuelo', 'Geometría', `v = (${lado} − c${eje.toLowerCase()})/2`, `(${largo} − ${columna})/2`, vuelo, 'm'],
      [grupo, 'Cortante de diseño', 'C.15.5', 'Vu = qu·b·máx(0; v − di/1000)',
        `${qu}·${ancho}·máx(0; ${vuelo} − ${di}/1000)`, corte.Vu, 'kN']);
    pasosCorte(filas, grupo, corte, ancho, di, fc);
  }
  const punzon = 'Punzonamiento', { bo, Vu } = r.punzonamiento;
  const cabe = cx + canto / 1000 < B && cy + canto / 1000 < L;
  filas.push(
    [punzon, 'Perímetro crítico', 'C.11.11.2.1', 'bo = 2·[(cx + cy)·1000 + 2·d]',
      `2·[(${cx} + ${cy})·1000 + 2·${canto}]`, bo, 'mm'],
    [punzon, cabe ? 'Cortante de diseño' : 'Perímetro fuera de la base', 'C.15.5',
      cabe ? 'Vu = qu·máx(0; B·L − (cx + d/1000)·(cy + d/1000))' : 'Vu = qu·0',
      cabe ? `${qu}·máx(0; ${B}·${L} − (${cx} + ${canto}/1000)·(${cy} + ${canto}/1000))` : `${qu}·0`, Vu, 'kN']);
  pasosPunzon(filas, punzon, r.punzonamiento, cx, cy, canto, fc);

  for (const { eje, ancho, di, vuelo } of ejes) {
    const grupo = 'Flexión en ' + eje, f = r['flexion' + eje];
    filas.push([grupo, 'Momento en la cara', 'C.15.4', 'Mu = qu·b·v²/2',
      `${qu}·${ancho}·${vuelo}²/2`, f.Mu, 'kN·m']);
    pasosFlexion(filas, grupo, f, ancho, di, h, { fc, fy, rec, db });
  }

  const apoyo = 'Aplastamiento', a = r.aplastamiento, A1 = cx * cy * 1e6;
  const anclaje = 'Desarrollo del refuerzo', ld = r.desarrollo;
  filas.push(
    [apoyo, 'Área cargada', 'C.10.14.1', 'A1 = cx·cy·10^6', `${cx}·${cy}·10^6`, A1, 'mm²'],
    [apoyo, 'Columna', 'C.10.14.1', 'φPnb = 0.65·0.85·f′c,col·A1/1000',
      `0.65·0.85·${d.fcColumna ?? fc}·${A1}/1000`, a.phiPnbColumna, 'kN'],
    [apoyo, 'Zapata', 'C.10.14.1', 'φPnb = 0.65·0.85·f′c·A1·mín(2; B/cx; L/cy)/1000',
      `0.65·0.85·${fc}·${A1}·mín(2; ${B}/${cx}; ${L}/${cy})/1000`, a.phiPnbZapata, 'kN'],
    [apoyo, 'Pasadores', 'C.15.8.2.1', 'As,pas = 0.005·A1', `0.005·${A1}`, a.AsPasadores, 'mm²'],
    [anclaje, 'Longitud requerida', 'Tabla C.12.2.2', 'ℓd = máx(300; fy·db/(K·√f′c))',
      `máx(300; ${fy}·${db}/(${db <= 20 ? 2.1 : 1.7}·√${fc}))`, ld.ld, 'mm']);
  for (const { eje, vuelo } of ejes) {
    filas.push([anclaje, 'Disponible en ' + eje, 'C.15.6', 'ℓdisp = v·1000 − rec',
      `${vuelo}·1000 − ${rec}`, ld['disponible' + eje], 'mm']);
  }
  return documentoZapata(d, r, meta, metodo, filasZapata(r), verificacionesZapata(d, r),
    undefined, '', null, desarrollo(filas));
}

module.exports = { memoriaZapataHtml, filasZapata, verificacionesZapata };
