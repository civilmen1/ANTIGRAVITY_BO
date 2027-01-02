const { desarrolloBase } = require('../calc/detalle');
const { Es, areaBarra } = require('../calc/seccion');
const { seccionT } = require('../calc/seccionT');

function pasosSeccion(datos, r, filas) {
  const { forma, L, alaLibre, separacionCapas = 25, h, recubrimiento = 40, estribo = 10, diametro: db = 16 } = datos;
  const s = forma ? seccionT(datos) : { bw: datos.b, bf: datos.b, hf: h, d1: r.d, cc: recubrimiento + estribo, nMaxCapa: r.nMaxCapa };
  const { bw, bf, hf, d1, d2, nMaxCapa } = s;
  const ala = (nombre, formula, cuenta, valor) => filas.push(['Ancho efectivo', nombre, 'C.8.12', formula, cuenta, valor, 'mm']);
  if (forma === 'aislada') {
    ala('Límite por alma', 'b1 = 4·bw', `4·${bw}`, 4 * bw);
    ala('Ancho que rige', 'bf = mín(b real; b1)', `mín(${datos.bf}; ${4 * bw})`, bf);
  } else if (forma === 'T' || forma === 'L') {
    const t = forma === 'T', divisor = t ? 4 : 12, k = t ? 8 : 6;
    const luz = L * 1000 / divisor;
    ala(t ? 'Límite por luz' : 'Saliente por luz', `b1 = L·1000/${divisor}`, `${L}·1000/${divisor}`, luz);
    ala('Saliente por espesor', `b2 = ${k}·hf`, `${k}·${hf}`, k * hf);
    ala('Saliente por separación', 'b3 = libre/2', `${alaLibre}/2`, alaLibre / 2);
    if (t) ala('Ancho que rige', 'bf = máx(bw; mín(b1; bw + 2·mín(b2; b3)))',
      `máx(${bw}; mín(${luz}; ${bw} + 2·mín(${k * hf}; ${alaLibre / 2})))`, bf);
    else ala('Ancho que rige', 'bf = bw + mín(b1; b2; b3)', `${bw} + mín(${luz}; ${k * hf}; ${alaLibre / 2})`, bf);
  }
  filas.push(['Sección', 'Canto útil', 'Geometría', (forma ? ((r.barras ?? datos.barras)?.[1] === 0 ? 'd = dt' : 'dt') : 'd') + ' = h − rec − de − db/2',
    `${h} − ${recubrimiento} − ${estribo} − ${db}/2`, d1, 'mm']);
  if (forma || r.detalle) {
    filas.push(['Sección', 'Cabida por capa', 'C.7.6', 'nmáx = 1 + ⌊(bw − 2·cc − db)/(db + máx(25; db))⌋',
      `1 + ⌊(${bw} − 2·${s.cc} − ${db})/(${db} + máx(25; ${db}))⌋`, nMaxCapa, '',
      red => 1 + Math.floor((red(bw) - 2 * red(s.cc) - red(db)) / (red(db) + Math.max(25, red(db))))]);
    if (!forma) return s;
    const barras = r.barras ?? datos.barras;
    if (!barras) return s;
    const [n1, n2] = barras;
    if (datos.barras) filas.push(['Sección', 'Barras indicadas', 'C.7.6', 'n = n1 + n2', `${n1} + ${n2}`, n1 + n2, '']);
    else filas.push(['Sección', 'Arreglo hallado por búsqueda del primer total suficiente', 'C.7.6',
      'n1 = mín(n; nmáx)', `mín(${n1 + n2}; ${nMaxCapa})`, n1, ''],
    ['Sección', 'Resto en segunda capa', 'C.7.6', 'n2 = n − n1', `${n1 + n2} − ${n1}`, n2, '']);
    if (n2) filas.push(['Sección', 'Segunda capa', 'C.7.6', 'd2 = dt − db − 10·svCm', `${d1} − ${db} − 10·${separacionCapas / 10}`, d2, 'mm'],
      ['Sección', 'Centroide', 'C.10.2', 'd = (n1·dt + n2·d2)/n', `(${n1}·${d1} + ${n2}·${d2})/${n1 + n2}`, r.d, 'mm']);
  }
  return s;
}

