const { pasosFlexion } = require('./desarrolloViga');
const { deDetalle, control, num } = require('../../../frava-canal/src/draw/controlDocumento');
const { documentoViga } = require('./documentoViga');

const metodoDetalle = [
  'C.12.1.2 y C.12.2.2 (pp. 229–230). Para barras sin epóxico y estribos al menos mínimos, se limita √f′c a 8.3. Hasta Ø20 y por encima de Ø20, K vale 2.1 y 1.7 si la separación libre alcanza db, o 1.4 y 1.1 en otro caso.',
  'C.12.2.4 (p. 232). El factor superior 1.3 aplica con más de 300 mm de hormigón fresco debajo. El empalme clase B multiplica por 1.3 antes de aplicar el mínimo de 300 mm (C.12.15.1, p. 252).',
  'Gancho estándar sin reducciones (C.12.5.1 y C.12.5.2, p. 234). Para h mayor de 900 mm, distribuya el acero de piel por cara hasta media altura con el límite de C.10-4 (C.10.6.7, p. 157).',
];

function filasDetalle({ detalle: q, ld }) {
  if (!q) return ld == null ? [] : [['Longitud de desarrollo', num(ld, 0), 'mm']];
  return [
    ['Longitud de desarrollo', num(q.ld, 0), 'mm'],
    ['Longitud de desarrollo superior', num(q.ldSuperior, 1), 'mm'],
    ['Gancho estándar', num(q.ldh, 1), 'mm'],
    ['Empalme de barras inferiores', num(q.empalme, 1), 'mm'],
    ['Empalme de barras superiores', num(q.empalmeSuperior, 1), 'mm'],
    ...(q.piel ? [
      ['Zona de piel por cara', num(q.piel.zona, 1), 'mm'],
      ['Barras de piel por cara', num(q.piel.n, 0)],
      ['Separación del acero de piel', num(q.piel.separacion, 1), 'mm'],
    ] : []),
  ];
}

const flexion = documentoViga({
  tipo: 'flexion',
  metodo: [
    'C.10.2 (pp. 149–150) y McCormac, 10.ª ed., §2.4, p. 50. Se toma la raíz menor de 0.90·Mn = Mu, racionalizada. El bloque rectangular usa β1 = 0.85 hasta 28 MPa. Luego disminuye 0.05 por cada 7 MPa hasta 0.65.',
    'C.10.5 (C.10-3, pp. 151–155). C.10.5.3 permite limitar el mínimo a 4/3 del acero por análisis. Si no se indican barras, se redondea hacia arriba a dos o más.',
    'C.9.3.2 y C.10.3.5 (pp. 135–137, 151–155). φ varía linealmente de 0.65 a 0.90 entre εt = fy/200000 y 0.005, constante fuera del intervalo. Se exige φMn ≥ Mu y εt ≥ 0.004.',
    'C.10.6.4 (C.10-4, pp. 156–157). Separación entre ejes con fs = 2·fy/3 y cc = recubrimiento + estribo.',
    'Cabida por capa según C.7.6.1 (p. 107). La separación libre debe alcanzar el mayor entre db y 25 mm.',
    ...metodoDetalle,
  ],
  pasos: pasosFlexion,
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
    ...(r.barras ? [
      ['Separación libre', num(r.separacionLibre, 1), 'mm'],
      ['Separación mínima', num(r.separacionMinima, 1), 'mm'],
      ['Máximo de barras por capa', num(r.nMaxCapa, 0)],
    ] : []),
    ...filasDetalle(r),
  ],
  verificaciones(d, r) {
    const resistencia = control('Resistencia · C.10.2', r.phiMn, d.Mu, 'kN·m', r.cumpleResistencia ?? false, true, 1, 'φMn ≥ ' + num(d.Mu, 1) + ' kN·m');
    if (r.barras === null) return [resistencia];
    const minimo = r.As !== null && r.As < r.AsMin ? r.As : r.AsMin;
    return [resistencia,
      deDetalle(control('Cabida · C.7.6.1', r.barras, r.nMaxCapa, 'barras por capa', r.cumpleCabida, false, 0, '≤ ' + r.nMaxCapa + ' barras por capa')),
      control('Ductilidad · C.10.3.5', r.et, 0.004, '', r.cumpleDuctilidad, true, 5, 'εt ≥ 0.004'),
      deDetalle(control('Acero mínimo · C.10.5', r.AsProvisto, minimo, 'mm²', r.cumpleMinimo, true, 1, 'As provisto ≥ ' + num(minimo, 1) + ' mm²')),
      control('Fisuración · C.10.6.4', r.separacion, r.sMaxFisuracion, 'mm', r.cumpleFisuracion, false, 1, 's ≤ ' + num(r.sMaxFisuracion, 1) + ' mm'),
    ];
  },
});

module.exports = { filasDetalle, metodoDetalle, flexion, memoriaFlexionHtml: flexion.html };
