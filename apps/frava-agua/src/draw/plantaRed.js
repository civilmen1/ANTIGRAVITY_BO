const { svgGrupo, girarZ, isometrica, GIRO_Z_GRADOS } = require('../../../frava-canal/src/draw/vista3d');
const { grupo: crearVista, render: renderVista } = require('./planosAgua');
const { georreferenciarDxfRed } = require('../calc/tablaPuntos');
const { componerLamina, elegirEscala, ESCALAS, laminaA3Html } = require('../../../frava-canal/src/draw/laminaA3');
const { dxfLaminaComun } = require('../../../frava-canal/src/draw/dxfLamina');
const { datosRevision, esc, num } = require('../../../frava-canal/src/draw/controlDocumento');
const fmt = (valor, decimales = 2) => num(valor, decimales);

const ANCHO = 266, ALTO = 196, CENTRO = [0, 44];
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
    // Dejar libre la franja de la escala bajo el título.
    const etiquetaY = Math.abs(x) < 45 ? Math.min(y + 5 * uy, 83) : y + 5 * uy;
    texto([x + 5 * ux, etiquetaY], n.reservorio ? `${n.id} · Reservorio` : `${n.id} · ${fmt(n.presion, 1)} m`, 2.3, ancla);
  }
  // En una malla con la alimentación por la izquierda queda espacio libre
  // sobre el ramal. Reservarlo para la flecha si no atraviesa ninguna tubería.
  const libre = trazos.every(t => t.puntos.every(([x]) => x > -46) || t.puntos.every(([, y]) => y < 22));
  const norte = libre ? [cx - 76, cy + 33] : [cx + 114, cy + 37];
  linea([[norte[0], norte[1] - (libre ? 23 : 9)], norte, [norte[0] - 2, norte[1] - 3], norte, [norte[0] + 2, norte[1] - 3]]);
  texto([norte[0], norte[1] + 3], 'N');
  const limite = 60 * factor;
  const potencia = 10 ** Math.floor(Math.log10(limite));
  const distancia = [5, 2, 1].map((m) => m * potencia).find((d) => d <= limite);
  const x = cx - distancia / (2 * factor), y = cy - 49, fin = x + distancia / factor, medio = (x + fin) / 2;
  const barra = (a, b) => [[a, y], [b, y], [b, y + 2], [a, y + 2], [a, y]];
  const color = '#243D4C';
  trazos.push({ puntos: barra(x, medio), capa: 'C-ANNO-TEXT', relleno: true, color });
  linea(barra(x, medio), color);
  linea(barra(medio, fin), color);
  texto([x, y - 4], '0');
  texto([fin, y - 4], `${fmt(distancia, Number.isInteger(distancia) ? 0 : 2)} m`);
  return { centro: CENTRO, ancho: ANCHO, alto: 110, factor, trazos, rotulos };
}

function render({ trazos, rotulos }, P) {
  return trazos.map(({ puntos, contorno, relleno, color }) =>
    `<polyline points="${puntos.map(([x, y]) => P(x, y).join(',')).join(' ')}" fill="${relleno ? color : 'none'}" stroke="${contorno ?? color}" stroke-width=".45"/>`).join('') +
    rotulos.map(({ p, valor, h = 3.1, ancla }) => {
      const [x, y] = P(...p);
      return `<text x="${x}" y="${y}" font-size="${h}" text-anchor="${ancla}">${esc(valor)}</text>`;
    }).join('');
}

function grupoPlantaRed(r) {
  const xs = r.nudos.map((n) => n.x), ys = r.nudos.map((n) => n.y);
  const x0 = Math.min(...xs), y0 = Math.min(...ys);
  const dx = Math.max(...xs) - x0, dy = Math.max(...ys) - y0;
  const minimo = Math.ceil(1000 * Math.max(dx / (ANCHO - 70), dy / 80, 1));
  const escala = minimo <= ESCALAS.at(-1) ? elegirEscala(minimo) : Math.ceil(minimo / 1000) * 1000;
  const grupo = planta(r, escala, [x0, y0, dx, dy]);
  grupo.rotulos.unshift({ p: [0, 94], valor: 'PLANTA DE RED', ancla: 'middle', alineacion: 1, capa: 'C-ANNO-TEXT' });
  grupo.rotulos.push({ p: [0, 88], valor: 'Escala 1:' + escala, ancla: 'middle', alineacion: 1, capa: 'C-ANNO-TEXT' });
  return { grupo, escala };
}

