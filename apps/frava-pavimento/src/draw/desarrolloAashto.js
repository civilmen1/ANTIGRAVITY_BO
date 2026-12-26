const { cuentaGrupo } = require('../../../frava-canal/src/draw/controlDocumento');
const { PSI_MPA, CM_IN, factorEquivalencia } = require('../calc/aashto93');

function transito(pasos, d, r) {
  const flexible = d.pavimento === 'flexible';
  const cita = flexible ? 'DAP-03 p. 46' : 'DAP-04 p. 12';
  const v = { crecimiento: 0, DS: 0.5, DL: 1, ...d, G: r.G };
  const p = cuentaGrupo(pasos, 'Tránsito y equivalencias', v, cita);
  if (!flexible) p('Losa supuesta', 'Din = D/2.54', d.D / CM_IN, 'in');
  if (v.crecimiento) p('Crecimiento compuesto', 'G = ((1 + crecimiento)^anios − 1)/crecimiento', r.G, 'años', 'Proyectista');
  const pi = flexible ? 4.2 : 4.5;
  p('Serviciabilidad', flexible ? 'Gt = log((4.2 − pt)/2.7)' : 'Gt = log((4.5 − pt)/3)', Math.log10((pi - d.pt) / (pi - 1.5)));
  const beta = (L, n) =>
    flexible
      ? 0.4 + (0.081 * (L + n) ** 3.23) / ((d.SN + 1) ** 5.19 * n ** 3.23)
      : 1 + (3.63 * (L + n) ** 5.2) / ((v.Din + 1) ** 8.46 * n ** 3.52);
  const expresion = flexible
    ? '0.4 + 0.081·(Lx + L2)^3.23/((SN + 1)^5.19·L2^3.23)'
    : '1 + 3.63·(Lx + L2)^5.2/((Din + 1)^8.46·L2^3.52)';
  p('Eje patrón de 18 kip', 'β18 = ' + expresion.replaceAll('Lx', '18').replaceAll('L2', '1'), beta(18, 1));
  const mayor = r.filas.reduce((a, b) => (a.W18 >= b.W18 ? a : b));
  const vehiculo = d.vehiculos[r.filas.indexOf(mayor)];
  const factores = vehiculo.ejes.map(({ tipo, cargaT }, i) => {
    const L2 = ['sencillo', 'tandem', 'tridem'].indexOf(tipo) + 1;
    const a = cuentaGrupo(pasos, mayor.nombre + ' · eje ' + (i + 1) + ' · ' + tipo + ', L2 = ' + L2, v, cita);
    Object.assign(v, { cargaT, L2 });
    a('Carga del grupo', 'Lx = cargaT/0.45359237', cargaT / 0.45359237, 'kip');
    a('Coeficiente del eje', 'β = ' + expresion, beta(v.Lx, L2));
    const lef = factorEquivalencia({ ...d, eje: tipo, cargaT }).resultado.LEF;
    const nombre = 'LEF' + (i + 1);
    a(
      vehiculo.ejes.length === 1 ? 'Equivalencia y factor camión' : 'Equivalencia',
      nombre +
        ' = 10^(−' +
        (flexible ? '4.79' : '4.62') +
        '·log(19/(Lx + L2)) − ' +
        (flexible ? '4.33' : '3.28') +
        '·log(L2) − Gt/β + Gt/β18)',
      lef
    );
    return nombre;
  });
  const t = cuentaGrupo(pasos, 'Carril de diseño', v, 'TESA-9 p. 9-7');
  if (factores.length > 1) t('Factor camión · ' + mayor.nombre, 'FC = ' + factores.join(' + '), mayor.factorVehiculo);
  const terminos = r.filas.map((f, i) => {
    v['T' + (i + 1)] = d.vehiculos[i].tmda;
    v['F' + (i + 1)] = f.factorVehiculo;
    return 'T' + (i + 1) + '·F' + (i + 1);
  });
  t(
    v.crecimiento ? 'Ejes equivalentes' : 'Sin crecimiento · G = años',
    'W18 = 365·G·DS·DL·(' + terminos.join(' + ') + ')',
    r.W18,
    'ejes'
  );
}