function fuerzaAlas(filas, grupo, fc, bf, bw, hf) {
  const Cf = 0.85 * fc * (bf - bw) * hf;
  filas.push([grupo, 'Compresión de salientes', 'C.10.2', 'Cf = 0.85·f′c·(bf − bw)·hf',
    `0.85·${fc}·(${bf} − ${bw})·${hf}`, Cf, 'N']);
  return Cf;
}

function pasosDemanda(filas, acero, { Mu, d, fc, fy, AsReq, b, bf = b, hf = 0, forma }, unidad = 'mm²') {
  if (AsReq != null) {
    // El bloque requerido puede quedar en otra zona que el provisto.
    const alma = forma && AsReq * fy > 0.85 * fc * bf * (hf + 1e-9);
    const ancho = alma ? b : bf;
    const Cf = alma ? fuerzaAlas(filas, acero, fc, bf, b, hf) : 0;
    const demanda = (Mu * 1e6 / 0.9 - Cf * (d - hf / 2)) / fy;
    const disc = d ** 2 - 4 * (fy / (1.7 * fc * ancho)) * demanda;
    filas.push(
      [acero, 'Demanda nominal', 'C.10.2', alma ? 'D = [Mu·10^6/0.90 − Cf·(d − hf/2)]/fy' : 'D = Mu·10^6/(0.90·fy)',
        alma ? `[${Mu}·10^6/0.90 − ${Cf}·(${d} − ${hf}/2)]/${fy}` : `${Mu}·10^6/(0.90·${fy})`, demanda, 'mm³'],
      [acero, 'Discriminante', 'C.10.2', 'Δ = d² − 4·fy·D/(1.7·f′c·b)',
        `${d}² − 4·${fy}·${demanda}/(1.7·${fc}·${ancho})`, disc, 'mm²'],
      [acero, 'Acero por análisis', 'C.10.2', alma ? 'As,an = Cf/fy + 2·D/(d + √Δ)' : 'As,an = 2·D/(d + √Δ)',
        (alma ? `${Cf}/${fy} + ` : '') +
        `2·${demanda}/(${d} + √(${disc}))`, AsReq, unidad]);
  }
}

function pasosResistencia(filas, bloque, r, { b, bf = b, hf, d1 = r.d, forma, fc, fy }, unidad = 'kN·m') {
  const { d, AsProvisto, a, c, et } = r;
  const beta = fc <= 28 ? '0.85' : `máx(0.65; 0.85 − 0.05·(${fc} − 28)/7)`;
  const alma = forma && !r.enAla;
  const Cf = alma ? fuerzaAlas(filas, bloque, fc, bf, b, hf) : 0;
  const T = AsProvisto * fy;
  filas.push([bloque, 'Tracción', 'C.10.2', 'T = As,p·fy', `${AsProvisto}·${fy}`, T, 'N'],
    [bloque, forma && bf !== b ? (alma ? 'Bloque en el alma' : 'Bloque en el ala') : 'Bloque comprimido', 'C.10.2.7',
      alma ? 'a = (T − Cf)/(0.85·f′c·bw)' : 'a = T/(0.85·f′c·b)',
      alma ? `(${T} − ${Cf})/(0.85·${fc}·${b})` : `${T}/(0.85·${fc}·${bf})`, a, 'mm'],
    [bloque, 'Eje neutro', 'C.10.2.7', 'c = a/β1', `${a}/${beta}`, c, 'mm'],
    [bloque, 'Deformación', 'C.10.3.5', forma ? 'εt = 0.003·(dt − c)/c' : 'εt = 0.003·(d − c)/c',
      `0.003·(${d1} − ${c})/${c}`, et, ''],
    [bloque, 'Factor de reducción', 'C.9.3.2', 'φ = 0.65 + 0.25·máx(0; mín(1; (εt − εy)/(0.005 − εy)))',
      `0.65 + 0.25·máx(0; mín(1; (${et} − ${fy}/${Es})/(0.005 − ${fy}/${Es})))`, r.phi, ''],
    [bloque, 'Momento resistente', 'C.10.2', alma ? 'φMn = φ·[Cf·(d − hf/2) + (T − Cf)·(d − a/2)]/10^6' : 'φMn = φ·As,p·fy·(d − a/2)/10^6',
      alma ? `${r.phi}·[${Cf}·(${d} − ${hf}/2) + (${T} − ${Cf})·(${d} − ${a}/2)]/10^6` :
      `${r.phi}·${AsProvisto}·${fy}·(${d} − ${a}/2)/10^6`, r.phiMn, unidad]);
}

