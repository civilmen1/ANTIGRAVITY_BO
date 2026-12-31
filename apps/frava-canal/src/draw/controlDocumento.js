/* Control documental común de las memorias A4. */
const CSS_BASE = `
  @page{size:A4;margin:15mm;@bottom-right{content:"Página " counter(page) " de " counter(pages);font:9pt Arial}}
  body{font:9.5pt/1.32 Helvetica,Arial,sans-serif;color:#182731;font-variant-numeric:tabular-nums;margin:0}
  header{display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #0B6AA8;padding-bottom:6px}
  h1{font-size:17pt;margin:0}
  .marca{color:#0B6AA8;font-size:14pt;font-weight:bold}
  h2,h3,figcaption,thead{break-after:avoid}
  h2{font-size:11pt;color:#0B6AA8;border-bottom:1px solid #aab8c1;margin:14px 0 5px}
  h3{font-size:10pt;margin:9px 0 4px}
  p,ul{margin:5px 0}
  table{width:100%;border-collapse:collapse}
  th,td{text-align:left;padding:3px 4px;border-bottom:1px solid #ced6da;overflow-wrap:break-word}
  th[scope=row]{font-weight:normal}
  thead{display:table-header-group;background:#f2f5f7}
  tr,figure,svg,.fig,.eq,.control,.resumen{break-inside:avoid}
  tbody tr:first-child{break-after:avoid}
  .veredicto,.controles + p{break-before:avoid}
  .controles tbody tr:last-child{break-before:avoid}
  figure{margin:10px 0;text-align:center}
  svg{max-width:100%}
  .meta{margin:6px 0}
  .meta th,.meta td{border:none}
  .aviso,.ok,.no{font-weight:bold}
  .ok,.aviso{color:#0B6AA8}
  .aviso{text-decoration:underline dotted}
  .no{color:#111;text-decoration:underline double}
  table:not(.meta,.firmas,.controles,.desarrollo) tr>:nth-child(2),.n,.controles td:not(:first-child),.controles th:not(:first-child){text-align:right}
  ${Array.from({ length: 16 }, (_, i) =>
    `table:has(>tbody>tr>td.n:nth-child(${i+1}))>thead>tr>th:nth-child(${i+1})`).join(',')}{text-align:right}
  .dano tr>:not(:first-child){text-align:right}
  .controles th,.controles td:nth-child(4),.controles td:nth-child(5){white-space:nowrap}
  .controles td:nth-child(2){min-width:75px}
  .alternativas :is(th,td),.armadura :is(th,td){overflow-wrap:anywhere}
  .u,.pie{color:#4F5D68}
  .eq{padding:2px 0;overflow-wrap:anywhere}
  .formula{display:block;padding-left:12px;break-inside:avoid}
  .desarrollo{font-size:8.5pt}
  .desarrollo .grupo{break-after:avoid;background:#edf4f8;color:#0B6AA8}
  .desarrollo .grupo + tr{break-before:avoid}
  .desarrollo td:first-child{width:24%}
  .desarrollo .cita{display:block;color:#4F5D68;font-size:8pt}
  .desarrollo .formula{display:inline;padding:0;font-weight:bold}
  .desarrollo td:nth-child(2){overflow-wrap:anywhere}
  .desarrollo .valor{text-align:right;font-weight:bold}
  .desarrollo :is(.valor,.unidad){white-space:nowrap}
  .firmas td{width:27%;height:20px;vertical-align:top}
  .pie{margin-top:12px;font-size:8.5pt;border-top:1px solid #ced6da;padding-top:6px}
  .resumen{border:1px solid #0B6AA8;padding:8px 10px;margin-bottom:8px}
  .datos{display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:6px 12px;margin-top:6px}
  .dato{font-size:9pt;overflow-wrap:anywhere}
  .dato b{display:block;font-size:10pt}
  .alternativas,.armadura{font-size:8.5pt}
  :is(.alternativas,.armadura) :is(th,td){padding:3px 2px}
`;

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;',
}[c]));

const { num } = require('./numero');