function diseno(pasos, d, r, flexible) {
  const ref = flexible ? 4.2 : 4.5;
  const v = { pi: ref, Cd: 1, redondeo: 1, subbaseMin: 10.16, ...d, Zr: r.Zr };
  const cita = flexible ? 'DAP-03 p. 42' : 'DAP-04 p. 11';
  const p = cuentaGrupo(pasos, 'Unidades y parámetros de diseño', v, cita);
  function psi(nombre, clave, x) {
    v[clave] = x;
    p(nombre, clave + 'psi = ' + clave + '·145.038', x * PSI_MPA, 'psi', 'Conversión de MPa');
  }
  if (d.Mr != null && (flexible || d.k == null)) psi('Subrasante', 'Mr', d.Mr);
  else if (flexible) {
    p('Subrasante por CBR', 'Mrpsi = 1500·CBR', r.Mr * PSI_MPA, 'psi', 'DAP-03 p. 59');
    p('Módulo en SI', 'MrSI = Mrpsi/145.038', r.Mr, 'MPa');
  }
  if (flexible) {
    if (d.carpeta.a == null) psi('Carpeta', 'E1', d.carpeta.E);
    for (const [i, capa] of [
      [2, d.base],
      [3, d.subbase],
    ]) {
      if (capa.E != null) psi(i === 2 ? 'Base' : 'Subbase', 'E' + i, capa.E);
      else {
        v['CBR' + i] = capa.CBR;
        p(
          i === 2 ? 'Base por CBR' : 'Subbase por CBR',
          i === 2 ? 'E2psi = 4511·CBR2^0.4189' : 'E3psi = 5229·CBR3^0.2963',
          i === 2 ? 4511 * capa.CBR ** 0.4189 : 5229 * capa.CBR ** 0.2963,
          'psi',
          i === 2 ? 'DAP-03 p. 61' : 'DAP-03 p. 64'
        );
      }
    }
  } else {
    psi('Rotura', 'Sc', d.Sc);
    if (d.Ec != null) psi('Hormigón', 'Ec', d.Ec);
    else {
      psi('Compresión', 'fc', d.fc);
      p('Módulo del hormigón', 'Ecpsi = 57000·√fcpsi', r.Ec * PSI_MPA, 'psi', 'DAP-04 p. 31');
    }
    if (d.k != null) p('Reacción ingresada', 'kpci = k/0.271447', d.k / 0.2714471, 'pci');
    else {
      if (d.subbase) {
        psi('Subbase', 'Es', d.subbase.E);
        v.espesor = d.subbase.espesor;
        p('Espesor de subbase', 'Ds = espesor/2.54', v.espesor / CM_IN, 'in');
      }
      if (r.kRf != null) p('Profundidad de roca', 'Dr = roca·100/2.54', (d.roca * 100) / CM_IN, 'in');
    }
  }
  p('Probabilidad de cola', 'Pr = 1 − R/100', 1 - d.R / 100);
  v.z = Math.abs(r.Zr);
  p('z por bisección de Φ(z) = R/100 · simetría normal', 'Zr = −(z)', r.Zr, '', flexible ? 'DAP-03 p. 53' : 'DAP-04 p. 18');
  p('Corrección por confiabilidad', 'ZSo = Zr·So', r.Zr * d.So, '', flexible ? 'DAP-03 p. 53' : 'DAP-04 p. 18');
  p('Pérdida de serviciabilidad', 'Gt = log((pi − pt)/' + (flexible ? '2.7' : '3') + ')', Math.log10((v.pi - d.pt) / (ref - 1.5)));
  p('Objetivo del tránsito', 'objetivo = log(W18)', Math.log10(d.W18));
  return v;
}

function flexible(pasos, d, r) {
  const v = diseno(pasos, d, r, true);
  const minimos = [
    [50000, 1, 4],
    [150000, 2, 4],
    [500000, 2.5, 4],
    [2000000, 3, 6],
    [7000000, 3.5, 6],
    [Infinity, 4, 6],
  ];
  const [, ca, bg] = minimos.find(([max]) => d.W18 <= max);
  const coef = ['mín(0.44; máx(0.20; 0.40·log(E1psi/435000) + 0.44))', '0.249·log(E2psi) − 0.977', '0.227·log(E3psi) − 0.839'];
  r.capas.forEach(({ a, m, Dreq, D, SN }, i) => {
    const nombre = ['carpeta', 'base', 'subbase'][i],
      j = i + 1;
    const p = cuentaGrupo(pasos, 'Capa ' + j + ' · ' + nombre, v, 'DAP-03 pp. 72–73');
    const sn = r['SN' + j],
      E = ['E2psi', 'E3psi', 'Mrpsi'][i];
    const minimo = [ca * CM_IN, bg * CM_IN, v.subbaseMin][i];
    Object.assign(v, { sn, a, m, minimo });
    if (d[nombre].a == null) p('Coeficiente de capa', 'a' + j + ' = ' + coef[i], a, '', 'DAP-03 pp. 60–64');
    // La bisección iguala la demanda. En el límite inferior puede sobrar capacidad.
    const capacidad = sn ? v.objetivo : v.ZSo - 0.2 + v.Gt / (0.4 + 1094) + 2.32 * Math.log10(v[E]) - 8.07;
    p(
      'SN' + j + (sn ? ' por bisección · comprobar objetivo' : ' = 0 · capacidad mínima'),
      'log W18 = ZSo + 9.36·log(sn + 1) − 0.20 + Gt/(0.40 + 1094/(sn + 1)^5.19) + 2.32·log(' + E + ') − 8.07',
      capacidad,
      '',
      'DAP-03 p. 42'
    );
    if (i < 2) {
      v.minin = [ca, bg][i];
      p('Mínimo de tabla para W18 = ' + (Number.isInteger(d.W18) ? d.W18 : Number(d.W18.toPrecision(6))), 'minimo = minin·2.54', v.minimo, 'cm', 'DAP-03 p. 73');
    }
    p('Espesor requerido', 'Dreq = máx(0; sn' + ['', ' − A1', ' − A1 − A2'][i] + ')·2.54/(a·m)', Dreq, 'cm');
    p('Redondeo superior y mínimo', 'D = máx(minimo; ⌈Dreq/redondeo⌉·redondeo)', D, 'cm', 'DAP-03 pp. 73, 77', red =>
      Math.max(minimo, Math.ceil(red(Dreq) / red(v.redondeo)) * red(v.redondeo))
    );
    p('Aporte adoptado', 'A' + j + ' = a·m·D/2.54', SN);
  });
  cuentaGrupo(pasos, 'Estructura adoptada', v, 'DAP-03 p. 73')('Número estructural', 'SNtotal = A1 + A2 + A3', r.SNtotal);
}

