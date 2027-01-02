/**
 * @OnlyCurrentDoc
 * Registro de usuarios de las apps FRAVA. Vive dentro de la hoja de cálculo privada del titular
 * (Extensiones > Apps Script) y recibe los registros de las apps. Solo escribe en esa hoja; nadie puede leerla por aquí.
 */
const APPS = ['canal', 'agua', 'vial', 'pavimento', 'muro', 'zapata', 'columna', 'viga', 'losa', 'mezclas'];
const HOJAS = {
  Personas: ['Celular', 'Nombre', 'Correo', 'Ocupación', 'Municipio', 'Departamento', 'Proyecto', 'Apps que usa',
    'Primer registro', 'Último uso', 'Descargas', 'Aceptó el', 'Texto aceptado'],
  Actividad: ['Recibido', 'Fecha en la app', 'Tipo', 'App', 'Versión', 'Celular', 'Departamento', 'Documento', 'Diseño', 'Id'],
};
const MAX_POR_HORA = 600;

// Se ejecuta una vez a mano al instalar. Repetirla no borra nada.
function preparar() {
  const libro = SpreadsheetApp.getActiveSpreadsheet();
  for (const [nombre, columnas] of Object.entries(HOJAS)) {
    let hoja = libro.getSheetByName(nombre);
    if (!hoja) hoja = libro.insertSheet(nombre);
    if (hoja.getLastRow() === 0) {
      hoja.appendRow(columnas);
      hoja.getRange(1, 1, 1, columnas.length).setFontWeight('bold').setBackground('#14130F').setFontColor('#F4F1E8');
      hoja.setFrozenRows(1);
    }
  }
  if (!libro.getSheetByName('Resumen')) {
    const hoja = libro.insertSheet('Resumen', 0);
    hoja.appendRow(['Dato', 'Cantidad']);
    hoja.appendRow(['Personas registradas', '=MAX(0;COUNTA(Personas!A:A)-1)']);
    hoja.appendRow(['Descargas', '=COUNTIF(Actividad!C:C;"descarga")']);
    for (const a of APPS) hoja.appendRow(['Descargas de ' + a, '=COUNTIFS(Actividad!C:C;"descarga";Actividad!D:D;"frava-' + a + '")']);
    hoja.getRange(1, 1, 1, 2).setFontWeight('bold').setBackground('#14130F').setFontColor('#F4F1E8');
    hoja.setFrozenRows(1);
    hoja.setColumnWidth(1, 240);
  }
  return 'Listo';
}

// Texto corto y que la hoja nunca interprete como fórmula.
function texto(v, n) {
  if (v === null || v === undefined || typeof v === 'object') return '';
  const t = String(v).replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, n || 120);
  return /^[=+\-@']/.test(t) ? '’' + t : t;
}

function celular(v) {
  const t = String(v === null || v === undefined ? '' : v).replace(/\D/g, '').replace(/^591(?=\d{8}$)/, '');
  return /^[67]\d{7}$/.test(t) ? t : '';
}

function limpiar(d) {
  const permiso = d.consentimiento && typeof d.consentimiento === 'object' ? d.consentimiento : {};
  const diseno = d.diseno && typeof d.diseno === 'object' && !Array.isArray(d.diseno) ? d.diseno : {};
  const partes = Object.keys(diseno).slice(0, 12).filter(k => ['number', 'string', 'boolean'].includes(typeof diseno[k]))
    .map(k => texto(k, 20) + '=' + texto(diseno[k], 40));
  return {
    id: texto(d.id, 40), tipo: texto(d.tipo, 20), app: texto(d.app, 30), version: texto(d.version, 15), fecha: texto(d.fecha, 40),
    telefono: celular(d.telefono), nombre: texto(d.nombre, 80), email: texto(d.email), rol: texto(d.rol, 30),
    municipio: texto(d.municipio, 80), departamento: texto(d.departamento, 30), proyecto: texto(d.proyecto),
    accion: texto(d.accion, 20), acepta: permiso.acepta === true, aceptoEl: texto(permiso.fecha, 40), textoAceptado: texto(permiso.texto, 40),
    diseno: texto(partes.join(' · '), 400),
  };
}

// descartar: el registro nunca servirá y la app debe sacarlo de su cola. Sin él, la app lo reintenta.
const rechazo = error => ({ ok: false, descartar: true, error });

