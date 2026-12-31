const { configurarCostos } = require('../../../frava-canal/src/costos/datosCostos');
const { num } = require('../../../frava-canal/src/draw/numero');
const { valoresNumericos } = require('../../../frava-agua/src/ui/datosPoblacion');
const { campos } = require('./datos');

const origenes = { armado: 'Muro armado', gravedad: 'Muro de gravedad', gavion: 'Gaviones' };
const procedencia = tipo => ({
  armado: 'Se exige que cumplan el armado y la estabilidad del mismo muro en voladizo. Se verifican vuelco, deslizamiento, excentricidad y presión con los criterios iniciales y con qadm también para sismo.',
  gravedad: 'Se verifica la estabilidad exterior del muro de gravedad.',
  gavion: 'Se verifican la estabilidad exterior y las juntas entre hiladas.',
})[tipo];
function avisos({ alternativas }) {
  if (!Array.isArray(alternativas)) return [];
  const mensajes = [];
  if (alternativas.some(a => a?.origen && a.partidas?.length))
    mensajes.push('Las cantidades son por metro de muro y no incluyen excavación, relleno, drenaje ni juntas. Agrégalos como partidas si cambian entre alternativas.');
  const muros = alternativas.filter(a => a?.condiciones);
  const diferencias = [];
  for (const k of ['H', 'gamma', 'phi', 'i', 'q', 'kh', 'qadm']) {
    const [base, ...resto] = muros.filter(a => Number.isFinite(a.condiciones[k]));
    const distinta = resto.find(a => Math.abs(a.condiciones[k] - base.condiciones[k]) > 1e-9);
    if (!distinta) continue;
    const [nombre, unidad] = campos[k];
    const valor = a => Number(num(a.condiciones[k])) + (unidad ? ' ' + unidad : '') + ' en «' + a.nombre + '»';
    diferencias.push(nombre + ': ' + valor(base) + ', ' + valor(distinta));
  }
  if (diferencias.length) mensajes.push('Las condiciones de diseño no son iguales · ' + diferencias.join('; ') +
    '. Compara muros que resuelvan el mismo tramo.');
  return mensajes;
}

module.exports = configurarCostos({
  valoresNumericos, origenes, procedencia, avisos, espesores: false, usarEspacioLibre: true,
  vacio: { precios: {}, alternativas: [{ nombre: origenes.armado }, { nombre: origenes.gravedad }] },
  faltan: 'Faltan período, tasa y fuente, moneda, fecha y fuente de precios, inversiones y nivel de servicio.',
});
