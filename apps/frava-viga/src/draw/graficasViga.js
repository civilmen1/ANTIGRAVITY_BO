const { esc, num } = require('../../../frava-canal/src/draw/controlDocumento');
const { motores } = require('../ui/datos');
const { perfilViga } = require('./planosViga');
const { vistasViga, detalleViga, elastica } = require('./vistasViga');

const svg = (alto, dibujo) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 460 ${alto}" font-family="sans-serif">${dibujo}</svg>`;
const texto = (x, y, t, ancla = 'middle') =>
  `<text x="${x}" y="${y}" text-anchor="${ancla}" font-size="10" fill="#182731">${esc(t)}</text>`;
const linea = (puntos, color = '#182731', trazo = '', grosor = 1.5) =>
  `<polyline points="${puntos.join(' ')}" fill="none" stroke="${color}" stroke-width="${grosor}" stroke-dasharray="${trazo || 'none'}"/>`;
const figura = (titulo, xml, nota, ancho = '92%') =>
  `<figure><h3>${esc(titulo)}</h3>${xml.replace('<svg ', '<svg width="' + ancho + '" ')}<figcaption>${esc(nota)}</figcaption></figure>`;

// Leyenda fuera de los ejes para que los máximos coincidentes sigan siendo legibles.
function curvas(ejeX, ejeY, series, decimales, abajo = false) {
  const puntos = series.flatMap(s => s[1]);
  const fin = Math.max(...puntos.map(p => p[0]));
  const minimo = Math.min(0, ...puntos.map(p => p[1]));
  const maximo = Math.max(0, ...puntos.map(p => p[1]));
  const X = x => 68 + x / fin * 362;
  const Y = y => (abajo ? 26 : 154) + (abajo ? 128 : -128) * (y - minimo) / (maximo - minimo || 1);
  let g = texto(8, 13, ejeY, 'start') + texto(249, 186, ejeX);
  for (let i = 0; i <= 4; i++) {
    const x = fin * i / 4, y = minimo + (maximo - minimo) * i / 4;
    g += linea([[68, Y(y)], [430, Y(y)]], '#b9c2c9', '', .7) + texto(61, Y(y) + 3, num(y, decimales), 'end');
    g += texto(X(x), 169, num(x, 2));
  }
  g += linea([[68, 26], [68, 154]]) + linea([[68, Y(0)], [430, Y(0)]]);
  series.forEach(([nombre, datos], i) => {
    const trazo = ['', '6 3', '2 2', '9 3 2 3', '12 5'][i];
    const color = ['#0b6081', '#182731', '#995021', '#555555', '#777777'][i];
    const pico = datos.reduce((a, b) => Math.abs(b[1]) > Math.abs(a[1]) ? b : a);
    const y = 202 + 15 * i;
    if (datos.length === 1) {
      g += `<circle cx="${X(pico[0])}" cy="${Y(pico[1])}" r="4" fill="#ad4519"/>`;
      g += texto(68, y, nombre + ' · ' + num(pico[0]) + ' kN, ' + num(pico[1]) + ' kN·m', 'start');
      return;
    }
    g += linea(datos.map(([x, v]) => [X(x), Y(v)]), color, trazo, i ? 1.6 : 2.4);
    g += linea([[68, y - 3], [111, y - 3]], color, trazo, 2);
    g += texto(120, y, nombre + ' · ' + num(pico[1], decimales), 'start');
  });
  return svg(196 + 15 * series.length, g);
}

function diagramas(d, r, fila) {
  const voladizo = d.apoyo === 'voladizo';
  const luz = d.L, w = fila?.wu ?? d.wD + (d.wL ?? 0);
  const carga = (fila ? 'Sección ' + (fila.seccion + 1) + ' · carga mayorada' : 'Servicio D + L') + ' · ' + num(w, 2) + ' kN/m uniformes. ';
  const estaciones = elastica(voladizo);
  const puntos = f => estaciones.map(([t]) => [t * luz, f(t)]);
  const V = puntos(t => w * luz * ((voladizo ? 1 : .5) - t));
  const M = puntos(t => (fila?.Mu ?? r.MaDL) * (voladizo ? -((1 - t) ** 2) : 4 * t * (1 - t)));
  const eje = 'Distancia desde el apoyo izquierdo (m)';
  return figura('Cortante', curvas(eje, 'V (kN)', [['Máximo absoluto (kN)', V]], 1),
    carga + 'El máximo absoluto se alcanza en el apoyo.') +
    figura('Momento flector', curvas(eje, 'M (kN·m)', [['Extremo con signo (kN·m)', M]], fila ? 1 : 2),
      carga + (voladizo ? 'El momento es negativo en el empotramiento.' : 'El máximo se alcanza en el centro.'));
}

