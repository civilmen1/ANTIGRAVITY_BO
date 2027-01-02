const { enCm } = require('../../../frava-canal/src/draw/numero');
const { control, deDetalle, num } = require('../../../frava-canal/src/draw/controlDocumento');
const { desarrolloBase } = require('../calc/detalle');
const { documentoViga } = require('./documentoViga');

const nombres = {
  MnNegApoyo: 'Mn negativo en apoyo', MnPosApoyo: 'Mn positivo en apoyo',
  MnNegCentro: 'Mn negativo en centro', MnPosCentro: 'Mn positivo en centro',
  MprNeg: 'Mpr negativo en apoyo', MprPos: 'Mpr positivo en apoyo',
};

function pasos(p, r, filas) {
  const { b, h, fc, fy, fyt, ln, c1, c2, estribo, ramas, wu, VuAnalisis } = p;
  const { des, superior, inferior, dMin: d, empalme, separacionConfinada: sc, separacionCentral: s } = r;
  const luz = 1000 * ln, menor = Math.min(superior.diametro, inferior.diametro);
  let grupo = 'Geometría';
  const paso = (nombre, cita, formula, cuenta, valor, unidad = 'mm') =>
    filas.push([grupo, nombre, cita, formula, cuenta, valor, unidad]);
  paso('Luz libre', 'Unidades', 'L = 1000·ln', `1000·${ln}`, luz);
  if (des) {
    paso('Ancho mínimo', 'C.21.5.1.3', 'bmín = mín(0.3·h; 250)', `mín(0.3·${h}; 250)`, Math.min(0.3 * h, 250));
    paso('Ancho máximo', 'C.21.5.1.4', 'bmáx = c2 + 2·mín(c2; 0.75·c1)', `${c2} + 2·mín(${c2}; 0.75·${c1})`, c2 + 2 * Math.min(c2, 0.75 * c1));
    paso('Nudo pasante', 'C.21.7.2.3', 'c1,mín = 20·db,máx', `20·máx(${superior.diametro}; ${inferior.diametro})`, 20 * Math.max(superior.diametro, inferior.diametro));
  } else paso('Excentricidad máxima', 'C.21.3.4.2', 'emáx = c2/4', `${c2}/4`, c2 / 4);
  for (const [key, cara] of [['superior', superior], ['inferior', inferior]]) {
    grupo = 'Cara ' + key;
    const { diametro: db, d, cc, apoyo, centro, libre } = cara;
    const cita = des ? 'C.21.5.2.1' : 'C.21.3.4.3';
    paso('Canto útil', 'Geometría', 'd = h − rec − de − db/2', `${h} − ${p.recubrimiento} − ${estribo} − ${db}/2`, d);
    paso('Cabida', 'C.7.6.1', 'nmáx = 1 + ⌊(b − 2cc − db)/(db + smín)⌋',
      `1 + ⌊(${b} − 2·${cc} − ${db})/(${db} + máx(25; ${db}))⌋`, cara.nMaxCapa, '');
    for (const zona of ['Apoyo', 'Centro']) paso(zona, cita, 'As = n·π·db²/4',
      `${zona === 'Apoyo' ? apoyo : centro}·π·${db}²/4`, cara['As' + zona], 'mm²');
    paso('Área mínima', cita, 'Amín = máx(0.25·√fc; 1.4)·b·d/fy', `máx(0.25·√${fc}; 1.4)·${b}·${d}/${fy}`, cara.minimo, 'mm²');
    paso('Área máxima', cita, 'Amáx = 0.025·b·d', `0.025·${b}·${d}`, cara.maximo, 'mm²');
    paso('Libre en apoyo', 'C.7.10.5.3', 'sl = (b − 2cc − db)/(n − 1) − db', `(${b} − 2·${cc} − ${db})/(${apoyo} − 1) − ${db}`, libre, 'mm→cm');
    if (libre <= 150) paso('Ramas', 'C.7.10.5.3', 'nr = ⌈(n − 1)/2⌉ + 1',
      `⌈(${apoyo} − 1)/2⌉ + 1`, cara.ramas, '');
    const { K, raiz } = desarrolloBase(cara, cara.anchoUtil / (centro - 1) - db);
    if (empalme) {
      paso('Libre en el centro', 'C.12.2.2', 'sl = (b − 2cc − db)/(n − 1) − db',
        `(${b} − 2·${cc} − ${db})/(${centro} − 1) − ${db}`, cara.anchoUtil / (centro - 1) - db, 'mm→cm');
      if (cara === superior) paso('Hormigón bajo la barra', 'C.12.2.4', 'z = h − rec − de − db',
        `${h} − ${p.recubrimiento} − ${estribo} − ${db}`, h - cc - db);
    }
    paso('Gancho', des ? 'C.21-9' : 'C.12.5.2', des ? 'ldh = máx(8db; 150; fy·db/(5.4√fc))' : 'ldh = máx(8db; 150; 0.24·fy·db/R)',
      des ? `máx(8·${db}; 150; ${fy}·${db}/(5.4·√${fc}))` : `máx(8·${db}; 150; 0.24·${fy}·${db}/${raiz})`, r.ldhNudo[key]);
    if (empalme) {
      const t = cara === superior ? r.factorSuperior : 1;
      paso('Empalme clase B', 'C.12.15.1', 'le = máx(300; 1.3·t·fy·db/(K·R))',
        `máx(300; 1.3·${t}·${fy}·${db}/(${K}·${raiz}))`, empalme[key]);
    }
  }
  grupo = 'Sección de diseño';
  paso('Canto menor', 'Geometría', 'dmín = mín(ds; di)', `mín(${superior.d}; ${inferior.d})`, d);
  if (des) paso('Luz mínima', 'C.21.5.1.2', 'Lmín = 4·máx(ds; di)', `4·máx(${superior.d}; ${inferior.d})`, 4 * Math.max(superior.d, inferior.d));
  paso('Ramas mínimas', 'C.7.10.5.3', 'nr = máx(ns; ni)', `máx(${superior.ramas}; ${inferior.ramas})`, r.ramasMinimas, '');
  paso('Bloque equivalente', 'C.10.2.7', 'β1 = máx(0.65; 0.85 − 0.05·máx(fc − 28; 0)/7)',
    `máx(0.65; 0.85 − 0.05·máx(${fc} − 28; 0)/7)`, r.bloques.MnNegApoyo.beta, '');
  for (const [key, bloque] of Object.entries(r.bloques)) {
    grupo = nombres[key];
    const { As, Asc, ft, d, dc, T, fs, beta, c, a, M } = bloque;
    const cita = 'C.10.2';
    if (key.startsWith('Mpr')) paso('Esfuerzo probable', 'C.21.5.4.1', 'ft = 1.25·fy', `1.25·${fy}`, ft, 'MPa');
    paso('Tracción', cita, 'T = As·ft', `${As}·${ft}`, T, 'N');
    const { A, B, C, limitado } = bloque;
    paso('Coeficiente del hormigón', cita, 'A = 0.85·fc·β1·b', `0.85·${fc}·${beta}·${b}`, A, 'N/mm');
    if (limitado) {
      paso('Eje con fluencia opuesta', cita, 'c = (T − As′·flím)/A', `(${T} − ${Asc}·(${fs}))/${A}`, c);
    } else {
      paso('Coeficiente lineal', cita, 'B = 600·As′ − T', `600·${Asc} − ${T}`, B, 'N');
      paso('Término independiente', cita, 'C = 600·As′·d′', `600·${Asc}·${dc}`, C, 'N·mm');
      paso('Eje neutro', cita, 'c = (√(B² + 4AC) − B)/(2A)',
        `(√((${B})² + 4·${A}·${C}) − (${B}))/(2·${A})`, c);
    }
    paso('Acero opuesto', cita, 'fs′ = máx(−ft; mín(fy; 600·(c − d′)/c))',
      `máx(−${ft}; mín(${fy}; 600·(${c} − ${dc})/${c}))`, fs, 'MPa');
    paso('Equilibrio con la tracción', cita, 'F = A·c + As′·fs′', `${A}·${c} + ${Asc}·(${fs})`, T, 'N');
    paso('Bloque', cita, 'a = β1·c', `${beta}·${c}`, a);
    paso('Momento', cita, 'M = [0.85·fc·a·b·(d − a/2) + As′·fs′·(d − d′)]/10^6',
      `[0.85·${fc}·${a}·${b}·(${d} − ${a}/2) + ${Asc}·(${fs})·(${d} − ${dc})]/10^6`, M, 'kN·m');
  }
  grupo = 'Resistencia y demanda';
  const cita = des ? 'C.21.5.4.1' : 'C.21.3.3(a)', mn = des ? 'C.21.5.2.2' : 'C.21.3.4.4';
  const k = des ? 2 : 3, m = des ? 4 : 5;
  paso('Mínimo positivo en apoyo', mn, 'M1 = Mn−/k', `${r.MnNegApoyo}/${k}`, r.MnNegApoyo / k, 'kN·m');
  paso('Mínimo central', mn, 'M2 = máx(Mn−; Mn+)/m', `máx(${r.MnNegApoyo}; ${r.MnPosApoyo})/${m}`, Math.max(r.MnNegApoyo, r.MnPosApoyo) / m, 'kN·m');
  paso('Suma de momentos', cita, des ? 'Ms = Mpr− + Mpr+' : 'Ms = Mn− + Mn+',
    des ? `${r.MprNeg} + ${r.MprPos}` : `${r.MnNegApoyo} + ${r.MnPosApoyo}`, r.Msismo, 'kN·m');
  paso('Sismo', cita, 'Vsismo = Ms/ln', `${r.Msismo}/${ln}`, r.Vsismo, 'kN');
  paso('Gravedad', cita, 'Vg = wu·ln/2', `${wu}·${ln}/2`, r.Vgravedad, 'kN');
  paso('Envolvente', cita, 'Ve = Vsismo + Vg', `${r.Vsismo} + ${r.Vgravedad}`, r.Ve, 'kN');
  paso('Diseño', cita, 'Vd = máx(Ve; Vu)', `máx(${r.Ve}; ${VuAnalisis})`, r.Vdiseno, 'kN');
  paso('Centro', cita, 'Vcentro = Vd − wu·mín(2h; L/2)/1000', `${r.Vdiseno} − ${wu}·mín(2·${h}; ${luz}/2)/1000`, r.Vcentro, 'kN');
  if (des) paso('Umbral para omitir Vc', 'C.21.5.4.2', 'Vumbral = Vd/2', `${r.Vdiseno}/2`, r.Vdiseno / 2, 'kN');
  const base = `mín(√${fc}; 8.3)·${b}·${d}/1000`;
  paso('Área transversal', 'C.11.4', 'Av = nr·π·de²/4', `${ramas}·π·${estribo}²/4`, r.extremo.Av, 'mm²');
  paso('Máximo', 'C.11.4.7.9', 'Vs,máx = 0.66·R·b·d/1000', '0.66·' + base, r.extremo.VsMax, 'kN');
  for (const [zona, q, v] of [['Extremo', r.extremo, r.Vdiseno], ['Centro', r.centro, r.Vcentro]]) {
    grupo = 'Cortante · ' + zona;
    if (q.Vc) paso('Hormigón', 'C.11-3', 'Vc = 0.17·R·b·d/1000', '0.17·' + base, q.Vc, 'kN');
    paso('Estribos', 'C.11-1', 'Vs = máx(0; V/φ − Vc)', `máx(0; ${v}/0.75 − ${q.Vc})`, q.Vs, 'kN');
    if (q.s != null) {
      const F = `${q.Av}·mín(${fyt}; 420)`;
      paso('Refuerzo mínimo', 'C.11-13', 's1 = Av·fyt/máx(0.062·√fc·b; 0.35·b)', `${F}/máx(0.062·√${fc}·${b}; 0.35·${b})`, q.sMinimo, 'mm→cm');
      paso('Paso máximo', 'C.11.4.5', 's2 = mín(d/2; 600)/k', `mín(${d}/2; 600)/${q.Vs > q.VsMax / 2 ? 2 : 1}`, q.sMaximo, 'mm→cm');
      if (q.sCalculo != null) paso('Por resistencia', 'C.11-15', 's3 = Av·fyt·d/(1000·Vs)', `${F}·${d}/(1000·${q.Vs})`, q.sCalculo, 'mm→cm');
      paso('Paso por cortante', 'C.11.4.5', 'sv = 10·⌊mín(si)/10⌋', `10·⌊mín(${[q.sMinimo, q.sMaximo, q.sCalculo].filter(v => v != null).join('; ')})/10⌋`, q.s, 'mm→cm');
    }
  }
  grupo = 'Confinamiento';
  const ref = des ? 'C.21.5.3' : 'C.21.3.4';
  paso('Longitud', ref, 'Lc = 2h', `2·${h}`, r.longitudConfinada);
  const limite = q => q.s == null ? '' : '; ' + q.s;
  paso('Extremo', ref, 'sc = 10·⌊mín(d/4; 8db; 24de; 300; sv)/10⌋',
    `10·⌊mín(${d}/4; 8·${menor}; 24·${estribo}; 300${limite(r.extremo)})/10⌋`, sc, 'mm→cm');
  paso('Centro', ref, 's = máx(sc; 10·⌊mín(d/2; sv)/10⌋)', `máx(${sc}; 10·⌊mín(${d}/2${limite(r.centro)})/10⌋)`, s, 'mm→cm');
  if (sc) {
    const n = r.estribosPorExtremo;
    if (n) {
      paso('Por extremo', ref, 'n = ⌈(2h − 50)/sc⌉ + 1', `⌈(2·${h} − 50)/${sc}⌉ + 1`, n, '');
      paso('Tramo restante', ref, 'R = L − 2·(50 + (n − 1)·sc)', `${luz} − 2·(50 + (${n} − 1)·${sc})`, r.resto);
    }
    paso('Total', ref, n ? 'N = 2n + ⌈R/s⌉ − 1' : 'N = ⌈(L − 100)/sc⌉ + 1',
      n ? `2·${n} + ⌈${r.resto}/${s}⌉ − 1` : `⌈(${luz} − 100)/${sc}⌉ + 1`, r.totalEstribos, '');
  }
  if (empalme) {
    paso('Paso en empalme', 'C.21.5.2.3', 'se = 10·⌊mín(d/4; 100)/10⌋', `10·⌊mín(${d}/4; 100)/10⌋`, empalme.separacion, 'mm→cm');
    paso('Espacio disponible', 'C.21.5.2.3', 'Ldisp = L − 4h', `${luz} − 4·${h}`, empalme.disponible);
  }
}

