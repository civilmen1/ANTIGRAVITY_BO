const { enCm } = require('../../../frava-canal/src/draw/numero');
const { detalleEnCm } = require('./cuantiasColumna');
const { separacionInicial, veredictoColumna } = require('./acerosColumna');
const { graficasColumna } = require('./graficasColumna');
const { desarrolloColumna } = require('./desarrolloColumna');
const { desarrolloAxial } = require('./desarrolloAxial');
const { esc, num, control, documentoHtml, metodoHtml } = require('../../../frava-canal/src/draw/controlDocumento');
const { tablaVial } = require('../../../frava-vial/src/draw/documentoVial');
const { estado } = require('../../../frava-muro/src/draw/documentoMuro');
const { expo } = require('../../app.json');
const { croquisCircular } = require('./diagramaSvg');
const { norma, factorAxial } = require('../calc/observaciones');
const { inicial, completar, campos } = require('../ui/datos');
const { MENU } = require('../ui/menu');

function datosEntrada(tipo, d, separacion) {
  const { armado, ...resto } = d;
  const ejemplo = completar({ ...inicial[tipo], refuerzoTransversal: d.refuerzoTransversal });
  const fuentes = { factorPnMax: 'NSR-10 C.10.3.6', cuantiaMax: 'NSR-10 C.10.9.1',
    recubrimiento: 'NSR-10 C.7.7.1 · sin exposición', k: 'NSR-10 C.10.10.6' };
  const filas = Object.entries({ ...resto, ...armado }).map(([k, v]) => {
    const [nombre, unidad] = campos[k === 'separacion' && d.refuerzoTransversal === 'espiral' ? 'paso' : k];
    const original = k === 'refuerzoTransversal' ? inicial[tipo][k] : ejemplo[k];
    const origen = tipo === 'nudo' ? (v === original ? 'Por defecto · FRAVA Columna, ejemplo' : 'Ingresado')
      : v === original ? fuentes[k] || 'FRAVA Columna · ejemplo' : 'Usuario';
    const valor = typeof v === 'boolean' ? (v ? 'Sí' : 'No') : v;
    return [nombre, unidad === 'cm' ? enCm(valor) : valor, unidad, origen];
  });
  if (separacion != null) filas.push([d.disipacion && d.disipacion !== 'minima' ? 'Separación de obra en el centro' : 'Separación transversal adoptada', enCm(separacion), 'cm', 'Obra']);
  const croquis = d.seccion === 'circular' && armado
    ? '<figure style="max-width:150px;margin:auto">' + croquisCircular(d) + '</figure>' : '';
  return '<h3>Datos generales</h3>' + tablaVial(filas, ['Dato', 'Valor', 'Unidad', 'Origen']) + croquis;
}

function metodoSeccion(d) {
  const circular = d.seccion === 'circular';
  return [
    circular
      ? 'Sección circular con barras equidistantes. C.10.9.1, p. 160 y C.10.9.2, p. 161. Mínimo 4 barras con estribos y 6 con espiral. El bloque es un segmento circular. Se toma h = D y se numeran las barras desde la fibra más comprimida.'
      : 'Sección rectangular con armado perimetral simétrico (C.10.9.1, p. 160). nx y ny incluyen las esquinas. Para el eje Y se intercambian b y h, y las cantidades de barras por cara.',
    'La cuantía longitudinal es Ast/Ag. Las cuantías se expresan en porcentaje. En las sustituciones, 10·sCm convierte el paso de cm a mm.',
    'Separación libre mínima de máx(1.5·db, 4 cm) (C.7.6.3, p. 107). Recubrimiento de referencia de 40 mm (C.7.7.1, pp. 108–109).',
    circular || d.refuerzoTransversal === 'espiral' ? 'El confinamiento continuo de la cara no requiere grapas.'
      : 'Las esquinas tienen apoyo. Con más de 15 cm libres se apoyan todas las interiores, en otro caso se alternan (C.7.10.5.3, p. 115). Las grapas X son paralelas a h y las Y a b.',
    'C.10.2, pp. 149–150. Se desprecia la tracción del hormigón. El acero tiene Es = 200000 MPa (C.8.5.2, p. 125) y esfuerzo limitado a ±fy. El índice i parte de cero y nb indica las barras de la capa.',
    'Se suman las fuerzas en kN y sus momentos respecto al centro de la sección. En tracción pura Pn = −fy·Ast/1000 y Mn = 0.',
    'C.9.3.2 y C.10.3, pp. 135–136 y 151–152. Hasta el balance se usa φc = 0.65 con estribos o 0.75 con espiral. Luego φ aumenta linealmente hasta 0.90 en εt = 0.005 (5 ‰) y permanece constante.',
    `C.10.3.6, pp. 152–153. φPo = φc·Po. φPn,máx = α·φc·Po. α = ${factorAxial}.`,
  ];
}

