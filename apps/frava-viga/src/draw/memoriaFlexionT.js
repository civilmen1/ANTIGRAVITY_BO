const { deDetalle, control, num } = require('../../../frava-canal/src/draw/controlDocumento');
const { documentoViga, estado } = require('./documentoViga');

const criterioMinimo = 'As ≥ mín(As,mín, 4·As requerido/3)';
const flexionT = documentoViga({
  tipo: 'flexionT', criterio: criterioMinimo,
  metodo: [
    'C.8.12. Para T, bf = máx(bw, mín(L/4, bw + 2·mín(8hf, libre/2))). Para L, bf = bw + mín(L/12, 6hf, libre/2). En T aislada se limita bf a 4bw. En rectángulos bf = bw y hf = h.',
    'C.7.6 (pp. 107–108). Separación libre horizontal ≥ máx(db, 25 mm) y vertical ≥ 25 mm. dt = h − recubrimiento − estribo − db/2. d = dt − n2·(db + separación libre vertical)/(n1 + n2). As = (n1 + n2)·π·db²/4.',
    'C.10.2 (pp. 149–150). T = As·fy. Si T ≤ 0.85·f’c·bf·hf, a = T/(0.85·f’c·bf) y Cf = 0. En el alma, Cf = 0.85·f’c·(bf − bw)·hf y a = (T − Cf)/(0.85·f’c·bw). Mn = Cf·(d − hf/2) + (T − Cf)·(d − a/2). As requerido se obtiene de 0.90·Mn = Mu.',
    'C.9.3 y C.10.3.5. εt = 0.003·(dt − c)/c, c = a/β1. φ pasa de 0.65 a 0.90 entre fy/200000 y 0.005.',
    'C.10.5 (p. 155). As,mín = máx(0.25√f’c, 1.4)·bw·d/fy. Se admite la dispensa con 4/3 del acero requerido.',
    'C.10.6.4 (pp. 156–157). fs = 2fy/3, cc = recubrimiento + estribo. s = (bw − 2cc − db)/(n1 − 1), smáx = mín(380·280/fs − 2.5cc, 300·280/fs).',
  ],
  filas: r => [
    ['Ancho efectivo bf', num(r.bf, 0), 'mm'],
    ['Canto útil d', num(r.d, 1), 'mm'],
    ['Máximo de barras por capa', num(r.nMaxCapa, 0)],
    ['Acero mínimo As,mín', num(r.AsMin, 0), 'mm²'],
    ['Acero requerido As', num(r.AsReq, 0), 'mm²'],
    ['Barras en la capa inferior', num(r.barras?.[0], 0)],
    ['Barras en la segunda capa', num(r.barras?.[1], 0)],
    ['Acero provisto', num(r.AsProvisto, 0), 'mm²'],
    ['Bloque de compresión', !r.barras ? '—' : r.enAla ? 'En el ala' : 'Entra en el alma'],
    ['Profundidad del bloque a', num(r.a, 1), 'mm'],
    ['Deformación del acero εt', num(r.et, 4)],
    ['Factor de reducción φ', num(r.phi)],
    ['Momento resistente de diseño φMn', num(r.phiMn, 1), 'kN·m'],
    ['Separación entre barras', num(r.separacion, 0), 'mm'],
    ['Separación máxima por fisuración', num(r.sMaxFisuracion, 0), 'mm'],
  ],
  verificaciones(d, r) {
    if (!r.barras) return [['Armadura suficiente', 'Sin solución', 'Hasta dos capas', estado(false)]];
    const minimo = r.AsReq == null ? r.AsMin : Math.min(r.AsMin, 4 * r.AsReq / 3);
    return [
      control('Resistencia · C.10.2', r.phiMn, d.Mu, 'kN·m', r.cumpleResistencia ?? false, true, 1, 'φMn ≥ ' + num(d.Mu, 1) + ' kN·m'),
      control('Ductilidad · C.10.3.5', r.et, 0.004, '', r.cumpleDuctilidad, true, 5, 'εt ≥ 0.004'),
      deDetalle(control('Acero mínimo · C.10.5', r.AsProvisto, minimo, 'mm²', r.cumpleMinimo, true, 1, (r.AsReq == null ? 'As ≥ As,mín' : criterioMinimo) + ' = ' + num(minimo, 1) + ' mm²')),
      control('Fisuración · C.10.6.4', r.separacion, r.sMaxFisuracion, 'mm', r.cumpleFisuracion, false, 1, 's ≤ ' + num(r.sMaxFisuracion, 1) + ' mm'),
      deDetalle(control('Cabida · C.7.6', r.barras[0], r.nMaxCapa, 'barras por capa', r.cumpleCabida, false, 0, '≤ ' + r.nMaxCapa + ' barras por capa')),
    ];
  },
});

module.exports = { flexionT, memoriaFlexionTHtml: flexionT.html };