const sismica = documentoViga({
  tipo: 'sismica', pasos,
  metodo: [
    'C.10.2 (pp. 149–150). Equilibrio sin descontar hormigón desplazado. Se resuelve la raíz positiva de 0.85·fc·β1·b·c² + (600·As′ − T)·c − 600·As′·d′ = 0. Si fs′ alcanza −ft o fy se resuelve el equilibrio lineal con ese límite.',
    'Mn usa ft = fy y Mpr usa 1.25·fy (p. 30). DMO suma Mn y DES suma Mpr en las caras de apoyo (C.21.3.3 y C.21.5.4.1, pp. 377 y 387–388).',
    'C.11 y C.21.5.4.2 (p. 390). φ = 0.75. En DES con Vsismo ≥ Vd/2 se anula Vc en 2h. Se limita fyt a 420 MPa. El paso máximo se divide por dos si Vs supera Vs,máx/2.',
    'C.21.3.4 y C.21.5.3 (pp. 378–379, 386–387). Primer estribo a 5 cm. Los pasos se redondean hacia abajo a centímetros enteros. Con más de 15 cm libres se apoya cada barra (C.7.10.5.3, p. 115).',
    'C.12.2.2 y C.12.15.1. R = mín(√fc; 8.3). Para empalme superior se aplica t = 1.3 si hay más de 300 mm bajo la barra. Anclaje DES según C.21-9 (p. 398).',
  ],
  resumenCaso: (d, r) => [['Sección', d.b + ' × ' + d.h, 'mm'], ['Cortante de diseño', num(r.Vdiseno, 1), 'kN'],
    ['Paso extremo / central', enCm(r.separacionConfinada) + ' / ' + enCm(r.separacionCentral), 'cm'], ['Estribos', r.totalEstribos]],
  filas: r => [
    ['Disipación', r.des ? 'Especial · DES' : 'Moderada · DMO'],
    ['Canto útil superior / inferior', num(r.superior.d, 1) + ' / ' + num(r.inferior.d, 1), 'mm'],
    ['Canto útil menor', num(r.dMin, 1), 'mm'],
    ...['superior', 'inferior'].flatMap(cara => [
      ['Acero ' + cara + ' en apoyo', num(r[cara].AsApoyo), 'mm²'],
      ['Acero ' + cara + ' en centro', num(r[cara].AsCentro), 'mm²'],
    ]),
    ...Object.entries(nombres).map(([k, nombre]) => [nombre, num(r[k], 2), 'kN·m']),
    ['Suma sísmica', num(r.Msismo, 2), 'kN·m'],
    ...[['Sismo', r.Vsismo], ['Gravedad', r.Vgravedad], ['Envolvente Ve', r.Ve], ['Diseño', r.Vdiseno],
      ['Centro', r.Vcentro], ['Hormigón en 2h · Vc', r.extremo.Vc], ['Estribos en 2h · Vs', r.Vs],
      ['Estribos centrales · Vs', r.centro.Vs], ['Máximo Vs', r.extremo.VsMax]].map(([k, v]) => ['Cortante · ' + k, num(v, 1), 'kN']),
    ['Aporte de hormigón en 2h', r.sinVc ? 'Se omite' : 'Se incluye'],
    ['Primer estribo desde la cara', 5, 'cm'],
    ['Confinamiento por cara', r.longitudConfinada, 'mm'], ['Paso confinado', enCm(r.separacionConfinada), 'cm'],
    ['Paso central máximo', enCm(r.separacionCentral), 'cm'], ['Estribos por extremo', r.estribosPorExtremo ?? (r.totalEstribos ? 'Tramo único' : 'Sin solución')],
    ['Total de estribos', r.totalEstribos], ['Ramas mínimas', r.ramasMinimas],
    ['Gancho superior', num(r.ldhNudo.superior, 1), 'mm'], ['Gancho inferior', num(r.ldhNudo.inferior, 1), 'mm'],
    ...(r.empalme ? [['Empalme superior', num(r.empalme.superior, 1), 'mm'], ['Empalme inferior', num(r.empalme.inferior, 1), 'mm'],
      ['Paso en empalme', enCm(r.empalme.separacion), 'cm'], ['Espacio disponible', num(r.empalme.disponible, 1), 'mm'],
      ['Empalmes', r.empalme.cabe ? 'Caben' : 'No caben']] : []),
  ],
  verificaciones: (_, r) => r.controles.filter(c => c.clave !== 'cumpleCuantia').map(c => {
    if (c.nombre.startsWith('Paso viable')) return deDetalle(control('Paso viable en cm enteros · ' + c.cita,
      c.valor / 10, c.limite / 10, 'cm', c.cumple, true, 0));
    const fila = control(c.nombre + ' · ' + c.cita, c.valor, c.limite, c.unidad, c.cumple, c.minimo, c.unidad ? 2 : 0);
    return ['kN', 'kN·m'].includes(c.unidad) ? fila : deDetalle(fila);
  }),
});

module.exports = { sismica, memoriaSismicaHtml: sismica.html };