function pasosFlexion(datos, r, filas, { bw: b, bf, hf, d1 }) {
  const { forma, Mu, diametro: db = 16, fc = 21, fy = 420, recubrimiento = 40, estribo = 10, barras } = datos;
  const { d, AsReq, AsMin, AsProvisto } = r;
  if (forma && !r.barras) return;
  const acero = 'Acero de tracción';
  pasosDemanda(filas, acero, { Mu, d, fc, fy, AsReq, b, bf, hf, forma });
  filas.push([acero, 'Acero mínimo', 'C.10-3', 'As,mín = máx(0.25·√f′c; 1.4)·b·d/fy',
    `máx(0.25·√${fc}; 1.4)·${b}·${d}/${fy}`, AsMin, 'mm²']);
  if (AsReq != null) {
    filas.push([acero, 'Mínimo aplicable', 'C.10.5.3', 'As,lim = mín(As,mín; 4·As,an/3)',
      `mín(${AsMin}; 4·${AsReq}/3)`, Math.min(AsMin, 4 * AsReq / 3), 'mm²']);
  }
  if (!forma && AsReq != null) {
    filas.push([acero, 'Acero adoptado', 'C.10.5.3', 'As = máx(As,an; mín(As,mín; 4·As,an/3))',
      `máx(${AsReq}; mín(${AsMin}; 4·${AsReq}/3))`, r.As, 'mm²']);
    if (barras === undefined) filas.push([acero, 'Número de barras', 'Una capa', 'n = máx(2; ⌈As/(π·db²/4)⌉)',
      `máx(2; ⌈${r.As}/(π·${db}²/4)⌉)`, r.barras, '', red => Math.max(2, Math.ceil(red(r.As) / areaBarra(red(db))))]);
  }
  if (r.barras != null) {
    const bloque = 'Resistencia a flexión', detalle = 'Fisuración y anclaje';
    const fs = `(2·${fy}/3)`;
    const [n1, n2] = forma ? r.barras : [r.barras, 0];
    filas.push([acero, 'Acero provisto', 'C.10.2', 'As,p = n·π·db²/4', `${n1 + n2}·π·${db}²/4`, AsProvisto, 'mm²']);
    pasosResistencia(filas, bloque, r, { b, bf, hf, d1, forma, fc, fy });
    filas.push(
      [detalle, 'Separación', 'C.10.6.4', forma ? 's = (bw − 2·cc − db)/(n1 − 1)' : 's = (b − 2·cc − db)/(n − 1)',
        `(${b} − 2·(${recubrimiento} + ${estribo}) − ${db})/(${n1} − 1)`, r.separacion, 'mm→cm'],
      [detalle, 'Máxima por fisuración', 'C.10-4', 'smáx = mín(380·280/fs − 2.5·cc; 300·280/fs)',
        `mín(380·280/${fs} − 2.5·(${recubrimiento} + ${estribo}); 300·280/${fs})`, r.sMaxFisuracion, 'mm→cm']);
  }
  const { K, raiz, l0 } = desarrolloBase({ fc, fy, diametro: db }, r.separacion == null ? db : r.separacion - db);
  const q = r.detalle;
  if (!q) {
    filas.push(['Fisuración y anclaje', 'Longitud de desarrollo', 'Tabla C.12.2.2', 'ℓd = máx(300; fy·db/(K·mín(√f′c; 8.3)))',
      `máx(300; ${fy}·${db}/(${K}·mín(√${fc}; 8.3)))`, r.ld, 'mm']);
    return;
  }
  const paso = (nombre, cita, formula, cuenta, valor, unidad = 'mm', entero) =>
    filas.push(['Detalle de barras', nombre, cita, formula, cuenta, valor, unidad, entero]);
  paso('Separación libre', 'C.7.6.1', 'sl = s − db', `${r.separacion} − ${db}`, r.separacion - db, 'mm→cm');
  paso('Separación mínima', 'C.7.6.1', 'smín = máx(db; 25)', `máx(${db}; 25)`, Math.max(db, 25), 'mm→cm');
  paso('Raíz limitada', 'C.12.1.2', 'R = mín(√f′c; 8.3)', `mín(√${fc}; 8.3)`, raiz, '√MPa');
  paso('Desarrollo sin mínimo', 'Tabla C.12.2.2', 'l0 = fy·db/(K·R)', `${fy}·${db}/(${K}·${raiz})`, l0);
  paso('Longitud de desarrollo', 'C.12.2.2', 'ℓd = máx(300; l0)', `máx(300; ${l0})`, q.ld);
  paso('Desarrollo superior', 'C.12.2.4', 'ℓds = máx(300; 1.3·l0)', `máx(300; 1.3·${l0})`, q.ldSuperior);
  paso('Gancho estándar', 'C.12.5.2', 'ℓdh = máx(0.24·fy·db/R; 8·db; 150)', `máx(0.24·${fy}·${db}/${raiz}; 8·${db}; 150)`, q.ldh);
  paso('Empalme inferior', 'C.12.15.1', 'le = máx(300; 1.3·l0)', `máx(300; 1.3·${l0})`, q.empalme);
  paso('Empalme superior', 'C.12.15.1', 'les = máx(300; 1.3²·l0)', `máx(300; 1.3²·${l0})`, q.empalmeSuperior);
  if (q.piel) {
    const { zona, n, separacion } = q.piel, { h } = datos;
    paso('Zona de piel', 'C.10.6.7', 'z = h/2 − (h − dt)', `${h}/2 − (${h} − ${d1})`, zona);
    paso('Barras por cara', 'C.10.6.7', 'np = ⌈z/smáx⌉', `⌈${zona}/${r.sMaxFisuracion}⌉`, n, '',
      red => Math.ceil(red(zona) / red(r.sMaxFisuracion)));
    paso('Separación de piel', 'C.10.6.7', 'sp = z/np', `${zona}/${n}`, separacion, 'mm→cm');
  }
}

