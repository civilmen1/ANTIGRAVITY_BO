const { valoresNumericos } = require('../../../frava-agua/src/ui/datosPoblacion');
const { calcularDiagrama } = require('../calc/diagrama');
const { verificarColumna } = require('../calc/verificar');
const { calcularEsbeltez } = require('../calc/esbeltez');

const seccion = { b: 400, h: 400, fc: 25, fy: 420, refuerzoTransversal: 'estribos',
  barrasX: 3, barrasY: 3, diametro: 20, recubrimiento: 40, estribo: 10, cuantiaMax: 0.04 };
const inicial = {
  diagrama: seccion,
  verificar: { ...seccion, Pu: 900, Mux: 150, Muy: 0 },
  esbeltez: { b: 300, h: 300, fc: 25, lu: 4500, k: 1, Pu: 500, M2: 40, M1: 40, betaDns: 0.6, cargaTransversal: false },
};
const editable = { ayuda: 'parámetro de norma, editable' };
const campos = {
  b: ['Ancho b', 'mm'], h: ['Altura h', 'mm'], fc: ["Hormigón f'c", 'MPa'], fy: ['Acero fy', 'MPa'],
  refuerzoTransversal: ['Refuerzo transversal'], barrasX: ['Barras por cara X'], barrasY: ['Barras por cara Y'],
  diametro: ['Diámetro longitudinal', 'mm'], recubrimiento: ['Recubrimiento', 'mm'], estribo: ['Diámetro transversal', 'mm'],
  factorPnMax: ['Factor axial factorPnMax', '', editable], cuantiaMax: ['Cuantía máxima cuantiaMax', 'fracción', editable],
  Pu: ['Carga axial Pu', 'kN'], Mux: ['Momento Mux', 'kN·m'], Muy: ['Momento Muy', 'kN·m'],
  lu: ['Longitud libre lu', 'mm'], k: ['Factor de longitud efectiva k'], betaDns: ['Fracción sostenida βdns'],
  M1: ['Momento menor M1', 'kN·m', { teclado: 'numbers-and-punctuation', ayuda: 'Negativo en doble curvatura.' }],
  M2: ['Momento mayor M2', 'kN·m'], cargaTransversal: ['Carga transversal entre apoyos'],
};

function completar(d) {
  if (!d.refuerzoTransversal) return d;
  return { factorPnMax: d.refuerzoTransversal === 'espiral' ? 0.8 : 0.75, ...d };
}

const motores = { diagrama: calcularDiagrama, verificar: verificarColumna, esbeltez: calcularEsbeltez };
function calcular(tipo, datos) {
  const { refuerzoTransversal, cargaTransversal, ...numeros } = completar(datos);
  const valores = valoresNumericos(numeros, Object.keys(numeros));
  // Un campo borrado no debe activar un valor por defecto del motor.
  for (const k in valores) if (valores[k] == null) valores[k] = NaN;
  const { barrasX, barrasY, diametro, recubrimiento, estribo, ...entrada } = valores;
  if (tipo === 'esbeltez') entrada.cargaTransversal = cargaTransversal;
  else {
    entrada.refuerzoTransversal = refuerzoTransversal;
    entrada.armado = { barrasX, barrasY, diametro, recubrimiento, estribo };
  }
  const salida = motores[tipo](entrada);
  if (salida.ok) Object.assign(salida.resultado, { avisos: salida.avisos, notas: salida.notas });
  return { entrada, ...salida };
}

module.exports = { inicial, campos, completar, calcular };
