const { configurarPorCantidad, conTransferencia } = require('../../../frava-canal/src/costos/datosCostos');
const { num } = require('../../../frava-canal/src/draw/numero');
const { valoresNumericos } = require('../../../frava-agua/src/ui/datosPoblacion');
const { numero } = require('../../../frava-agua/src/calc/tablaPuntos');
const { base, exposicionBase } = require('../calc/mezcla');
const { nombres } = require('../calc/resistenciaMedia');
const { categorias } = require('../calc/asfaltoTablas');

const baseCostos = 'por m³ de mezcla';
const exposiciones = Object.keys(exposicionBase);
const config = configurarPorCantidad({
  baseCostos, valoresNumericos,
  origenes: ['Alternativa 1', 'Alternativa 2'],
  nombreDiseno: a => a.nombre,
  tituloOrigen: origen => origen.startsWith('asfalto-') ? 'Mezcla asfáltica' : 'Diseño de la mezcla',
  procedencia: () => 'Cantidades ' + baseCostos + '.',
  campos: {
    fc: ['Resistencia', 'MPa'], asentamiento: ['Asentamiento máximo', 'mm'],
    ...Object.fromEntries(exposiciones.map(k => [k, ['Exposición ' + k]])),
    transito: ['Tránsito', '(1 liviano, 2 medio, 3 pesado)'],
  },
  recomendacion: 'Compara mezclas con la misma exigencia: resistencia, asentamiento, exposición y tránsito.',
  alcance: 'Las cantidades son por m³ de mezcla y solo de materiales. No incluyen aditivos, mezclado, transporte, colocación, compactación ni curado. Agrégalos como partidas si cambian entre alternativas.',
  avisosExtra(alternativas) {
    const avisos = [];
    const aditivo = alternativas.filter(a => a.origen.startsWith('hormigon-reductor-'));
    if (aditivo.length) avisos.push('La mezcla usa aditivo reductor de agua. Agrega su costo en ' +
      aditivo.map(a => '«' + a.nombre + '»').join(', ') + '.');
    const asfaltos = alternativas.filter(a => a.origen.startsWith('asfalto-'));
    if (new Set(asfaltos.map(a => a.origen.split('-')[1])).size > 1)
      avisos.push('Las mezclas asfálticas se verificaron con criterios distintos.');
    if (asfaltos.length && alternativas.some(a => a.origen.startsWith('hormigon-')))
      avisos.push('Hay mezclas de hormigón y asfálticas. Un m³ de cada una no presta el mismo servicio: compara estructuras completas en Pavimento.');
    avisos.push('Si una mezcla dura menos, agrega su rehabilitación. El menor costo por m³ no basta para elegir.');
    return avisos;
  },
});

function alternativaHormigon(datos, r) {
  const d = { ...base, ...datos };
  const q = r?.dosificaciones[d.regla];
  if (!q) return null;
  const c = d.cementante ?? {};
  const decisiones = [d.regla, d.ejecucion, d.tmn, d.formaGrava, d.reduccionAgua, d.aireIncorporado,
    d.metodoArena, d.ajusteGrava, d.cementoMinimo, d.moduloFinura, c.tipo, c.puzolana, c.escoria, c.humo,
    c.adicionEnObra, d.arena.pesoEspecifico, d.arena.pesoCompactado, d.grava.pesoEspecifico, d.grava.pesoCompactado];
  const aditivo = d.reduccionAgua > 0;
  const origen = (aditivo ? 'hormigon-reductor-' : 'hormigon-') + JSON.stringify(decisiones);
  const nombre = 'Hormigón · ' + nombres[d.regla] + ' · TMN ' + d.tmn + ' mm' +
    (aditivo ? ' · −' + num(d.reduccionAgua, 'dato') + ' % de agua' : '');
  const condiciones = { fc: d.fc, asentamiento: Number(d.asentamiento.split('-')[1]) };
  for (const k of exposiciones) condiciones[k] = Number(d.exposicion[k]?.[1] ?? 0);

  const factor = 1 + d.desperdicio / 100;
  const partidas = [{ clave: 'cemento', concepto: 'Cemento (bolsa de 50 kg)', cantidad: q.bolsas * factor, unidad: 'bolsa' }];
  for (const [k, concepto] of [['arena', 'Arena'], ['grava', 'Grava']]) {
    const peso = d[k].pesoSuelto;
    const unidad = peso ? 'm³' : 'kg';
    const cantidad = peso ? q[k + 'Seca'] / peso : q[k + 'Humeda'];
    // Una tarifa por volumen no se conserva si el árido pasa a cobrarse por peso.
    partidas.push({ clave: k + '-' + unidad, concepto, cantidad: cantidad * factor, unidad });
  }
  partidas.push({ clave: 'agua', concepto: 'Agua', cantidad: q.aguaCorregida / 1000 * factor, unidad: 'm³' });
  return { origen, nombre, condiciones, cumple: r.cumple, partidas };
}

function alternativaAsfalto({ criterio = 'ms2', capa = 'rodadura', transito = 'pesado', aridos, desperdicio = 0 }, r) {
  if (!r?.dosificacion.length) return null;
  const materiales = aridos.map(a => [a.nombre, a.proporcion, a.gsb]);
  const origen = 'asfalto-' + criterio + '-' + capa + '-' + JSON.stringify(materiales);
  const nombre = 'Asfáltica · ' + capa + ' · ' + Number(num(r.diseno.pb)) + ' % de asfalto';
  const condiciones = { transito: categorias.indexOf(transito) + 1 };
  const partidas = r.dosificacion.map(({ nombre, m3 }, i) => ({
    clave: 'material-' + i, concepto: nombre, cantidad: m3 / 1000 * (1 + desperdicio / 100), unidad: 't',
  }));
  return { origen, nombre, condiciones, cumple: r.cumple, partidas };
}

module.exports = { ...conTransferencia(config, (_, { condiciones, cumple, partidas }) =>
  ({ condiciones, cumple, partidas }), numero), alternativaHormigon, alternativaAsfalto };
