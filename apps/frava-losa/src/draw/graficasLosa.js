const { capasEsquina } = require('../calc/panel');
const { num, esc } = require('../../../frava-canal/src/draw/controlDocumento');
const { mapaIsovalores } = require('../../../frava-canal/src/draw/isovalores');
const { calcularVigueta } = require('../calc/vigueta');
const { divisoresTramo } = require('./desarrolloLosa');
const { mapasLosa } = require('./mapasLosa');
const { vistaLosa } = require('./planosLosa');
const { vistasLosa, notaVista } = require('./vistasLosa');

function figura(titulo, svg, nota, clase = '') {
  return `<figure class="${clase}"><h3>${esc(titulo)}</h3>${svg}<figcaption>${esc(nota)}</figcaption></figure>`;
}

// Una fila por magnitud y sección. El rótulo queda fuera de la barra incluso en el máximo.
function barras(titulo, eje, filas, nota, decimales = 2) {
  return figura(titulo, svgBarras(eje, filas, decimales), nota);
}

function svgBarras(eje, filas, decimales = 2) {
  const max = Math.max(...filas.map(([, v]) => v ?? 0));
  const base = 12 + filas.length * 19;
  const texto = (x, y, t, ancla = 'start') =>
    `<text x="${x}" y="${y}" text-anchor="${ancla}">${esc(t)}</text>`;
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 ${base + 43}" font-size="10" font-family="sans-serif">`;
  for (let i = 0; i <= 4; i++) {
    const x = 164 + i * 63;
    svg += `<path d="M${x} 4 V${base}" stroke="#bcc5ca"/>` + texto(x, base + 14, num(max * i / 4, decimales), 'middle');
  }
  svg += `<path d="M164 4 V${base} H416" fill="none" stroke="#182731"/>`;
  filas.forEach(([nombre, valor, tono = 0], i) => {
    const y = 14 + i * 19;
    const w = 252 * (valor ?? 0) / (max || 1);
    svg += texto(157, y + 3, nombre, 'end');
    if (w) svg += `<rect x="164" y="${y - 5}" width="${w}" height="10" fill="${['#203f52', '#8599a4', '#e4eaed'][tono]}" stroke="#182731" stroke-width="0.6"/>`;
    svg += texto(169 + w, y + 3, (valor === max ? 'Máx ' : '') + num(valor, decimales));
  });
  return svg + texto(290, base + 32, eje, 'middle') + '</svg>';
}

// Mayor luz libre que satisface las tres comprobaciones del motor, al centímetro inferior.
function luzMaxima(d, serie, largoMaximo) {
  let a = 0, b = Math.floor(largoMaximo * 100) + 1;
  while (b - a > 1) {
    const cm = Math.floor((a + b) / 2);
    if (calcularVigueta({ ...d, serie, ln: cm / 100 }).resultado?.cumple) a = cm;
    else b = cm;
  }
  return a / 100;
}

function flexionPanel(r) {
  const filas = [];
  for (const [k, f] of Object.entries(r.armado)) {
    if (!f) continue;
    const nombre = (k.startsWith('a') ? 'Corta' : 'Larga') +
      (k.endsWith('Pos') ? ' (+)' : k.endsWith('Discontinuo') ? ' (−) discontinua' : ' (−) continua');
    filas.push([nombre + ' · M', f.M], [nombre + ' · φMn', f.phiMn, 1]);
  }
  if (r.esquinas) for (const [k, nombre] of Object.entries(capasEsquina)) {
    const f = r.esquinas[k];
    filas.push([nombre + ' · M', f.M], [nombre + ' · φMn', f.phiMn, 1]);
  }
  return { xml: svgBarras('Momento (kN·m/m)', filas),
    nota: 'Con el armado calculado, compare cada demanda con su resistencia φMn. El guion indica que no hay armado viable.' };
}