function fila(etiqueta, valor, unidad = '') {
  return `<tr><th scope="row">${esc(etiqueta)}</th><td>${esc(valor)}</td><td class="u">${esc(unidad)}</td></tr>`;
}

function ordenarClaves(clave, valor) {
  if (!valor || typeof valor !== 'object' || Array.isArray(valor)) return valor;
  const ordenado = Object.create(null);
  for (const k of Object.keys(valor).sort()) ordenado[k] = valor[k];
  return ordenado;
}

function codigoDocumento(tipo, entrada, prefijo = 'FC') {
  const json = JSON.stringify(entrada, ordenarClaves);
  // FNV-1a opera sobre los bytes UTF-8 del JSON. Se muestran los 24 bits bajos.
  const bytes = encodeURIComponent(json).replace(/%([0-9A-F]{2})/g,
    (_, hex) => String.fromCharCode(parseInt(hex, 16)));
  let hash = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i++) {
    hash = Math.imul(hash ^ bytes.charCodeAt(i), 0x01000193);
  }
  const hex = (hash & 0xffffff).toString(16).toUpperCase().padStart(6, '0');
  return `${prefijo}-${tipo.toUpperCase()}-${hex}`;
}

function datosRevision(meta = {}) {
  const entero = (valor, minimo) => Number.isInteger(valor) && valor >= minimo ? valor : minimo;
  const revision = entero(meta.revision, 0);
  const hojas = entero(meta.hojas, 1);
  const hoja = entero(meta.hoja, 1);
  const numeracion = hoja > hojas ? { hoja: 1, hojas: 1 } : { hoja, hojas };
  const revisiones = Array.isArray(meta.revisiones) ? meta.revisiones.filter((entrada) => entrada && typeof entrada === 'object')
    .map(({ rev, fecha, motivo }) => ({
      rev: entero(rev, 0), fecha, motivo: typeof motivo === 'string' ? motivo : '',
    })) : [];
  return {
    ...numeracion, revision,
    version: typeof meta.version === 'string' && meta.version.trim() ? meta.version.trim() : 's/v',
    revisiones: revisiones.length ? revisiones : [{ rev: revision, fecha: meta.fecha, motivo: 'Emisión inicial' }],
  };
}

const revision = (meta) => `Rev. ${datosRevision(meta).revision}`;
const version = (meta) => `FRAVA ${esc(meta.app || 'Canal')} v${esc(datosRevision(meta).version)}`;

function cabecera({ titulo, subtitulo, codigo, meta }) {
  return `<header><div><h1>${esc(titulo)}</h1><div>${esc(subtitulo)}</div></div><div class="marca">FRAVA</div></header>
  <table class="meta">
    <tr><th scope="row">Proyecto</th><td><b>${esc(meta.proyecto || 'Canal de riego')}</b></td><th>Código</th><td>${esc(codigo)}</td></tr>
    <tr><th scope="row">Ubicación</th><td>${esc(meta.ubicacion)}</td><th>Revisión</th><td>${revision(meta)}</td></tr>
    <tr><th scope="row">Solicitante</th><td>${esc(meta.usuario)}</td><th>Fecha</th><td>${esc(meta.fecha || '—')}</td></tr>
    <tr><th scope="row">Programa</th><td colspan="3">${version(meta)}</td></tr>
  </table>`;
}

function tablaTrazabilidad(items) {
  const filas = items.map(({ dato, valor, unidad, fuente, estado }) =>
    `<tr><th scope="row">${esc(dato)}</th><td class="n">${esc(valor)}</td><td>${esc(unidad)}</td><td>${esc(fuente)}</td><td class="${estado === 'VERIFICADO' ? 'ok' : estado ? 'aviso' : ''}">${esc(estado ?? '—')}</td></tr>`).join('');
  return `<h2>Trazabilidad de datos y criterios</h2>
  <table><thead><tr><th>Dato</th><th>Valor</th><th>Unidad</th><th>Fuente</th><th>Estado</th></tr></thead>
  <tbody>${filas}</tbody></table>`;
}

