const { num, esc, CSS_BASE, cabecera, cuadroFirmas, codigoDocumento, pie } = require('../../../frava-canal/src/draw/controlDocumento');
const { tablaVial } = require('../../../frava-vial/src/draw/documentoVial');
const { estado } = require('../../../frava-muro/src/draw/documentoMuro');
const { expo } = require('../../app.json');
const { campos, inicial, opciones } = require('../ui/datos');
const { OBRAS } = require('../ui/menu');
const { norma } = require('../calc/notas');

const fuentes = {
  recubrimiento: 'NSR-10 C.7.7.1, pp. 108–109',
  factorMuerta: 'NSR-10 C.9-2, p. 133', factorViva: 'NSR-10 C.9-2, p. 133',
  pesoHormigon: 'FRAVA Losa §8.4 · editable',
};

function documentoLosa(tipo, d, r, datos, resumen, ecuaciones, esquema = '', tablas = '') {
  const { titulo, grupo } = OBRAS.find(o => o.id === tipo);
  const meta = { ...datos, proyecto: datos?.proyecto || grupo, version: expo.version };
  const codigo = codigoDocumento(tipo, d).replace(/^FC-/, 'FL-');
  const encabezado = cabecera({ titulo, subtitulo: grupo, codigo, meta })
    .replace('colspan="3">FRAVA Canal v', 'colspan="3">FRAVA Losa v');
  const verificacion = resumen.alternativas ? 5 : 4;
  const firmas = cuadroFirmas(meta).replace('Cálculo: FRAVA Canal v', 'Cálculo: FRAVA Losa v').replace('<h2>8.', '<h2>' + (verificacion + 2) + '.');
  const entrada = Object.entries(d).map(([k, v]) => {
    const [nombre, unidad] = campos[k];
    const origen = v === inicial[tipo][k] ? fuentes[k] || 'FRAVA Losa · ejemplo' : 'Usuario';
    return [nombre, opciones[k]?.[v] ?? Number(v.toPrecision(8)), unidad, origen];
  });
  const { filas, controles } = resumen;
  const cumple = controles.every(([, , ok]) => ok);
  return `<!doctype html><html lang="es-BO"><head><meta charset="utf-8"><title>${esc(titulo)}</title>
    <style>${CSS_BASE} td,.eq{overflow-wrap:anywhere} h3{break-after:avoid} .eq{break-inside:avoid}</style></head>
    <body>${encabezado}
    <h2>1. Datos de entrada</h2><h3>Datos generales</h3>
    ${tablaVial(entrada, ['Dato', 'Valor', 'Unidad', 'Origen'])}${esquema}
    <h2>2. Método y ecuaciones</h2><p>${norma}.</p>
    ${ecuaciones.map(t => '<p class="eq">' + esc(t) + '</p>').join('')}${tablas}
    <h2>3. Resultados</h2>${tablaVial(filas)}
    ${resumen.alternativas ? '<h2>4. Alternativas</h2>' + resumen.alternativas : ''}
    <h2>${verificacion}. Verificaciones</h2>${tablaVial(controles.map(([nombre, limite, ok]) => [nombre, limite, estado(ok)]),
      ['Comprobación', 'Límite', 'Estado'])}
    <p class="${cumple ? 'ok' : 'no'}">Veredicto global · ${estado(cumple)}</p>
    <h2>${verificacion + 1}. Observaciones</h2><ul>${[...r.avisos, ...r.notas].map(m => '<li>' + esc(m) + '</li>').join('')}</ul>
    ${firmas}${pie(codigo, meta).replace('</footer>', ' · FRAVA Losa v' + expo.version + '</footer>')}</body></html>`;
}

const zonas = { positivo: 'positivo', negativoInterior: 'negativo interior', negativoExterior: 'negativo exterior' };

function cargasTramo(r) {
  return [['Peso propio', num(r.pesoPropio, 2), 'kN/m²'], ['Carga total mayorada qu', num(r.qu, 2), 'kN/m²'],
    ['Canto útil d', num(r.d, 1), 'mm']];
}

function controlFlexion(nombre, f, unidad) {
  const detalle = f.phiMn == null ? 'Sin armado viable.' :
    'φMn = ' + num(f.phiMn, 2) + ' ' + unidad + ', εt = ' + num(f.et, 5);
  return ['Momento ' + nombre, 'φMn ≥ ' + num(f.M, 2) + ' ' + unidad + ', εt ≥ 0.004 (C.10.3.5). ' + detalle, f.cumple];
}

function cortanteYEspesor(r, filas, controles) {
  const unidad = r.nervio ? 'kN' : 'kN/m';
  const nombre = r.nervio ? 'Altura mínima' : 'Espesor mínimo';
  filas.push(['Cortante Vu', num(r.Vu, 1), unidad], ['Resistencia a cortante φVc', num(r.phiVc, 1), unidad],
    [nombre, num(r.hMinimo, 0), 'mm']);
  controles.push(['Cortante', 'Vu ≤ ' + num(r.phiVc, 2) + ' ' + unidad + ' (C.11-3)', r.cumpleCortante],
    [nombre, 'h ≥ ' + num(r.hMinimo, 2) + ' mm (tabla C.9.5(a))', r.cumpleEspesor]);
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
    'C.7.12, p. 116. Para retracción y temperatura, As = ρ·1000·espesor y separación ≤ min(5·espesor, 450 mm). Se usa ρ = 0.002 si fy < 420 MPa y max(0.0014, 0.0018·420/fy) en otro caso.',
    'C.11-3. Vc = 0.17·√f’c·b·d/1000 en kN antes de aumentos, con φ = 0.75. Tabla C.9.5(a). h mínimo = 1000·ln·(0.4 + fy/700)/K, con ln en m.',
  ];
}

module.exports = { documentoLosa, estado, zonas, cargasTramo, controlFlexion, cortanteYEspesor, metodoTramo };
