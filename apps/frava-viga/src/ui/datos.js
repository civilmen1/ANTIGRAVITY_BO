const { valoresNumericos } = require('../../../frava-agua/src/ui/datosPoblacion');
const { calcularFlexion } = require('../calc/flexion');
const { calcularCortante } = require('../calc/cortante');
const { calcularFlecha } = require('../calc/flecha');

const motores = { flexion: calcularFlexion, cortante: calcularCortante, flecha: calcularFlecha };
const base = { b: 300, h: 500, fc: 25, fy: 420, recubrimiento: 40, estribo: 10, diametro: 16 };
const inicial = {
  flexion: { ...base, Mu: 150 },
  cortante: { ...base, Vu: 180, fyt: 420, ramas: 2 },
  flecha: { ...base, diametro: 20, L: 6, wD: 15, wL: 10, barras: 4, fraccionSostenida: 0,
    xi: 2, AsCompresion: 0, limiteViva: 360, limiteTotal: 240 },
};

const campos = {
  b: ['Ancho b', 'mm'], h: ['Altura h', 'mm'], fc: ['Resistencia del hormigón f’c', 'MPa'],
  fy: ['Fluencia del acero fy', 'MPa'], recubrimiento: ['Recubrimiento', 'mm'],
  estribo: ['Diámetro del estribo', 'mm'], diametro: ['Diámetro de barra db', 'mm'],
  Mu: ['Momento mayorado Mu', 'kN·m'], barras: ['Barras de tracción'],
  Vu: ['Cortante mayorado Vu', 'kN'], fyt: ['Fluencia del estribo fyt', 'MPa'], ramas: ['Ramas del estribo'],
  L: ['Luz L', 'm'], wD: ['Carga muerta wD', 'kN/m'], wL: ['Carga viva wL', 'kN/m'],
  fraccionSostenida: ['Fracción sostenida de carga viva', '0 a 1'], xi: ['Factor de duración ξ'],
  AsCompresion: ['Acero de compresión As′', 'mm²'],
  limiteViva: ['Divisor de L para carga viva'], limiteTotal: ['Divisor de L para flecha total'],
};

function calcular(tipo, datos) {
  const entrada = valoresNumericos(datos, Object.keys(datos));
  if (tipo === 'flexion' && entrada.barras === undefined) delete entrada.barras;
  // Una casilla borrada debe producir un error, incluso si el motor tiene un valor por defecto.
  for (const k of Object.keys(entrada)) if (entrada[k] === undefined) entrada[k] = NaN;
  const salida = motores[tipo](entrada);
  if (salida.ok) Object.assign(salida.resultado, { avisos: salida.avisos, notas: salida.notas });
  return { entrada, ...salida };
}

module.exports = { inicial, campos, calcular };