function filasSeccion(r) {
  const { separacion, separacionMinima, grapasX, grapasY, empalme } = r.detalle;
  const filas = [['Cuantía de acero', num(100 * r.cuantia, 2), '%'], ['Carga axial nominal Po', num(r.Po, 0), 'kN'],
    ['Carga axial de diseño máxima φPn,máx', num(r.phiPnMax, 0), 'kN'],
    [separacion.y == null ? 'Separación libre · cuerda' : 'Separación libre X', enCm(separacion.x), 'cm']];
  if (separacion.y != null) filas.push(['Separación libre Y', enCm(separacion.y), 'cm']);
  filas.push(['Separación mínima', enCm(separacionMinima), 'cm'],
    ['Grapas X por nivel', grapasX, 'ud'], ['Grapas Y por nivel', grapasY, 'ud']);
  if (empalme) filas.push(['Empalme a ' + (empalme.traccion ? 'tracción · clase B' : 'compresión'), num(empalme.longitud, 2), 'mm']);
  return filas;
}

function documentoColumna(tipo, d, r, datos, metodo, filas, detalle = '', verificaciones, referencia = norma, entradaHtml) {
  const meta = { ...datos, proyecto: datos?.proyecto || 'Columnas', version: expo.version };
  const { titulo, grupo } = MENU.find(o => o.id === tipo);
  const cumple = r.cumple ?? r.cumpleCuantia;
  const separacion = r.cortante || r.sismo ? (datos?.medidas?.separacionEstribos ?? separacionInicial) : undefined;
  const { cuantias, aviso } = veredictoColumna(d, r, separacion);
  const controles = verificaciones ?? (tipo === 'esbeltez'
    ? [control('Amplificación · C.10.10.2.1', r.delta, 1.4, '', cumple, false, 3, 'δ ≤ 1.4')]
    : cuantias);
  if (tipo === 'verificar') controles.push(control('Resistencia axial', r.relacion, 1, '', r.relacion <= 1, false, 3, 'Pu/φPn ≤ 1'));
  if (r.detalle) {
    const { separacion, separacionMinima } = r.detalle;
    controles.push(detalleEnCm('Separación libre · C.7.6.3', Math.min(...Object.values(separacion)),
      separacionMinima, r.cumpleSeparacion, true));
  }
  const a = d.armado;
  const seccion = d.seccion === 'circular' ? 'Ø' + (d.D ?? d.diametro) : (d.b ?? d.ancho) + ' × ' + (d.h ?? d.alto ?? d.altura);
  const datosResumen = [['Sección', seccion, 'mm']];
  if (a) {
    const cantidad = a.barras ?? (a.barrasX + ' × ' + a.barrasY + ' por cara');
    datosResumen.push(['Armadura', cantidad + ' Ø' + a.diametro, 'mm'], ['φPn máx.', num(r.phiPnMax, 1), 'kN']);
  } else if (tipo === 'transversal') {
    const refuerzo = r.nucleo ? 'Espiral Ø' + d.diametroTransversal + ' paso ' : 'Ø' + d.diametroTransversal + ' c/';
    datosResumen.push(['Refuerzo transversal', refuerzo + enCm(d.separacion) + ' cm', ''], filas[0]);
  } else if (tipo === 'esbeltez') {
    datosResumen.push(['Esbeltez', num(r.esbeltez, 2)], ['Momento amplificado', num(r.Mc, 2), 'kN·m']);
  } else if (tipo === 'madera') {
    datosResumen.push(['Carga admisible', num(r.Nadm, 1), 'kN']);
  } else {
    if (r.phiPn != null) datosResumen.push(['Resistencia φPn', num(r.phiPn, 1), 'kN']);
    datosResumen.push(['Peso total', num(r.pesoTotal, 1), 'kg']);
  }
  const perfiles = [];
  if ((r.cortante || r.sismo) && !(Number.isFinite(separacion) && separacion > 0)) throw new Error('La separación de obra debe ser positiva.');
  const desarrollo = d.forma || r.clase ? desarrolloAxial(d, r) : desarrolloColumna(tipo, d, r, perfiles, controles, separacion);
  const caso = { ok: true, entrada: d, resultado: r, ...datos?.medidas };
  return documentoHtml({ app: 'Columna', prefijo: 'FC', titulo, meta, tipo: tipo === 'acero-armada' ? 'acero' : tipo, entrada: d, subtitulo: grupo,
    controles, resumen: datosResumen,
    css: '.controles td:nth-child(5){min-width:5ch}svg{display:block;width:100%;max-width:540px;margin:auto}.esquema svg{max-height:110mm}figcaption{break-after:auto}',
    avisos: aviso ? [...(r.avisos ?? []), aviso] : r.avisos, notas: r.notas,
    secciones: `<h2>Datos de entrada</h2>${entradaHtml ?? datosEntrada(tipo, d, separacion)}
    <h2>Método y ecuaciones</h2><p>${esc(referencia)}.</p>${metodoHtml(metodo)}
    ${desarrollo}
    <h2>Resultados</h2>${tablaVial(filas)}${detalle}` }).replace(/<h2>\d+\. Observaciones<\/h2>/, titulo => graficasColumna(tipo, caso, perfiles) + titulo);
}

module.exports = { datosEntrada, documentoColumna, metodoSeccion, filasSeccion, estado };
