const { valoresNumericos } = require('../../../frava-agua/src/ui/datosPoblacion');
const { calcularZapata } = require('../calc/zapata');
const { dimensionarZapata } = require('../calc/dimensionar');

const comunes = {
  cx: 0.4, cy: 0.4, PD: 350, PL: 200, MxD: 0, MxL: 0, MyD: 0, MyL: 0,
  fc: 25, fy: 420, gammaHormigon: 24, recubrimiento: 75, diametro: 16,
  qadm: 196, Df: 1.5, gammaSuelo: 18,
};
const inicial = {
  verificar: { B: 2, L: 2, h: 0.5, ...comunes },
  dimensionar: { relacion: 1, hMin: 0.3, ...comunes },
};

const campos = {
  B: ['Ancho B', 'm'], L: ['Largo L', 'm'], h: ['Altura h', 'm'],
  relacion: ['Relación L/B'], hMin: ['Altura inicial hMin', 'm'],
  cx: ['Lado de columna cx', 'm'], cy: ['Lado de columna cy', 'm'],
  PD: ['Carga muerta PD', 'kN'], PL: ['Carga viva PL', 'kN'],
  MxD: ['Momento muerto MxD', 'kN·m'], MxL: ['Momento vivo MxL', 'kN·m'],
  MyD: ['Momento muerto MyD', 'kN·m'], MyL: ['Momento vivo MyL', 'kN·m'],
  fc: ['Resistencia de la zapata f′c', 'MPa'], fcColumna: ['Resistencia de la columna f′c', 'MPa'],
  fy: ['Fluencia del acero fy', 'MPa'], gammaHormigon: ['Peso unitario del hormigón', 'kN/m³'],
  recubrimiento: ['Recubrimiento', 'mm'], diametro: ['Diámetro de barra', 'mm'],
  qadm: ['Presión admisible bruta qadm', 'kPa'], Df: ['Profundidad Df', 'm'],
  gammaSuelo: ['Peso unitario del suelo', 'kN/m³'],
};

// La resistencia de la columna sigue a la de la zapata hasta que se edita.
const completar = d => ({ fcColumna: d.fc, ...d });

function calcular(tipo, datos) {
  const d = completar(datos);
  const entrada = valoresNumericos(d, Object.keys(d));
  for (const k of Object.keys(entrada)) if (entrada[k] == null) entrada[k] = NaN;
  const motor = tipo === 'dimensionar' ? dimensionarZapata : calcularZapata;
  return { entrada, ...motor(entrada) };
}

module.exports = { campos, inicial, completar, calcular };
