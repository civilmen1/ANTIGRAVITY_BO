const { conTransferencia } = require('../../../frava-canal/src/costos/datosCostos');
const { num } = require('../../../frava-canal/src/draw/numero');
const { numero } = require('../../../frava-agua/src/calc/tablaPuntos');
const { positivo } = require('../../../frava-agua/src/calc/tanque');
const { planillaViga } = require('../draw/acerosViga');
const { compararSecciones } = require('./datos');
const { calcularPlano } = require('./plano');
const config = require('./configCostos');

function alternativaViga(desde, { f, c, armado }, condiciones, cumpleFlexion) {
  const { forma = 'rectangular', b, bw = b, h, hf, bf, alaLibre, fc, fy } = f.entrada;
  const { L } = condiciones;
  const ala = forma === 'aislada' ? [hf, bf] : forma === 'rectangular' ? [] : [hf, alaLibre];
  const origen = [desde, forma, bw, h, ...ala, fc].join('-');
  const letra = { rectangular: '', T: 'T ', L: 'L ', aislada: 'T aislada ' }[forma];
  const nombre = 'f′c ' + num(fc, 'dato') + ' MPa · ' + letra + Number(num(bw)) + ' × ' + Number(num(h));
  const area = bw * h + (forma === 'aislada' ? (bf - bw) * hf : 0);
  const perimetro = { rectangular: bw + 2 * h, T: bw + 2 * (h - hf),
    L: bw + 2 * h - hf, aislada: bf + 2 * h }[forma];
  const acero = armado ? planillaViga(armado).total : null;
  return { origen, nombre, condiciones, cumple: cumpleFlexion && !!c?.resultado?.cumple, partidas: [
    { clave: 'hormigon', concepto: 'Hormigón f′c = ' + num(fc, 'dato') + ' MPa', cantidad: area * L / 1e6, unidad: 'm³' },
    { clave: 'refuerzo', concepto: 'Acero de refuerzo fy = ' + num(fy, 'dato') + ' MPa', cantidad: acero, unidad: 'kg' },
    { clave: 'encofrado', concepto: 'Encofrado', cantidad: perimetro * L / 1000, unidad: 'm²' },
  ] };
}

function alternativaPlano(plano) {
  const { f, luz: L, Vu } = plano;
  if (!f.ok || !positivo(L) || !Number.isFinite(Vu) || Vu < 0) return null;
  return alternativaViga('plano', plano, { L, Mu: f.entrada.Mu, Vu }, f.resultado.cumple);
}

function alternativaFila(d, fila) {
  if (fila?.estado !== 'cumple') return null;
  const { L, apoyo, wD, wL, fy, recubrimiento, estribo, separacionCapas } = d;
  const { seccion, h, fc, diametro, Mu, Vu, barras: [n1, n2] } = fila;
  const plano = calcularPlano({ ...d.secciones[seccion], L, h, fc, fy, recubrimiento, estribo,
    separacionCapas, diametro, Mu, Vu, n1, n2, ramas: 2, fyt: fy });
  return alternativaViga('alternativas', plano, { L, apoyos: apoyo === 'simple' ? 2 : 1, wD, wL }, true);
}

function disenoViga({ desde, datos, fila }) {
  let resultado = null;
  if (desde === 'plano') resultado = alternativaPlano(calcularPlano(datos));
  if (desde === 'alternativas') {
    const caso = compararSecciones(datos);
    if (!caso.ok) return caso;
    resultado = alternativaFila(caso.entrada, caso.resultado.filas[fila]);
  }
  return { ok: !!resultado, resultado, errores: resultado ? [] : ['Revisa el plano o elige una fila que cumpla.'] };
}

const transferencia = conTransferencia(config, (_, { condiciones, cumple, partidas }) =>
  ({ condiciones, cumple, partidas }), numero);

// Cada paso genera una copia. Solo se guarda si cabe el conjunto completo.
function llevarDiseno(datos, elegidas) {
  for (const a of elegidas) {
    datos = transferencia.llevarDiseno(datos, a.origen, a);
    if (!datos) return null;
  }
  return datos;
}

module.exports = { ...transferencia, llevarDiseno, alternativaPlano, alternativaFila, disenoViga };
