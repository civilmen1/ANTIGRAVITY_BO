const { num } = require('../../../frava-canal/src/draw/controlDocumento');
const { estado } = require('../../../frava-muro/src/draw/documentoMuro');
const { nombres, reglas } = require('../calc/resistenciaMedia');
const { valor } = require('../ui/datos');

const cabecera = ['Material', 'Unidad', ...Object.values(nombres)];
const materiales = [
  ['Cemento', 'cemento'], ['Agua por añadir', 'aguaCorregida'],
  ['Arena húmeda', 'arenaHumeda'], ['Grava húmeda', 'gravaHumeda'],
];
const indicadores = [
  ['Resistencia media requerida', 'MPa', 'media', 2],
  ['Relación a/c por resistencia', '', 'acResistencia', 3],
  ['Relación a/c adoptada', '', 'ac', 3], ['Rige', '', 'rige'],
  ...materiales.map(([t, k]) => [t, 'kg/m³', k]),
  ['Diferencia de cemento frente al ACI', 'kg/m³', 'diferencia', 2],
  ['Grava seca', 'kg/m³', 'gravaSeca'], ['Arena seca', 'kg/m³', 'arenaSeca'],
  ['Bolsas de 50 kg', 'bolsas/m³', 'bolsas', 2],
  ['Arena por bolsa', 'kg', 'porBolsa.arena'], ['Grava por bolsa', 'kg', 'porBolsa.grava'],
  ['Agua por bolsa', 'kg = L', 'porBolsa.agua'],
  ['Arena suelta por bolsa', 'L', 'porBolsa.arenaLitros'], ['Grava suelta por bolsa', 'L', 'porBolsa.gravaLitros'],
  ['Cemento total', 'kg', 'total.cemento'], ['Bolsas enteras', 'ud.', 'total.bolsas', 0],
  ['Agua total', 'L', 'total.agua'], ['Arena húmeda total', 'kg', 'total.arena'], ['Grava húmeda total', 'kg', 'total.grava'],
];

function comparacion(r) {
  return indicadores.map(([nombre, unidad, clave, dec = 1]) => [nombre, unidad, ...reglas.map(k => {
    const q = r.dosificaciones[k];
    if (clave === 'media') return num(r.resistenciaMedia[k], dec);
    if (clave === 'rige') return q?.rige ?? '—';
    if (clave === 'diferencia') return num(k === 'aci' && q ? 0 : r.diferenciaCemento[k], dec);
    return num(valor(q, clave), dec);
  })]);
}

function verificaciones({ entrada: d, resultado: r }) {
  const k = d.regla ?? 'aci';
  return [
    ['Resistencia', '≥ ' + r.fcMinimo + ' MPa', estado(r.cumpleResistencia)],
    ['Tamaño máximo', r.tmnMaximo == null ? 'Sin geometría' : '≤ ' + num(r.tmnMaximo, 2) + ' mm', estado(r.cumpleTmn)],
    ['Aire incorporado', r.aireMinimo ? 'Desde exposición ' + r.aireMinimo : 'Sin exigencia', estado(r.cumpleAire)],
    [nombres[k], 'Dosificación disponible', estado(!!r.dosificaciones[k])],
    ['Veredicto global', nombres[k], estado(r.cumple)],
  ];
}

const columnas = ['Hormigón', 'Uso', 'Cemento', 'Agua por añadir', 'Arena húmeda', 'Grava húmeda', 'Estado'];
function catalogo(casos) {
  return casos.map(({ entrada: d, resultado: r }) => {
    const q = r.dosificaciones[d.regla ?? 'aci'];
    return ['H-' + d.fc, d.uso, ...materiales.map(([, k]) => num(q?.[k], 1)), estado(r.cumple)];
  });
}

function planilla(casos) {
  const filas = casos.length === 1 ? [
    cabecera, ...comparacion(casos[0].resultado),
    ['Motivo sin dosificación', '', ...reglas.map(k => casos[0].resultado.motivo[k] ?? '')],
    ...verificaciones(casos[0]).map(([t, limite, veredicto]) =>
      [t + ' · ' + limite, '', ...reglas.map(k => k === (casos[0].entrada.regla ?? 'aci') ? veredicto : '')]),
  ] :
    [[...columnas.map((t, i) => i >= 2 && i <= 5 ? t + ' (kg/m3)' : t), 'Regla', 'Motivo'],
      ...catalogo(casos).map((fila, i) => {
        const { entrada, resultado } = casos[i], k = entrada.regla ?? 'aci';
        return [...fila, nombres[k], resultado.motivo[k] ?? ''];
      })];
  return '\uFEFF' + filas.map(fila => fila.map(v => {
    const texto = v === '—' ? '' : v.replace('³', '3');
    return /[",\r\n]/.test(texto) ? '"' + texto.replace(/"/g, '""') + '"' : texto;
  }).join(',')).join('\r\n') + '\r\n';
}

module.exports = { cabecera, comparacion, columnas, catalogo, verificaciones, planilla, estado };