function servicio(tipo, d, r) {
  const forma = elastica(d.apoyo === 'voladizo');
  const curva = valor => forma.map(([t, f]) => [t * d.L, valor * f]);
  const limite = valor => [[0, valor], [d.L, valor]];
  const flechas = curvas('Distancia desde el apoyo izquierdo (m)', 'Flecha (mm)', [
    ['Total máxima', curva(r.flechaTotal)], ['Viva máxima', curva(r.flechaViva)],
    ['Diferida máxima', curva(r.flechaDiferida)], ['Límite de viva', limite(r.limiteViva)],
    ['Límite total', limite(r.limiteTotal)],
  ], 2, true);
  const ie = [[0, r.Ig / 1e6], [r.MaD, r.IeD / 1e6], [r.MaDL, r.IeDL / 1e6]];
  for (let i = 1; i < 40; i++) {
    const wD = (d.wD + (d.wL ?? 0)) * i / 40;
    const { resultado: s } = motores[tipo]({ ...d, wD, wL: 0 });
    ie.push([s.MaD, s.IeD / 1e6]);
  }
  ie.sort((a, b) => a[0] - b[0]);
  return figura('Deformada de servicio', flechas,
    'Luz y armado fijos. La flecha crece hacia abajo. Compare viva y total con sus respectivos límites.') +
    figura('Momento e inercia efectiva', curvas('Momento aplicado (kN·m)', 'Ie (10⁶ mm⁴)', [['Ie máxima', ie]], 1),
      'Sección y luz fijas. Al aumentar la carga uniforme hasta D + L, Ie llega a ' + num(r.IeDL / 1e6, 1) + ' × 10⁶ mm⁴.');
}

function bloque(d, r) {
  if (r.a == null) return '<p>Sin armado definido no se puede determinar el bloque de compresión.</p>';
  const { puntos, x } = perfilViga(d);
  const k = Math.min(185 / (2 * x), 140 / Math.max(d.h, r.c));
  const Y = z => 30 + k * z;
  const borde = puntos.map(([u, v]) => [110 + k * u, Y(d.h / 2 - v)]);
  const origen = 335, escala = 84 / Math.max(.003, Math.abs(r.et));
  const t = r.dt ?? r.d;
  const g = `<clipPath id="bloque"><polygon points="${borde.join(' ')}"/></clipPath>
    <rect x="10" y="30" width="200" height="${r.a * k}" fill="#869ead" clip-path="url(#bloque)"/>` +
    linea([...borde, borde[0]]) + linea([[origen, 30], [origen, Y(d.h)]]) +
    linea([[origen - .003 * escala, 30], [origen, Y(r.c)], [origen + r.et * escala, Y(t)]], '#0b6081') +
    linea([[10, Y(r.c)], [445, Y(r.c)]], '#182731', '5 3') +
    texto(110, 16, 'Bloque · a = ' + num(r.a, 1) + ' mm') + texto(335, 16, 'εc = −0.0030 mm/mm') +
    texto(110, 191, 'Eje neutro · c = ' + num(r.c, 1) + ' mm') + texto(335, 191, 'εt = ' + num(r.et, 4) + ' mm/mm');
  return figura('Compresión y deformaciones', svg(202, g),
    'Sección y acero provisto fijos. La línea discontinua indica deformación nula y el sombreado representa el bloque equivalente.');
}

