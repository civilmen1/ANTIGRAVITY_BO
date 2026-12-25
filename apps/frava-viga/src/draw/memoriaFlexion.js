const { Es } = require('../calc/seccion');
const { deDetalle, control, num } = require('../../../frava-canal/src/draw/controlDocumento');
const { documentoViga } = require('./documentoViga');

const flexion = documentoViga({
  tipo: 'flexion',
  metodo: [
    'C.10.2 (pp. 149–150) y McCormac, 10.ª ed., §2.4, p. 50. Se toma la raíz menor de 0.90·Mn = Mu, racionalizada. El bloque rectangular usa β1 = 0.85 hasta 28 MPa. Luego disminuye 0.05 por cada 7 MPa hasta 0.65.',
    'C.10.5 (C.10-3, pp. 151–155). C.10.5.3 permite limitar el mínimo a 4/3 del acero por análisis. Si no se indican barras, se redondea hacia arriba a dos o más.',
    'C.9.3.2 y C.10.3.5 (pp. 135–137, 151–155). φ varía linealmente de 0.65 a 0.90 entre εt = fy/200000 y 0.005, constante fuera del intervalo. Se exige φMn ≥ Mu y εt ≥ 0.004.',
    'C.10.6.4 (C.10-4, pp. 156–157). Separación entre ejes con fs = 2·fy/3 y cc = recubrimiento + estribo.',
    'Tabla C.12.2.2 (pp. 230–236). K = 2.1 hasta 20 mm y 1.7 para diámetros mayores. Solo para barras inferiores sin recubrimiento epóxico, estribos al menos mínimos y separación libre ≥ db.',
  ],
  pasos({ b, Mu, diametro: db = 16, fc = 21, fy = 420, recubrimiento = 40, estribo = 10, barras }, r) {
    const { d, AsReq, AsMin, AsProvisto, a, c, et } = r;
    const filas = [];
    const acero = 'Acero de tracción';
    if (AsReq != null) {
      const demanda = Mu * 1e6 / 0.9 / fy;
      const disc = d ** 2 - 4 * (fy / (1.7 * fc * b)) * demanda;
      filas.push(
        [acero, 'Demanda nominal', 'C.10.2', 'D = Mu·10^6/(0.90·fy)', `${Mu}·10^6/(0.90·${fy})`, num(demanda), 'mm³'],
        [acero, 'Discriminante', 'C.10.2', 'Δ = d² − 4·fy·D/(1.7·f′c·b)',
          `${d}² − 4·${fy}·${demanda}/(1.7·${fc}·${b})`, num(disc, 5), 'mm²'],
        [acero, 'Acero por análisis', 'C.10.2', 'As,an = 2·D/(d + √Δ)',
          `2·${demanda}/(${d} + √(${disc}))`, num(AsReq, 2), 'mm²']);
    }
    filas.push([acero, 'Acero mínimo', 'C.10-3', 'As,mín = máx(0.25·√f′c; 1.4)·b·d/fy',
      `máx(0.25·√${fc}; 1.4)·${b}·${d}/${fy}`, num(AsMin, 2), 'mm²']);
    if (AsReq != null) {
      filas.push([acero, 'Acero adoptado', 'C.10.5.3', 'As = máx(As,an; mín(As,mín; 4·As,an/3))',
        `máx(${num(AsReq, 6)}; mín(${num(AsMin, 6)}; 4·${num(AsReq, 6)}/3))`, num(r.As, 2), 'mm²']);
      if (barras === undefined) filas.push([acero, 'Número de barras', 'Una capa', 'n = máx(2; ⌈As/(π·db²/4)⌉)',
        `máx(2; ⌈${r.As}/(π·${db}²/4)⌉)`, r.barras, '']);
    }
    if (r.barras != null) {
      const bloque = 'Resistencia a flexión', detalle = 'Fisuración y anclaje';
      const beta = fc <= 28 ? '0.85' : `máx(0.65; 0.85 − 0.05·(${fc} − 28)/7)`;
      const fs = `(2·${fy}/3)`;
      filas.push(
        [acero, 'Acero provisto', 'Una capa', 'As,p = n·π·db²/4', `${r.barras}·π·${db}²/4`, num(AsProvisto, 2), 'mm²'],
        [bloque, 'Bloque comprimido', 'C.10.2.7', 'a = As,p·fy/(0.85·f′c·b)',
          `${num(AsProvisto, 6)}·${fy}/(0.85·${fc}·${b})`, num(a, 4), 'mm'],
        [bloque, 'Eje neutro', 'C.10.2.7', 'c = a/β1', `${num(a, 7)}/${beta}`, num(c, 4), 'mm'],
        [bloque, 'Deformación', 'C.10.3.5', 'εt = 0.003·(d − c)/c',
          `0.003·(${d} − ${num(c, 8)})/${num(c, 8)}`, num(et, 7), ''],
        [bloque, 'Factor de reducción', 'C.9.3.2', 'φ = 0.65 + 0.25·máx(0; mín(1; (εt − εy)/(0.005 − εy)))',
          `0.65 + 0.25·máx(0; mín(1; (${num(et, 10)} − ${fy}/${Es})/(0.005 − ${fy}/${Es})))`, num(r.phi, 5), ''],
        [bloque, 'Momento resistente', 'C.10.2', 'φMn = φ·As,p·fy·(d − a/2)/10^6',
          `${num(r.phi, 7)}·${num(AsProvisto, 6)}·${fy}·(${d} − ${num(a, 7)}/2)/10^6`, num(r.phiMn, 3), 'kN·m'],
        [detalle, 'Separación', 'C.10.6.4', 's = (b − 2·cc − db)/(n − 1)',
          `(${b} − 2·(${recubrimiento} + ${estribo}) − ${db})/(${r.barras} − 1)`, num(r.separacion, 2), 'mm'],
        [detalle, 'Máxima por fisuración', 'C.10-4', 'smáx = mín(380·280/fs − 2.5·cc; 300·280/fs)',
          `mín(380·280/${fs} − 2.5·(${recubrimiento} + ${estribo}); 300·280/${fs})`, num(r.sMaxFisuracion, 2), 'mm']);
    }
    filas.push(['Fisuración y anclaje', 'Longitud de desarrollo', 'Tabla C.12.2.2', 'ℓd = máx(300; fy·db/(K·√f′c))',
      `máx(300; ${fy}·${db}/(${db <= 20 ? 2.1 : 1.7}·√${fc}))`, num(r.ld, 2), 'mm']);
    return filas.map(([grupo, concepto, cita, formula, sustitucion, valor, unidad]) =>
      ({ grupo, concepto, cita, formula, sustitucion, valor, unidad }));
  },
  filas: r => [
    ['Canto útil d', num(r.d, 1), 'mm'],
    ['Acero mínimo As,mín', num(r.AsMin, 0), 'mm²'],
    ['Acero por análisis', num(r.AsReq, 0), 'mm²'],
    ['Acero requerido As', num(r.As, 0), 'mm²'],
    ['Número de barras', num(r.barras, 0)],
    ['Acero provisto', num(r.AsProvisto, 0), 'mm²'],
    ['Profundidad del bloque a', num(r.a, 1), 'mm'],
    ['Deformación del acero εt', num(r.et, 4)],
    ['Factor de reducción φ', num(r.phi)],
    ['Momento resistente de diseño φMn', num(r.phiMn, 1), 'kN·m'],
    ['Separación entre barras', num(r.separacion, 0), 'mm'],
    ['Separación máxima por fisuración', num(r.sMaxFisuracion, 0), 'mm'],
    ['Longitud de desarrollo', num(r.ld, 0), 'mm'],
  ],
  verificaciones(d, r) {
    const resistencia = control('Resistencia · C.10.2', r.phiMn, d.Mu, 'kN·m', r.cumpleResistencia ?? false, true, 1, 'φMn ≥ ' + num(d.Mu, 1) + ' kN·m');
    if (r.barras === null) return [resistencia];
    const minimo = r.As !== null && r.As < r.AsMin ? r.As : r.AsMin;
    return [resistencia,
      control('Ductilidad · C.10.3.5', r.et, 0.004, '', r.cumpleDuctilidad, true, 5, 'εt ≥ 0.004'),
      deDetalle(control('Acero mínimo · C.10.5', r.AsProvisto, minimo, 'mm²', r.cumpleMinimo, true, 1, 'As provisto ≥ ' + num(minimo, 1) + ' mm²')),
      control('Fisuración · C.10.6.4', r.separacion, r.sMaxFisuracion, 'mm', r.cumpleFisuracion, false, 1, 's ≤ ' + num(r.sMaxFisuracion, 1) + ' mm'),
    ];
  },
});

module.exports = { flexion, memoriaFlexionHtml: flexion.html };
