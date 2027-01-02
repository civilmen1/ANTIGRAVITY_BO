const { enCm } = require('../../../frava-canal/src/draw/numero');
const { avisosCuantia } = require('./cuantiasLosa');
const { desarrolloLosa } = require('./desarrolloLosa');
const { deDetalle, num, control, documentoHtml, metodoHtml } = require('../../../frava-canal/src/draw/controlDocumento');
const { tablaVial } = require('../../../frava-vial/src/draw/documentoVial');
const { estado } = require('../../../frava-muro/src/draw/documentoMuro');
const { expo } = require('../../app.json');
const { campos, inicial, opciones } = require('../ui/datos');
const { OBRAS } = require('../ui/menu');
const { norma, franjas } = require('../calc/notas');

const fuentes = {
  recubrimiento: 'NSR-10 C.7.7.1, pp. 108–109',
  factorMuerta: 'NSR-10 C.9-2, p. 133', factorViva: 'NSR-10 C.9-2, p. 133',
  pesoHormigon: 'FRAVA Losa §8.4 · editable',
};

function documentoLosa(tipo, d, r, datos, resumen, ecuaciones, esquema = '', tablas = '') {
  const { titulo, grupo } = OBRAS.find(o => o.id === tipo);
  const meta = { ...datos, proyecto: datos?.proyecto || grupo, version: expo.version };
  const entrada = Object.entries(d).map(([k, v]) => {
    const [nombre, unidad] = campos[k];
    const origen = v === inicial[tipo][k] ? fuentes[k] || 'FRAVA Losa · ejemplo' : 'Usuario';
    return [nombre, unidad === 'cm' ? enCm(v) : opciones[k]?.[v] ?? v, unidad, origen];
  });
  const { filas } = resumen;
  const controles = resumen.controles.map(f => {
    const [nombre, limite, ok, calculado, uso, clase] = f;
    return Object.assign([nombre, calculado, limite, estado(ok), uso, clase], { ajuste: f.ajuste });
  });
  const datosResumen = tipo === 'directo' ? filas.slice(0, 4) : [['Espesor', d.h, 'mm']];
  if (tipo === 'sinVigas') {
    datosResumen.push(['Columna', d.c1 + ' × ' + d.c2, 'mm'], ['Diámetro', d.diametro, 'mm'],
      ['Empalme B', Math.ceil(r.empalme), 'mm'], ['Uso máximo de punzonamiento', num(r.uso, 2)]);
  } else if (tipo === 'vigueta') {
    datosResumen.push(filas[2], ['Macizado', num(r.macizado, 2), 'm'], ['Acero de loseta', num(r.loseta.As, 0), 'mm²/m']);
  } else if (tipo !== 'directo') {
    const elementos = r.armado ?? r.nervio ?? r.franjas;
    const etiquetas = r.armado ? franjas : zonas;
    for (const [clave, nombre] of Object.entries(etiquetas)) {
      const f = elementos[clave];
      if (!f || datosResumen.length === 6) continue;
      const titulo = 'Armado ' + nombre;
      if (r.nervio && f.As != null) datosResumen.push([titulo + ' solicitado', num(f.As), 'mm²']);
      else if (f.barras) datosResumen.push([titulo, num(f.barras, 0) + ' Ø' + d.diametro, 'mm']);
      else if (f.s) datosResumen.push([titulo, 'Ø' + d.diametro + ' c/' + enCm(f.s), 'cm']);
      else datosResumen.push([titulo, 'Sin armado viable', '']);
    }
  }
  if (r.armado || r.franjas || r.nervio || r.direcciones) {
    const areas = r.nervio ? 'Ambas cuantías se refieren a bw·d. Arriba se usa el acero solicitado hasta que el calculista elija las barras.' :
      'La mínima usa el área bruta de la franja' + (r.abaco?.califica ? ' con el ábaco donde corresponde' : '') + ' y la máxima usa el ancho comprimido por el canto útil de cada capa.';
    ecuaciones.push(areas + ' Para εt = 0.004, c = 3d/7 y a = β1·c (C.10.3.5). En las fórmulas, s se sustituye en mm y sCm indica el resultado en cm.');
  }
  const html = documentoHtml({ app: 'Losa', prefijo: 'FL', titulo, meta, tipo, entrada: d, subtitulo: grupo,
    controles, resumen: datosResumen,
    css: 'figure figcaption{break-after:auto}.diseno svg{display:block;margin:auto;width:100%;max-height:110mm}.diseno .mapa svg{width:135mm}',
    avisos: [...(r.avisos ?? []), ...avisosCuantia(resumen.controles)], notas: r.notas,
    secciones: `<h2>Datos de entrada</h2><h3>Datos generales</h3>
    ${tablaVial(entrada, ['Dato', 'Valor', 'Unidad', 'Origen'])}${esquema}
    <h2>Método y ecuaciones</h2><p>${norma}.</p>
    ${metodoHtml(ecuaciones)}${tablas}
    ${desarrolloLosa(tipo, d, r, zonas)}
    <h2>Resultados</h2>${tablaVial(filas)}
    ${resumen.alternativas ? '<h2>Alternativas</h2>' + resumen.alternativas : ''}` });
  const { graficasLosa } = require('./graficasLosa');
  return html.replace(/<h2>\d+\. Observaciones<\/h2>/, titulo =>
    graficasLosa(tipo, { ok: true, entrada: d, resultado: r }, datos?.medidas) + titulo);
}

