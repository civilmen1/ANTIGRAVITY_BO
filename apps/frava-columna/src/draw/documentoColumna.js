const { esc, num, control, documentoHtml, metodoHtml } = require('../../../frava-canal/src/draw/controlDocumento');
const { tablaVial } = require('../../../frava-vial/src/draw/documentoVial');
const { estado } = require('../../../frava-muro/src/draw/documentoMuro');
const { expo } = require('../../app.json');
const { croquisCircular } = require('./diagramaSvg');
const { norma, factorAxial } = require('../calc/observaciones');
const { inicial, completar, campos } = require('../ui/datos');
const { MENU } = require('../ui/menu');

function datosEntrada(tipo, d) {
  const { armado, ...resto } = d;
  const ejemplo = completar({ ...inicial[tipo], refuerzoTransversal: d.refuerzoTransversal });
  const fuentes = { factorPnMax: 'NSR-10 C.10.3.6', cuantiaMax: 'NSR-10 C.10.9.1',
    recubrimiento: 'NSR-10 C.7.7.1 · sin exposición', k: 'NSR-10 C.10.10.6' };
  const filas = Object.entries({ ...resto, ...armado }).map(([k, v]) => {
    const [nombre, unidad] = campos[k === 'separacion' && d.refuerzoTransversal === 'espiral' ? 'paso' : k];
    const original = k === 'refuerzoTransversal' ? inicial[tipo][k] : ejemplo[k];
    const origen = v === original ? fuentes[k] || 'FRAVA Columna · ejemplo' : 'Usuario';
    const valor = typeof v === 'number' ? Number(v.toPrecision(10)) : typeof v === 'boolean' ? (v ? 'Sí' : 'No') : v;
    return [nombre, valor, unidad, origen];
  });
  const croquis = d.seccion === 'circular' && armado
    ? '<figure style="max-width:150px;margin:auto">' + croquisCircular(d) + '</figure>' : '';
  return '<h3>Datos generales</h3>' + tablaVial(filas, ['Dato', 'Valor', 'Unidad', 'Origen']) + croquis;
}

const metodoRectangular = [
  'Sección rectangular con armado perimetral simétrico. Flexión principal en h. n₁ y n₂ son las cantidades de barras por cara en X e Y, respectivamente, incluidas las esquinas. Ag = b·h, Ast = (2·n₁ + 2·n₂ − 4)·π·diámetro²/4, ρ = Ast/Ag (C.10.9.1, p. 160).',
  "C.10.2, pp. 149–150. Sin tracción del hormigón. β1 = máx(0.65, 0.85 − 0.05·máx(0, f'c − 28)/7), a = mín(β1·c, h), Cc = 0.85·f'c·a·b. Es = 200000 MPa (C.8.5.2, p. 124). fsi = Es·0.003·(c − di)/c limitado a ±fy.",
  'Pn = (Cc + Σfsi·Asi)/1000 en kN. Mn = [Cc·(h − a)/2 + Σfsi·Asi·(h/2 − di)]/10⁶ en kN·m. En tracción pura Pn = −fy·Ast/1000 y Mn = 0.',
  'C.9.3.2 y C.10.3, pp. 135–136 y 151–152. εt = 0.003·(dt − c)/c. Hasta el balance εty = fy/Es se usa φc = 0.65 con estribos o 0.75 con espiral. φ aumenta linealmente hasta 0.90 en εt = 0.005 y luego permanece constante.',
  `C.10.3.6, pp. 152–153. Po = [0.85·f'c·(Ag − Ast) + fy·Ast]/1000 en kN. φPn,máx = α·φc·Po. α = ${factorAxial}.`,
];

