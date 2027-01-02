const { motores, campos } = require('../ui/datos');

function idsMapas(tipo) {
  if (tipo === 'sinVigas') return ['punzonamiento'];
  if (['directo', 'vigueta'].includes(tipo)) return ['momento'];
  return ['panel', 'unaDireccion', 'nervada'].includes(tipo) ? ['acero', 'espesor'] : [];
}

function rango(v) {
  // Con carga viva nula, el diseño queda en el extremo inferior.
  return Array.from({ length: 13 }, (_, i) => v === 0 ? i / 4 : v * (1 + (i - 6) / 20));
}

function valorMapa(id, r, h) {
  if (id === 'punzonamiento') return r.uso;
  if (id === 'momento') return r.Mo ?? r.Mu;
  if (id === 'acero') {
    const franjas = Object.values(r.armado ?? r.nervio ?? r.franjas);
    return Math.max(...franjas.map(f => f?.AsReq).filter(Number.isFinite));
  }
  const c = r.cortante;
  return Math.max(r.hMinimo / h, c ? Math.max(c.Vua / c.phiVca, c.Vub / c.phiVcb) : r.Vu / r.phiVc);
}

function mapasLosa(tipo, caso, solo) {
  if (!caso?.ok || !caso.entrada || !caso.resultado) return [];
  const { entrada: d, resultado: r } = caso;
  const x = tipo === 'sinVigas' ? 'h' : tipo === 'panel' ? 'la' : 'ln';
  const directo = tipo === 'directo';
  const eje = k => ({ nombre: campos[k][0], unidad: campos[k][1], decimales: 2 });
  return idsMapas(tipo).filter(id => !solo || solo === id).map(id => {
    const y = id === 'punzonamiento' ? 'c1' : id === 'espesor' ? 'h' : directo ? 'qu' : 'cargaViva';
    const xs = rango(d[x]), ys = rango(d[y]);
    const valores = ys.map(b => xs.map(a => {
      const datos = { ...d, [x]: a, [y]: b };
      const s = motores[tipo](datos);
      const valor = s.ok ? valorMapa(id, s.resultado, datos.h) : null;
      return Number.isFinite(valor) ? valor : null;
    }));
    const mapa = { id, xs, ys, valores, ejeX: eje(x), ejeY: eje(y), decimales: 2,
      punto: { x: d[x], y: d[y], texto: 'Diseño' } };
    if (id === 'punzonamiento') return { ...mapa, titulo: 'Punzonamiento · uso máximo', magnitud: r.estribos ? 'vu/φvn' : 'vu/φvc',
      unidad: '–', limite: { valor: 1, texto: 'Límite' },
      nota: r.estribos ? 'Mayor uso junto a cada columna y fuera de los estribos. Varían h y c1. Por encima de 1.00 se supera φvn. Revise aparte la esquina. En blanco, datos no admisibles.' : (r.abaco ? 'Máximo entre la columna y el borde del ábaco. ' : '') + 'Con c2, luces, materiales y cargas externas fijos, varíe h y c1. Por encima de 1.00 se supera φvc. Revise aparte el límite de esquina. En blanco, geometría inválida.' };
    if (id === 'acero') return { ...mapa, titulo: 'Acero requerido máximo', magnitud: 'As',
      unidad: r.nervio ? 'mm²/nervio' : 'mm²/m',
      nota: 'Con espesor, materiales, apoyos y carga muerta adicional fijos, lea el mayor As requerido entre las secciones calculables.' };
    if (id === 'espesor') return { ...mapa, titulo: 'Uso por espesor y cortante', magnitud: 'Uso', unidad: '–',
      limite: { valor: 1, texto: 'Límite' },
      nota: 'Con materiales, apoyos y cargas externas fijos, un uso mayor que 1.00 supera el límite de espesor mínimo o de cortante.' };
    if (directo) return { ...mapa, titulo: 'Momento estático total', magnitud: 'Mo', unidad: 'kN·m', decimales: 1,
      nota: 'Con luces entre ejes y condiciones de borde fijas, lea Mo antes del reparto entre franjas.' };
    return { ...mapa, titulo: 'Momento mayorado por metro', magnitud: 'Mu', unidad: 'kN·m/m',
      limite: r.serie ? { valor: r.momentoSerie, texto: r.serie } : undefined,
      nota: 'Se mantienen el paso, la altura, la carga muerta y los factores. ' + (r.serie ?
        'Por encima del límite de ' + r.serie + ' la demanda supera el momento de ficha.' :
        'Ninguna serie alcanza Mu en el diseño. No hay serie elegida para trazar el límite.') };
  });
}

module.exports = { mapasLosa, idsMapas };
