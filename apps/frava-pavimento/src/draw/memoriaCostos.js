const { esc } = require('../../../frava-canal/src/draw/controlDocumento');
const { tablaVial } = require('../../../frava-vial/src/draw/documentoVial');
const { documentoPavimento, dato } = require('./documentoPavimento');
const { tablaAlternativas, tablaFlujo, tablaSensibilidad, dinero, decisionCostos, filasCostos } = require('./tablaCostos');

function tabla([titulos, ...filas], clase) {
  return tablaVial(filas, titulos, clase);
}
function entradaCostos(d) {
  const { moneda, fecha, fuente } = d.precios;
  const generales = [['Período', d.periodo, 'años'], ['Tasa real', dato(d.tasa), '%'], ['Fuente de la tasa', d.fuenteTasa],
    ['Moneda', moneda], ['Fecha de los precios', fecha], ['Fuente de precios', fuente]];
  if (d.area != null) generales.push(['Área', dato(d.area), 'm²']);
  if (d.tasaMin != null) generales.push(['Tasa mínima', dato(d.tasaMin), '%']);
  if (d.tasaMax != null) generales.push(['Tasa máxima', dato(d.tasaMax), '%']);
  let html = '<h3>Datos generales</h3>' + tablaVial(generales.map(([k, v, u]) => [k, v, u, 'Ingresado']),
    ['Dato', 'Valor', 'Unidad', 'Origen']);
  for (const a of d.alternativas) {
    html += '<h3>' + esc(a.nombre) + ' · ' + (a.cumple ? 'Cumple' : 'No cumple') + '</h3>';
    if (a.partidas) html += tablaVial(a.partidas.map(p => [p.concepto, dato(p.espesor ?? '—'),
      dato(p.cantidad ?? '—'), p.unidad ?? 'm³', dinero(p.precio)]), ['Partida', 'Espesor (cm)', 'Cantidad', 'Unidad', 'Precio']);
    html += tablaVial(filasCostos([a]).slice(1).map(([, anio, concepto, costo, usuario, vida]) =>
      [anio, concepto, costo === '' ? (anio === 0 ? 'Por partidas' : '—') : dinero(costo), usuario === '' ? '—' : dinero(usuario), vida || '—']),
    ['Año', 'Concepto', 'Costo', 'Usuario', 'Vida (años)']);
  }
  return html;
}

function memoriaCostosHtml(d, r, meta) {
  const m = d.precios.moneda, a = r.alternativas[r.elegida], b = r.alternativas[r.orden[1]];
  const resumen = a ? [['Elegida', a.nombre], ['Valor presente', dinero(a.VP), m], ['Costo anual', dinero(a.CAUE), m + '/año'],
    ['Diferencia', b ? dinero(b.VP - a.VP) : 'Sin otra opción válida', b ? m : '']] :
    [['Elegida', 'Ninguna'], ['Período', d.periodo, 'años']];
  const detalle = '<p><b>' + esc(decisionCostos(d, r)) + '</b></p><h3>Resultados por alternativa · ' + esc(m) + '</h3>' +
    tabla(tablaAlternativas(r)) + r.alternativas.map(x => '<h3>Flujo · ' + esc(x.nombre) + '</h3>' + tabla(tablaFlujo(x, d.periodo)) +
      '<p>Valor presente con costos del usuario · ' + dinero(x.VPtotal) + ' ' + esc(m) + '</p>').join('') +
    '<h3>Sensibilidad del valor presente de la entidad · ' + esc(m) + '</h3>' + tabla(tablaSensibilidad(r), 'desempeno');
  return documentoPavimento('costos', d, r, meta, [
    'Para un mismo período de análisis, elegir la alternativa que cumpla el nivel de servicio exigido al menor costo total en valor presente.',
    'FHWA-SA-98-079 p. 4. Fₖ = 1/(1 + i)^k. VP = inversión + Σ costoₖ·Fₖ − residual·Fₙ.',
    'FHWA p. 13. Residual = costo de la última rehabilitación con vida declarada × vida restante / vida útil. Sin vida declarada vale cero.',
    'FHWA pp. 4–5. S = Σ Fₖ de 1 a n. CAUE = VP/S. Con tasa cero, S = n.',
    'El costo del usuario se descuenta aparte. Se verifican los cruces igualando los valores presentes en el intervalo de sensibilidad (p. 27).',
  ], [], 'El nivel de servicio se toma del diseño técnico o de la declaración del proyectista. Verificar en obra el espesor y la compactación de cada capa, presupuestar la conservación y vincular los pagos al servicio verificado.', detalle, {
    entradaHtml: entradaCostos(d), resumen, comparativa: a ? 'Menor costo entre las alternativas que cumplen' : 'Ninguna alternativa cumple',
    subtitulo: 'Pavimentos · Costo del ciclo de vida', metodo: 'FHWA-SA-98-079 · Life-Cycle Cost Analysis in Pavement Design (1998).',
    controles: r.alternativas.map(x => ['Servicio · ' + x.nombre, x.cumple ? 'Sí' : 'No', 'Sí', x.cumple ? 'Cumple' : 'No cumple']),
  });
}
module.exports = { memoriaCostosHtml };