function comparaciones(tipo, d, r) {
  if (tipo === 'sinVigas') return barras('Punzonamiento por apoyo', 'Esfuerzo (MPa)',
    r.columnas.flatMap(c => {
      const titulo = c.tipo + (c.direccion ?? '');
      if (c.estribos) {
        const { phiVn, exterior } = c.estribos;
        return [[titulo + ' · vu', c.vuMax], [titulo + ' · φvn', phiVn, 1],
          [titulo + ' · fuera · vu', exterior.vuMax], [titulo + ' · fuera · φvn', exterior.phiVn, 1]];
      }
      const filas = [[titulo + ' · vu', c.vuMax], [titulo + ' · φvc', c.phiVn, 1]];
      if (c.bordeAbaco) filas.push([titulo + ' · ábaco · vu', c.bordeAbaco.vuMax], [titulo + ' · ábaco · φvc', c.bordeAbaco.phiVn, 1]);
      return filas;
    }), 'Con las cargas y dimensiones ingresadas, compare el esfuerzo máximo con la resistencia de cada perímetro.');
  const momento = 'Momento (kN·m/m)';
  if (tipo === 'panel') {
    const { xml, nota } = flexionPanel(r);
    return figura('Flexión por franja', xml, nota) +
      barras('Reparto de la carga mayorada', 'Carga (kN/m²)',
        [['Luz corta · qa·qu', r.coeficientes.qa * r.qu], ['Luz larga · qb·qu', r.coeficientes.qb * r.qu, 1]],
        'Con las luces y los bordes del panel, cada barra indica la carga asignada a esa dirección por la tabla C.13.9-4.');
  }
  if (tipo === 'directo') {
    const filas = [['Momento estático Mo', r.Mo]];
    for (const [k, nombre] of [['negInterior', 'Neg. interior'], ['positivo', 'Positivo'], ['negExterior', 'Neg. exterior']]) {
      if (r.momentos[k] == null) continue;
      filas.push([nombre + ' · total', r.momentos[k]], [nombre + ' · columna', r.franjaColumna[k], 1],
        [nombre + ' · central', r.franjaCentral[k], 2]);
    }
    return barras('Reparto del momento estático', 'Momento (kN·m)', filas,
      'Con el vano y el borde elegidos, las dos franjas suman el momento de cada sección. Se muestran magnitudes absolutas.', 1);
  }
  if (tipo === 'vigueta') {
    const series = Object.entries(r.series).filter(([, s]) => s.momento != null);
    return barras('Demanda y momentos de ficha', momento,
      [['Demanda Mu', r.Mu], ...series.map(([nombre, s]) => [nombre, s.momento, 1])],
      'Para el paso y la altura elegidos, compare Mu con cada serie disponible. La ficha debe alcanzar al menos la demanda.') +
      barras('Luz máxima por serie', 'Luz libre (m)', series.map(([s]) => [s, luzMaxima(d, s, r.largoMaximo)]),
        'Con cargas, sección y entregas fijas, se indica la mayor luz al centímetro que cumple flexión, cortante y largo. La flecha requiere otra revisión.');
  }
  const divisores = divisoresTramo(d);
  const filas = [];
  for (const [k, nombre] of [['negativoExterior', 'Exterior (−)'], ['positivo', 'Vano (+)'],
    ['negativoInterior', d.tramo === 'voladizo' ? 'Empotramiento (−)' : 'Interior (−)']]) {
    const f = (r.nervio ?? r.franjas)[k];
    if (f) filas.push([nombre + ' · 1/' + divisores[k], f.M]);
  }
  return barras('Envolvente por secciones', r.nervio ? 'Momento por nervio (kN·m)' : momento, filas,
    'Para la luz y la carga dadas, cada barra representa |M| en la sección indicada. El coeficiente multiplica wu·ln². No se interpola entre secciones.');
}

function graficasLosa(tipo, caso, medidas) {
  const { entrada: d, resultado: r } = caso;
  const vistas = vistasLosa(tipo);
  if (tipo !== 'directo') vistas.push(vistas.shift());
  const esquema = vistas.map(([id, nombre]) => {
    const titulo = id === 'perfil' && vistas.length === 4 ? 'Corte longitudinal' : id === 'transversal' ? 'Corte transversal' : nombre;
    const nota = id === '3d' ? 'Vista esquemática sin escala.' :
      ['Cotas en metros salvo indicación.', notaVista(tipo, id, d, medidas, r.esquinas)].filter(Boolean).join(' ');
    return figura(titulo, vistaLosa(caso, id, { ...medidas, impresa: true }), nota);
  }).join('');
  const mapas = mapasLosa(tipo, caso).map(m => figura(m.titulo, mapaIsovalores(m), m.nota, 'mapa')).join('');
  return '<section class="diseno"><h3>Esquema de diseño</h3>' + esquema +
    '<h3>Gráficas de diseño</h3>' + mapas + comparaciones(tipo, d, r) + '</section>';
}

module.exports = { flexionPanel, graficasLosa, comparaciones, luzMaxima };