function pasosFlecha(datos, r, filas, { bw, bf, hf }) {
  const { forma, h, fc = 21, fy = 420, diametro = 16, barras, L, wD, wL = 0, fraccionSostenida = 0,
    xi = 2, AsCompresion = 0, apoyo, limiteViva = 360, limiteTotal = 240 } = datos;
  const { d, Ec, n, Ig, Mcr, x, Icr, yt = h / 2 } = r;
  const cantidad = forma ? barras[0] + barras[1] : barras;
  const As = cantidad * areaBarra(diametro), A = n * As, fr = 0.62 * Math.sqrt(fc);
  const voladizo = apoyo === 'voladizo', divisor = voladizo ? 2 : 8;
  let grupo = 'Sección bruta';
  const paso = (nombre, cita, formula, cuenta, valor, unidad = 'mm') => {
    if (unidad === 'mm⁴') {
      const [simbolo, expresion] = formula.split(' = ');
      filas.push([grupo, nombre, cita, `${simbolo} = [${expresion}]/10^6`, `[${cuenta}]/10^6`, valor / 1e6, '10⁶ mm⁴']);
    } else filas.push([grupo, nombre, cita, formula, cuenta, valor, unidad]);
  };
  paso('Módulo elástico', 'C.8.5.1', 'Ec = 4700·√f′c', `4700·√${fc}`, Ec, 'MPa');
  paso('Relación modular', 'C.8.5.2', 'n = Es/Ec', `${Es}/${Ec}`, n, '');
  paso('Módulo de rotura', 'C.9-10', 'fr = 0.62·√f′c', `0.62·√${fc}`, fr, 'MPa');
  const alas = (bf - bw) * hf;
  if (alas) {
    const alma = bw * h, y = h - yt;
    paso('Área del alma', 'Geometría', 'Aw = bw·h', `${bw}·${h}`, alma, 'mm²');
    paso('Área de salientes', 'Geometría', 'Af = (bf − bw)·hf', `(${bf} − ${bw})·${hf}`, alas, 'mm²');
    paso('Centroide', 'Geometría', 'y = (Aw·h + Af·hf)/(2·(Aw + Af))', `(${alma}·${h} + ${alas}·${hf})/(2·(${alma} + ${alas}))`, y);
    paso('Fibra traccionada', 'C.9-9', 'yt = h − y', `${h} − ${y}`, yt);
    paso('Inercia bruta', 'Steiner', 'Ig = Aw·[h²/12 + (h/2 − y)²] + Af·[hf²/12 + (hf/2 − y)²]',
      `${alma}·[${h}²/12 + (${h}/2 − ${y})²] + ${alas}·[${hf}²/12 + (${hf}/2 − ${y})²]`, Ig, 'mm⁴');
  } else {
    paso('Fibra traccionada', 'C.9-9', 'yt = h/2', `${h}/2`, yt);
    paso('Inercia bruta', 'Geometría', 'Ig = b·h³/12', `${bw}·${h}³/12`, Ig, 'mm⁴');
  }
  paso('Momento de fisuración', 'C.9-9', 'Mcr = fr·Ig/yt', `${fr}·${Ig / 1e6}/${yt}`, Mcr, 'kN·m');
  grupo = 'Sección agrietada';
  const fuente = 'McCormac §2.3';
  paso('Acero de tracción', 'Geometría', 'As = nb·π·db²/4', `${cantidad}·π·${diametro}²/4`, As, 'mm²');
  paso('Área transformada', fuente, 'A = n·As', `${n}·${As}`, A, 'mm²');
  if (alas && x > hf) {
    const B = alas + A, C = alas * hf / 2 + A * d;
    paso('Área equivalente', fuente, 'B = Af + A', `${alas} + ${A}`, B, 'mm²');
    paso('Momento estático', fuente, 'C = Af·hf/2 + A·d', `${alas}·${hf}/2 + ${A}·${d}`, C, 'mm³');
    paso('Eje neutro en el alma', fuente, 'x = 2·C/(B + √(B² + 2·bw·C))', `2·${C}/(${B} + √(${B}² + 2·${bw}·${C}))`, x);
    paso('Inercia agrietada', fuente, 'Icr = [bf·x³ − (bf − bw)·(x − hf)³]/3 + A·(d − x)²',
      `[${bf}·${x}³ − (${bf} − ${bw})·(${x} − ${hf})³]/3 + ${A}·(${d} − ${x})²`, Icr, 'mm⁴');
  } else {
    paso(alas ? 'Eje neutro en el ala' : 'Eje neutro', fuente, 'x = [√(A² + 2·b·A·d) − A]/b',
      `[√(${A}² + 2·${bf}·${A}·${d}) − ${A}]/${bf}`, x);
    paso('Inercia agrietada', fuente, 'Icr = b·x³/3 + A·(d − x)²', `${bf}·${x}³/3 + ${A}·(${d} − ${x})²`, Icr, 'mm⁴');
  }
  const ws = wD + fraccionSostenida * wL, ds = r.flechaDiferida / r.lambda;
  for (const [etapa, w, Ma, Ie, delta] of [
    ['Muerta', wD, r.MaD, r.IeD, r.flechaD], ['Muerta y viva', wD + wL, r.MaDL, r.IeDL, r.flechaDL],
    ['Sostenida', ws, ws * L ** 2 / divisor, r.IeS, ds],
  ]) {
    grupo = 'Carga · ' + etapa;
    if (etapa === 'Sostenida') paso('Carga sostenida', 'Servicio', 'w = wD + p·wL', `${wD} + ${fraccionSostenida}·${wL}`, w, 'kN/m');
    if (etapa === 'Muerta y viva') paso('Carga conjunta', 'Servicio', 'w = wD + wL', `${wD} + ${wL}`, w, 'kN/m');
    paso('Momento de servicio', 'Estática', `Ma = w·L²/${divisor}`, `${w}·${L}²/${divisor}`, Ma, 'kN·m');
    const k = Math.min(1, (Mcr / Ma) ** 3);
    paso('Factor de Branson', 'C.9-8', 'k = mín(1; (Mcr/Ma)³)', `mín(1; (${Mcr}/${Ma})³)`, k, '');
    paso('Inercia efectiva', 'C.9-8', 'Ie = mín(Ig; k·Ig + (1 − k)·Icr)',
      `mín(${Ig / 1e6}; ${k}·${Ig / 1e6} + (1 − ${k})·${Icr / 1e6})`, Ie / 1e6, '10⁶ mm⁴');
    paso('Flecha inmediata', voladizo ? 'Voladizo' : 'Apoyo simple',
      voladizo ? 'δ = w·(L·1000)^4/(8·Ec·Ie·10^6)' : 'δ = 5·w·(L·1000)^4/(384·Ec·Ie·10^6)',
      `${voladizo ? '' : '5·'}${w}·(${L}·1000)^4/(${voladizo ? 8 : 384}·${Ec}·${Ie / 1e6}·10^6)`, delta);
  }
  grupo = 'Flechas y límites';
  paso('Carga viva', 'Servicio', 'δL = δDL − δD', `${r.flechaDL} − ${r.flechaD}`, r.flechaViva);
  paso('Multiplicador diferido', 'C.9-11', 'λΔ = ξ/(1 + 50·As′/(bw·d))', `${xi}/(1 + 50·${forma ? 0 : AsCompresion}/(${bw}·${d}))`, r.lambda, '');
  paso('Flecha diferida', 'C.9-11', 'δdif = λΔ·δS', `${r.lambda}·${ds}`, r.flechaDiferida);
  paso('Flecha total', 'C.9.5', 'δtotal = δL + δdif', `${r.flechaViva} + ${r.flechaDiferida}`, r.flechaTotal);
  paso('Límite de carga viva', 'C.9.5(b)', 'δlim,L = L·1000/KL', `${L}·1000/${limiteViva}`, r.limiteViva);
  paso('Límite total', 'C.9.5(b)', 'δlim,T = L·1000/KT', `${L}·1000/${limiteTotal}`, r.limiteTotal);
  paso('Altura de referencia', 'C.9.5(a)', 'hmín = L·1000/K·(0.4 + fy/700)', `${L}·1000/${voladizo ? 8 : 16}·(0.4 + ${fy}/700)`, r.hMinimo);
}

module.exports = { pasosDemanda, pasosResistencia, pasosSeccion, pasosFlexion, pasosFlecha };