function metodoSeccion(d) {
  if (d.seccion !== 'circular') return metodoRectangular;
  return [
    'Sección circular con barras equidistantes. C.10.9.2, p. 160. Mínimo 4 barras con estribos y 6 con espiral. Ag = π·D²/4, Ast = barras·π·diámetro²/4, ρ = Ast/Ag (C.10.9.1).',
    "C.10.2, pp. 149–150. Sin tracción del hormigón. β1 = máx(0.65, 0.85 − 0.05·máx(0, f'c − 28)/7). El bloque de compresiones es un segmento circular de altura a = mín(β1·c, D).",
    "R = D/2, θ = arccos(1 − a/R), A = R²·(θ − sen θ·cos θ). Cc = 0.85·f'c·A y su brazo z = 2·R³·sen³ θ/(3·A).",
    'Es = 200000 MPa (C.8.5.2, p. 124). fsi = Es·0.003·(c − di)/c limitado a ±fy. Pn = (Cc + Σfsi·Asi)/1000 en kN. Mn = [Cc·z + Σfsi·Asi·(R − di)]/10⁶ en kN·m.',
    ...metodoRectangular.slice(3),
  ];
}

function filasSeccion(r) {
  return [['Cuantía de acero', num(100 * r.cuantia, 2), '%'], ['Carga axial nominal Po', num(r.Po, 0), 'kN'],
    ['Carga axial de diseño máxima φPn,máx', num(r.phiPnMax, 0), 'kN']];
}

function documentoColumna(tipo, d, r, datos, metodo, filas, detalle = '', verificaciones, referencia = norma, entradaHtml) {
  const meta = { ...datos, proyecto: datos?.proyecto || 'Columnas', version: expo.version };
  const { titulo, grupo } = MENU.find(o => o.id === tipo);
  const cumple = r.cumple ?? r.cumpleCuantia;
  const controles = verificaciones ?? (tipo === 'esbeltez'
    ? [control('Amplificación · C.10.10.2.1', r.delta, 1.4, '', cumple, false, 3, 'δ ≤ 1.4')]
    : [['Cuantía · C.10.9.1', num(r.cuantia, 5), '0.01 ≤ ρ ≤ ' + d.cuantiaMax, estado(r.cumpleCuantia)]]);
  if (tipo === 'verificar') controles.push(control('Resistencia axial', r.relacion, 1, '', r.relacion <= 1, false, 3, 'Pu/φPn ≤ 1'));
  const a = d.armado;
  const seccion = d.seccion === 'circular' ? 'Ø' + (d.D ?? d.diametro) : (d.b ?? d.ancho) + ' × ' + (d.h ?? d.alto ?? d.altura);
  const datosResumen = [['Sección', seccion, 'mm']];
  if (a) {
    const cantidad = a.barras ?? (a.barrasX + ' × ' + a.barrasY + ' por cara');
    datosResumen.push(['Armadura', cantidad + ' Ø' + a.diametro, 'mm'], ['φPn máx.', num(r.phiPnMax, 1), 'kN']);
  } else if (tipo === 'transversal') {
    datosResumen.push(['Refuerzo transversal', 'Ø' + d.diametroTransversal + ' c/' + d.separacion, 'mm'], filas[0]);
  } else if (tipo === 'esbeltez') {
    datosResumen.push(['Esbeltez', num(r.esbeltez, 2)], ['Momento amplificado', num(r.Mc, 2), 'kN·m']);
  } else if (tipo === 'madera') {
    datosResumen.push(['Carga admisible', num(r.Nadm, 1), 'kN']);
  } else {
    datosResumen.push(['Resistencia φPn', num(r.phiPn, 1), 'kN'], ['Peso total', num(r.pesoTotal, 1), 'kg']);
  }
  return documentoHtml({ app: 'Columna', prefijo: 'FC', titulo, meta, tipo, entrada: d, subtitulo: grupo,
    controles, resumen: datosResumen,
    css: 'svg{display:block;width:100%;max-width:540px;margin:auto}',
    avisos: r.avisos, notas: r.notas,
    secciones: `<h2>Datos de entrada</h2>${entradaHtml ?? datosEntrada(tipo, d)}
    <h2>Método y ecuaciones</h2><p>${esc(referencia)}.</p>${metodoHtml(metodo)}
    <h2>Resultados</h2>${tablaVial(filas)}${detalle}` });
}

module.exports = { documentoColumna, metodoSeccion, filasSeccion, estado };