const VALIDACION = {
  CAN: 'Tirante normal y crítico reproducen los 8 problemas resueltos del manual de usuario de HCanales (Carpio Quispe, basado en Villón) con diferencia ≤ 0.1 %; prueba automática test/hcanales.test.js. Diferencia conocida: en parábolas con y/T ≤ 0.25 HCanales usa el perímetro aproximado; FRAVA usa el exacto.',
  RES: 'Tirantes conjugados en sección rectangular idénticos a la ecuación de Bélanger (1e-6) y pérdida igual a (y2−y1)³/(4·y1·y2); conservación de la fuerza específica |M1−M2|/M1 < 1e-9 en las 5 secciones.',
  REM: 'Métodos directo y de tramos fijos consistentes entre sí (< 1 mm) y residuo de energía < 1e-6 por tramo; longitud contrastada con integración de Simpson + Manning (< 0.1 %).',
  AFO: 'Ecuaciones y coeficientes con fuente indicada en la tabla; Parshall con la ecuación USBR (Water Measurement Manual, 3.ª ed.) y comprobación de la tabla métrica usual.',
  TOM: 'Toma lateral reproduce el Ejemplo 5.1 de Krochin (b = 2.81 m, α = 77.4°) y el colchón del Ejemplo 5.5 (d1 y d2 al 1 %); rejilla de fondo reproduce la planilla de la Bocatoma Cargachi (c, k y Q de captación al 0.1 %); prueba automática test/tomas.test.js.',
  RAP: 'Perfil de la rápida reproduce la planilla de Carabuco (Anexo 9) al cm; la rápida escalonada reproduce el Anexo 3 (Chanson) al 0.2 %; conjugados con la ecuación de Bélanger; prueba automática test/rapidas.test.js.',
};

function seccionValidacion(tipo) {
  return `<h2>Validación del método</h2><p>${esc(VALIDACION[tipo])}</p>`;
}

function cuadroFirmas(meta) {
  const historial = datosRevision(meta).revisiones.map(({ rev, fecha, motivo }) =>
    `<tr><td>${rev}</td><td>${esc(fecha || '—')}</td><td>${esc(motivo)}</td></tr>`).join('');
  return `<h2>Control del documento</h2>
  <table class="firmas">
    <thead><tr><td></td><th scope="col">Elaboró</th><th scope="col">Revisó</th><th scope="col">Aprobó</th></tr></thead>
    <tbody>
      <tr><th scope="row">Nombre</th><td>Cálculo: ${version(meta)}${meta.usuario ? `<br>${esc(meta.usuario)}` : ''}</td><td></td><td></td></tr>
      <tr><th scope="row">Registro profesional (SIB)</th><td></td><td></td><td></td></tr>
      <tr><th scope="row">Firma</th><td></td><td></td><td></td></tr>
      <tr><th scope="row">Fecha</th><td></td><td></td><td></td></tr>
    </tbody>
  </table>
  <h3>Historial de revisiones</h3>
  <table><thead><tr><th>Rev.</th><th>Fecha</th><th>Descripción</th></tr></thead>
  <tbody>${historial}</tbody></table>`;
}

function pie(meta) {
  return `<footer class="pie">${version(meta)} · Página generada automáticamente<br>
  Esta memoria no reemplaza la revisión y firma de un ingeniero civil habilitado.</footer>`;
}

// El motor decide el estado. El uso se calcula antes de redondear para impresión.
function control(nombre, valor, limite, unidad, cumple, minimo = false, decimales = 2, criterio = '') {
  const medida = (x, tope) => num(x, decimales, tope) + (unidad ? ' ' + unidad : '');
  const demanda = minimo ? limite : valor;
  const capacidad = minimo ? valor : limite;
  const uso = capacidad > 0 && Number.isFinite(demanda) && demanda >= 0 ? demanda / capacidad : null;
  const fila = [nombre, Number.isFinite(valor) ? medida(valor, cumple === false || cumple === 'No cumple' ? limite : undefined) : 'Sin solución',
    criterio || (minimo ? '≥ ' : '≤ ') + medida(limite),
    typeof cumple === 'string' ? cumple : cumple == null ? 'No verificado' : cumple ? 'Cumple' : 'No cumple', uso];
  if (fila[1] !== medida(valor) && Number.isFinite(valor)) fila.ajuste = { valor, unidad, texto: fila[1].split(' ')[0] };
  return fila;
}

