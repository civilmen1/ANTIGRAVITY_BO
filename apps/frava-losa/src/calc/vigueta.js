const { positivo, enRango } = require('../../../frava-agua/src/calc/tanque');
const { exigir, resolverCaso } = require('../../../frava-muro/src/calc/empujes');
const { refuerzoTemperatura } = require('./tramo');
const { catalogo, series: nombres, vigueta } = require('./catalogoSobopret');
const { notasVigueta } = require('./notas');

const KN_POR_KG = 9.80665 / 1000;

function verificarVigueta({ paso, h, ln, apoyo, fc = 21, cargaMuerta = 0, cargaViva,
  factorMuerta = 1.2, factorViva = 1.6, serie: pedida }) {
  const indice = catalogo.findIndex(f => f.paso === paso && f.h === h);
  exigir(indice >= 0, 'La combinación de paso y altura no figura en la ficha SOBOPRET.');
  const fila = catalogo[indice];
  exigir([ln, apoyo, factorMuerta, factorViva].every(positivo),
    'La luz, la entrega en cada apoyo y los factores de carga deben ser positivos.');
  exigir(enRango(fc, 17, 70), 'La resistencia del hormigón de la carpeta debe estar entre 17 y 70 MPa.');
  exigir(enRango(cargaMuerta, 0, Infinity) && enRango(cargaViva, 0, Infinity), 'Las cargas deben ser no negativas.');
  exigir(pedida == null || nombres.includes(pedida), 'La serie solicitada no figura en la ficha SOBOPRET.');
  exigir(pedida == null || fila.momentos[pedida] !== null,
    'No se usa VT50 para paso 710 mm y altura 170 mm porque la ficha indica un momento menor que para VT40.');

  // Flexión por metro de losa. Cada alternativa tiene su propio peso y demanda.
  const evaluaciones = catalogo.map(({ tipo, paso, h, peso, hormigon, momentos }) => {
    const pesoPropio = peso * KN_POR_KG;
    const qu = factorMuerta * (pesoPropio + cargaMuerta) + factorViva * cargaViva;
    const Mu = qu * ln ** 2 / 8;
    const series = Object.fromEntries(nombres.map(s => {
      const momento = momentos[s] === null ? null : momentos[s] * KN_POR_KG;
      return [s, { momento, cumple: momento !== null && momento >= Mu }];
    }));
    const serie = nombres.find(s => series[s].cumple) ?? null;
    return { qu, series, alternativa: { tipo, paso, h, pesoPropio, Mu, hormigon, serie } };
  });
  const alternativas = evaluaciones.map(e => e.alternativa);
  const { qu, series, alternativa: { pesoPropio, Mu, serie: serieMinima } } = evaluaciones[indice];
  const serie = pedida ?? serieMinima;
  const cumpleFlexion = serie !== null && series[serie].cumple;

  // Cortante por nervio en kN. Al retirar el complemento trabaja todo el paso.
  const wu = qu * paso / 1000;
  const Vu = wu * ln / 2;
  const d = 0.8 * h;
  const bw = paso - fila.anchoComplemento;
  const resistenciaPorMm = 0.75 * 0.17 * Math.sqrt(fc) * d / 1000;
  const phiVc = resistenciaPorMm * bw;
  const phiVcMacizo = resistenciaPorMm * paso;
  const cumpleCortante = Vu <= phiVcMacizo;
  const macizado = Math.max(0, Math.ceil((Vu - phiVc) / wu * 20 - 1e-9) / 20);
  const largoVigueta = ln + 2 * apoyo / 1000;
  const cumpleLargo = largoVigueta <= vigueta.largoMaximo + 1e-9;
  const cantidades = { viguetas: (fila.tipo === 'doble' ? 2 : 1) * 1000 / paso,
    complementos: 1000 / paso, hormigon: fila.hormigon };

  return { tipoVigueta: fila.tipo, altoComplemento: fila.altoComplemento, anchoComplemento: fila.anchoComplemento,
    pesoPropio, qu, Mu, series, serieMinima, serie, momentoSerie: series[serie]?.momento ?? null,
    wu, Vu, d, bw, phiVc, phiVcMacizo, macizado, largoVigueta, largoMaximo: vigueta.largoMaximo,
    loseta: refuerzoTemperatura(50, 420), cantidades, alternativas, cumpleFlexion, cumpleCortante, cumpleLargo,
    cumple: cumpleFlexion && cumpleCortante && cumpleLargo };
}

function calcularVigueta(datos) {
  const salida = resolverCaso(datos, verificarVigueta);
  const { resultado: r, notas, avisos } = salida;
  if (!r) return salida;
  notas.push(...notasVigueta);
  if (r.series.VT50.momento === null) avisos.push(
    'Se excluye VT50 porque su momento en la ficha es menor que el de VT40 para el mismo paso y altura.');
  if (!r.serieMinima) avisos.push('Ninguna serie alcanza el momento mayorado para este paso y altura.');
  else if (!r.cumpleFlexion) avisos.push(`La serie elegida no cumple a flexión. La mínima es ${r.serieMinima}.`);
  if (r.macizado > 0) avisos.push(
    `Macizar ${r.macizado.toFixed(2).replace('.', ',')} m desde cada apoyo. La carga no incluye el peso adicional del macizado.`);
  if (!r.cumpleCortante) avisos.push('El cortante supera la resistencia incluso con la sección maciza.');
  if (!r.cumpleLargo) avisos.push('El largo con ambas entregas supera el máximo de 8,50 m.');
  return salida;
}

module.exports = { calcularVigueta };
