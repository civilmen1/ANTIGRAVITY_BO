const { desarrolloRed, verificaciones } = require('./desarrolloRed');
const { formatoBO: fmt } = require('./perfilAduccion');
const { esc, documentoAgua, control, codigoDocumento, tablaTrazabilidad, observaciones, tabla, seccionEntrada } =
  require('./documentoAgua');

function memoriaRedHtml(r, meta = {}, entrada) {
  const presiones = verificaciones(r.nudos.filter(n => !n.reservorio), n => [
    control(n.id + ' · Presión · ' + r.citas.presion, n.presion, r.presionMin, 'm.c.a.', n.presion >= r.presionMin, true),
    control(n.id + ' · Estática · ' + r.citas.presion, n.estatica, 70, 'm.c.a.', n.estatica <= 70)]);
  const velocidades = verificaciones(r.tramos, t => [
    control(t.id + ' · Velocidad máxima · ' + r.citas.velocidad, t.v, 2, 'm/s', t.v <= 2),
    control(t.id + ' · Velocidad mínima · ' + r.citas.velocidad, t.v, 0.30, 'm/s', t.v >= 0.30 ? 'Cumple' : 'Aviso', true),
  ]);
  const titulo = 'Memoria · Red de distribución';
  const codigo = codigoDocumento('RD', { nudos: r.nudos, tramos: r.tramos });
  const nudos = tabla(['Nudo', 'X (m)', 'Y (m)', 'Cota (m)', 'Demanda (l/s)', 'Piezométrica (m)', 'Presión (m.c.a.)', 'Estática (m.c.a.)', 'Verificación'],
    r.nudos.map((n) => [n.reservorio ? `${n.id} (reservorio)` : n.id, ...[n.x, n.y, n.cota, n.demanda, n.piezo, n.presion, n.estatica].map((v) => fmt(v, 3)),
      n.reservorio ? '—' : n.presion < r.presionMin || n.estatica > 70 ? 'No cumple'
        : n.estatica > 50 ? 'Observación' : 'Cumple']));
  const tramos = tabla(['Tramo', 'Desde', 'Hasta', 'Longitud (m)', 'Ø (mm)', 'C', 'Q (l/s)', 'v (m/s)', 'Pérdida (m)', 'J (m/km)', 'Verificación'],
    r.tramos.map((t) => [t.id, t.a, t.b, ...[t.L, t.D * 1000, t.C, t.Q, t.v, t.hf, t.J].map((v) => fmt(v, 3)),
      t.v > 2 ? 'No cumple' : t.v < 0.30 ? 'Observación' : 'Cumple']));
  const cierre = r.cierres.length ? tabla(['Malla', 'Σh (m)', 'Corrección (l/s)', 'Cumple (≤ 0,10 m y ≤ 0,10 L/s)'],
    r.cierres.map(({ h, q }, i) => [i + 1, fmt(h, 5), fmt(q, 5), Math.abs(h) <= 0.10 && Math.abs(q) <= 0.10 ? 'Sí' : 'No'])) : '';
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
  return documentoAgua({ diseno: ['red', r], titulo, subtitulo: 'NB 689 y su Reglamento · diciembre 2004', codigo, meta,
    avisos: [...r.errores, ...r.avisos],
    resumen: [['Demanda total', fmt(r.Qdemanda), 'L/s'], ['Nudos', r.nudos.length], ['Tramos', r.tramos.length]],
    controles: [...presiones.controles, ...velocidades.controles],
    notas: r.notas,
    secciones: `${seccionEntrada(entrada)}
    <h2>Método y ecuaciones</h2><p>Red ${r.tipo}. ${r.tipo === 'abierta' ? 'Acumulación desde los extremos y propagación de cargas desde el reservorio.'
      : 'Balance de caudales y corrección Hardy Cross q = −Σh/(1,85·Σ(h/Q)).'}</p>
    <p>Hazen–Williams con constante 0,2785 en SI. El signo del caudal y de la pérdida sigue el sentido Desde–Hasta.</p>
    ${desarrolloRed(r, velocidades.incumplen, presiones.incumplen)}
    <h2>Resultados</h2><h3>Iteraciones y cierre</h3><p>${r.iteraciones} iteraciones · ${r.cierres.length} ${r.cierres.length === 1 ? 'malla' : 'mallas'}.
    Tolerancias de 0,10 m y 0,10 l/s por malla. ${esc(r.citas.mallas)}.</p>${cierre}
    <h2>Nudos</h2>${nudos}<h2>Tramos</h2>${tramos}`,
    detalle: `<p>${r.ok ? 'Sin errores de verificación.' : 'Se encontraron incumplimientos.'}</p>`, adicionales: tablaTrazabilidad(traza),
  });
}

module.exports = { memoriaRedHtml };
