/* Control documental común de las memorias A4. */
// Colores de la paleta C de src/ui/tema.js.
const TINTA = '#0E1B26';
const PAPEL = '#F6F8F7';
const LINEA = '#C5D1CF';
const GRIS = '#4F5D68';
const OK = '#14773F';
const MAL = '#B42318';
const AVISO = '#9A6700';

const CSS_BASE = `
  @page{size:A4;margin:16mm 15mm}
  body{font:10.5pt/1.38 'Helvetica Neue',Arial,sans-serif;color:${TINTA}}
  h1{font:700 20pt 'Archivo Black',Arial,sans-serif;margin:0}
  h2{font-size:11pt;text-transform:uppercase;letter-spacing:.6px;border-bottom:2px solid ${TINTA};margin:16px 0 6px;break-after:avoid}
  header{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:6px solid ${TINTA};padding-bottom:6px}
  .marca{background:${TINTA};color:${PAPEL};padding:6px 10px;font-weight:900;font-size:14pt}
  table{width:100%;border-collapse:collapse}
  th,td{text-align:left;padding:3px 4px;border-bottom:1px solid ${LINEA}}
  th[scope=row]{font-weight:normal}
  thead{display:table-header-group}
  tr,figure,.firmas{break-inside:avoid}
  .meta{margin-top:8px}
  .meta th,.meta td{border:none}
  .aviso{color:${AVISO};font-weight:700}
  .ok{color:${OK};font-weight:700}
  .no{color:${MAL};font-weight:700}
  .n{text-align:right;font-family:'Courier New',monospace}
  .u{color:${GRIS}}
  .eq{font-family:'Courier New',monospace;background:${PAPEL};padding:6px 8px;border-left:3px solid ${TINTA}}
  .firmas td{width:27%;height:20px;vertical-align:top}
  .pie{margin-top:18px;font-size:8.5pt;color:${GRIS};border-top:1px solid ${LINEA};padding-top:6px}
`;

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;',
}[c]));

function num(x, d = 3) {
  if (x == null) return '—';
  const valor = Number(x);
  if (!Number.isFinite(valor)) return '—';
  return d === 'significativos'
    ? valor.toLocaleString('es-BO', { maximumSignificantDigits: 7 })
    : valor.toFixed(d);
}

function fila(etiqueta, valor, unidad = '') {
  return `<tr><th scope="row">${esc(etiqueta)}</th><td>${esc(valor)}</td><td class="u">${esc(unidad)}</td></tr>`;
}

function ordenarClaves(clave, valor) {
  if (!valor || typeof valor !== 'object' || Array.isArray(valor)) return valor;
  const ordenado = Object.create(null);
  for (const k of Object.keys(valor).sort()) ordenado[k] = valor[k];
  return ordenado;
}

function codigoDocumento(tipo, entrada) {
  const json = JSON.stringify(entrada, ordenarClaves);
  // FNV-1a opera sobre los bytes UTF-8 del JSON. Se muestran los 24 bits bajos.
  const bytes = encodeURIComponent(json).replace(/%([0-9A-F]{2})/g,
    (_, hex) => String.fromCharCode(parseInt(hex, 16)));
  let hash = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i++) {
    hash = Math.imul(hash ^ bytes.charCodeAt(i), 0x01000193);
  }
  const hex = (hash & 0xffffff).toString(16).toUpperCase().padStart(6, '0');
  return `FC-${tipo}-${hex}`;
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
const version = (meta) => `FRAVA Canal v${esc(datosRevision(meta).version)}`;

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
  return `<h2>5. Trazabilidad de datos y criterios</h2>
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
  return `<h2>6. Validación del método</h2><p>${esc(VALIDACION[tipo])}</p>`;
}

function cuadroFirmas(meta) {
  const historial = datosRevision(meta).revisiones.map(({ rev, fecha, motivo }) =>
    `<tr><td>${rev}</td><td>${esc(fecha || '—')}</td><td>${esc(motivo)}</td></tr>`).join('');
  return `<h2>8. Control del documento</h2>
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

function pie(codigo, meta) {
  return `<footer class="pie">${esc(codigo)} · ${revision(meta)} · Página generada automáticamente<br>
  Esta memoria no reemplaza la revisión y firma de un ingeniero civil habilitado.</footer>`;
}

module.exports = {
  esc, num, fila, datosRevision, CSS_BASE, codigoDocumento, cabecera, tablaTrazabilidad, seccionValidacion, cuadroFirmas, pie,
};
