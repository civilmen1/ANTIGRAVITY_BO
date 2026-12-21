const { esc, num, CSS_BASE, cabecera, cuadroFirmas, codigoDocumento, pie } = require('../../../frava-canal/src/draw/controlDocumento');
const { tablaVial } = require('../../../frava-vial/src/draw/documentoVial');
const { estado } = require('../../../frava-muro/src/draw/documentoMuro');
const { expo } = require('../../app.json');
const { campos, inicial, completar } = require('../ui/datos');
const { OBRAS } = require('../ui/menu');

function documentoZapata(d, r, datos, metodo, resultados, verificaciones) {
  const tipo = r.B == null ? 'verificar' : 'dimensionar';
  const { titulo, grupo } = OBRAS.find(o => o.id === tipo);
  const meta = { ...datos, proyecto: datos?.proyecto || grupo, version: expo.version };
  const codigo = codigoDocumento(tipo, d).replace(/^FC-/, 'FZ-');
  const encabezado = cabecera({ titulo, subtitulo: grupo, codigo, meta })
    .replace('colspan="3">FRAVA Canal v', 'colspan="3">FRAVA Zapata v');
  const firmas = cuadroFirmas(meta).replace('Cálculo: FRAVA Canal v', 'Cálculo: FRAVA Zapata v').replace('<h2>8.', '<h2>6.');
  const ejemplo = completar(inicial[tipo]);
  const entradas = Object.entries(d).map(([k, v]) => {
    const [nombre, unidad] = campos[k];
    let origen = 'Usuario';
    if (['qadm', 'Df', 'gammaSuelo'].includes(k)) origen = 'Estudio geotécnico';
    else if (v === ejemplo[k]) origen = k === 'recubrimiento' ? 'NSR-10 C.7.7.1, pp. 108–109' : 'FRAVA Zapata · ejemplo';
    return [nombre, Number(num(v, 6)), unidad, origen];
  });
  return `<!doctype html><html lang="es-BO"><head><meta charset="utf-8"><title>${esc(titulo)}</title>
    <style>${CSS_BASE} td,.eq{overflow-wrap:anywhere} h3{break-after:avoid} .eq{break-inside:avoid}</style></head><body>
    ${encabezado}
    <h2>1. Datos de entrada</h2><h3>Datos generales</h3>${tablaVial(entradas, ['Dato', 'Valor', 'Unidad', 'Origen'])}
    <h2>2. Método y ecuaciones</h2>${metodo.map(t => '<p class="eq">' + esc(t) + '</p>').join('')}
    <h2>3. Resultados</h2>${tablaVial(resultados)}
    <h2>4. Verificaciones</h2>${tablaVial(verificaciones, ['Comprobación', 'Límite', 'Estado'])}
    <p class="${r.cumple ? 'ok' : 'no'}">Veredicto global · ${estado(r.cumple)}</p>
    <h2>5. Observaciones</h2><ul>${[...r.avisos, ...r.notas].map(m => '<li>' + esc(m) + '</li>').join('')}</ul>
    ${firmas}${pie(codigo, meta).replace('</footer>', ' · FRAVA Zapata v' + expo.version + '</footer>')}</body></html>`;
}

module.exports = { documentoZapata, estado };
