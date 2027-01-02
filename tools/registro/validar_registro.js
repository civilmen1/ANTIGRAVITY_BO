#!/usr/bin/env node
// Prueba Codigo.gs con una hoja simulada, sin red ni datos reales.
const vm = require('node:vm'), fs = require('node:fs');
let fallas = 0; const exige = (ok, t) => { if (!ok) { fallas++; console.log('FALLA ' + t); } };
function mundo() {
  const hojas = {}, memoria = {}; const estilo = { setFontWeight: () => estilo, setBackground: () => estilo, setFontColor: () => estilo };
  const hoja = () => { const F = []; return { F, getLastRow: () => F.length, appendRow: (f) => { F.push([...f]); }, setFrozenRows() {}, setColumnWidth() {}, deleteRow: (n) => F.splice(n - 1, 1),
    getRange: (f, c, n = 1, m = 1) => ({ ...estilo, getValue: () => F[f - 1][c - 1], getValues: () => F.slice(f - 1, f - 1 + n).map((x) => x.slice(c - 1, c - 1 + m)), setValues: (v) => v.forEach((x, i) => { F[f - 1 + i] = [...x]; }) }) }; };
  const g = { console, SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: (n) => hojas[n] || null, insertSheet: (n) => (hojas[n] = hoja()) }) },
    LockService: { getScriptLock: () => ({ tryLock: () => g.libre, releaseLock() {} }) }, CacheService: { getScriptCache: () => ({ get: (k) => memoria[k] ?? null, put: (k, v) => { memoria[k] = v; } }) },
    ContentService: { MimeType: { JSON: 1 }, createTextOutput: (t) => ({ setMimeType: () => JSON.parse(t) }) }, libre: true, hojas, memoria };
  vm.createContext(g); vm.runInContext(fs.readFileSync(__dirname + '/Codigo.gs', 'utf8'), g); g.enviar = (d) => g.doPost({ postData: { contents: typeof d === 'string' ? d : JSON.stringify(d) } }); return g;
}
const R = { id: 'a1', tipo: 'registro', app: 'frava-losa', version: '1', telefono: '+591 712-34567', nombre: 'Prueba Uno', email: '', rol: 'ingeniero', departamento: 'Tarija', proyecto: '=IMPORTXML("x")', consentimiento: { acepta: true, fecha: '2027-01-02', texto: 'contacto-frava-v1' } };
const D = { id: 'b1', tipo: 'descarga', app: 'frava-losa', telefono: '71234567', accion: 'memoria', diseno: { Q: 1.2, mal: { x: 1 } } };
let g = mundo(), P = () => g.hojas.Personas.F, A = () => g.hojas.Actividad.F;
exige(g.enviar(R).ok && P().length === 2 && A().length === 2, 'registro nuevo'); exige(P()[1][0] === '71234567', 'celular normalizado'); exige(!/^[=+\-@]/.test(P()[1][6]), 'una fórmula entra como texto');
exige(g.enviar(R).repetido && A().length === 2, 'reenvío repetido');
exige(g.enviar(D).ok && P()[1][10] === 1 && A()[2][8] === 'Q=1.2', 'descarga suma uno'); g.enviar({ ...D, id: 'b2', app: 'frava-viga' }); exige(P().length === 2 && P()[1][7] === 'losa, viga' && P()[1][10] === 2, 'misma persona en otra app');
g.enviar({ ...R, id: 'a2', app: 'frava-muro', nombre: 'Prueba Dos', email: 'p@example.com' }); exige(P().length === 2 && P()[1][1] === 'Prueba Dos' && P()[1][10] === 2, 'registro repetido actualiza y conserva descargas');
g.enviar({ ...D, id: 'b3', telefono: '60000000' }); exige(P().length === 2 && A().length === 6, 'descarga sin registro no crea persona');
const n = A().length; for (const [t, x] of [['sin permiso', { ...R, id: 'c', consentimiento: null }], ['celular malo', { ...R, id: 'c', telefono: '123' }], ['app ajena', { ...R, id: 'c', app: 'otra' }], ['tipo ajeno', { ...R, id: 'c', tipo: 'x' }], ['texto roto', '{'], ['lista', '[]'], ['enorme', { ...R, nombre: 'x'.repeat(9000) }]]) { const r = g.enviar(x); exige(!r.ok && r.descartar, t); } exige(A().length === n, 'lo rechazado no se guarda');
g.libre = false; { const r = g.enviar({ ...D, id: 'z' }); exige(!r.ok && !r.descartar, 'ocupado: se reintenta'); } g.libre = true;
exige(g.borrarDatos('71234567') === 5 && P().length === 1 && A().length === 2, 'borrado completo'); exige(g.borrarDatos('1') === -1, 'borrado con celular malo');
g = mundo(); let ok = 0; for (let i = 0; i < 610; i++) ok += g.enviar({ ...D, id: 'q' + i }).ok ? 1 : 0; exige(ok === 600, 'límite por hora ' + ok);
exige(!/Prueba|7123/.test(JSON.stringify(g.doGet())), 'doGet no muestra datos');
console.log(fallas + ' fallas'); process.exit(fallas ? 1 : 0);