function datosPlantaRed(r, meta = {}) {
  const { grupo, escala } = grupoPlantaRed(r);
  const filas = [
    [`Red ${r.tipo}`, `${r.nudos.length} nudos · ${r.tramos.length} tramos`, true],
    ['Demanda total', fmt(r.Qdemanda, 3) + ' l/s'],
    ['Presión mínima requerida', fmt(r.presionMin) + ' m.c.a.'],
    ['Nudos', 'Presión dinámica', true],
    ...r.nudos.map((n) => [n.id, n.reservorio ? 'Reservorio' : `${fmt(n.presion)} m`]),
  ];
  const notas = ['Presiones dinámicas en m.c.a. y diámetros interiores en mm.',
    'Presión: verde cumple, ocre requiere revisar tolerancias y rojo incumple.',
    ...(escala > 2000 ? [`Escala 1:${escala} adoptada para incluir toda la red.`] : [])];
  const datos = componerLamina({
    titulo: TITULO.toUpperCase(), subtitulo: 'Planta hidráulica · NB 689', escala, grupos: [grupo, isometricaRed(r, grupo.factor), presionesRed(r, grupo.factor)],
    filas: filas.length > 14 ? [...filas.slice(0, 13), ['Cuadro completo', 'Ver memoria de cálculo']] : filas,
    notas, cajetin: { proyecto: meta.proyecto || 'Sistema de agua potable', contenido: TITULO,
      elaborado: meta.usuario, lamina: CODIGO, fecha: meta.fecha, ...datosRevision({ ...meta, hoja: 1, hojas: 1 }) },
  }, (v, P) => v === grupo ? render(v, P) : renderVista(v, P));
  // La tabla se imprime en papel para mantener una única ventana UTM.
  const { textos, lineas } = datos.complemento;
  const inicio = 43 + datos.filas.length * 6.2;
  const paso = 6.2;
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
  if (inicio + tramos.length * paso < 184) {
    textos.push({ p: [292, 190], valor: 'SENTIDO DEL FLUJO', alineacion: 0, h: 3.5 },
      { p: [292, 198], valor: 'Las flechas indican el sentido calculado del caudal.', alineacion: 0, h: 2.5 },
      { p: [292, 204], valor: 'Q negativo indica flujo opuesto al orden del tramo.', alineacion: 0, h: 2.5 });
    lineas.push([[290, 192], [406, 192]]);
  }
  return datos;
}

function vistaPlantaRed(r, impresa = false) {
  if (!r.nudos.length) return '';
  const { grupo: planta } = grupoPlantaRed(r);
  if (!impresa) return svgGrupo(planta, render);
  // La hoja A3 conserva sus alturas. En la memoria la planta ocupa 180 mm.
  const minimo = 1.8 * planta.ancho / 180;
  const rotulos = planta.rotulos.map(t => ({ ...t, h: Math.max(t.h ?? 3.1, minimo + .05) }));
  return svgGrupo({ ...planta, rotulos }, render);
}

function vista3dRed(r, opciones) {
  return svgGrupo(isometricaRed(r, 1, opciones), renderVista);
}

