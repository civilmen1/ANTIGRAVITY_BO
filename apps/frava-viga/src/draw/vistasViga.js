const { armadoTorsion } = require('./armadoTorsion');
const { diametroPielInicial } = require('../calc/detalle');
const { seccionT } = require('../calc/seccionT');
const { seccionViga } = require('../calc/seccion');
const { armadoSismico } = require('./armadoSismico');
const { cantidadEstribos } = require('./acerosViga');
const { vistaViga } = require('./planosViga');
const { mapas, mapasViga } = require('./mapasViga');
const { mapaIsovalores } = require('../../../frava-canal/src/draw/isovalores');

// Elástica de Euler–Bernoulli para carga uniforme e Ie constante por etapa.
// Ordenadas relativas al máximo del motor, con t = x/L desde el apoyo izquierdo.
function elastica(voladizo) {
  return Array.from({ length: 41 }, (_, i) => {
    const t = i / 40;
    return [t, voladizo ? t ** 2 * (6 - 4 * t + t ** 2) / 3 : 16 / 5 * t * (1 - 2 * t ** 2 + t ** 3)];
  });
}

function detalleViga({ entrada, resultado: r, armado, corte }) {
  if (armado) return armado;
  if (entrada.Tu != null) return armadoTorsion(entrada, r);
  if (entrada.disipacion) return armadoSismico(entrada, r);
  const fila = r.filas?.find(f => f.estado === 'cumple');
  if (r.filas && !fila) return null;
  const datos = fila ? { ...entrada, ...entrada.secciones[fila.seccion], ...fila } : entrada;
  const d = datos.forma ? seccionT(datos) : seccionViga(datos);
  const barras = fila?.barras ?? r.barras ?? datos.barras;
  const [n1, n2] = Array.isArray(barras) ? barras : [barras ?? 0, 0];
  const c = corte ?? (datos.Vu != null && !fila ? r : {});
  // Sin luz sólo se representa un detalle local de la sección.
  const luz = datos.L ?? 2 * d.h / 1000;
  return { d, n1, n2, diametroPiel: datos.diametroPiel ?? diametroPielInicial, rec: d.cc - d.estribo, luz, c, fila, superior: datos.apoyo === 'voladizo',
    cantidad: cantidadEstribos(luz, c.s),
    f: { ...r, separacion: r.separacion ?? d.anchoUtil / Math.max(1, n1 - 1) } };
}

function vistasViga(tipo, caso, a = caso?.ok && detalleViga(caso)) {
  if (!caso?.ok) return [];
  const vistas = [];
  if (a) {
    const nota = a.torsion ? a.rotulo : a.fila ? a.fila.hormigon.replace(/(\d),(?=\d)/g, '$1.') + ' · sección ' + (a.fila.seccion + 1) + ' · primera solución que cumple.'
      : !(caso.entrada.L ?? caso.entrada.ln) ? 'Detalle local de la sección. La luz no está definida.' : '';
    const ids = { '3d': '3D', planta: 'Planta', perfil: 'Perfil', seccion: 'Sección' };
    if (a.sismica) Object.assign(ids, { seccion: 'Apoyo', centro: 'Centro' });
    for (const [id, etiqueta] of Object.entries(ids)) {
      if (!a.torsion && !(caso.entrada.L ?? caso.entrada.ln) && ['planta', 'perfil'].includes(id)) continue;
      const conFlecha = id === 'perfil' && tipo.startsWith('flecha');
      vistas.push({ id, etiqueta, generar: camara => ({
        xml: vistaViga(a, id, camara, conFlecha ? elastica(a.superior) : null),
        nota: conFlecha
          ? 'Deformada exagerada · máxima ' + a.f.flechaTotal.toFixed(2) + ' mm.' : nota,
      }) });
    }
  }
  const mapa = mapas[tipo];
  if (mapa) vistas.push({ id: mapa.id, etiqueta: mapa.etiqueta, mapa: true, generar: () => {
    const [m] = mapasViga(tipo, caso);
    return { xml: mapaIsovalores(m), nota: m.nota, titulo: m.titulo };
  } });
  return vistas;
}

module.exports = { vistasViga, detalleViga, elastica };
