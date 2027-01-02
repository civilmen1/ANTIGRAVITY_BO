const { num } = require('../../../frava-canal/src/draw/controlDocumento');
const { AGUA, OBRA, TINTA, LINEA } = require('../../../frava-canal/src/draw/vista3d');
const { ac } = require('../calc/tablas');
const { nombres, reglas } = require('../calc/resistenciaMedia');
const { vistasMezclas, elegida } = require('./vistasMezclas');
const { texto, punto, figura, plano, marcas, linea } = require('./ejes');

function secciones(tipo, casos) {
  const vistas = vistasMezclas(tipo, casos);
  const grupo = mapa => vistas.filter(v => !!v.mapa === mapa).map(v => {
    const { xml, nota } = v.generar();
    return `<figure><figcaption>${mapa ? 'Mapa de ' : ''}${v.etiqueta}</figcaption>
      <div style="max-width:125mm;margin:auto">${xml}</div><p>${nota}</p></figure>`;
  }).join('');
  return '<h2>Esquema de diseño</h2>' + (grupo(false) || '<p>Sin dosificación de diseño disponible.</p>') +
    '<h2>Gráficas de diseño</h2>' + grupo(true);
}

function comparativa(titulo, unidad, etiquetas, valores, dec) {
  const max = Math.max(...valores.filter(Number.isFinite));
  if (!Number.isFinite(max)) return '<p>' + titulo + ' · sin dosificación.</p>';
  const y = v => 191 - v * 144 / max;
  let s = texto(6, 16, unidad, 'start') + texto(561, 16, 'Máx. ' + num(max, dec), 'end');
  for (const v of marcas(0, max, dec)) {
    s += texto(56, y(v) + 4, num(v, dec), 'end') + linea([[62, y(v)], [570, y(v)]], '', 1, LINEA);
  }
  const paso = 506 / valores.length;
  valores.forEach((v, i) => {
    const x = 62 + paso * (i + .5);
    if (v != null) s += linea([[x, 191], [x, y(v)]], '', Math.min(48, paso * .56), v === max ? TINTA : AGUA);
    s += texto(x, y(v ?? 0) - 6, num(v, dec)) + texto(x, 209, etiquetas[i]);
  });
  return figura(titulo, s + linea([[62, 27], [62, 191], [570, 191]]), 219);
}

function graficasMezclas(casos) {
  const { entrada: d, resultado: r } = casos[0];
  const regla = d.regla ?? 'aci';
  if (casos.length > 1) {
    const grados = casos.map(c => 'H-' + c.entrada.fc);
    const titulo = ' por grado (MPa) · ' + nombres[regla] + ' con los mismos materiales';
    return comparativa('Cemento' + titulo, 'Cemento (kg/m³)', grados, casos.map(c => elegida(c)?.cemento), 1) +
      comparativa('Relación a/c' + titulo, 'a/c (kg/kg)', grados, casos.map(c => elegida(c)?.ac), 3);
  }
  const tabla = ac[d.aireIncorporado ? 'conAire' : 'sinAire'];
  const f = r.resistenciaMedia[regla], q = elegida(casos[0]);
  const lab = r.curvaPruebas;
  const xmin = Math.min(14, f ?? 14, lab?.[0][0] ?? 14);
  const xmax = Math.max(tabla.at(-1)[0], f ?? 0, lab?.at(-1)[0] ?? 0);
  const ymax = Math.max(tabla[0][1], q?.ac ?? 0, lab?.[0][1] ?? 0);
  const { x, y, marco, serie } = plano(xmin, xmax, 0, ymax * 1.1,
    'Resistencia media (MPa)', 'a/c (kg/kg)', 3);
  let s = marco + serie(tabla, lab ? '6 4' : '', 2, AGUA) + texto(545, 16, 'Máx. ' + num(ymax, 3), 'end');
  if (lab) s += serie(lab, '', 2, TINTA) + lab.map(([u, v]) => punto(x(u), y(v), 4)).join('');
  if (r.acMaximo != null) s += serie([[xmin, r.acMaximo], [xmax, r.acMaximo]], '7 4', 2, OBRA);
  if (q) s += punto(x(f), y(q.ac), 5, TINTA) + texto(285, 16, num(f, 2) + ' MPa · a/c ' + num(q.ac, 3));
  const limite = r.acMaximo == null ? 'Sin límite de durabilidad.' : 'En ocre, límite de durabilidad ' + num(r.acMaximo, 3) + '.';
  const leyenda = lab ? 'Rige la curva de laboratorio con puntos. Tabla a trazos para comparar' :
    'Curva tabulada con el aire elegido · rige ' + (r.origenAc === 'ensayo' ? 'el ensayo' : 'la tabla');
  return figura(leyenda + ' · ' + (q ? 'punto adoptado según ' + nombres[regla] : 'sin punto adoptado') + '. ' + limite, s) +
    comparativa('Cemento por regla para la misma mezcla', 'Cemento (kg/m³)', Object.values(nombres),
      reglas.map(k => r.dosificaciones[k]?.cemento), 1);
}

module.exports = { secciones, graficasMezclas };
