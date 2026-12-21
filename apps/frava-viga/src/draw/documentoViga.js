const { esc, CSS_BASE, cabecera, cuadroFirmas, codigoDocumento, pie } = require('../../../frava-canal/src/draw/controlDocumento');
const { tablaVial } = require('../../../frava-vial/src/draw/documentoVial');
const { estado } = require('../../../frava-muro/src/draw/documentoMuro');
const { expo } = require('../../app.json');
const { norma } = require('../calc/observaciones');
const { campos, inicial } = require('../ui/datos');
const { OBRAS } = require('../ui/menu');

const fuentes = {
  recubrimiento: 'NSR-10 C.7.7.1 · viga interior',
  xi: 'NSR-10 C.9-11 · 5 años o más',
  limiteViva: 'NSR-10 tabla C.9.5(b) · entrepiso',
  limiteTotal: 'NSR-10 tabla C.9.5(b) · elementos no susceptibles de daño',
};

function documentoViga({ tipo, metodo, filas, verificaciones }) {
  const { titulo, grupo } = OBRAS.find(o => o.id === tipo);
  const ecuaciones = [
    norma + '. Sección rectangular de hormigón de peso normal con una capa de acero de tracción. Se excluyen las vigas T y el diseño con doble armadura por resistencia.',
    'En mm, N y MPa, d = h − recubrimiento − estribo − db/2. Área de cada barra de diámetro db = π·db²/4.',
    ...metodo,
  ];
  function html(d, r, datos) {
    const meta = { ...datos, proyecto: datos?.proyecto || grupo, version: expo.version };
    const codigo = codigoDocumento(tipo, d).replace(/^FC-/, 'FV-');
    const encabezado = cabecera({ titulo, subtitulo: grupo, codigo, meta })
      .replace('colspan="3">FRAVA Canal v', 'colspan="3">FRAVA Viga v');
    const firmas = cuadroFirmas(meta).replace('Cálculo: FRAVA Canal v', 'Cálculo: FRAVA Viga v').replace('<h2>8.', '<h2>6.');
    const entradas = Object.entries(d).map(([k, valor]) => {
      const [nombre, unidad] = campos[k];
      const origen = valor === inicial[tipo][k] ? fuentes[k] || 'FRAVA Viga · ejemplo' : 'Usuario';
      return [nombre, Number(valor.toPrecision(9)), unidad, origen];
    });
    return `<!doctype html><html lang="es-BO"><head><meta charset="utf-8"><title>${esc(titulo)}</title>
      <style>${CSS_BASE} td,.eq{overflow-wrap:anywhere} h3{break-after:avoid}</style></head><body>${encabezado}
      <h2>1. Datos de entrada</h2><h3>Datos generales</h3>${tablaVial(entradas, ['Dato', 'Valor', 'Unidad', 'Origen'])}
      <h2>2. Método y ecuaciones</h2>${ecuaciones.map(t => '<p class="eq">' + esc(t) + '</p>').join('')}
      <h2>3. Resultados</h2>${tablaVial(filas(r))}
      <h2>4. Verificaciones</h2>${tablaVial(verificaciones(d, r), ['Comprobación', 'Límite', 'Estado'])}
      <p class="${r.cumple ? 'ok' : 'no'}">Veredicto global · ${estado(r.cumple)}</p>
      <h2>5. Observaciones</h2><ul>${[...r.avisos, ...r.notas].map(m => '<li>' + esc(m) + '</li>').join('')}</ul>
      ${firmas}${pie(codigo, meta).replace('</footer>', ' · FRAVA Viga v' + expo.version + '</footer>')}</body></html>`;
  }
  return { tipo, titulo, filas, verificaciones, html };
}

module.exports = { documentoViga, estado };
