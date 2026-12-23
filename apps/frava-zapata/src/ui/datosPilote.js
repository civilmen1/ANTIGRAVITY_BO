const { valoresNumericos } = require('../../../frava-agua/src/ui/datosPoblacion');
const { filasTexto, numero } = require('../../../frava-agua/src/calc/tablaPuntos');
const { escribirXlsx } = require('../../../frava-agua/src/calc/xlsx');
const { exigir } = require('../../../frava-muro/src/calc/empujes');

const BASE = { instalacion: 'excavado', material: 'hormigon', seccion: 'circular', d: .6, L: 12,
  cabeza: 1.5, nf: 4, N: 500, fc: 21, estratos: [
    { nombre: 'Arcilla media', tipo: 'cohesivo', espesor: 6, gamma: 18, gammaSat: 19, cu: 40 },
    { nombre: 'Arena densa', tipo: 'granular', espesor: 12, gamma: 18, gammaSat: 20, phi: 34 },
  ] };
const etiquetas = {
  d: ['Diámetro o lado', 'm'], L: ['Longitud', 'm'], cabeza: ['Profundidad de cabeza', 'm'],
  nf: ['Nivel freático', 'm'], N: ['Carga total de servicio', 'kN'], fc: ['Resistencia f′c', 'MPa'],
  fsGlobal: ['Factor de seguridad global'], kdc: ['Factor de profundidad crítica'],
  nx: ['Pilotes en X'], ny: ['Pilotes en Y'], s: ['Separación entre ejes', 'm'],
  espesor: ['Espesor', 'm'], gamma: ['Peso unitario γ', 'kN/m³'], gammaSat: ['γ saturado', 'kN/m³'],
  cu: ['Resistencia cu', 'kPa'], phi: ['Ángulo φ', '°'], alfa: ['Adhesión α'], cuResidual: ['cu residual', 'kPa'],
  K: ['Coeficiente K'], delta: ['Fricción δ', '°'], Nq: ['Factor Nq'],
};
const columnas = ['nombre', 'tipo', 'espesor', 'gamma', 'gammaSat', 'cu', 'phi', 'negativa', 'alfa', 'cuResidual', 'K', 'delta', 'Nq'];
const encabezado = columnas.map(k => etiquetas[k]?.[1] ? k + ' (' + etiquetas[k][1] + ')' : k);
const numeros = (obj, claves) => Object.fromEntries(Object.entries(valoresNumericos(obj, claves)).filter(([, v]) => v !== undefined));

function entradaPilote(d) {
  return { instalacion: d.instalacion, material: d.material, seccion: d.seccion, limitarPunta: d.limitarPunta ?? true,
    ...numeros(d, ['d', 'L', 'cabeza', 'nf', 'N', 'fsGlobal', 'kdc', ...(d.material === 'hormigon' ? ['fc'] : [])]),
    grupo: d.grupo ? numeros(d.grupo, ['nx', 'ny', 's']) : null,
    estratos: d.estratos.map(e => ({ nombre: e.nombre, tipo: e.tipo, negativa: e.negativa ?? false,
      ...numeros(e, ['espesor', 'gamma', 'gammaSat', ...(e.tipo === 'granular' ? ['phi', 'K', 'delta', 'Nq'] : ['cu', e.negativa ? 'cuResidual' : 'alfa'])]) })) };
}

function filasEstratos(estratos) {
  return [encabezado, ...estratos.map(e => columnas.map(k => k === 'negativa' ? (e[k] ? 'Sí' : 'No') : e[k] ?? ''))];
}

function estratosCsv(estratos) {
  const celda = v => {
    let texto = String(v);
    if (/^\s*[=+@-]/.test(texto) && typeof v === 'string') texto = "'" + texto;
    return /[;"\r\n]/.test(texto) ? '"' + texto.replace(/"/g, '""') + '"' : texto;
  };
  return '\uFEFF' + filasEstratos(estratos).map(f => f.map(celda).join(';')).join('\r\n') + '\r\n';
}

function plantillaExcel() {
  return escribirXlsx([{ nombre: 'Estratos', filas: filasEstratos(BASE.estratos),
    anchos: encabezado.map(t => Math.max(15, t.length + 3)), congelarFila1: true }]);
}

function importarEstratos(contenido) {
  const filas = (typeof contenido === 'string' ? filasTexto(contenido) : contenido)
    .filter(f => f.some(v => String(v ?? '').trim()));
  const cab = filas[0]?.map(v => String(v).split(' (')[0].trim().toLowerCase());
  const conCabecera = cab?.includes('tipo');
  const indices = columnas.map((k, i) => conCabecera ? cab.indexOf(k.toLowerCase()) : i);
  if (conCabecera) filas.shift();
  exigir(filas.length >= 1 && filas.length <= 12, 'Importe entre 1 y 12 estratos.');
  return filas.map((f, i) => {
    const e = {};
    columnas.forEach((k, j) => {
      const v = String(f[indices[j]] ?? '').trim();
      if (!v) return;
      if (k === 'nombre') e.nombre = v.replace(/^'(?=[=+@-])/, '');
      else if (k === 'tipo') {
        const t = v.toLowerCase();
        e.tipo = t === 'arcilla' ? 'cohesivo' : t === 'arena' ? 'granular' : t;
      } else if (k === 'negativa') {
        exigir(/^(sí|si|no|true|false|0|1)$/i.test(v), 'Fricción negativa inválida en estrato ' + (i + 1));
        e.negativa = /^(sí|si|true|1)$/i.test(v);
      } else {
        e[k] = numero(v);
        exigir(Number.isFinite(e[k]), 'Revise ' + k + ' en el estrato ' + (i + 1));
      }
    });
    exigir(['cohesivo', 'granular'].includes(e.tipo) && e.espesor != null && e.gamma != null &&
      (e.tipo === 'cohesivo' ? e.cu != null : e.phi != null), 'Faltan datos en el estrato ' + (i + 1));
    exigir(!e.negativa || e.tipo === 'cohesivo', 'La fricción negativa requiere arcilla.');
    return e;
  });
}

module.exports = { columnas, BASE, etiquetas, entradaPilote, estratosCsv, plantillaExcel, importarEstratos, filasEstratos };
