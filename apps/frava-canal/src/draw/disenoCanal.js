const planos = require('./planos');
const vistas = require('./vista3d');
const { esc, documentoHtml } = require('./controlDocumento');
const { mapaIsovalores } = require('./isovalores');
const { casoCanal, tipoObra, pestanasMapas, mapasCanal } = require('./mapasCanal');
const { graficasCanal, perfilInfiltracion } = require('./graficasCanal');

const nombres = { canal: 'Canal', caudales: 'Aforo', tomas: 'Toma', rapidas: 'Rapida', resalto: 'Resalto',
  remanso: 'Remanso', infiltracion: 'Infiltracion', transiciones: 'Transicion', desarenador: 'Desarenador',
  puenteCanal: 'PuenteCanal', sifon: 'Sifon', alcantarilla: 'Alcantarilla', tomaCanal: 'TomaCanal' };

function vistasCanal(obra, r, perfil) {
  const nombre = nombres[obra];
  const escena = r.tipo === 'lateralVillon' ? planos.vista3dLateralVillon : vistas['vista3d' + nombre];
  return [
    { id: '3d', etiqueta: '3D', generar: opciones => escena(r, opciones) },
    { id: 'planta', etiqueta: 'Planta', generar: () => planos['svgPlanta' + nombre](r) },
    { id: 'perfil', etiqueta: 'Perfil', generar: () => perfil ? perfil(r) :
      obra === 'infiltracion' ? perfilInfiltracion(r) : planos.svgLongitudinal(obra, r) },
  ];
}

function vistasMapas(obra, r) {
  if (!r.ok) return [];
  const caso = casoCanal(obra, r), tipo = tipoObra(obra, r);
  return pestanasMapas(tipo, caso.entrada).map(({ id, etiqueta }) => ({
    id, etiqueta, mapa: true, generar: () => {
      const [m] = mapasCanal(tipo, caso, id);
      return m && { xml: mapaIsovalores(m), nota: m.nota };
    },
  }));
}

function figura({ titulo, xml, nota = '' }) {
  return `<figure class="diseno"><h3>${esc(titulo)}</h3>${xml}<figcaption>${esc(nota)}</figcaption></figure>`;
}

function disenoCanal(obra, r, perfil, comparacion) {
  if (!r.ok) return '';
  const [iso, planta, longitudinal] = vistasCanal(obra, r, perfil);
  const esquema = [figura({ titulo: 'Planta', xml: planta.generar() })];
  const graficas = [];
  if (obra === 'remanso') graficas.push(figura({ titulo: 'Perfil de remanso', xml: longitudinal.generar(),
    nota: 'Con sección y caudal fijos, compare el nivel del agua con los tirantes crítico y normal cuando exista.' }));
  else if (obra !== 'infiltracion') esquema.push(figura({ titulo: 'Perfil', xml: longitudinal.generar() }));
  esquema.push(figura({ titulo: '3D', xml: iso.generar(), nota: obra === 'caudales' && ['creager', 'crestaAncha', 'lateral', 'lateralVillon'].includes(r.tipo) ? 'Esquema sin escala.' :
    'Figura: vista isométrica esquemática (no a escala para construcción)' }));
  for (const m of mapasCanal(tipoObra(obra, r), casoCanal(obra, r))) {
    graficas.push(figura({ ...m, xml: mapaIsovalores(m) }));
  }
  graficas.push(...graficasCanal(obra, r, comparacion).filter(Boolean).map(figura));
  return '<h3 class="grupo">Esquema de diseño</h3>' + esquema.join('') + '<h3 class="grupo">Gráficas de diseño</h3>' + graficas.join('');
}

function documentoCanal(obra, r, opciones, perfil, comparacion) {
  if (opciones.valido === false || opciones.app && opciones.app !== 'Canal') return documentoHtml(opciones);
  return documentoHtml({ ...opciones,
    css: (opciones.css ?? '') + `
      h3.grupo{color:#0b6aa8;border-bottom:1px solid #aab8c1;font-size:11pt}
      figure.diseno{height:auto;margin:12px 0;break-inside:avoid;border:0}
      figure.diseno svg{display:block;width:100%;height:auto;margin:auto;max-height:175mm}
      figure.diseno figcaption{font-size:9pt;text-align:left;break-after:auto}`,
    detalle: (opciones.detalle ?? '') + disenoCanal(obra, r, perfil, comparacion),
  });
}

module.exports = { vistasCanal, vistasMapas, documentoCanal };
