const { mapaIsovalores } = require('../../../frava-canal/src/draw/isovalores');
const { esc, num } = require('../../../frava-canal/src/draw/controlDocumento');
const { G } = require('../../../frava-canal/src/calc/canal');
const { detalleEnvolvente, nombres } = require('../calc/cajonEstructura');
const { calcularCajonHidraulica } = require('../calc/cajonHidraulica');
const { calcularCuneta } = require('../calc/cuneta');
const { mapasVial } = require('./mapasVial');
const { vistaVial } = require('./planosVial');

const figura = (titulo, svg, nota, ancho = '100%') =>
  `<figure style="width:${ancho};margin:12px auto"><figcaption><b>${esc(titulo)}</b></figcaption>${svg}<p>${esc(nota)}</p></figure>`;
const texto = (x, y, t, ancla = 'middle') =>
  `<text x="${x}" y="${y}" text-anchor="${ancla}" font-size="11" fill="#182731">${esc(t)}</text>`;
const linea = (x, y, u, v, color = '#182731', grosor = 1, trazo = '') =>
  `<line x1="${x}" y1="${y}" x2="${u}" y2="${v}" stroke="${color}" stroke-width="${grosor}" stroke-dasharray="${trazo || 'none'}"/>`;
const svg = (alto, partes) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 ${alto}">${partes.join('')}</svg>`;

// Una sola escala para todas las series. Un dato ausente interrumpe el trazo.
function diagrama({ ejeX, ejeY, fin, series = [], marcas = [], dx = 3, dy = 3 }) {
  const valores = [...series.flat(), ...marcas].map(p => p[1]).filter(Number.isFinite);
  const max = Math.max(...valores), min = Math.min(0, ...valores);
  const x = u => 68 + 380 * u / fin;
  const y = v => 162 - 130 * (v - min) / (max - min || 1);
  const partes = [texto(8, 15, ejeY, 'start'), texto(448, 15, 'Máx. ' + num(max, dy), 'end'),
    texto(258, 196, ejeX), linea(68, 32, 68, 162)];
  for (let i = 0; i <= 4; i++) {
    const u = fin * i / 4, v = min + (max - min) * i / 4;
    partes.push(texto(x(u), 178, num(u, dx)));
    if (i && max === min) continue;
    partes.push(texto(61, y(v) + 4, num(v, dy).replace(/^-0\.0+$/, num(0, dy)), 'end'), linea(68, y(v), 448, y(v), '#c9d3d8'));
  }
  partes.push(linea(68, y(0), 448, y(0)));
  series.forEach((puntos, j) => {
    const ruta = puntos.map(([u, v], i) => Number.isFinite(v)
      ? (Number.isFinite(puntos[i - 1]?.[1]) ? 'L' : 'M') + x(u) + ' ' + y(v) : '').join('');
    partes.push(`<path d="${ruta}" stroke="${['#182731', '#09659a', '#694f34'][j]}" stroke-width="2" stroke-dasharray="${['none', '7 4', '2 4'][j]}" fill="none"/>`);
  });
  marcas.forEach(([u, v], i) => {
    const a = x(u), b = y(v);
    partes.push(linea(a, y(0), a, b, '#81451c', 1.5, i ? '4 3' : ''));
    partes.push(i ? `<rect x="${a - 4}" y="${b - 4}" width="8" height="8" stroke="#182731" fill="white"/>` :
      `<circle cx="${a}" cy="${b}" r="4" fill="#182731" stroke="white"/>`);
  });
  return svg(202, partes);
}

function graficasCajon(d, r) {
  const muestras = Array.from({ length: 25 }, (_, i) => {
    const factor = .5 + i / 24;
    const s = i === 12 ? r : calcularCajonHidraulica({ ...d, Q: d.Q * factor }).resultado;
    return [r.Qd * factor, s];
  });
  const gasto = diagrama({ ejeX: 'Caudal total Qd (m³/s)', ejeY: 'Carga HW (m)', fin: r.Qd * 1.5,
    series: ['HWi', 'HWo'].map(k => muestras.map(([q, s]) => [q, s?.[k]])), marcas: [[r.Qd, r.HW]] });
  const z = -d.S * d.L;
  const perfil = diagrama({ ejeX: 'Distancia desde la entrada (m)', ejeY: 'Nivel sobre la solera de entrada (m)',
    fin: d.L, dx: 2, series: [[[0, 0], [d.L, z]], [[0, r.HW], [d.L, z + r.ySalida]],
      [[0, r.HW], [d.L, z + r.ySalida + r.vSalida ** 2 / (2 * G)]]] });
  return figura('Curva de gasto', gasto,
    `Geometría, rugosidad y TW fijos. Línea continua de entrada y discontinua de salida cuando existe. Gobierna la mayor carga. Punto de diseño en ${num(r.Qd)} m³/s y ${num(r.HW)} m.`) +
    figura('Perfil hidráulico y energía', perfil,
      `Qd fijo. Solera continua, agua a trazos y energía punteada. HW = ${num(r.HW)} m y tirante de salida = ${num(r.ySalida)} m. Unión esquemática de extremos, con energía de salida y + V²/(2g). El motor no entrega estaciones intermedias.`);
}

