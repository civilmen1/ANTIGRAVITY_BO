const { num: numeroVisible } = require('../draw/numero');
function csvFilas(filas) {
  const celda = v => {
    // Un número negativo no es una fórmula: debe abrirse como número.
    const texto = /^[\s]*[=+@-]/.test(v) && !/^-\d+(\.\d+)?$/.test(v) ? "'" + v : String(v);
    return /[",\r\n]/.test(texto) ? '"' + texto.replace(/"/g, '""') + '"' : texto;
  };
  return filas.map(f => f.map(celda).join(',')).join('\r\n') + '\r\n';
}

const columnas = ['Alternativa', 'Año', 'Concepto', 'Costo', 'Usuario', 'Vida_años'];
const dinero = n => numeroVisible(n);

function filasCostos(alternativas, baseCostos) {
  return [columnas, ...alternativas.flatMap(a => [
    [a.nombre, 0, baseCostos && a.origen ? 'Inversión ' + baseCostos : 'Inversión', a.inversion ?? '', a.usuarioInicial ?? '', ''],
    [a.nombre, 'anual', 'Mantenimiento', a.mantenimiento ?? '', '', ''],
    ...(a.intervenciones ?? []).map(x => [a.nombre, x.anio, x.concepto, x.costo, x.usuario ?? '', x.vida ?? '']),
  ])];
}

function importarCostos(filas, periodo, actuales, numero) {
  const grupos = new Map(), errores = [];
  filas.forEach((fila, i) => {
    const c = columnas.map((_, j) => String(fila[j] ?? '').trim());
    if (!c.some(Boolean)) return;
    const error = m => errores.push('Fila ' + (i + 1) + ' · ' + m);
    const [nombre, anio, concepto, costo, usuario, vida] = c;
    if (!i && nombre === columnas[0] && anio === columnas[1]) {
      if (columnas.some((v, j) => v !== c[j])) error('Usa el encabezado de la plantilla.');
      return;
    }
    if (!nombre || !concepto || fila.slice(6).some(v => String(v).trim())) return error('Revisa las seis columnas, alternativa y concepto.');
    const anual = anio.toLowerCase() === 'anual', k = numero(anio);
    if (!anual && (!Number.isInteger(k) || k < 0 || k >= periodo)) return error('Año fuera del período.');
    const a = grupos.get(nombre) ?? { nombre, cumple: actuales.find(x => x.nombre === nombre)?.cumple, intervenciones: [] };
    grupos.set(nombre, a);
    if (anual && !costo && !usuario && !vida) return;
    const valido = v => Number.isFinite(numero(v)) && numero(v) >= 0;
    if (!valido(costo)) error('Falta el costo o es inválido.');
    if (usuario && (!valido(usuario) || anual)) error('Costo del usuario inválido.');
    if (vida && (!valido(vida) || !numero(vida) || anual || !k)) error('Vida inválida.');
    if (anual || !k) {
      const campo = anual ? 'mantenimiento' : 'inversion';
      if (campo in a) error('Año duplicado para ' + nombre + '.');
      a[campo] = numero(costo);
      if (usuario) a.usuarioInicial = numero(usuario);
    } else a.intervenciones.push({ concepto, anio: k, costo: numero(costo),
      ...(usuario && { usuario: numero(usuario) }), ...(vida && { vida: numero(vida) }) });
  });
  if (grupos.size < 2 || grupos.size > 6) errores.push('Se necesitan de dos a seis alternativas.');
  for (const a of grupos.values()) if (!('inversion' in a)) errores.push(a.nombre + ' · falta la fila del año 0.');
  if (errores.length) throw new Error(errores.join('\n'));
  return [...grupos.values()];
}

function tablaAlternativas(r) {
  return [['Alternativa', 'Cumple', 'Inversión', 'Valor presente', 'Costo anual', 'Costo del usuario'],
    ...r.alternativas.map(a => [a.nombre, a.cumple ? 'Sí' : 'No', ...[a.inversion, a.VP, a.CAUE, a.VPusuario].map(dinero)])];
}
function tablaFlujo(a, n) {
  return [['Año', 'Concepto', 'Entidad', 'Usuario', 'Factor', 'Valor presente'],
    ...a.flujo.map(x => [x.anio === 'anual' ? '1 a ' + n : x.anio, x.concepto, dinero(x.costo), dinero(x.usuario),
      numeroVisible(x.factor), dinero(x.costo * x.factor)]),
    ['Total', '', '', '', '', dinero(a.VP)]];
}
function tablaSensibilidad(r) {
  return [['Tasa (%)', ...r.alternativas.map(a => a.nombre), 'Elegida'],
    ...r.sensibilidad.map(x => [numeroVisible(x.tasa), ...x.VP.map(dinero), r.alternativas[x.elegida]?.nombre ?? 'Ninguna'])];
}
function csvCostos(d, r, baseCostos) {
  return csvFilas([['Moneda', d.precios.moneda, d.precios.fecha, d.precios.fuente], ['Tasa (%)', d.tasa, d.fuenteTasa],
    ...(baseCostos && d.alternativas.some(a => a.origen) ? [['Base de comparación', baseCostos]] : []),
    ...tablaAlternativas(r), ...r.alternativas.flatMap(a => [[], [a.nombre], ...tablaFlujo(a, d.periodo)]), [], ...tablaSensibilidad(r)]);
}
function decisionCostos(d, r) {
  const a = r.alternativas[r.elegida], b = r.alternativas[r.orden[1]];
  if (!a) return 'Ninguna alternativa cumple el nivel de servicio exigido. No se elige ninguna.';
  const m = d.precios.moneda;
  return 'Se elige «' + a.nombre + '» con un valor presente de ' + dinero(a.VP) + ' ' + m +
    (b ? ' y una diferencia de ' + dinero(b.VP - a.VP) + ' ' + m + ' frente a «' + b.nombre + '».' : '. Es la única que cumple.') +
    ' ' + r.decision.join(' ');
}
module.exports = { csvFilas, filasCostos, importarCostos, tablaAlternativas, tablaFlujo, tablaSensibilidad, csvCostos, decisionCostos, dinero };
