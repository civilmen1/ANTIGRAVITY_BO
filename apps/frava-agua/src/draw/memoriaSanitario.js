const { ROTULO } = require('../calc/sanitario');
const { formatoBO: fmt } = require('./perfilAduccion');
const { esc, CSS_BASE, codigoDocumento, cabecera, tablaTrazabilidad, cuadroFirmas, pie } =
  require('../../../frava-canal/src/draw/controlDocumento');

const TITULO = 'Memoria · Alcantarillado sanitario';

function tabla(encabezados, filas) {
  return `<table><thead><tr>${encabezados.map((v) => `<th>${esc(v)}</th>`).join('')}</tr></thead>
    <tbody>${filas.map((fila) => `<tr>${fila.map((v) => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}

function memoriaSanitarioHtml(r, meta = {}) {
  const c = r.caudales ?? {};
  const codigo = codigoDocumento('AS', r.tramos).replace(/^FC-/, 'FA-');
  const caudales = tabla(['Magnitud', 'Fórmula', 'Resultado (l/s)'], [
    ['QMD', 'C·P·Dot / 86 400', fmt(c.QMD, 4)], ['QMH', 'M·QMD', fmt(c.QMH, 4)],
    ['Qinf', 'qinf·L', fmt(c.Qinf, 4)], ['QCE', 'CE·QMH', fmt(c.QCE, 4)],
    ['ΣQDC', 'Suma de descargas concentradas', fmt(c.QDC, 4)],
    ['QDT', 'QMH + Qinf + QCE + ΣQDC', fmt(c.QDT, 4)],
  ]);
  const tramos = tabla(['Tramo', 'Desde', 'Hasta', 'L (m)', 'Ø (mm)', 'S (‰)', 'Q (l/s)', 'y/D', 'v (m/s)', 'Vc (m/s)',
    'τ (Pa)', 'Fondo inicial (m)', 'Fondo final (m)', 'Rec. mín. (m)', 'Verificación'], r.tramos.map((t) =>
    [t.id, t.a, t.b, fmt(t.L), fmt(t.D * 1000, 0), fmt(t.S * 1000, 3), fmt(t.Q), fmt(t.yD, 3),
      fmt(t.v), fmt(t.Vc), fmt(t.tau, 3), fmt(t.fondoA, 3), fmt(t.fondoB, 3), fmt(t.rec), t.tablaInicial ? 'Pendiente tabulada' : 'Cumple']));
  const camaras = tabla(['Cámara', 'Terreno (m)', 'Fondo (m)', 'Prof. (m)', 'Caídas por tramo (m)'],
    r.camaras.map((n) => [n.id, fmt(n.terreno), fmt(n.fondo, 3), fmt(n.profundidad, 3),
      n.caidas.filter((c) => c.caida).map((c) => `${c.tramo} · ${fmt(c.caida, 3)} · ${c.tipoCaida}`).join(', ') || '—']));
  const traza = [
    ['Población', fmt(c.P, 0), 'hab', r.citas.caudales],
    ['Dotación futura', fmt(c.Dot, 3), 'l/hab·d', r.citas.caudales],
    ['Retorno C', fmt(c.C * 100), '%', r.citas.caudales],
    ['Factor de punta M', fmt(c.M, 4), '', `${c.metodo ?? ''} · ${r.citas.caudales}`],
    ['Longitud de la red', fmt(c.L), 'm', r.citas.caudales],
    ['Infiltración unitaria', fmt(c.qinf, 5), 'l/(s·m)', r.citas.caudales],
    ['Conexiones erradas', fmt(c.CE * 100), '%', r.citas.caudales],
    ['Caudal unitario total', fmt(c.q, 6), 'l/(s·m)', r.citas.reparto],
    ['Caudal unitario repartido', fmt(c.qDistribuido, 6), 'l/(s·m)', r.citas.reparto],
    ['Colectores', 'Manning n = 0,013', '', r.citas.hidraulica],
    ['Recubrimientos', '0,75 / 1,00', 'm', r.citas.cotas],
    ['Caídas', '0,40 / 0,75', 'm', r.citas.caidas],
    ['Separación de cámaras', '70 / 150', 'm', r.citas.distancia],
  ].map(([dato, valor, unidad, fuente]) => ({ dato, valor, unidad, fuente }));
  return `<!doctype html><html lang="es-BO"><head><meta charset="utf-8"><title>${TITULO}</title>
    <style>${CSS_BASE} th,td{font-size:9px}</style></head><body>
    ${cabecera({ titulo: TITULO, subtitulo: ROTULO, codigo, meta })}
    <h2>Caudales</h2>${caudales}<h2>Tramos</h2>${tramos}<h2>Cámaras</h2>${camaras}
    <h2>Verificaciones</h2><p>y/D ≤ 0,75 y ≤ 0,50 cuando v &gt; Vc. Velocidad máxima de 5 m/s.
    Tensión tractiva de 1 Pa y de 0,60 Pa en tramos iniciales, con pendiente de tabla para Qp/Qll &lt; 0,10.</p>
    <p>${r.ok ? 'Diseño calculado. Ver observaciones.' : 'El cálculo tiene errores.'}</p>
    <h2>Observaciones</h2><ul>${[...r.errores, ...r.avisos].map((v) => `<li>${esc(v)}</li>`).join('')}</ul>
    <h2>Trazabilidad</h2>${tablaTrazabilidad(traza)}
    ${cuadroFirmas(meta)}${pie(codigo, meta)}</body></html>`.replaceAll('FRAVA Canal v', 'FRAVA Agua v');
}

module.exports = { TITULO, memoriaSanitarioHtml };
