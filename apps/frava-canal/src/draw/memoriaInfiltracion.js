const { desarrolloInfiltracion } = require('./desarrolloInfiltracion');
const { comparar, DECISIONES_INFILTRACION, METODOS_INFILTRACION } = require('../calc/infiltracion');
const { control, esc, num, fila, codigoDocumento, tablaTrazabilidad } = require('./controlDocumento');

const unidadP = 'm³/s por km';
const formato = (valor, unidad) => {
  if (unidad === '%') return num(valor, 2);
  if (valor && (unidad === unidadP || unidad === 'km⁻¹')) return num(valor, Math.max(0, 2 - Math.floor(Math.log10(Math.abs(valor)))));
  if (valor && Math.abs(valor) < 0.0001) return num(valor * 1e6, 3) + ' × 10⁻⁶';
  return num(valor, unidad === 'm' ? 3 : 4);
};
// Las pantallas y la vista 3D también consumen estas filas.
const formatoPantalla = valor => valor != null && valor !== 0 && Math.abs(valor) < 0.001
  ? valor.toExponential(5) : num(valor, 'significativos');
const conUnidades = (filas, mostrar = formato) => filas.map(([dato, valor, unidad]) => [dato, mostrar(valor, unidad), unidad]);
const recomendacion = (revestir) => revestir ? 'Se recomienda revestir' : 'No se recomienda revestir';
const tabla = (filas) => `<table>${filas.map((datos) => fila(...datos)).join('')}</table>`;
const lista = (items) => `<ul>${items.map((texto) => `<li>${esc(texto)}</li>`).join('')}</ul>`;

function resultadosInfiltracion(r, mostrar = formatoPantalla) {
  return [
    ...conUnidades([
      ['Pérdida por infiltración P', r.P, unidadP], ['Caudal final Qf', r.Qf, 'm³/s'],
      ['Pérdida total', r.perdidaTotal, 'm³/s'], ['Eficiencia', 100 * r.eficiencia, '%'],
      ['Tasa de infiltración', r.tasa, 'm/día'],
    ], mostrar),
    ['Criterio de Davis', recomendacion(r.revestir)],
  ];
}

function resultadosRevestimiento(r, mostrar = formatoPantalla) {
  const metodos = [['Uginchus (ec. 2.10)', r.uginchus], ['Factor de Uginchus', r.factor], ['Hinds', r.hinds]];
  return conUnidades([
    ...metodos.flatMap(([nombre, { P, tasa }]) => [[nombre, P, unidadP], [`Tasa · ${nombre}`, tasa, 'm/día']]),
    ['Caudal final revestido (ec. 2.10)', r.Qf, 'm³/s'],
    ['Eficiencia del canal revestido (ec. 2.10)', 100 * r.eficiencia, '%'],
  ], mostrar);
}

const ENCABEZADOS_COMPARACION = ['Método', `P (${unidadP})`, 'Qf (m³/s)', 'Tasa (m/día)'];
function filasComparacion(comparacion, mostrar = formatoPantalla) {
  return comparacion.map(({ nombre, P, Qf, tasa }) => [nombre, mostrar(P, unidadP), mostrar(Qf), mostrar(tasa)]);
}

