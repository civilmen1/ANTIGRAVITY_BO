const { componerLamina, elegirEscala, ESCALAS, laminaA3Html } = require('../../../frava-canal/src/draw/laminaA3');
const { dxfLaminaComun } = require('../../../frava-canal/src/draw/dxfLamina');
const { datosRevision, esc, num } = require('../../../frava-canal/src/draw/controlDocumento');
const fmt = (valor, decimales = 2) => num(valor, decimales);

const ANCHO = 266, ALTO = 196, CENTRO = [0, 0];
const CODIGO = 'RD-01';
const TITULO = 'Red de distribución';

function planta(r, escala, caja) {
  const [x0, y0, dx, dy] = caja;
  const factor = escala / 1000;
  const [cx, cy] = CENTRO;
  const trazos = [], rotulos = [];
  const linea = (puntos, contorno = '#0B6AA8') => trazos.push({ puntos, contorno, capa: 'C-CANL-AGUA' });
  const texto = (p, valor, h = 2.3, ancla = 'middle') =>
    rotulos.push({ p, valor, h, ancla, capa: 'C-ANNO-TEXT', alineacion: { start: 0, middle: 1, end: 2 }[ancla] });
  const angulos = new Map(r.nudos.map((n) => [n.id, []]));
  const puntos = new Map(r.nudos.map((n) => [n.id, [cx + (n.x - x0 - dx / 2) / factor, cy + (n.y - y0 - dy / 2) / factor]]));
  for (const t of r.tramos) {
    const a = puntos.get(t.a), b = puntos.get(t.b);
    linea([a, b]);
    const x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2;
    const largo = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (largo > 0) {
      const ux = (b[0] - a[0]) / largo, uy = (b[1] - a[1]) / largo;
      const s = Math.sign(t.Q);
      if (s) linea([[x - 2 * s * ux - uy, y - 2 * s * uy + ux], [x, y], [x - 2 * s * ux + uy, y - 2 * s * uy - ux]]);
      const angulo = Math.atan2(uy, ux);
      angulos.get(t.a).push(angulo);
      angulos.get(t.b).push(Math.atan2(-uy, -ux));
      const ancla = Math.abs(uy) > Math.abs(ux) ? (uy > 0 ? 'end' : 'start') : 'middle';
      texto([x - 5 * uy, y + 5 * ux], `Ø ${fmt(t.D * 1000)} mm`, 2.3, ancla);
    }
  }
  for (const n of r.nudos) {
    const [x, y] = puntos.get(n.id);
    const color = n.reservorio ? '#0B6AA8' : n.presion < r.presionMin || n.estatica > 70 ? '#B42318'
      : n.estatica > 50 ? '#9A6700' : '#087A55';
    linea([[x - 1.3, y], [x, y + 1.3], [x + 1.3, y], [x, y - 1.3], [x - 1.3, y]], color);
    const incidentes = angulos.get(n.id).sort((a, b) => a - b);
    let apertura = 0, bisectriz = -Math.PI / 2;
    for (let i = 0; i < incidentes.length; i++) {
      const fin = incidentes[i + 1] ?? incidentes[0] + 2 * Math.PI;
      const sector = fin - incidentes[i];
      if (sector <= apertura) continue;
      apertura = sector;
      bisectriz = incidentes[i] + sector / 2;
    }
    const ux = Math.cos(bisectriz), uy = Math.sin(bisectriz);
    const ancla = Math.abs(ux) < 1e-9 ? 'middle' : ux > 0 ? 'start' : 'end';
    texto([x + 5 * ux, y + 5 * uy], n.reservorio ? `${n.id} · Reservorio` : `${n.id} · ${fmt(n.presion, 1)} m`, 2.3, ancla);
  }
  // En una malla con la alimentación por la izquierda queda espacio libre
  // sobre el ramal. Reservarlo para la flecha si no atraviesa ninguna tubería.
  const libre = trazos.every(t => t.puntos.every(([x]) => x > -46) || t.puntos.every(([, y]) => y < 22));
  const norte = libre ? [cx - 76, cy + 55] : [cx + 114, cy + 78];
  linea([[norte[0], norte[1] - (libre ? 23 : 9)], norte, [norte[0] - 2, norte[1] - 3], norte, [norte[0] + 2, norte[1] - 3]]);
  texto([norte[0], norte[1] + 3], 'N');
  const limite = 60 * factor;
  const potencia = 10 ** Math.floor(Math.log10(limite));
  const distancia = [5, 2, 1].map((m) => m * potencia).find((d) => d <= limite);
  const x = cx - distancia / (2 * factor), y = cy - Math.max(68, dy / (2 * factor) + 12), fin = x + distancia / factor, medio = (x + fin) / 2;
  const barra = (a, b) => [[a, y], [b, y], [b, y + 2], [a, y + 2], [a, y]];
  const color = '#243D4C';
  trazos.push({ puntos: barra(x, medio), capa: 'C-ANNO-TEXT', relleno: true, color });
  linea(barra(x, medio), color);
  linea(barra(medio, fin), color);
  texto([x, y - 4], '0');
  texto([fin, y - 4], `${fmt(distancia, Number.isInteger(distancia) ? 0 : 2)} m`);
  return { centro: CENTRO, ancho: ANCHO, alto: ALTO, factor, trazos, rotulos };
}

