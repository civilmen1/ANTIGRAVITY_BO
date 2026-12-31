const { esc, num, metodoHtml, desarrolloHtml } = require('../draw/controlDocumento');
const { costos } = require('./desarrolloCostos');
const { graficasCostos } = require('./graficasCostos');
const { tablaAlternativas, tablaFlujo, tablaSensibilidad, dinero, decisionCostos, filasCostos } = require('./tablaCostos');

function dato(x) {
  return typeof x === 'number' && !Number.isInteger(x) ? num(x, 'dato') : x;
}

function entradaCostos(d, { tablaVial, espesores, descripcion }) {
  const { moneda, fecha, fuente } = d.precios;
  const generales = [['Período', d.periodo, 'años'], ['Tasa real', dato(d.tasa), '%'], ['Fuente de la tasa', d.fuenteTasa],
    ['Moneda', moneda], ['Fecha de los precios', fecha], ['Fuente de precios', fuente]];
  if (espesores && d.area != null) generales.push(['Área', dato(d.area), 'm²']);
  if (d.tasaMin != null) generales.push(['Tasa mínima', dato(d.tasaMin), '%']);
  if (d.tasaMax != null) generales.push(['Tasa máxima', dato(d.tasaMax), '%']);
  let html = '<h3>Datos generales</h3>' + tablaVial(generales.map(([k, v, u]) => [k, v, u, 'Ingresado']),
    ['Dato', 'Valor', 'Unidad', 'Origen']);
  for (const a of d.alternativas) {
    html += '<h3>' + esc(a.nombre) + ' · ' + (a.cumple ? 'Cumple' : 'No cumple') + '</h3>';
    if (a.origen && descripcion) html += '<p>' + esc(descripcion(a.origen)) + '</p>';
    if (a.partidas) html += tablaVial(a.partidas.map(p => [p.nota ? p.concepto + ' · ' + p.nota : p.concepto, ...(espesores ? [dato(p.espesor ?? '—')] : []),
      p.clave && !espesores ? num(p.cantidad) : dato(p.cantidad ?? '—'), p.unidad ?? 'm³', dinero(p.precio)]), ['Partida', ...(espesores ? ['Espesor (cm)'] : []), 'Cantidad', 'Unidad', 'Precio']);
    html += tablaVial(filasCostos([a]).slice(1).map(([, anio, concepto, costo, usuario, vida]) =>
      [anio, concepto, costo === '' ? (anio === 0 ? 'Por partidas' : '—') : dinero(costo), usuario === '' ? '—' : dinero(usuario), vida || '—']),
    ['Año', 'Concepto', 'Costo', 'Usuario', 'Vida (años)']);
  }
  return html;
}

function memoriaCostosHtml(d, r, meta, config) {
  const tabla = ([titulos, ...filas], clase) => config.tablaVial(filas, titulos, clase);
  const m = d.precios.moneda, a = r.alternativas[r.elegida], b = r.alternativas[r.orden[1]];
  const resumen = a ? [['Elegida', a.nombre], ['Valor presente', dinero(a.VP), m], ['Costo anual', dinero(a.CAUE), m + '/año'],
    ['Diferencia', b ? dinero(b.VP - a.VP) : 'Sin otra opción válida', b ? m : '']] :
    [['Elegida', 'Ninguna'], ['Período', d.periodo, 'años']];
  const detalle = '<p><b>' + esc(decisionCostos(d, r)) + '</b></p><h3>Resultados por alternativa · ' + esc(m) + '</h3>' +
    tabla(tablaAlternativas(r)) + r.alternativas.map(x => '<h3>Flujo · ' + esc(x.nombre) + '</h3>' + tabla(tablaFlujo(x, d.periodo)) +
      '<p>Valor presente con costos del usuario · ' + dinero(x.VPtotal) + ' ' + esc(m) + '</p>').join('') +
    '<h3>Sensibilidad del valor presente de la entidad · ' + esc(m) + '</h3>' + tabla(tablaSensibilidad(r), 'desempeno');
  const ecuaciones = [
    'Para un mismo período de análisis, elegir la alternativa que cumpla el nivel de servicio exigido al menor costo total en valor presente.',
    'FHWA-SA-98-079 p. 4. Fₖ = 1/(1 + i)^k. VP = inversión + Σ costoₖ·Fₖ − residual·Fₙ.',
    'FHWA p. 13. Residual = costo de la última rehabilitación con vida declarada × vida restante / vida útil. Sin vida declarada vale cero.',
    'FHWA pp. 4–5. S = Σ Fₖ de 1 a n. CAUE = VP/S. Con tasa cero, S = n.',
    'El costo del usuario se descuenta aparte. Se verifican los cruces igualando los valores presentes en el intervalo de sensibilidad (p. 27).',
  ];
  const pasos = [];
  costos(pasos, d, r);
  const figuras = graficasCostos(d, r).map(({ titulo, xml, nota }) =>
    `<figure class="diseno"><h3>${esc(titulo)}</h3>${xml}<figcaption>${esc(nota || '')}</figcaption></figure>`).join('');
  return config.documento(meta, {
    tipo: 'costos', entrada: d, titulo: 'Comparación económica', subtitulo: config.subtitulo,
    resumen, comparativa: a ? 'Menor costo entre las alternativas que cumplen' : 'Ninguna alternativa cumple',
    avisos: r.avisos, notas: r.notas,
    controles: r.alternativas.map(x => ['Servicio · ' + x.nombre, x.cumple ? 'Sí' : 'No', 'Sí', x.cumple ? 'Cumple' : 'No cumple']),
    css: `svg.grafico{display:block;width:366px;max-width:100%;margin:auto}
      .diseno svg{display:block;width:100%;height:auto;max-height:110mm;margin:auto}
      .diseno figcaption{break-after:auto}
      @media print{.diseno svg text[font-size="2.3"]{font-size:2.8px}}`,
    secciones: `<h2>Datos de entrada</h2>${entradaCostos(d, config)}
      <h2>Método y ecuaciones</h2><p>FHWA-SA-98-079 · Life-Cycle Cost Analysis in Pavement Design (1998).</p>${metodoHtml(ecuaciones)}${desarrolloHtml(pasos, d)}
      <h2>Comparación económica</h2>${detalle}`,
    detalle: '<p>' + esc(config.recomendacion) + '</p><h3>Gráficas de diseño</h3>' + figuras,
  });
}
module.exports = { memoriaCostosHtml, dato };
