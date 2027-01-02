// Espesores adoptados en cm. Tanto el detalle como el corredor usan estas capas.
function espesoresPavimento({ tipo, entrada, resultado }) {
  if (tipo === 'mecanicista') return [entrada.carpeta.h, entrada.base.h, entrada.subbase?.h ?? 0];
  if (tipo === 'flexible') return resultado.capas.map(c => c.D);
  return [resultado.D, 0, entrada.subbase?.espesor ?? 0];
}

function errorVia({ carriles, anchoCarril, bombeo, berma } = {}) {
  if (!Number.isSafeInteger(carriles) || carriles < 1) return 'Indique un número entero positivo de carriles.';
  if (!Number.isFinite(anchoCarril) || anchoCarril <= 0) return 'El ancho del carril debe ser positivo.';
  if (!Number.isFinite(bombeo) || bombeo < 0) return 'Ingrese el bombeo como porcentaje no negativo.';
  if (!Number.isFinite(berma) || berma < 0) return 'El ancho de berma debe ser no negativo.';
}

function civil3dPavimento(caso) {
  const error = errorVia(caso.via);
  if (error) throw new Error(error);
  const [pavimento, base, subbase] = espesoresPavimento(caso);
  const metros = cm => (cm / 100).toFixed(3);
  return [
    'Parametro,Valor,Unidad',
    'Subassembly,LaneSuperelevationAOR,',
    `Width,${caso.via.anchoCarril},m`,
    `Default Slope,${-caso.via.bombeo},%`,
    `Pave1 Depth,${metros(pavimento)},m`,
    'Pave2 Depth,0.000,m',
    `Base Depth,${metros(base)},m`,
    `Subbase Depth,${metros(subbase)},m`,
  ].join('\r\n') + '\r\n';
}

module.exports = { civil3dPavimento, espesoresPavimento, errorVia };