function render({ trazos, rotulos }, P) {
  return trazos.map(({ puntos, contorno, relleno, color }) =>
    `<polyline points="${puntos.map(([x, y]) => P(x, y).join(',')).join(' ')}" fill="${relleno ? color : 'none'}" stroke="${contorno ?? color}" stroke-width=".45"/>`).join('') +
    rotulos.map(({ p, valor, h, ancla }) => {
      const [x, y] = P(...p);
      return `<text x="${x}" y="${y}" font-size="${h}" text-anchor="${ancla}">${esc(valor)}</text>`;
    }).join('');
}

function datosPlantaRed(r, meta = {}) {
  const xs = r.nudos.map((n) => n.x), ys = r.nudos.map((n) => n.y);
  const x0 = Math.min(...xs), y0 = Math.min(...ys);
  const dx = Math.max(...xs) - x0, dy = Math.max(...ys) - y0;
  const minimo = Math.ceil(1000 * Math.max(dx / (ANCHO - 70), dy / 142, 1));
  const escala = minimo <= ESCALAS.at(-1) ? elegirEscala(minimo) : Math.ceil(minimo / 1000) * 1000;
  const grupo = planta(r, escala, [x0, y0, dx, dy]);
  const filas = [
    [`Red ${r.tipo}`, `${r.nudos.length} nudos · ${r.tramos.length} tramos`, true],
    ['Demanda total', fmt(r.Qdemanda, 3) + ' l/s'],
    ['Presión mínima requerida', fmt(r.presionMin) + ' m.c.a.'],
    ['Nudos', 'Presión dinámica', true],
    ...r.nudos.map((n) => [n.id, n.reservorio ? 'Reservorio' : `${fmt(n.presion)} m`]),
  ];
  grupo.sinTitulo = 'PLANTA DE RED';
  grupo.rotulos.push({ p: [0, 90], valor: 'Escala 1:' + escala, ancla: 'middle', alineacion: 1, capa: 'C-ANNO-TEXT' });
  const notas = ['Presiones dinámicas en m.c.a. y diámetros interiores en mm.',
    'Presión: verde cumple, ocre requiere revisar tolerancias y rojo incumple.',
    ...(escala > 2000 ? [`Escala 1:${escala} adoptada para incluir toda la red.`] : [])];
  const datos = componerLamina({
    titulo: TITULO.toUpperCase(), subtitulo: 'Planta hidráulica · NB 689', escala, grupos: [grupo],
    filas: filas.length > 14 ? [...filas.slice(0, 13), ['Cuadro completo', 'Ver memoria de cálculo']] : filas,
    notas, cajetin: { proyecto: meta.proyecto || 'Sistema de agua potable', contenido: TITULO,
      elaborado: meta.usuario, lamina: CODIGO, fecha: meta.fecha, ...datosRevision({ ...meta, hoja: 1, hojas: 1 }) },
  }, render);
  // La tabla se imprime en papel para mantener una única ventana UTM.
  const { textos, lineas } = datos.complemento;
  const inicio = 43 + datos.filas.length * 6.2;
  const paso = Math.min(12, Math.max(6, (228 - inicio) / (r.tramos.length + 1)));
  const capacidad = Math.floor((232 - inicio) / paso);
  const cabecera = ['Tramo', 'Ø (mm)', 'L (m)', 'Q (l/s)', 'v (m/s)'];
  const tramos = r.tramos.slice(0, capacidad - 1).map(t =>
    [t.id, fmt(t.D * 1000), fmt(t.L), fmt(t.Q, 3), fmt(t.v)]);
  if (tramos.length < r.tramos.length) tramos[tramos.length - 1] = ['Más tramos en la memoria de cálculo'];
  [cabecera, ...tramos].forEach((fila, i) => {
    const y = inicio + i * paso;
    fila.forEach((valor, j) => textos.push({ p: [[292, 337, 359, 382, 404][j], y],
      valor, alineacion: j ? 2 : 0, h: 2.5 }));
    lineas.push([[290, y + 2], [406, y + 2]]);
  });
  if (inicio + tramos.length * paso < 199) {
    textos.push({ p: [292, 211], valor: 'SENTIDO DEL FLUJO', alineacion: 0, h: 3.5 },
      { p: [292, 219], valor: 'Las flechas indican el sentido calculado del caudal.', alineacion: 0, h: 2.5 },
      { p: [292, 225], valor: 'Q negativo indica flujo opuesto al orden del tramo.', alineacion: 0, h: 2.5 });
    lineas.push([[290, 213], [406, 213]]);
  }
  return datos;
}