function barras(titulo, ejeX, ejeY, filas, nota, decimales) {
  const max = Math.max(...filas.map(f => f[1]));
  const paso = 380 / filas.length;
  let g = texto(12, 13, ejeY, 'start') + texto(250, 180, ejeX) + linea([[60, 25], [60, 145], [440, 145]]);
  for (const valor of [0, max / 2, max]) g += texto(55, 148 - 108 * valor / max, num(valor, decimales), 'end');
  filas.forEach(([nombre, v], i) => {
    const x = 60 + paso * (i + .5), y = 145 - 108 * v / max;
    g += linea([[x, 145], [x, y]], '#456578', '', paso * .55) +
      texto(x, y - 5, num(v, decimales)) + texto(x, 160, nombre);
  });
  return figura(titulo, svg(190, g), nota);
}

function interaccionTorsion({ entrada: d, resultado: r }) {
  // Intersecciones con los ejes de la elipse C.11-18.
  const V = r.esfuerzoMax * d.b * r.d / 1000;
  const T = r.esfuerzoMax * 1.7 * r.Aoh ** 2 / r.ph / 1e6;
  const limite = Array.from({ length: 91 }, (_, i) => [V * Math.sin(i * Math.PI / 180), T * Math.cos(i * Math.PI / 180)]);
  return { titulo: 'Interacción cortante–torsión',
    xml: curvas('Vu (kN)', 'Td (kN·m)', [['Límite C.11-18 · Td máximo (kN·m)', limite], ['Diseño', [[d.Vu, r.Td]]]], 2),
    nota: 'Sección y materiales fijos. El punto de diseño debe quedar sobre la curva o entre ella y el origen.' };
}

function graficasViga(tipo, caso) {
  const { entrada: d, resultado: r } = caso;
  const a = detalleViga(caso);
  const vistas = vistasViga(tipo, caso, a);
  const esquema = vistas.filter(v => !v.mapa).map(v => {
    const { xml, nota } = v.generar();
    const longitudinal = ['perfil', 'planta'].includes(v.id);
    const pie = a.torsion ? a.rotulo + '. Cotas en mm.' : longitudinal ? 'Luz de ' + num(d.L ?? d.ln, 2) + ' m.' : ['seccion', 'centro'].includes(v.id)
      ? (a.sismica ? 'Cotas en milímetros.' : 'Cotas en metros salvo indicación.') : nota;
    return figura(v.etiqueta, longitudinal ? xml.replace('<svg ', '<svg class="longitudinal" ') : xml,
      pie, ['seccion', 'centro'].includes(v.id) ? '70%' : '100%');
  }).join('');
  const m = vistas.find(v => v.mapa).generar();
  let graficas = figura(m.titulo, m.xml, m.nota, '76%');
  if (tipo === 'torsion') {
    const { titulo, xml, nota } = interaccionTorsion(caso);
    graficas = figura(titulo, xml, nota) + graficas;
  }
  if (tipo.startsWith('flexion')) graficas += bloque(a.d, r);
  if (tipo === 'cortante') graficas += barras('Aportes frente a la demanda', 'Componente o demanda', 'Fuerza (kN)',
    [['φVc', r.phiVc], ['φVs provisto', r.phiVn - r.phiVc], ['φVn', r.phiVn], ['Vu', d.Vu]],
    'Sección y separación fijas. Compare la suma φVn con Vu y revise también el máximo permitido para Vs.', 1);
  if (tipo.startsWith('flecha')) graficas += diagramas(d, r) + servicio(tipo, d, r);
  if (a?.fila) {
    graficas += diagramas(d, r, a.fila);
    d.secciones.forEach((s, i) => {
      const filas = r.filas.filter(f => f.seccion === i && f.estado === 'cumple');
      if (filas.length) graficas += barras('Altura necesaria · sección ' + (i + 1) + ' · ' + s.forma,
        'Resistencia del hormigón (MPa)', 'Altura (mm)', filas.map(f => [num(f.fc, 2), f.h]),
        'Luz y cargas externas fijas. Cada barra muestra la menor altura que cumple. Se omiten opciones sin solución.', 2);
    });
  }
  return '<section><h3>Esquema de diseño</h3>' + (esquema || (tipo === 'torsion' ? '<p>Sin armado viable a flexión.</p>' : '<p>Ninguna alternativa cumple.</p>')) +
    '<h3>Gráficas de diseño</h3>' + graficas + '</section>';
}

module.exports = { graficasViga, interaccionTorsion };