// La sexta columna es metadato interno y no se imprime.
function deDetalle(fila) {
  return Object.assign([...fila.slice(0, 4), fila[4], 'detalle'], fila.ajuste && { ajuste: fila.ajuste });
}

function tablaControles(filas) {
  if (!filas.length) return '<p>Sin límites que verificar</p>';
  const [columnas, ...valores] = cuadroControles(filas);
  const cuerpo = valores.map(([nombre, valor, limite, estado, razon]) => {
    const clase = estado === 'No cumple' ? 'no' : estado === 'Cumple' ? 'ok' : 'aviso';
    return `<tr><td>${esc(nombre)}</td><td>${esc(valor)}</td><td>${esc(limite)}</td><td class="${clase}">${esc(estado)}</td>${razon != null ? '<td>' + razon + '</td>' : ''}</tr>`;
  });
  return `<table class="controles"><thead><tr>${columnas.map(c => '<th>' + c + '</th>').join('')}</tr></thead><tbody>${cuerpo.join('')}</tbody></table>`;
}

function resumenHtml(datos, controles, avisos, comparativa) {
  const fallos = controles.filter(f => f[3] === 'No cumple');
  const pendientes = controles.some(f => ['Aviso', 'No verificado'].includes(f[3]));
  const candidatos = fallos.length ? fallos : controles.filter(f => f[5] !== 'detalle' && f[3] === 'Cumple');
  const orden = candidatos.filter(f => Number.isFinite(f[4])).sort((a, b) => b[4] - a[4]);
  const rige = orden[0] || fallos[0];
  let texto = !controles.length ? 'Sin límites que verificar' : fallos.length ? 'No cumple'
    : pendientes ? 'Con observaciones' : 'Cumple';
  if (controles.length && !comparativa) texto = 'Veredicto global · ' + texto;
  if (rige) {
    const nombre = rige[0].replace(/ · C\.[\d.]+ · (Cortante|Separación libre)$/, ' · $1')
      .split(/ · (?:C\.|NSR-|NB |Reglamento|Villón |French |FHWA|HEC-|MAR |DAP-|R1 |Tabla )/)[0];
    texto += ' · rige ' + nombre + (orden.length ? ', ' + num(rige[4], 2) : '');
  }
  if (comparativa) texto = comparativa;
  if (avisos) texto += ' · ' + avisos + (avisos === 1 ? ' observación' : ' observaciones');
  const fichas = datos.map(([nombre, valor, unidad]) =>
    `<div class="dato">${esc(nombre)}<b>${esc(typeof valor === 'number' && !Number.isInteger(valor) ? num(valor) : valor)} ${esc(unidad)}</b></div>`);
  return `<section class="resumen"><strong class="${fallos.length && !comparativa ? 'no' : ''}">${esc(texto)}</strong><div class="datos">${fichas.join('')}</div></section>`;
}

function metodoHtml(textos) {
  return textos.filter(Boolean).map(t => {
    const partes = t.replace(/\.\s+(?=[^.,]{1,32}\s=\s)/u, '.\n').split('\n');
    return '<p class="eq">' + partes.map(p => p.includes(' = ')
      ? '<span class="formula">' + esc(p) + '</span>' : esc(p)).join(' ') + '</p>';
  }).join('');
}

// Cada resultado queda disponible por su símbolo para las filas siguientes.
// Las apps que solo comparten Canal pueden construir directamente pasos de desarrolloHtml.
function cuentaGrupo(pasos, grupo, datos, cita) {
  return (concepto, formula, valor, unidad = '', fuente = cita, entero) => {
    const [nombre, expresion] = formula.split(' = ');
    const sustitucion = expresion.replace(/[\p{L}][\p{L}0-9]*/gu, simbolo => {
      const x = datos[simbolo];
      return typeof x !== 'number' ? simbolo : x < 0 ? '(' + x + ')' : String(x);
    });
    pasos.push({ grupo, concepto, formula, sustitucion, valor, unidad, cita: fuente, entero });
    datos[nombre] = valor;
    return valor;
  };
}

