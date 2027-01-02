const { esc } = require('../../../frava-canal/src/draw/controlDocumento');
const { dibujarMapa, casoAgua, mapasAgua } = require('./mapasAgua');
const { esquemasAgua, sinRed } = require('./vistasAgua');
const { graficasAgua } = require('./graficasAgua');

function figura({ titulo, xml, nota, alto = 130 }) {
  if (!xml) return '';
  return '<figure style="display:inline-block;width:100%;break-inside:avoid;vertical-align:top"><h3>' + esc(titulo) + '</h3>' +
    xml.replace('<svg ', '<svg style="display:block;width:100%;height:auto;max-height:' + alto + 'mm;margin:auto" ') +
    (nota ? '<figcaption>' + esc(nota) + '</figcaption>' : '') + '</figure>';
}

function figurasAgua(tipo, r) {
  if (!r.ok && !(tipo === 'red' && r.nudos.length) && !(tipo === 'aduccion' && r.puntos.length > 1)) return '';
  const vistas = esquemasAgua(tipo, r, { tabla: r.tabla, impresa: true });
  const esquema = ['planta', 'perfil', '3d'].map(id => {
    const vista = vistas.find(v => v.id === id);
    if (!vista || (tipo === 'aduccion' && id === 'perfil')) return '';
    return figura({ titulo: vista.etiqueta, xml: vista.generar(), alto: tipo === 'camarasPurga' ? 165 : 130 });
  }).join('');
  const mapas = mapasAgua(tipo, casoAgua(r));
  const graficas = mapas.map(m => figura({ ...m, xml: dibujarMapa(m) })).join('') +
    (tipo === 'red' && r.ok && !mapas.length ? '<p>' + sinRed + '</p>' : '') +
    graficasAgua(tipo, r).map(figura).join('');
  return (esquema ? '<h2>Esquema de diseño</h2>' + esquema : '') +
    (graficas ? '<h2>Gráficas de diseño</h2>' + graficas : '');
}

module.exports = { figurasAgua };
