const { desarrolloPoblacion } = require('./desarrolloObras');
const { CITAS, METODOS, NOMBRES_METODOS, RANGOS_METODOS, ZONAS } = require('../calc/poblacion');
const { CAUDALES, habitantes } = require('./graficosPoblacion');
const { esc, num, fila, documentoAgua, nombreDato, codigoDocumento, tablaTrazabilidad, observaciones } = require('./documentoAgua');

const TITULO_MEMORIA = 'Memoria de población y caudales de diseño';
const INTERPOLACION_K2 = 'interpolado por la app dentro del rango de la Tabla 2.3';
const EDICION = '2.ª revisión, diciembre 2004';
const CLIMA = 'La NB 689:2004 no fija un ajuste por cambio climático. La oferta de la fuente se verifica en la obra de captación.';
const formato = valor => num(valor, Number.isInteger(valor) ? 0 : 3);
const tabla = (filas) => `<table>${filas.map((valores) => fila(...valores)).join('')}</table>`;

function resultadosPoblacion(r) {
  return [
    ['Población futura Pf', habitantes(r.Pf), 'hab'],
    ['Dotación futura Df', formato(r.Df), 'l/hab·d'],
    ...CAUDALES.map(([clave, etiqueta]) => [etiqueta, formato(r[clave]), 'l/s']),
    ['Volumen de incendio Vi', formato(r.Vi), 'm³'],
  ];
}

function tablaMetodos(elegido) {
  return `<table><thead><tr><th>Método</th>${RANGOS_METODOS.map((rango) => `<th>${esc(rango)} hab</th>`).join('')}</tr></thead>
    <tbody>${Object.entries(METODOS).map(([id, estados]) => `<tr><th scope="row">${id === elegido
      ? `<strong>${esc(NOMBRES_METODOS[id])} (elegido)</strong>` : esc(NOMBRES_METODOS[id])}</th>
      ${estados.map((estado) => `<td>${esc(estado === 'no' ? '—' : estado)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}

function memoriaPoblacionHtml(r, meta = {}) {
  const codigo = meta.codigo || codigoDocumento('POB', r.entrada);
  const e = r.entrada;
  const avisos = observaciones([...r.avisos, CLIMA]);
  const trazas = [
    ['Proyección de población', NOMBRES_METODOS[e.metodo], '', CITAS.proyeccion],
    ['Métodos por tamaño de población', r.metodosPermitidos[e.metodo], '', CITAS.metodos],
    ['Índice de crecimiento adoptado', e.metodo === 'logistica' ? '—' : formato(e.i), '%', CITAS.indice],
    ['Período de diseño adoptado', e.t, 'años', CITAS.periodos],
    ['Rango de Do', r.rangoDotacion?.join('–'), 'l/hab·d', CITAS.dotacion],
    ['Incremento anual de dotación', formato(e.d), '%', CITAS.dotacionFutura],
    ['Caudal medio diario', formato(r.Qmd), 'l/s', CITAS.Qmd],
    ['k1', formato(e.k1), '', CITAS.Qmaxd],
    ['k2', formato(r.k2), '', CITAS.Qmaxh],
    ['Modo de incendio', nombreDato(e.incendio ?? 'auto'), '', CITAS.incendio],
    ['Caudal de incendio', formato(r.Qi), 'l/s', CITAS.volumenIncendio],
    ...r.componentes.map(({ obra, caudal, fuente }) => [obra, formato(caudal), 'l/s', fuente]),
  ].map(([dato, valor, unidad, fuente]) => ({ dato, valor, unidad, fuente: `${fuente} · ${EDICION}` }));
  const camposCenso = [['Censo P1', e.censos?.P1, 'hab'], ['Censo P2', e.censos?.P2, 'hab'], ['Intervalo t1', e.censos?.t1, 'años']];
  const contenido = r.ok ? `
    <h2>Datos de entrada</h2>${tabla([
      ['Población inicial Po', habitantes(e.Po), 'hab'], ['Año base', e.anioBase ?? '—'],
      ['Período t', e.t, 'años'], ['Método', NOMBRES_METODOS[e.metodo]],
      ...(e.metodo === 'logistica' ? [] : [['Índice i', formato(e.i), '%']]),
      ...camposCenso.filter(([, valor]) => Number.isFinite(valor)).map(([nombre, valor, unidad]) => [nombre, unidad === 'hab' ? habitantes(valor) : formato(valor), unidad]),
      ['Zona', ZONAS[e.zona]], ['Dotación inicial Do', formato(e.Do), 'l/hab·d'], ['Incremento anual d', formato(e.d), '%'],
      ['Coeficiente k1', formato(e.k1)], ['Coeficiente k2', formato(r.k2), r.k2Interpolado ? INTERPOLACION_K2 : 'Ingresado'],
    ])}
    <h2>Método y ecuaciones</h2><h3>Proyección</h3><p>${esc(CITAS.proyeccion)}</p>
    <p>${esc(CITAS.metodos)}</p>${tablaMetodos(e.metodo)}
    ${desarrolloPoblacion(r)}
    <h2>Resultados</h2><h3>Dotación y caudales</h3>
    <p>Rango normativo de Do para Pf y ${esc(ZONAS[e.zona])}: ${r.rangoDotacion.join('–')} l/hab·d. ${esc(CITAS.dotacion)}.</p>
    <h3>Incendio</h3>
    <p>Modo ${esc(nombreDato(e.incendio ?? 'auto'))}. ${r.consideraIncendio
      ? `Densidad: ${formato(e.densidad)} hab/ha. Qi = ${formato(r.Qi)} l/s. Duración ${r.duracionIncendio} h. Vi = ${formato(r.Vi)} m³.`
      : 'El cálculo omite la demanda de incendio.'} ${esc(CITAS.volumenIncendio)}.</p>
    <h2>Caudales por componente</h2>
    ${tabla(r.componentes.map(({ obra, criterio, caudal, fuente }) => [
      `${obra} · ${criterio} · ${fuente}`, formato(caudal), 'l/s',
    ]))}
    ` : `<h2>Errores</h2><ul>${r.errores.map((error) => `<li>${esc(error)}</li>`).join('')}</ul>${avisos}`;
  return documentoAgua({ diseno: ['poblacion', r], titulo: TITULO_MEMORIA, subtitulo: `NB 689:2004 · ${EDICION}`, codigo, meta,
    avisos: [...r.errores, ...r.avisos],
    valido: r.ok, resumen: r.ok ? resultadosPoblacion(r).slice(0, 4) : [],
    secciones: contenido, adicionales: tablaTrazabilidad(trazas), notas: [CLIMA],
    controles: r.ok ? [['Dotación · ' + CITAS.dotacion, formato(e.Do) + ' l/hab·d', r.rangoDotacion.join('–') + ' l/hab·d',
      e.Do >= r.rangoDotacion[0] && e.Do <= r.rangoDotacion[1] ? 'Cumple' : 'Aviso']] : [],
  });
}

module.exports = { TITULO_MEMORIA, INTERPOLACION_K2, resultadosPoblacion, memoriaPoblacionHtml };