function memoriaInfiltracionHtml(r, meta = {}, comparacion = r.ok ? comparar(r.entrada) : []) {
  const { documentoCanal } = require('./disenoCanal');
  const titulo = 'Memoria de pérdidas por infiltración';
  const codigo = meta.codigo || codigoDocumento('INF', r.entrada ?? {});
  const e = r.entrada;
  const rev = r.revestimiento;
  const avisos = [...new Set([...r.avisos, ...comparacion.flatMap(({ nombre, avisos, errores }) =>
    [...avisos, ...errores.map((mensaje) => `${nombre}: ${mensaje}`)])])];
  return documentoCanal('infiltracion', r, { titulo, subtitulo: 'Canal trapezoidal · Villón, cap. 2', codigo, meta,
    avisos, notas: DECISIONES_INFILTRACION,
    valido: r.ok,
    controles: r.ok ? [control('Davis · Villón p. 39', r.tasa, 0.46, 'm/día', r.revestir ? 'Aviso' : 'Cumple', false, 4)] : [],
    resumen: r.ok ? [['Caudal final', num(r.Qf), 'm³/s'], ['Eficiencia', num(100 * r.eficiencia, 2), '%'], ['Tirante', num(r.y), 'm']] : [],
    adicionales: r.ok ? `${tablaTrazabilidad([
      ...r.coeficientes,
      ...comparacion.flatMap(({ metodo, nombre, coeficientes = [] }) => {
        const clave = METODOS_INFILTRACION[metodo].clave;
        return coeficientes.filter(({ dato }) => dato === clave || (clave === 'K' && dato.startsWith('K (')))
          .map((dato) => ({ ...dato, dato: `${nombre} · ${dato.dato}` }));
      }),
    ].map(c => typeof c.valor === 'number' ? { ...c, valor: Math.abs(c.valor) < 0.0001 ? formato(c.valor) : Number(c.valor.toFixed(4)) } : c))}` : '',
    secciones: r.ok ? `<h2>Datos de entrada</h2>${tabla([
      ...conUnidades([
        ['Caudal inicial Q₀', e.Q0, 'm³/s'], ['Solera b', e.b, 'm'], ['Talud Z', e.Z, 'H:1V'],
        ['Manning n', e.n], ['Pendiente S', e.S, 'm/m'], ['Longitud L', e.L, 'km'],
        ...(rev ? [['Espesor del revestimiento e', rev.espesor, 'm']] : []),
      ]),
      ['Método', METODOS_INFILTRACION[e.metodo].nombre], ...(e.clase ? [['Clase', e.clase]] : []),
    ])}
    <h2>Método y ecuaciones</h2>
    <p>Tirante normal por Manning. A = (b + Z·y)·y, p = b + 2·y·√(1 + Z²), T = b + 2·Z·y y v = Q/A.</p>
    ${lista(Object.values(METODOS_INFILTRACION).map(({ nombre, ecuacion, pagina, formula }) =>
      `${nombre}, ec. ${ecuacion}, p. ${pagina}: P = ${formula}.`))}
    <p>Ec. 2.9, p. 38. r = P/Q, Qf = Q₀·(1 − r·L), pérdida total = Q₀ − Qf, eficiencia = Qf/Q₀.</p>
    <p>La tasa diaria equivale a P·86400/(p·1000). Davis recomienda revestir si supera 0.46 m/día (p. 39).</p>
    ${rev ? `<p>Ec. 2.10, p. 39. P = 1000·K·(y/e)·(b + y·√(1 + Z²)). Alternativas de la p. 39:
      P = factor de Uginchus × P sin revestir o P = 0.0122·p·1000/86400 según Hinds.</p>` : ''}
    ${desarrolloInfiltracion(r, comparacion)}
    <h2>Resultados</h2>${tabla([
      ...conUnidades([['Tirante normal y', r.y, 'm'], ['Área A', r.A, 'm²'], ['Perímetro p', r.p, 'm'],
        ['Velocidad v', r.v, 'm/s'], ['Espejo T', r.T, 'm'], ['r inicial', r.r0, 'km⁻¹'],
        ['r final', r.rf, 'km⁻¹'], ['r aplicado', r.r, 'km⁻¹']]),
      ...resultadosInfiltracion(r, formato),
    ])}
    ${rev ? `<h3>Canal revestido</h3>${tabla(resultadosRevestimiento(rev, formato))}` : ''}
    <h2>Comparación</h2>
    <table><thead><tr>${ENCABEZADOS_COMPARACION.map((titulo) => `<th scope="col">${esc(titulo)}</th>`).join('')}</tr></thead>
      <tbody>${filasComparacion(comparacion, formato).map((datos) => `<tr>${datos.map((dato, i) => `<td${i ? ' class="n"' : ''}>${esc(dato)}</td>`).join('')}</tr>`).join('')}</tbody></table>` : `<h2>Errores</h2><ul>${r.errores.map(m => '<li>' + esc(m) + '</li>').join('')}</ul>`,
  }, undefined, comparacion);
}

module.exports = {
  memoriaInfiltracionHtml, resultadosInfiltracion, resultadosRevestimiento, ENCABEZADOS_COMPARACION, filasComparacion,
};