function isometricaRed(r, factor, { giro = GIRO_Z_GRADOS, elevacion } = {}) {
  const v = crearVista([-58, -57], factor, 'VISTA ISOMÉTRICA', 90);
  v.ancho = 148;
  const proyectar = (n, z) => {
    const p = girarZ([n.x, n.y, z], giro);
    if (elevacion == null) return isometrica(p);
    const a = elevacion * Math.PI / 180;
    return [(p[0] + p[1]) / Math.SQRT2, (p[1] - p[0]) * Math.sin(a) / Math.SQRT2 - z * Math.cos(a)];
  };
  const puntos = r.nudos.flatMap(n => [proyectar(n, n.cota), proyectar(n, n.piezo)]);
  const rango = j => {
    const valores = puntos.map(p => p[j]);
    const min = Math.min(...valores), max = Math.max(...valores);
    return [(max + min) / 2, max - min];
  };
  const [x, dx] = rango(0), [y, dy] = rango(1);
  const k = Math.min(132 / dx, 62 / dy);
  const ajustar = ([a, b]) => [(a - x) * k, (y - b) * k];
  const bases = new Map(r.nudos.map((n, i) => [n.id, ajustar(puntos[2 * i])]));
  for (const t of r.tramos) v.linea([bases.get(t.a), bases.get(t.b)], 'C-CANL-SECT');
  r.nudos.forEach((n, i) => {
    const [a, b] = bases.get(n.id);
    v.linea([[a, b], ajustar(puntos[2 * i + 1])], 'C-CANL-AGUA');
    v.linea([[a - 1, b], [a, b + 1], [a + 1, b], [a, b - 1], [a - 1, b]], 'C-CANL-AGUA');
    v.texto(a, b - 5, n.id);
  });
  v.texto(0, -42, 'Azul: altura piezométrica sobre cada nudo · Sin escala');
  return v;
}

function presionesRed(r, factor = 1) {
  const v = crearVista([76, -57], factor, 'PRESIONES', 90);
  v.ancho = 110;
  const nudos = r.nudos.filter(n => !n.reservorio);
  const max = Math.max(r.presionMin, ...nudos.map(n => n.presion));
  const min = Math.min(0, ...nudos.map(n => n.presion));
  const y = p => -29 + 52 * (p - min) / (max - min);
  const paso = 98 / nudos.length;
  v.texto(0, 33, 'Presión dinámica (m.c.a.) · Mín. ' + fmt(r.presionMin));
  nudos.forEach((n, i) => {
    const x = -49 + paso * (i + .5), a = paso * .26, h = y(n.presion);
    v.linea([[x - a, y(0)], [x + a, y(0)], [x + a, h], [x - a, h]], 'C-CANL-AGUA',
      undefined, n.presion < r.presionMin ? '#B42318' : '#087A55');
    v.texto(x, Math.max(h, y(0)) + 2, fmt(n.presion, 1));
    v.texto(x, -36, n.id);
  });
  v.linea([[-51, y(r.presionMin)], [51, y(r.presionMin)]], 'C-ANNO-DIMS', [2, 1]);
  return v;
}

const laminaRedHtml = (r, meta) => laminaA3Html(datosPlantaRed(r, meta)).html.replace('FRAVA Canal v', 'FRAVA Agua v');
function dxfRed(r, meta) {
  const datos = datosPlantaRed(r, meta);
  const { dxf } = dxfLaminaComun(datos);
  // El georreferenciador mueve todas las entidades y la primera ventana.
  // Trasladar también los centros de las vistas auxiliares por el mismo vector.
  const xs = r.nudos.map(n => n.x), ys = r.nudos.map(n => n.y);
  const dx = (Math.min(...xs) + Math.max(...xs) - ANCHO * datos.escala / 1000) / 2;
  const dy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const utm = georreferenciarDxfRed(dxf, r.nudos);
  return utm.replace('FRAVA Canal v', 'FRAVA Agua v').replace(/^  0\nVIEWPORT\n[\s\S]*?(?=^  0\n)/gm, registro =>
    Number(registro.match(/ 69\n(\d+)/)?.[1]) > 2
      ? registro.replace(/^( 12| 22)\n([^\n]+)/gm, (_, codigo, valor) =>
        codigo + '\n' + (Number(valor) + (Number(codigo) === 12 ? dx : dy))) : registro);
}

function vistaPresionesRed(r) {
  if (!r.nudos.some(n => !n.reservorio)) return '';
  const v = presionesRed(r);
  return svgGrupo(v, renderVista);
}

module.exports = { vista3dRed, vistaPlantaRed, vistaPresionesRed, laminaRedHtml, dxfRed, datosPlantaRed, CODIGO, TITULO };
