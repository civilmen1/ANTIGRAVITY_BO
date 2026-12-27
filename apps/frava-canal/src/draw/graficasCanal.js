const { esc } = require('./controlDocumento');
const { calcularCanal, G } = require('../calc/canal');
const { propiedades } = require('../calc/secciones');
const { fuerzaEspecifica } = require('../calc/resalto');
const { calcularAforo } = require('../calc/aforos');
const { calcularInfiltracion, comparar } = require('../calc/infiltracion');
const { ejesAforo } = require('./mapasCanal');

const METODOS_LONGITUD = {
  simple: 'Sedimentación simple', levin: 'Levin–Bestelli', eghiazaroff: 'Eghiazaroff', K: 'Coeficiente K',
};

const texto = (x, y, t, ancla = 'middle') =>
  `<text x="${x}" y="${y}" text-anchor="${ancla}">${esc(t)}</text>`;
const svg = (alto, cuerpo) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 520 ${alto}" font-family="sans-serif" font-size="11" fill="#182731">${cuerpo}</svg>`;
const muestras = (a, b, n = 40) => Array.from({ length: n + 1 }, (_, i) => i === n ? b : a + (b - a) * i / n);
const finito = p => p && p.every(Number.isFinite);

// Leyenda y marcas fuera del área de trazado, incluso si los tirantes casi coinciden.
function curva(titulo, nota, horizontal, vertical, series, marcas = [], dec = 3) {
  const puntos = [...series.flatMap(([, lista]) => lista), ...marcas.map(([, p]) => p)].filter(finito);
  if (!puntos.length) return null;
  const extremos = i => puntos.reduce(([a, b], p) => [Math.min(a, p[i]), Math.max(b, p[i])], [Infinity, -Infinity]);
  const [x0, x1] = extremos(0), [y0, y1] = extremos(1);
  const X = x => 78 + 402 * (x - x0) / (x1 - x0 || 1);
  const Y = y => 165 - 128 * (y - y0) / (y1 - y0 || 1);
  let dibujo = texto(12, 16, vertical, 'start') + texto(508, 16, 'Máx. ' + y1.toFixed(dec), 'end');
  for (let i = 0; i <= 4; i++) {
    const x = 78 + 402 * i / 4, y = 165 - 32 * i;
    dibujo += `<path d="M78 ${y}H480 M${x} 37V165" stroke="#ccd5da" fill="none"/>`;
    if (x1 !== x0 || !i) dibujo += texto(x, 181, (x0 + (x1 - x0) * i / 4).toFixed(3));
    if (y1 !== y0 || !i) dibujo += texto(70, y + 4, (y0 + (y1 - y0) * i / 4).toFixed(dec), 'end');
  }
  dibujo += texto(279, 198, horizontal) + '<path d="M78 37V165H480" fill="none" stroke="#182731"/>';
  let pie = 217;
  series.forEach(([nombre, lista], i) => {
    let unir = false, path = '';
    for (const p of lista) {
      if (finito(p)) path += (unir ? 'L' : 'M') + X(p[0]) + ' ' + Y(p[1]);
      unir = finito(p);
    }
    const estilo = i ? 'stroke="#182731" stroke-dasharray="6 3"' : 'stroke="#0b6aa8"';
    const max = lista.filter(finito).reduce((a, p) => !a || p[1] > a[1] ? p : a, null);
    if (!max) return;
    dibujo += `<path d="${path} M14 ${pie - 4}h27" ${estilo} fill="none" stroke-width="1.8"/>` +
      texto(49, pie, nombre + ' · máximo ' + max[1].toFixed(dec), 'start') +
      `<circle cx="${X(max[0])}" cy="${Y(max[1])}" r="2.6"/>`;
    pie += 16;
  });
  marcas.forEach(([nombre, p], i) => {
    if (!finito(p)) return;
    const simbolo = (x, y) => i ? `<rect x="${x - 4}" y="${y - 4}" width="8" height="8" fill="white" stroke="black"/>`
      : `<circle cx="${x}" cy="${y}" r="4" fill="black"/>`;
    dibujo += simbolo(X(p[0]), Y(p[1])) + simbolo(27, pie - 4) +
      texto(49, pie, nombre + ' · ' + p[0].toFixed(3) + ' / ' + p[1].toFixed(dec), 'start');
    pie += 16;
  });
  return { titulo, nota, xml: svg(pie, dibujo) };
}