const zonas = { positivo: 'positivo', negativoInterior: 'negativo interior', negativoExterior: 'negativo exterior' };

function cargasTramo(r) {
  return [['Peso propio', num(r.pesoPropio, 2), 'kN/m²'], ['Carga total mayorada qu', num(r.qu, 2), 'kN/m²'],
    ['Canto útil d', num(r.d, 1), 'mm']];
}

// Los resúmenes de Losa exponen el estado booleano junto al criterio.
function controlLosa(nombre, valor, limite, unidad, ok, ...opciones) {
  const fila = control(nombre, valor, limite, unidad, ok, ...opciones);
  const [, calculado, criterio, , uso] = fila;
  return Object.assign([nombre, criterio, ok, calculado, uso], { ajuste: fila.ajuste });
}

function controlFlexion(nombre, f, unidad, limiteEt) {
  const fila = controlLosa('Momento ' + nombre + ' · C.10.3.5', f.phiMn, f.M, unidad, f.cumple, true, 2,
    'φMn ≥ ' + num(f.M, 2) + ' ' + unidad + ', εt ≥ 0.004');
  fila[3] = f.phiMn == null ? 'Sin armado viable.' : 'φMn = ' + fila[3] + ', εt = ' + num(f.et, 2, f.et < limiteEt ? limiteEt : undefined);
  return fila;
}

function cortanteYEspesor(r, filas, controles, d = {}) {
  const unidad = r.nervio ? 'kN' : 'kN/m';
  const nombre = r.nervio ? 'Altura mínima' : 'Espesor mínimo';
  filas.push(['Cortante Vu', num(r.Vu, 1), unidad], ['Resistencia a cortante φVc', num(r.phiVc, 1), unidad],
    [nombre, num(r.hMinimo, 0), 'mm']);
  controles.push(controlLosa('Cortante · C.11-3', r.Vu, r.phiVc, unidad, r.cumpleCortante, false, 2, 'Vu ≤ ' + num(r.phiVc, 2) + ' ' + unidad),
    deDetalle(controlLosa(nombre + ' · tabla C.9.5(a)', d.h, r.hMinimo, 'mm', r.cumpleEspesor, true, 2, 'h ≥ ' + num(r.hMinimo, 2) + ' mm')));
}

function metodoTramo(d) {
  const esfuerzos = {
    simple: 'Tramo simple con carga uniforme. M+ = wu·ln²/8 y Vu = wu·ln/2.',
    voladizo: 'Voladizo con carga uniforme. En el empotramiento, |M−| = wu·ln²/2 y Vu = wu·ln.',
    interior: 'Vano interior. M+ = wu·ln²/16 y Vu = wu·ln/2. El divisor de |M−| es 11 para ln > 3 m.',
    extremo: 'Vano extremo. M+ = wu·ln²/11 con apoyo libre o wu·ln²/14 con apoyo monolítico. Para ln > 3 m el divisor interior es 9 en dos vanos y 10 en más de dos. En el exterior se divide por 24 en viga y 16 en columna, sin momento en apoyo libre. Vu = 1.15·wu·ln/2.',
  };
  return [
    'C.9-2, p. 133. qu = factorMuerta·(peso propio + carga muerta adicional) + factorViva·carga viva. d = h − recubrimiento − diámetro/2.',
    'C.13.5.5, pp. 270–271. Los coeficientes aproximados se aplican solo a tramos continuos. Allí |M− interior| = wu·ln²/divisor, con divisor 12 si ln ≤ 3 m. ' + esfuerzos[d.tramo],
    'Flexión (C.9.3.2, pp. 135–137). Para bloque rectangular a = As·fy/(0.85·f’c·b), Mn = As·fy·(d − a/2)/10⁶ en kN·m. Se dimensiona con φ = 0.90 y se comprueba con el acero adoptado.',
    'C.7.12, p. 116. Para retracción y temperatura, As = ρ·1000·espesor y separación ≤ min(5·espesor/10, 45) cm con espesor en mm. Se usa ρ = 0.002 si fy < 420 MPa y max(0.0014, 0.0018·420/fy) en otro caso.',
    'C.11-3. Vc = 0.17·mín(√f’c, 8.3)·b·d/1000 (C.11.1.2) en kN antes de aumentos, con φ = 0.75. Tabla C.9.5(a). h mínimo = 1000·ln·(0.4 + fy/700)/K, con ln en m.',
  ];
}

module.exports = { documentoLosa, controlLosa, estado, zonas, cargasTramo, controlFlexion, cortanteYEspesor, metodoTramo };
