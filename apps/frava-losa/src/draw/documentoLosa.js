const { esc, CSS_BASE, cabecera, cuadroFirmas, codigoDocumento, pie } = require('../../../frava-canal/src/draw/controlDocumento');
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
  const firmas = cuadroFirmas(meta).replace('Cálculo: FRAVA Canal v', 'Cálculo: FRAVA Losa v').replace('<h2>8.', '<h2>6.');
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
    <h2>4. Verificaciones</h2>${tablaVial(controles.map(([nombre, limite, ok]) => [nombre, limite, estado(ok)]),
      ['Comprobación', 'Límite', 'Estado'])}
    <p class="${cumple ? 'ok' : 'no'}">Veredicto global · ${estado(cumple)}</p>
    <h2>5. Observaciones</h2><ul>${[...r.avisos, ...r.notas].map(m => '<li>' + esc(m) + '</li>').join('')}</ul>
    ${firmas}${pie(codigo, meta).replace('</footer>', ' · FRAVA Losa v' + expo.version + '</footer>')}</body></html>`;
}

module.exports = { documentoLosa, estado };