function barras(titulo, nota, eje, filas, dec) {
  const datos = filas.filter(([, v]) => Number.isFinite(v));
  if (!datos.length) return null;
  const max = Math.max(...datos.map(([, v]) => v));
  let dibujo = texto(10, 16, 'Método', 'start') + texto(190, 16, eje, 'start') + texto(510, 16, 'Máx. ' + max.toFixed(dec), 'end');
  datos.forEach(([nombre, v], i) => {
    const y = 37 + 21 * i;
    dibujo += texto(10, y, nombre, 'start') + texto(510, y, v.toFixed(dec), 'end') +
      `<rect x="190" y="${y - 10}" width="${235 * v / (max || 1)}" height="12" fill="#315872"/>`;
  });
  const base = 31 + datos.length * 21;
  dibujo += `<path d="M190 24V${base}H425" stroke="black" fill="none"/>`;
  for (let i = 0; i <= 3; i++) dibujo += texto(190 + 235 * i / 3, base + 15, (max * i / 3).toFixed(dec));
  return { titulo, nota, xml: svg(base + 23, dibujo) };
}

function perfilInfiltracion(r) {
  const d = r.entrada;
  const filas = muestras(0, d.L, 20).map(L => calcularInfiltracion({ ...d, L }));
  const series = [['Sin revestimiento', filas.map(s => s.ok && [s.entrada.L, s.Qf])]];
  if (r.revestimiento) series.push(['Con revestimiento', filas.map(s => s.ok && [s.entrada.L, s.revestimiento.Qf])]);
  return curva('Caudal a lo largo del canal', 'Con sección, suelo y caudal inicial fijos, la caída de Q indica la pérdida acumulada.',
    'Distancia (km)', 'Caudal (m³/s)', series, [], 4);
}

function curvasSeccion(r, canal) {
  const d = r.entrada, dims = d.dims ?? { ...d, D: r.diametro };
  const a = canal ? r.y : r.y1, b = canal ? r.yc : r.y2;
  const fin = Math.min(dims.D || Infinity, 1.3 * Math.max(a, b, r.yc));
  const ys = [...muestras(.8 * Math.min(a, b, r.yc), fin, 80), a, b, r.yc].sort((u, v) => u - v);
  const tirante = 'Tirante (m)';
  const fijas = 'Sección y caudal fijos. ';
  const nombres = canal ? ['Diseño', 'Crítico'] : ['Inicial', 'Conjugado'];
  const energia = y => y + (d.Q / propiedades(d.seccion, dims, y).A) ** 2 / (2 * G);
  const grafica = (titulo, nota, eje, f) => curva(titulo, fijas + nota, tirante, eje,
    [[titulo, ys.map(y => [y, f(y)])]], [a, b].map((y, i) => [nombres[i], [y, f(y)]]));
  const E = grafica('Energía específica', canal ? 'El mínimo corresponde al tirante crítico.' :
    'La diferencia entre las marcas es la energía disipada.', 'E (m)', energia);
  if (!canal) return [grafica('Fuerza específica', 'Los conjugados tienen la misma fuerza específica.',
    'M (m³)', y => fuerzaEspecifica(d.seccion, dims, d.Q, y)), E];
  const descarga = muestras(.1 * d.Q, 1.9 * d.Q).map(Q => {
    const s = calcularCanal({ ...d, Q, modo: 'fijo' });
    return s.ok && [Q, s.y];
  });
  return [curva('Curva de descarga', 'Con geometría, pendiente y rugosidad fijas, compare los tirantes normal y crítico al caudal de diseño.',
    'Caudal (m³/s)', tirante, [['Tirante normal', descarga]], [['Diseño', [d.Q, a]], ['Crítico', [d.Q, b]]]), E];
}

