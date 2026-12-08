const { formatoBO: fmt } = require('./perfilAduccion');
const { esc, CSS_BASE, codigoDocumento, cabecera, tablaTrazabilidad, cuadroFirmas, pie } =
  require('../../../frava-canal/src/draw/controlDocumento');

function tabla(encabezados, filas) {
  return `<table><thead><tr>${encabezados.map((valor) => `<th>${esc(valor)}</th>`).join('')}</tr></thead>
    <tbody>${filas.map((fila) => `<tr>${fila.map((valor) => `<td>${esc(valor)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}

function memoriaRedHtml(r, meta = {}) {
  const titulo = 'Memoria · Red de distribución';
  const codigo = codigoDocumento('RD', { nudos: r.nudos, tramos: r.tramos }).replace(/^FC-/, 'FA-');
  const nudos = tabla(['Nudo', 'X (m)', 'Y (m)', 'Cota (m)', 'Demanda (l/s)', 'Piezométrica (m)', 'Presión (m.c.a.)', 'Estática (m.c.a.)'],
    r.nudos.map((n) => [n.reservorio ? `${n.id} (reservorio)` : n.id, ...[n.x, n.y, n.cota, n.demanda, n.piezo, n.presion, n.estatica].map((v) => fmt(v, 3))]));
  const tramos = tabla(['Tramo', 'Desde', 'Hasta', 'Longitud (m)', 'Ø (mm)', 'C', 'Q (l/s)', 'v (m/s)', 'Pérdida (m)', 'J (m/km)'],
    r.tramos.map((t) => [t.id, t.a, t.b, ...[t.L, t.D * 1000, t.C, t.Q, t.v, t.hf, t.J].map((v) => fmt(v, 3))]));
  const cierre = r.cierres.length ? tabla(['Malla', 'Σh (m)', 'Corrección (l/s)'],
    r.cierres.map(({ h, q }, i) => [i + 1, fmt(h, 5), fmt(q, 5)])) : '';
  const traza = [
    ['Población de diseño', fmt(r.Pf, 0), 'hab', r.citas.diametro],
    ['Caudal de diseño', r.Qdis == null ? 'Sin dato' : fmt(r.Qdis), 'l/s', r.citas.demanda],
    ['Demanda total', fmt(r.Qdemanda), 'l/s', r.citas.demanda],
    ['Reparto de demanda', r.reparto ? 'Longitud unitaria' : 'Demandas ingresadas', '', r.citas.demanda],
    ['Presión dinámica mínima', fmt(r.presionMin), 'm.c.a.', r.citas.presion],
    ['Presión estática de distribución', '50', 'm.c.a.', r.citas.presion],
    ['Presión estática máxima', '70', 'm.c.a.', r.citas.presion],
    ['Velocidad', '0,30–2,00', 'm/s', r.citas.velocidad],
    ['Diámetro mínimo por tramo', r.tramos.map((t) => `${t.id} · ${fmt(t.Dmin * 1000)}`).join(', '), 'mm', r.citas.diametro],
    ['Secundaria alimentada por un extremo', '≤ 300', 'm', r.citas.secundaria],
  ].map(([dato, valor, unidad, fuente]) => ({ dato, valor, unidad, fuente }));
  return `<!doctype html><html lang="es-BO"><head><meta charset="utf-8"><title>${titulo}</title>
    <style>${CSS_BASE} th,td{font-size:9px}</style></head><body>
    ${cabecera({ titulo, subtitulo: 'NB 689 y su Reglamento · diciembre 2004', codigo, meta })}
    <h2>Método</h2><p>Red ${r.tipo}. ${r.tipo === 'abierta' ? 'Acumulación desde los extremos y propagación de cargas desde el reservorio.'
      : 'Balance de caudales y corrección Hardy Cross q = −Σh/(1,85·Σ(h/Q)).'}</p>
    <p>Hazen–Williams con constante 0,2785 en SI. El signo del caudal y de la pérdida sigue el sentido Desde–Hasta.</p>
    <h2>Iteraciones y cierre</h2><p>${r.iteraciones} iteraciones · ${r.cierres.length} mallas.
    Tolerancias de 0,10 m y 0,10 l/s por malla. ${esc(r.citas.mallas)}.</p>${cierre}
    <h2>Nudos</h2>${nudos}<h2>Tramos</h2>${tramos}
    <h2>Verificaciones</h2><p>${r.ok ? 'Sin errores de verificación.' : 'Se encontraron incumplimientos.'}</p>
    ${tablaTrazabilidad(traza)}
    <h2>Observaciones</h2><ul>${[...r.errores, ...r.avisos, ...r.notas].map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
    ${cuadroFirmas(meta)}${pie(codigo, meta)}</body></html>`.replaceAll('FRAVA Canal v', 'FRAVA Agua v');
}

module.exports = { memoriaRedHtml };
