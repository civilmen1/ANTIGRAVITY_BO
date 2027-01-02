const { num: numeroVisible } = require('../../../frava-canal/src/draw/numero');
const { medias } = require('../calc/ktheta');

// Filas de las tablas de θ, DAP-03 pp. 63 y 65.
const filasCarpeta = ['menos de 2 plg', '2 a 4 plg', '4 a 6 plg', 'más de 6 plg'];
const { MINIMOS, KN_LB } = require('../calc/flexible');
const { cuentaGrupo } = require('../../../frava-canal/src/draw/controlDocumento');
const { PSI_MPA, CM_IN, factorEquivalencia } = require('../calc/aashto93');

function transito(pasos, d, r, titulo = 'Tránsito y equivalencias') {
  const flexible = d.pavimento === 'flexible';
  const cita = flexible ? 'DAP-03 p. 46' : 'DAP-04 p. 12';
  const v = { crecimiento: 0, DS: 0.5, DL: 1, ...d, G: r.G };
  const p = cuentaGrupo(pasos, titulo, v, cita);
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

function danoMedio(p, v, r, clave) {
  const terminos = r.estaciones.map((f, i) => {
    v['meses' + i] = f.meses;
    v[clave + i] = f[clave];
    return 'meses' + i + '·' + clave + i;
  });
  p('Daño medio ponderado', clave + 'Medio = (' + terminos.join(' + ') + ')/12', r[clave + 'Medio']);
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
  else if (flexible && r.estaciones) {
    const u = cuentaGrupo(pasos, 'Subrasante por estaciones', v, 'DAP-03 p. 57');
    r.estaciones.forEach(({ Mr, uf }, i) => {
      v.Mr = Mr;
      u('Estación ' + (i + 1), 'uf' + i + ' = 1.18·10^8/(Mr·145.038)^2.32', uf);
    });
    danoMedio(u, v, r, 'uf');
    u('Módulo efectivo', 'Mrpsi = (1.18·10^8/ufMedio)^(1/2.32)', r.Mr * PSI_MPA, 'psi');
    u('Módulo en SI', 'MrSI = Mrpsi/145.038', r.Mr, 'MPa');
  } else if (flexible) {
    p('Subrasante por CBR', 'Mrpsi = 1500·CBR', r.Mr * PSI_MPA, 'psi', 'DAP-03 p. 59');
    p('Módulo en SI', 'MrSI = Mrpsi/145.038', r.Mr, 'MPa');
  }
  if (flexible) {
    [d.carpeta, d.base, d.subbase].forEach((capa, indice) => {
      const i = indice + 1, clave = 'E' + i;
      const { psi: modulo, fuente } = r.materialesCapa[indice];
      const { theta, fila } = r.materialesCapa[indice];
      if (theta != null) {
        const nombre = i === 2 ? 'base' : 'subbase';
        const q = cuentaGrupo(pasos, 'Modelo k-θ de la ' + nombre, v, 'DAP-03 pp. 63, 65 y 79');
        Object.assign(v, { k1: capa.k1, k2: capa.k2 });
        if (i === 2) r.iteraciones.forEach((paso, j) => {
          v.esfuerzo = paso.theta;
          q(`Iteración ${j + 1} · tabla para ${filasCarpeta[paso.fila]} · θ = ${numeroVisible(paso.theta)} psi · carpeta ${numeroVisible(paso.D)} cm`,
            'Epaso = k1·esfuerzo^k2', paso.psi, 'psi');
        });
        if (i === 2 && fila < 3) {
          q('Carpeta de ' + filasCarpeta[fila] + ' · mínimos cuadrados',
            'θ = ' + medias[fila] + ' + 60000/73500000·(mín(Mrpsi; 15000) − 8500)', theta, 'psi');
        } else {
          v.θ = theta;
          q('Carpeta de ' + filasCarpeta[fila] + ' · θ de tabla en psi', 'θSI = θ·1000/145.038', theta * 1000 / PSI_MPA, 'kPa');
        }
        q('Módulo de la ' + nombre, clave + 'psi = k1·θ^k2', modulo, 'psi');
        q('Módulo en SI', clave + ' = ' + clave + 'psi/145.038', modulo / PSI_MPA, 'MPa');
      } else if (capa.E != null) psi(['Carpeta', 'Base', 'Subbase'][indice], clave, capa.E);
      else if (capa.Qc != null) {
        psi('Compresión a 7 días', 'Qc', capa.Qc);
        p('Base tratada con cemento', 'E2psi = 452689·exp(0.0007·Qcpsi)', modulo, 'psi', fuente);
      } else if (capa.estabilidad != null) {
        v.fuerza = capa.estabilidad;
        p('Estabilidad Marshall', 'StM = fuerza/0.0044482216', v.fuerza / KN_LB, 'lb', fuente);
        p(i === 1 ? 'Carpeta' : 'Base tratada con asfalto', clave + 'psi = ' +
          (i === 1 ? '0.0428·StM² + 92.452·StM + 74683' : '83962·exp(0.0009·StM)'), modulo, 'psi', fuente);
      } else if (capa.CBR != null) {
        v['CBR' + i] = capa.CBR;
        p(i === 2 ? 'Base por CBR' : 'Subbase por CBR',
          i === 2 ? 'E2psi = 4511·CBR2^0.4189' : 'E3psi = 5229·CBR3^0.2963', modulo, 'psi', fuente);
      }
    });
  } else {
    if (d.MR != null) {
      v.IQI = d.IQI ?? 1.10;
      p('Rotura promedio', 'Sc = (MR − 0.2)/(1 − IQI·CV/100)', r.Sc, 'MPa', 'DAP-04 pp. 31–32');
    }
    psi('Rotura', 'Sc', r.Sc);
    if (d.Ec != null) psi('Hormigón', 'Ec', d.Ec);
    else {
      psi('Compresión', 'fc', d.fc);
      p('Módulo del hormigón', 'Ecpsi = 57000·√fcpsi', r.Ec * PSI_MPA, 'psi', 'DAP-04 p. 31');
    }
    if (d.k != null) p('Reacción ingresada', 'kpci = k/0.271447', d.k / 0.2714471, 'pci');
    else {
      if (d.subbase) {

        v.espesor = d.subbase.espesor;
        p('Espesor de subbase', 'Ds = espesor/2.54', v.espesor / CM_IN, 'in');
      }
      if (r.kRf != null || r.estaciones?.[0].kRf != null) p('Profundidad de roca', 'Dr = roca·100/2.54', (d.roca * 100) / CM_IN, 'in');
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
  const [, ca, bg] = MINIMOS.find(([max]) => d.W18 <= max);
  r.capas.forEach(({ a, m, Dreq, D, SN }, i) => {
    const nombre = ['carpeta', 'base', 'subbase'][i],
      j = i + 1;
    const p = cuentaGrupo(pasos, 'Capa ' + j + ' · ' + nombre, v, 'DAP-03 pp. 72–73');
    const sn = r['SN' + j],
      E = ['E2psi', 'E3psi', 'Mrpsi'][i];
    const minimo = [ca * CM_IN, bg * CM_IN, v.subbaseMin][i];
    Object.assign(v, { sn, a, m, minimo });
    if (d[nombre].a == null) {
      const { p: pendiente, t, granular, max, bruto, fuente } = r.materialesCapa[i];
      p('Coeficiente calculado', 'bruto = ' + pendiente + '·log(E' + j + 'psi' + (granular ? ')' : '/435000)') +
        (t < 0 ? ' − ' : ' + ') + Math.abs(t), bruto, '', fuente);
      p('Coeficiente limitado', 'a' + j + ' = mín(bruto; ' + max + ')', a, '', fuente);
    }
    // La bisección iguala la demanda. En el límite inferior puede sobrar capacidad.
    const capacidad = sn == null ? null : sn ? v.objetivo : v.ZSo - 0.2 + v.Gt / (0.4 + 1094) + 2.32 * Math.log10(v[E]) - 8.07;
    if (sn != null) p(
      'SN' + j + (sn ? ' por bisección · comprobar objetivo' : ' = 0 · capacidad mínima'),
      'log W18 = ZSo + 9.36·log(sn + 1) − 0.20 + Gt/(0.40 + 1094/(sn + 1)^5.19) + 2.32·log(' + E + ') − 8.07',
      capacidad,
      '',
      'DAP-03 p. 42'
    );
    if (i < 2) {
      v.minin = [ca, bg][i];
      p('Mínimo de tabla para W18 = ' + (Number.isInteger(d.W18) ? d.W18 : numeroVisible(d.W18)), 'minimo = minin·2.54', v.minimo, 'cm', 'DAP-03 p. 73');
    }
    if (sn == null) {
      v.propuesto = d.carpeta.espesor ?? 0;
      p('Carpeta por espesor constructivo', 'D = máx(minimo; propuesto)', D, 'cm', 'DAP-03 p. 73');
    } else {
      p('Espesor requerido', 'Dreq = máx(0; sn' + ['', ' − A1', ' − A1 − A2'][i] + ')·2.54/(a·m)', Dreq, 'cm');
      p('Redondeo superior y mínimo', 'D = máx(minimo; ⌈Dreq/redondeo⌉·redondeo)', D, 'cm', 'DAP-03 pp. 73, 77', red =>
        Math.max(minimo, Math.ceil(red(Dreq) / red(v.redondeo)) * red(v.redondeo))
      );
    }
    p('Aporte adoptado', 'A' + j + ' = a·m·D/2.54', SN);
  });
  cuentaGrupo(pasos, 'Estructura adoptada', v, 'DAP-03 p. 73')('Número estructural', 'SNtotal = A1 + A2 + A3', r.SNtotal);
}

function rigido(pasos, d, r) {
  const v = diseno(pasos, d, r, false);
  if (r.kInf != null || r.estaciones) {
    const filas = r.estaciones ?? [{ ...r, Mr: d.Mr, E: d.subbase?.E }];
    v.losa = r.D / CM_IN;
    filas.forEach((f, i) => {
      const p = cuentaGrupo(pasos, 'Reacción del apoyo' + (r.estaciones ? ' · estación ' + (i + 1) : ''), v, 'DAP-04 pp. 22–26');
      if (r.estaciones) {
        v.Mr = f.Mr;
        p('Módulo de subrasante', 'Mrpsi = Mr·145.038', f.Mr * PSI_MPA, 'psi');
      }
      if (d.subbase || f.kRf != null) p('Subrasante', 'z = ln(Mrpsi)', Math.log(v.Mrpsi));
      if (d.subbase) {
        v.Es = f.E;
        const tratada = d.subbase.tipo === 'tratada';
        p('Módulo de subbase', tratada ? 'Espsi = Es·145.038' : 'Espsi = mín(Es; 4·Mr)·145.038',
          f.EAplicado * PSI_MPA, 'psi', 'DAP-04 p. 22');
        p('Espesor', 'x = ln(Ds)', Math.log(v.Ds));
        p('Subbase', 'y = ln(Espsi)', Math.log(v.Espsi));
        p(
          'Reacción k∞',
          'kinf = mín(1500; exp(−2.807 + 0.1253·x² + 1.062·z + 0.1282·x·y − 0.4114·x − 0.0581·y − 0.1317·x·z))',
          f.kInf / 0.2714471,
          'pci'
        );
      } else p('Reacción k∞', 'kinf = Mrpsi/19.4', f.kInf / 0.2714471, 'pci');
      p('Reacción k∞ en SI', 'KinfSI = kinf·0.271447', f.kInf, 'MPa/m');
      if (f.kRf != null) {
        p('Roca', 'u = ln(Dr)', Math.log(v.Dr));
        p('Corrección por roca', 'krf = exp(5.303 + 0.071·u·z + 1.366·ln(kinf) − 0.9187·u − 0.6837·z)', f.kRf / 0.2714471, 'pci');
        p('Reacción por roca en SI', 'KrfSI = krf·0.271447', f.kRf, 'MPa/m');
      }
      if (r.estaciones) {
        const apoyo = f.kRf == null ? 'kinf' : 'krf';
        p('Daño de la losa candidata', 'ur' + i + ' = (losa^0.75 − 18.42/(Ecpsi/' + apoyo + ')^0.25)^(4.22 − 0.32·pt)',
          f.ur, '', 'DAP-04 p. 27');
      }
    });
    const p = cuentaGrupo(pasos, 'Reacción de diseño', v, 'DAP-04 p. 27');
    if (r.estaciones) {
      danoMedio(p, v, r, 'ur');
      p('Reacción efectiva', 'keff = Ecpsi/(18.42/(losa^0.75 − urMedio^(1/(4.22 − 0.32·pt))))^4',
        r.kEfectivo / 0.2714471, 'pci');
      p('Reacción efectiva en SI', 'KefSI = keff·0.271447', r.kEfectivo, 'MPa/m');
    }
    const ls = d.LS ?? 0;
    const K = r.estaciones ? 'keff' : r.kRf == null ? 'kinf' : 'krf';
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
  if (r.estaciones) p('Primera losa suficiente, en pasos de 0.5 in', 'Da = losa·2.54', r.D, 'cm', 'DAP-04 p. 27');
  else p('Adoptado a media pulgada', 'Da = 0.5·⌈D/0.5⌉·2.54', r.D, 'cm', 'DAP-04 p. 41', red => 0.5 * Math.ceil(red(D) / 0.5) * CM_IN);
}

module.exports = { transito, flexible, rigido };