function graficasCanal(obra, r, comparacion) {
  if (!r?.ok) return [];
  const d = r.entrada;
  const distancia = 'Distancia (m)';
  const perfil = (titulo, nota, series) => curva(titulo, 'Caudal y geometría fijos. ' + nota, distancia, 'Cota (m)', series);
  switch (obra) {
    case 'canal':
    case 'resalto': return curvasSeccion(r, obra === 'canal');
    case 'caudales': {
      const entrada = { ...d, tipo: r.tipo };
      const [, eje] = ejesAforo(entrada);
      const h = d[eje.clave];
      const puntos = muestras(.5 * h, 1.5 * h).map(x => {
        const s = calcularAforo({ ...entrada, [eje.clave]: x });
        return s.ok && [x, s.Q];
      });
      return [curva('Curva de aforo Q–h', 'Con dimensiones fijas, lea el caudal para cada nivel de control.',
        eje.nombre + ' (m)', 'Caudal (m³/s)', [['Caudal', puntos]], [['Diseño', [h, r.Q]]], 4)];
    }
    case 'rapidas': return r.perfil ? [['d', 'Tirante', 'm'], ['V', 'Velocidad', 'm/s'], ['F', 'Froude', '–']].map(([k, nombre, u]) =>
      curva(nombre + ' a lo largo de la rápida', 'Caudal y sección fijos. El punto indica el máximo del perfil calculado.',
        distancia, nombre + ' (' + u + ')', [[nombre, r.perfil.map(p => [p.x, p[k]])]])) : [];
    case 'infiltracion': return [perfilInfiltracion(r), barras('Comparación de métodos',
      'Para el mismo canal y caudal inicial, una barra mayor indica mayor pérdida por kilómetro.', 'P (m³/s por km)',
      (comparacion ?? comparar(d)).map(s => [s.nombre, s.P]), 6)];
    case 'desarenador': return [barras('Longitud por método', 'Con caudal, grano y profundidad fijos, compare cada longitud con la adoptada de ' +
      r.L.toFixed(3) + ' m.', 'Longitud (m)', Object.entries(METODOS_LONGITUD).map(([k, nombre]) => [nombre, r.longitudes[k]]), 3)];
    case 'sifon': return [perfil('Línea de energía y piezométrica', 'La caída de energía entre extremos es ' + r.hT.toFixed(3) + ' m.',
      [['Energía', r.secciones.map(s => [s.x, s.H])], ['Piezométrica', r.secciones.map(s => [s.x, s.piezometrica])]])];
    case 'alcantarilla': return [perfil('Cotas y pérdidas en la alcantarilla',
      'La diferencia entre niveles extremos es hT1 = ' + r.hT1.toFixed(3) + ' m. La pérdida por fricción es ' + r.hfE.toFixed(3) + ' m.',
      [['Solera', [[0, r.cotaA], [r.L1, r.cotaB], [r.L1 + r.L, r.cotaC], [r.L1 + r.L + r.L2, r.cotaD]]],
        ['Niveles extremos', [[0, r.NAEA], [r.L1 + r.L + r.L2, r.NASA]]]])];
    case 'tomaCanal': return [perfil('Cotas y pérdidas en la toma', 'El desnivel entre canales es ' + r.dh.toFixed(3) + ' m.',
      [['Solera', [[0, r.cotaB], [d.L, r.cotaD], [d.L + r.Lsalida, r.cotaE]]],
        ['Niveles extremos', [[0, r.SLAC], [d.L + r.Lsalida, r.SLAL]]]])];
    default: return [];
  }
}

module.exports = { graficasCanal, perfilInfiltracion, METODOS_LONGITUD };