function capacidad(d, r) {
  const fin = Math.max(d.h, r.y);
  const puntos = Array.from({ length: 32 }, (_, i) => {
    const h = fin * (i + 1) / 32;
    return [h, calcularCuneta({ ...d, h }).resultado?.Qmax];
  });
  const marcas = [[r.y, r.Qd], [d.h, r.Qmax]];
  const curva = diagrama({ ejeX: 'Tirante (m)', ejeY: 'Capacidad (m³/s)', fin,
    series: [[[0, 0], ...puntos, ...marcas].sort((a, b) => a[0] - b[0])], marcas });
  return figura('Capacidad de la cuneta', curva,
    `Taludes, pendiente y rugosidad fijos. Círculo de diseño en ${num(r.y)} m y ${num(r.Qd)} m³/s. Cuadrado en la profundidad disponible de ${num(d.h)} m y ${num(r.Qmax)} m³/s. Más allá de h la sección desborda.`);
}

function presiones({ cargas: c, presionSuelo }) {
  const datos = [['Cubierta · DC', c.DCsup], ['Relleno · EV', c.EV], ['Eje · LL máx.', c.qLLmax],
    ['Muro · EH arriba', c.pEHsup], ['Muro · EH abajo', c.pEHinf], ['Muro · LS', c.pLS], ['Suelo · q máx.', presionSuelo.qmax]];
  const max = Math.max(...datos.map(([, v]) => v));
  const partes = [texto(8, 15, 'Acción', 'start'), texto(435, 15, 'Presión (kPa)', 'end')];
  datos.forEach(([nombre, v], i) => {
    const y = 35 + i * 22;
    partes.push(texto(110, y + 4, nombre, 'end'), linea(120, y, 120 + 270 * v / max, y, '#275779', 10),
      texto(450, y + 4, num(v, 2), 'end'));
  });
  partes.push(linea(120, 24, 120, 182), linea(120, 182, 390, 182), texto(120, 197, '0.00'), texto(390, 197, num(max, 2)));
  return figura('Presiones sobre el marco', svg(205, partes),
    'Geometría y relleno de diseño. Compare las acciones por separado. LL incluye impacto y q máx. es la reacción máxima de servicio.');
}

function graficasMarco(d, r) {
  const { elementos } = detalleEnvolvente(d);
  return presiones(r) + Object.entries(r.elementos).map(([id, e]) => {
    const { MuPos, MuNeg, Vu } = elementos[id];
    const comun = { ejeX: 'Posición desde el eje ' + (id.startsWith('losa') ? 'izquierdo' : 'inferior') + ' (m)',
      fin: id.startsWith('losa') ? r.cargas.Lc : r.cargas.Hc, dy: 2 };
    const momento = diagrama({ ...comun, ejeY: 'Momento (kN·m/m)', marcas: [[MuPos.x, e.MuPos], [MuNeg.x, -e.MuNeg]] });
    const corte = diagrama({ ...comun, ejeY: 'Cortante absoluto (kN/m)', marcas: [[Vu.x, e.Vu]] });
    return figura(nombres[id] + ' · Momento', momento,
      `Resistencia I, marco de diseño. Máximos por cara en kN·m/m. Círculo interior ${num(e.MuPos, 2)} en ${num(MuPos.x)} m (elemento ${MuPos.columna + 1}). Cuadrado exterior ${num(e.MuNeg, 2)} en ${num(MuNeg.x)} m (elemento ${MuNeg.columna + 1}), hacia abajo.`) +
      figura(nombres[id] + ' · Cortante', corte,
        `Resistencia I, marco de diseño. La sección crítica del elemento ${Vu.columna + 1} en ${num(Vu.x)} m exige ${num(e.Vu, 2)} kN/m frente a φVc = ${num(e.phiVc, 2)} kN/m.`);
  }).join('');
}

function disenoVial(tipo, entrada, resultado, otro) {
  const caso = { ok: true, entrada, resultado };
  const vistas = ['planta', 'perfil', '3d'].map(id => {
    // Sin tope de altura, un corte cuadrado ocupa la hoja entera y se parte entre dos páginas.
    const xml = vistaVial(tipo, caso, id, undefined, otro, true)?.replace('<svg ', '<svg style="max-height:110mm;width:100%" ');
    const ancho = tipo === 'estructura' && id === '3d' ? '108mm' : '100%';
    return `<figure style="width:${ancho};margin:10px auto">${xml}</figure>`;
  });
  const mapas = mapasVial(tipo, caso).map(m => figura(m.titulo, mapaIsovalores(m), m.nota, '145mm'));
  const graficas = { cajon: graficasCajon, estructura: graficasMarco, cuneta: capacidad }[tipo](entrada, resultado);
  return '<section><h3>Esquema de diseño</h3>' + vistas.join('') + '</section>' +
    '<section><h3>Gráficas de diseño</h3>' + mapas.join('') + graficas + '</section>';
}

module.exports = { disenoVial };
