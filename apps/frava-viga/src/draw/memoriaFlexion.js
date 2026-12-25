const { deDetalle, control, num } = require('../../../frava-canal/src/draw/controlDocumento');
const { documentoViga } = require('./documentoViga');

const flexion = documentoViga({
  tipo: 'flexion',
  metodo: [
    'C.10.2 (pp. 149–150) y McCormac, 10.ª ed., §2.4, p. 50. a = As·fy/(0.85·f’c·b), Mn = As·fy·(d − a/2). Se toma la raíz menor de 0.90·Mn = Mu para obtener As,análisis.',
    'C.10.5 (pp. 151–155). As,mín = max(0.25√f’c, 1.4)·b·d/fy (C.10-3). El mínimo aplicable es min(As,mín, 4·As,análisis/3) por C.10.5.3. Se adopta el mayor entre este mínimo y As,análisis. Si no se indican barras, se redondea hacia arriba a dos o más.',
    'Con las barras adoptadas, β1 = max(0.65, 0.85 − 0.05·max(f’c − 28, 0)/7), c = a/β1, εt = 0.003·(d − c)/c. C.9.3.2 y C.10.3.5 (pp. 135–137, 151–155). φ varía linealmente de 0.65 a 0.90 entre εt = fy/200000 y 0.005, constante fuera del intervalo. Se exige φMn ≥ Mu y εt ≥ 0.004.',
    'C.10.6.4 (C.10-4, pp. 156–157). fs = 2·fy/3, cc = recubrimiento + estribo. Entre ejes, s = (b − 2cc − db)/(barras − 1) ≤ min(380·280/fs − 2.5cc, 300·280/fs).',
    'Tabla C.12.2.2 (pp. 230–236). ld = max(300 mm, fy·db/(K·√f’c)), K = 2.1 hasta 20 mm y 1.7 para diámetros mayores. Solo para barras inferiores sin recubrimiento epóxico, estribos al menos mínimos y separación libre ≥ db.',
  ],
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
