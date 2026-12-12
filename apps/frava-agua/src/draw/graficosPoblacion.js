const { CITAS, NOMBRES_METODOS } = require('../calc/poblacion');
const { esc, num } = require('../../../frava-canal/src/draw/controlDocumento');

const COLORES = ['#496479', '#653F87', '#87541C', '#20786C'];
const svg = (contenido) => `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="238" viewBox="0 0 400 238">${contenido}</svg>`;
const texto = (x, y, valor, { color = '#0E1B26', ancla = 'start', tamano = 11 } = {}) =>
  `<text x="${x}" y="${y}" fill="${esc(color)}" font-size="${tamano}" text-anchor="${ancla}">${esc(valor)}</text>`;
const linea = (x1, y1, x2, y2, color = '#C5D1CF') =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${esc(color)}"/>`;
const habitantes = (valor) => Number.isFinite(valor) ? Math.ceil(valor).toLocaleString('es-BO') : '—';
const abreviar = (valor) => num(valor, 'significativos');

function svgProyeccion(r, acento = '#0E7C4A') {
  const series = Object.entries(r.curva);
  const puntos = [...series.flatMap(([, valores]) => valores), ...(r.curvaElegida ?? [])];
  const maximo = Math.max(1, ...puntos.map(({ Pf }) => Pf));
  const { t, anioBase, metodo } = r.entrada;
  const baseValida = Number.isFinite(anioBase);
  const anio = (paso) => baseValida ? anioBase + paso : paso;
  const x = (paso) => 78 + 296 * paso / (t || 1);
  const y = (Pf) => 140 - 111 * Pf / maximo;
  const ejes = linea(78, 24, 78, 140) + linea(78, 140, 374, 140)
    + [0, 0.5, 1].map((fraccion) => {
      const nivel = maximo * fraccion;
      return linea(78, y(nivel), 374, y(nivel)) + texto(73, y(nivel) + 4, habitantes(nivel), { ancla: 'end' });
    }).join('')
    + texto(78, 155, anio(0), { ancla: 'middle' })
    + texto(374, 155, anio(t), { ancla: 'middle' })
    + texto(226, 155, baseValida ? 'Año' : 'Años desde el inicio', { ancla: 'middle' })
    + texto(12, 16, 'Población (hab)');
  const trazos = series.map(([id, valores], indice) => {
    const color = id === metodo ? acento : COLORES[indice];
    const d = valores.map(({ anio: paso, Pf }, j) => `${j === 0 ? 'M' : 'L'}${x(paso)} ${y(Pf)}`).join(' ');
    const leyendaX = 12 + (indice % 2) * 197;
    const leyendaY = 177 + Math.floor(indice / 2) * 17;
    return `<path d="${d}" fill="none" stroke="${esc(color)}" stroke-width="${id === metodo ? 3.5 : 1.5}"/>`
      + texto(leyendaX, leyendaY, `${NOMBRES_METODOS[id]} · ${habitantes(valores.at(-1).Pf)} hab`, { color });
  });
  const adicional = r.curvaElegida
    ? `<polyline points="${r.curvaElegida.map(({ anio: paso, Pf }) => `${x(paso)},${y(Pf)}`).join(' ')}"
        fill="none" stroke="${esc(acento)}" stroke-width="3" stroke-dasharray="5 3"/>`
      + texto(12, 210, `${NOMBRES_METODOS[metodo]} · ${habitantes(r.Pf)} hab · método no previsto`, { color: acento })
    : '';
  return svg(ejes + trazos.join('') + adicional + texto(12, 225, CITAS.metodos, { tamano: 10 }));
}

const CAUDALES = [['Qmd', 'Qmd'], ['Qmaxd', 'Qmáx.d'], ['Qmaxh', 'Qmáx.h'], ['Qi', 'Qi']];

function svgCaudales(r, acento = '#0E7C4A') {
  const maximo = Math.max(1, ...CAUDALES.map(([clave]) => r[clave] ?? 0));
  const caudales = r.consideraIncendio ? CAUDALES : CAUDALES.filter(([clave]) => clave !== 'Qi');
  const barras = caudales.map(([clave, etiqueta], i) => {
    const valor = r[clave] ?? 0;
    const y = 39 + i * 39;
    return texto(65, y + 15, etiqueta, { ancla: 'end' })
      + `<rect x="76" y="${y}" width="${224 * valor / maximo}" height="22" fill="${esc(acento)}" opacity="${clave === 'Qi' ? 0.6 : 1}"/>`
      + texto(309, y + 15, abreviar(valor));
  }).join('');
  return svg(texto(12, 20, 'Caudales (l/s)') + linea(76, 32, 76, 186) + barras
    + (r.consideraIncendio ? '' : texto(76, 171, 'Incendio no considerado'))
    + texto(12, 207, 'NB 689, numeral 2.3.3, pp. 22–24', { tamano: 10 })
    + texto(12, 225, CITAS.volumenIncendio, { tamano: 10 }));
}

module.exports = { CAUDALES, habitantes, texto, linea, svgProyeccion, svgCaudales };