function rigido(pasos, d, r) {
  const v = diseno(pasos, d, r, false);
  if (r.kInf != null) {
    const p = cuentaGrupo(pasos, 'Reacción del apoyo', v, 'DAP-04 pp. 22–26');
    if (d.subbase || r.kRf != null) p('Subrasante', 'z = ln(Mrpsi)', Math.log(v.Mrpsi));
    if (d.subbase) {
      p('Espesor', 'x = ln(Ds)', Math.log(v.Ds));
      p('Subbase', 'y = ln(Espsi)', Math.log(v.Espsi));
      p(
        'Reacción k∞',
        'kinf = mín(1500; exp(−2.807 + 0.1253·x² + 1.062·z + 0.1282·x·y − 0.4114·x − 0.0581·y − 0.1317·x·z))',
        r.kInf / 0.2714471,
        'pci'
      );
    } else p('Reacción k∞', 'kinf = Mrpsi/19.4', r.kInf / 0.2714471, 'pci');
    p('Reacción k∞ en SI', 'KinfSI = kinf·0.271447', r.kInf, 'MPa/m');
    if (r.kRf != null) {
      p('Roca', 'u = ln(Dr)', Math.log(v.Dr));
      p('Corrección por roca', 'krf = exp(5.303 + 0.071·u·z + 1.366·ln(kinf) − 0.9187·u − 0.6837·z)', r.kRf / 0.2714471, 'pci');
      p('Reacción por roca en SI', 'KrfSI = krf·0.271447', r.kRf, 'MPa/m');
    }
    const ls = d.LS ?? 0;
    const K = r.kRf == null ? 'kinf' : 'krf';
    if (ls)
      p(
        'Pérdida de soporte · LS = ' + ls,
        'kpci = ' + ['', '0.8545', '0.8414', '0.6801'][ls] + '·' + K + '^' + [1, 0.8363, 0.6391, 0.5335][ls],
        r.k / 0.2714471,
        'pci',
        'DAP-04 p. 30'
      );
    else v.kpci = v[K];
    p(ls ? 'Reacción corregida' : 'LS = 0 · sin pérdida', 'kSI = ' + (ls ? 'kpci' : K) + '·0.271447', r.k, 'MPa/m');
  }
  const p = cuentaGrupo(pasos, 'Espesor por bisección', v, 'DAP-04 p. 11');
  const D = (v.D = r.Dreq / CM_IN);
  p('Espesor de la raíz', 'Dreq = D·2.54', r.Dreq, 'cm');
  p('Serviciabilidad', 'S = Gt/(1 + 16240000/(D + 1)^8.46)', v.Gt / (1 + 16240000 / (D + 1) ** 8.46));
  p(
    'Resistencia',
    'T = (4.22 − 0.32·pt)·log(Scpsi·Cd·(D^0.75 − 1.132)/(215.63·J·(D^0.75 − 18.42/(Ecpsi/kpci)^0.25)))',
    (4.22 - 0.32 * d.pt) *
      Math.log10((v.Scpsi * v.Cd * (D ** 0.75 - 1.132)) / (215.63 * d.J * (D ** 0.75 - 18.42 / (v.Ecpsi / v.kpci) ** 0.25)))
  );
  p(
    'Comprobación del objetivo',
    'log W18 = ZSo + 7.35·log(D + 1) − 0.06 + S + T',
    v.ZSo + 7.35 * Math.log10(D + 1) - 0.06 + v.S + v.T
  );
  p('Adoptado a media pulgada', 'Da = 0.5·⌈D/0.5⌉·2.54', r.D, 'cm', 'DAP-04 p. 41', red => 0.5 * Math.ceil(red(D) / 0.5) * CM_IN);
}

module.exports = { transito, flexible, rigido };