function recibir(cuerpo, ahora) {
  if (!cuerpo || cuerpo.length > 8192) return rechazo('tamaño');
  let d;
  try { d = JSON.parse(cuerpo); } catch (e) { return rechazo('formato'); }
  if (!d || typeof d !== 'object' || Array.isArray(d)) return rechazo('formato');
  const f = limpiar(d);
  if (!APPS.includes(f.app.replace(/^frava-/, '')) || !['registro', 'descarga'].includes(f.tipo)) return rechazo('app o tipo');
  if (!f.telefono) return rechazo('celular');
  if (f.tipo === 'registro' && !f.acepta) return rechazo('sin permiso');

  const candado = LockService.getScriptLock();
  if (!candado.tryLock(20000)) return { ok: false, error: 'ocupado' };
  try {
    const memoria = CacheService.getScriptCache();
    const hora = 'h' + Math.floor(ahora.getTime() / 3600000);
    const van = Number(memoria.get(hora) || 0);
    if (van >= MAX_POR_HORA) return { ok: false, error: 'demasiados registros' };
    if (f.id && memoria.get('id' + f.id)) return { ok: true, repetido: true };

    const libro = SpreadsheetApp.getActiveSpreadsheet();
    if (!libro.getSheetByName('Personas') || !libro.getSheetByName('Actividad')) preparar();
    const actividad = libro.getSheetByName('Actividad'), personas = libro.getSheetByName('Personas');
    actividad.appendRow([ahora, f.fecha, f.tipo, f.app, f.version, f.telefono, f.departamento, f.accion, f.diseno, f.id]);

    const filas = personas.getLastRow() > 1 ? personas.getRange(2, 1, personas.getLastRow() - 1, HOJAS.Personas.length).getValues() : [];
    const i = filas.findIndex(p => String(p[0]) === f.telefono);
    const v = i >= 0 ? filas[i] : [f.telefono, '', '', '', '', '', '', '', ahora, ahora, 0, '', ''];
    if (f.tipo === 'registro') {
      [f.nombre, f.email, f.rol, f.municipio, f.departamento, f.proyecto].forEach((x, k) => { if (x) v[k + 1] = x; });
      v[11] = f.aceptoEl; v[12] = f.textoAceptado;
    } else v[10] = Number(v[10] || 0) + 1;
    const usadas = String(v[7]).split(', ').filter(Boolean), nombre = f.app.replace(/^frava-/, '');
    if (!usadas.includes(nombre)) usadas.push(nombre);
    v[7] = usadas.join(', '); v[9] = ahora;
    // Una descarga cuyo registro todavía no llegó queda solo en Actividad: no hay permiso guardado de esa persona.
    if (i >= 0) personas.getRange(i + 2, 1, 1, v.length).setValues([v]);
    else if (f.tipo === 'registro') personas.appendRow(v);

    memoria.put(hora, String(van + 1), 3600);
    if (f.id) memoria.put('id' + f.id, '1', 21600);
    return { ok: true };
  } finally { candado.releaseLock(); }
}

function responder(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  try { return responder(recibir(e && e.postData && e.postData.contents, new Date())); }
  catch (error) { console.error(error); return responder({ ok: false, error: 'interno' }); }
}

// Solo dice que está encendido. No muestra datos ni cantidades.
function doGet() { return responder({ ok: true, servicio: 'Registro FRAVA' }); }

function onOpen() {
  SpreadsheetApp.getUi().createMenu('FRAVA').addItem('Borrar a una persona…', 'borrarPersona').addToUi();
}

// Derecho de borrado de la política de privacidad: quita a la persona y toda su actividad.
function borrarDatos(numero) {
  const tel = celular(numero);
  if (!tel) return -1;
  const libro = SpreadsheetApp.getActiveSpreadsheet();
  let n = 0;
  for (const [nombre, columna] of [['Personas', 1], ['Actividad', 6]]) {
    const hoja = libro.getSheetByName(nombre);
    for (let fila = hoja.getLastRow(); fila > 1; fila--) {
      if (String(hoja.getRange(fila, columna).getValue()) === tel) { hoja.deleteRow(fila); n++; }
    }
  }
  return n;
}

function borrarPersona() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('Borrar a una persona', 'Escribe su celular (8 dígitos):', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const n = borrarDatos(r.getResponseText());
  ui.alert(n < 0 ? 'Ese celular no es válido.' : n ? 'Se borraron ' + n + ' filas.' : 'No hay datos de ese celular.');
}