function vistaPlantaRed(r) {
  if (!r.nudos.length) return '';
  const { figura } = datosPlantaRed(r);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ANCHO} ${ALTO}">${figura((x, y) =>
    [x + ANCHO / 2, CENTRO[1] + ALTO / 2 - y])}</svg>`;
}

const laminaRedHtml = (r, meta) => laminaA3Html(datosPlantaRed(r, meta)).html.replace('FRAVA Canal v', 'FRAVA Agua v');
const dxfRed = (r, meta) => dxfLaminaComun(datosPlantaRed(r, meta)).dxf.replace('FRAVA Canal v', 'FRAVA Agua v');
function vistaPresionesRed(r) {
  const nudos = r.nudos.filter((n) => !n.reservorio);
  if (!nudos.length) return '';
  const maximo = Math.max(r.presionMin, ...nudos.map((n) => Math.abs(n.presion)));
  const paso = Math.min(18, 260 / nudos.length);
  const ancho = Math.max(180, nudos.length * paso + 34);
  const y = (p) => 84 - 58 * p / maximo;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ancho} 153">
    <text x="8" y="10" font-size="8">Presión dinámica (m.c.a.)</text>
    <path d="M28 ${y(r.presionMin)} H${ancho - 4}" stroke="#50626D" stroke-dasharray="2 2"/>
    <text x="4" y="${y(r.presionMin) - 2}" font-size="6">mín. ${r.presionMin}</text>
    ${nudos.map((n, i) => {
      const x = 33 + i * paso, altura = y(n.presion);
      return `<rect x="${x}" y="${Math.min(84, altura)}" width="${paso * 0.52}" height="${Math.abs(84 - altura)}"
        fill="${n.presion < r.presionMin ? '#B42318' : '#087A55'}"/>
        <text x="${x}" y="${Math.min(82, altura - 2)}" font-size="5">${fmt(n.presion, 1)}</text>
        <text x="${x}" y="150" font-size="5" transform="rotate(-90 ${x} 150)">${esc(n.id)}</text>`;
    }).join('')}</svg>`;
}

module.exports = { vistaPlantaRed, vistaPresionesRed, laminaRedHtml, dxfRed, datosPlantaRed, CODIGO, TITULO };