function filasDesarrollo(pasos, entrada) {
  if (!pasos?.length) return '';
  const datos = new Set();
  function registrar(valor) {
    if (typeof valor === 'number') datos.add(Math.abs(valor));
    else if (valor && typeof valor === 'object') Object.values(valor).forEach(registrar);
  }
  registrar(entrada);
  const formato = maximumSignificantDigits => new Intl.NumberFormat('en-US', { useGrouping: false, maximumSignificantDigits });
  const resultado = formato(5), operando = formato(6), ampliado = formato(9);
  // Las inercias en millones de mm⁴ conservan resolución de 1 mm⁴.
  const inercia = x => String(Number(Number(resultado.format(x)).toFixed(6)));
  const compacto = x => num(x, 'dato');
  // Respetar el máximo de cifras del desarrollo sin redondear dos veces.
  const cifra = (x, maximo) => {
    const d = Math.max(0, maximo - Math.trunc(Math.abs(x)).toString().length);
    const texto = num(x, d);
    return Math.abs(x) < 0.1 ? texto : compacto(texto);
  };
  let grupo, filas = '';
  for (const paso of pasos) {
    const { concepto, cita, formula, sustitucion, valor, unidad } = paso;
    if (grupo !== paso.grupo) {
      grupo = paso.grupo;
      filas += `<tr class="grupo"><th colspan="4">${esc(grupo)}</th></tr>`;
    }
    // Solo se amplía el tramo entero si el redondeo cambia el número de barras o el espaciamiento.
    const discreto = /[⌈⌊]/.test(sustitucion);
    let precision;
    if (discreto && (!paso.entero || paso.entero(x => Number(num(x))) !== valor)) {
      precision = paso.entero && paso.entero(x => Number(operando.format(x))) !== valor ? ampliado : operando;
    }
    const constantes = new Set(formula.match(/\d+\.\d+/g));
    const cuenta = sustitucion.replace(/\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi, n => {
      const x = Number(n);
      if (precision) return precision.format(x);
      if (datos.has(x) && n.replace('.', '').replace(/^0+/, '').length <= 6) return compacto(x);
      if (constantes.has(n)) {
        // Las constantes largas se sustituyen como fracciones decimales exactas.
        if (n.replace('.', '').replace(/^0+/, '').length <= 6) return n;
        return '(' + n.replace('.', '').replace(/^0+/, '') + '/' + 10 ** n.split('.')[1].length + ')';
      }
      return cifra(x, 6);
    }).replace(/\+ -/g, '− ').replace(/− -/g, '+ ').replaceAll('-', '−');
    const impreso = (unidad === '10⁶ mm⁴' ? inercia(valor) : cifra(valor, 5)).replace('-', '−');
    filas += `<tr data-paso>
      <td><span class="concepto">${esc(concepto)}</span> <small class="cita">${esc(cita)}</small></td>
      <td><span class="formula">${esc(formula)}</span><br>= <span class="sustitucion">${esc(cuenta)}</span></td>
      <td class="valor">${esc(impreso)}</td><td class="unidad">${esc(unidad)}</td></tr>`;
  }
  return filas;
}

function desarrolloHtml(pasos, entrada) {
  const filas = filasDesarrollo(pasos, entrada);
  if (!filas) return '';
  return `<h2>Desarrollo numérico</h2><p>Los valores se muestran con dos decimales como máximo; el cálculo conserva todas las cifras.</p><table class="desarrollo"><tbody>${filas}</tbody></table>`;
}

