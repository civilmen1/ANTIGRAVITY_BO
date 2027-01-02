const { PSI_MPA } = require('../calc/aashto93');
const { moduloK } = require('../calc/ktheta');
const { motores } = require('../ui/datos');
const { intervalo } = require('./mapasPavimento');
const { serieSvg, mecanismos, curvaEspesor } = require('./seriesPavimento');

function graficasPavimento(tipo, d, r, factores, solo) {
  if (tipo === 'costos') return require('../../../frava-canal/src/costos/graficasCostos').graficasCostos(d, r, solo);
  const figuras = [];
  function agregar(id, titulo, nota, generar) {
    if (!solo || id === solo) figuras.push({ id, titulo, nota, xml: generar() });
  }
  const barras = (filas, series, ejeX, ejeY, limite, dec) => serieSvg({
    datos: filas.map((p, i) => ({ ...p, x: i + 1, etiqueta: p.etiqueta ?? String(i + 1) })),
    series, ejeX, ejeY, barras: true, limite, dec });
  if (tipo === 'mecanicista') {
    const { carpetaMinima, modelo, respuestasABC } = require('../calc/mecanicista');
    agregar('dano', 'Daño según el espesor de carpeta', 'Tránsito, carga y módulos fijos. La vertical marca el diseño. Límite 1.00 y escala recortada en 2.00.', () => {
      const diseno = d.carpeta.h;
      const datos = (r.minima ?? carpetaMinima(d)).serie.map(p => ({ ...p, x: p.h }));
      const series = [['carpeta', 'Carpeta'], ['subrasante', 'Huella']];
      if (r.base) series.push(['base', 'Base tratada']);
      if (!datos.some(p => p.x === diseno)) {
        datos.push({ x: diseno, carpeta: r.carpeta.dano, base: r.base?.dano, subrasante: r.subrasante.dano });
        datos.sort((a, b) => a.x - b.x);
      }
      return serieSvg({ datos, series, diseno, marcas: [diseno], limite: 1, techo: 2, ejeX: 'Carpeta (cm)', ejeY: 'Daño (–)' });
    });
    const m = modelo(d), H = m.caras.at(-1).z;
    const muestras = m.caras.flatMap(f => {
      if (f.cara === 'inferior') return [f];
      const paso = (m.capas[f.capa].h ?? H / 2) / 5;
      return Array.from({ length: 5 }, (_, i) => ({ ...f, z: f.z + i * paso }));
    });
    let perfil;
    for (const [k, nombre, unidad] of [['ez', 'εz', 'με'], ['sz', 'σz', 'kPa']]) {
      const punto = k === 'ez' ? r.subrasante.punto : r.interfaces.at(-1).puntoSz;
      agregar(k, nombre + ' bajo el punto '+punto, 'Se mantienen las capas y la carga. La vertical marca la entrada a la subrasante.', () => {
        perfil ??= respuestasABC(m, muestras);
        const datos = perfil.map(f => ({ x: f.z, [k]: f.puntos.find(p => p.punto === punto)[k] }));
        return serieSvg({ datos, series: [[k, nombre]], marcas: [H], ejeX: 'Profundidad (m)', ejeY: nombre + ' ('+unidad + ')' });
      });
    }
  }
  if (tipo === 'transito') {
    agregar('flota', 'Aporte de cada vehículo', 'Periodo y distribución fijos. El número sigue el orden del aforo.', () =>
      barras(r.filas.map(p => ({ aporte: p.W18 / 1e6 })), [['aporte', 'W18']], 'Vehículo (n.º)', 'W18 (millones de ejes)', null, 4));
    agregar('anual', 'Crecimiento acumulado', 'Con tasa fija, G indica los años equivalentes de tránsito inicial acumulados.', () => {
      const paso = Math.max(1, Math.ceil(d.anios / 200));
      const datos = [];
      for (let x = 1; x < d.anios; x += paso) {
        const s = motores.transito({ ...d, anios: x });
        datos.push({ x, etiqueta: String(x), total: s.ok ? s.resultado.G : null });
      }
      datos.push({ x: d.anios, etiqueta: String(d.anios), total: r.G });
      return serieSvg({ datos, series: [['total', 'G']], ejeX: 'Periodo (años)', ejeY: 'Factor acumulado G (–)', dec: 2 });
    });
  }
  if (tipo === 'flexible') agregar('sn', 'Número estructural por capa',
    'Con los espesores adoptados, compare el aporte acumulado con el requisito de cada nivel.', () => {
      let suma = 0;
      return barras(r.capas.map((c, i) => ({ etiqueta: ['Carpeta', 'Base', 'Subbase'][i],
        requerido: r['SN' + (i + 1)], aporte: c.SN, total: suma += c.SN })),
      [['requerido', 'Requerido'], ['aporte', 'Aporte'], ['total', 'Acumulado']], 'Capa', 'SN (–)', null, 3);
    });
  if (tipo === 'flexible') for (const [id, nombre, c] of curvasK(r)) {
    agregar(id, 'Módulo de la ' + nombre + ' según θ', 'El círculo grande marca el diseño.', () => {
      const diseno = c.theta * 1000 / PSI_MPA;
      const datos = intervalo(diseno).map(x => ({ x, E: moduloK(c, x * PSI_MPA / 1000) / PSI_MPA }));
      return serieSvg({ datos, diseno, ejeX: 'Estado de esfuerzos θ (kPa)', ejeY: 'Módulo (MPa)', series: [['E', 'E']] });
    });
  }
  if (tipo === 'rigido' || tipo === 'losa') {
    const rigido = tipo === 'rigido', clave = rigido ? 'W18' : 'h';
    const diseno = rigido ? d.W18 / 1e6 : d.h * 1000;
    agregar('respuesta', rigido ? 'Espesor según el tránsito' : 'Esfuerzos de Westergaard',
      (rigido ? 'Apoyo y materiales fijos.' : 'Carga, contacto y apoyo fijos.') + ' El círculo grande marca el diseño.', () => {
        const datos = intervalo(diseno).map(x => {
          const s = motores[tipo]({ ...d, transito: undefined, [clave]: rigido ? x * 1e6 : x / 1000 }).resultado;
          return !s ? { x } : rigido ? { x, D: s.Dreq } :
            { x, b: s.borde.sigma / 1000, e: s.esquina.sigma / 1000, i: s.interior.sigma / 1000 };
        });
        return serieSvg({ datos, diseno, ejeX: rigido ? 'W18 (millones de ejes)' : 'Espesor (mm)',
          ejeY: rigido ? 'Espesor (cm)' : 'Esfuerzo (MPa)',
          series: rigido ? [['D', 'Requerido']] : [['b', 'Borde'], ['e', 'Esquina'], ['i', 'Interior']] });
      });
  }
  if (tipo === 'pasadores') agregar('reparto', 'Carga por pasador',
    'Carga y separación fijas. La numeración coincide con la planta del grupo.', () =>
      barras(factores.map(f => ({ carga: r.Pt * f })), [['carga', 'Carga']], 'Pasador (n.º)', 'Carga (kN)'));
  if (tipo === 'pca' || tipo === 'piso') {
    const pca = tipo === 'pca';
    agregar('espesor', pca ? 'Consumo según el espesor' : 'Uso según el espesor',
      'Cargas y apoyo fijos. La línea de trazo y punto marca ' + (pca ? '100.00 %. Se recorta la escala en 200.00 %.' : 'el uso 1.00.'),
      () => curvaEspesor(r, pca));
    if (pca && r.filas) agregar('grupos', 'Consumo por tipo de eje',
      'Espesor y espectro fijos. Cada par suma los daños de las filas del mismo tipo.', () => {
        const grupos = {};
        for (const f of r.filas) {
          const g = grupos[f.tipo] ??= { etiqueta: f.tipo, fatiga: 0, erosion: 0 };
          g.fatiga += f.fatiga;
          g.erosion += f.erosion;
        }
        return barras(Object.values(grupos), mecanismos, 'Tipo de eje', 'Consumo (%)');
      });
    if (!pca && r.cargas) agregar('cargas', 'Uso por carga',
      'Con el espesor adoptado, compare cada hipótesis de la planta con el límite 1.00.', () =>
        barras(r.cargas, [['maxima', 'Uso máximo']], 'Carga (n.º)', 'Uso (–)', 1, 4));
  }
  return figuras;
}

function curvasK(r) {
  return ['base', 'subbase'].flatMap((nombre, i) => {
    const c = r?.materialesCapa?.[i + 1];
    return c?.theta == null ? [] : [['theta-' + nombre, nombre, c]];
  });
}

module.exports = { graficasPavimento, curvasK };