function documentoHtml({ app = 'Canal', prefijo = 'FC', tipo, entrada, titulo, subtitulo, meta,
  codigo = codigoDocumento(tipo, entrada, prefijo), resumen, secciones, figuras = '', controles = [],
  avisos = [], notas = [], adicionales = '', detalle = '', comparativa, css = '', valido = true }) {
  // Mostrar cómo se obtiene la cifra de la verificación sin alterar el paso de ingeniería.
  const ajustes = controles.filter(f => f.ajuste);
  if (ajustes.length) {
    const filas = ajustes.map(fila => {
      const { valor, unidad, texto } = fila.ajuste;
      const [abre, cierra] = Number(texto) < valor ? '⌊⌋' : '⌈⌉';
      const factor = 10 ** (texto.split('.')[1]?.length ?? 0);
      const redondeo = x => abre + '(' + x + ')·' + factor + cierra + '/' + factor;
      return { concepto: 'Redondeo · ' + fila[0], formula: 'Vimp = ' + redondeo('V'),
        sustitucion: redondeo(valor), valor: Number(texto), unidad };
    });
    secciones = secciones.replace(/(<table class="desarrollo"><tbody>[\s\S]*?)(<\/tbody>)/,
      (_, inicio, fin) => inicio + filasDesarrollo(filas) + fin);
  }
  const datos = { ...meta, app };
  const mensajes = [...avisos, ...notas];
  for (const [nombre, , limite, estado] of controles) {
    if (estado === 'No verificado') mensajes.push(nombre + ' · No verificado. ' + limite + '.');
  }
  const observaciones = mensajes.length ? '<ul>' + mensajes.map(m => '<li>' + esc(m) + '</li>').join('') + '</ul>'
    : '<p>Sin observaciones.</p>';
  const global = controles.some(f => f[3] === 'No cumple') ? 'No cumple' : 'Cumple';
  const veredicto = !comparativa && controles.length && controles.every(f => ['Cumple', 'No cumple'].includes(f[3]))
    ? '<p class="veredicto"><b>Veredicto global · ' + global + '</b></p>' : '';
  const contenido = valido ? `${secciones}${figuras}
    <h2>Verificaciones</h2>${comparativa && !controles.length ? '' : tablaControles(controles)}${detalle}${veredicto}
    <h2>Observaciones</h2>${observaciones}${adicionales}
    <section class="control">${cuadroFirmas(datos)}${pie(datos)}</section>` : secciones;
  let numero = 0;
  const cuerpo = contenido.replace(/<h2>(?:\d+\. )?/g, () => `<h2>${++numero}. `);
  const rotulo = JSON.stringify(codigo + ' · ' + revision(datos)).replace(/</g, '\\3c ');
  const html = `<!doctype html><html lang="es-BO"><head><meta charset="utf-8"><title>${esc(titulo)}</title>
    <style>${CSS_BASE}${css}@page{@bottom-left{content:${rotulo};font:9pt Arial}}</style></head>
    <body>${cabecera({ titulo, subtitulo, codigo, meta: datos })}
    ${valido ? resumenHtml(resumen, controles, mensajes.length - notas.length, comparativa) : ''}${cuerpo}</body></html>`;
  // Solo texto visible. Las comas de coordenadas SVG y de estilos son sintaxis.
  return html.replace(/>([^<>]+)</g, (_, t) => '>' + t.replace(/(\d)\.(?=\d{3}(?:\.\d{3})*,\d)/g, '$1').replace(/(\d),(?=\d)/g, '$1.') + '<');
}

function cuadroControles(filas) {
  const uso = filas.some(f => Number.isFinite(f[4]));
  const titulos = ['Comprobación', 'Calculado', 'Límite', 'Estado'];
  if (uso) titulos.push('Uso');
  return [titulos, ...filas.map(f => uso ? [...f.slice(0, 4), Number.isFinite(f[4]) ? num(f[4], 2) : ''] : f.slice(0, 4))];
}

module.exports = {
  esc, num, fila, datosRevision, codigoDocumento, tablaTrazabilidad, seccionValidacion,
  documentoHtml, desarrolloHtml, cuentaGrupo, control, metodoHtml, deDetalle, cuadroControles,
};
