const { configurarPorCantidad } = require('../../../frava-canal/src/costos/datosCostos');
const { valoresNumericos } = require('../../../frava-agua/src/ui/datosPoblacion');
const { campos } = require('./datos');
const { OBRAS } = require('./menu');

module.exports = configurarPorCantidad({
  valoresNumericos,
  origenes: ['Alternativa 1', 'Alternativa 2'],
  nombreDiseno: a => a.nombre,
  tituloOrigen: origen => OBRAS.find(o => origen.startsWith(o.id + '-'))?.titulo,
  procedencia: () => 'Cantidades por viga.',
  avisoLimite: 'Caben seis alternativas. No se llevó ninguna. Quita alternativas o selecciona menos secciones.',
  campos: { L: campos.L, apoyos: ['Apoyos'], wD: campos.wD, wL: campos.wL,
    Mu: ['Momento Mu', 'kN·m'], Vu: ['Cortante Vu', 'kN'] },
  recomendacion: 'Compara vigas de la misma luz y con las mismas cargas. El peso propio puede cambiar Mu y Vu entre secciones.',
  alcance: 'Las cantidades son por viga de un tramo y no incluyen anclajes, empalmes, ganchos ni apuntalamiento. Agrégalos como partidas si cambian entre alternativas.',
  avisosExtra(alternativas) {
    const avisos = [];
    if (alternativas.some(a => a.origen.startsWith('alternativas-')))
      avisos.push('El acero de Alternativas incluye estribos de dos ramas con fyt = fy, separados por el cortante del apoyo en toda la luz.');
    if (alternativas.some(a => a.origen.startsWith('plano-')))
      avisos.push('Plano de la viga no verifica la flecha. Compruébala en Flecha.');
    if (alternativas.some(a => /-(T|L)-/.test(a.origen)))
      avisos.push('En secciones T y L se cuenta el alma con la altura total. El resto de la losa no se incluye.');
    return avisos;
  },
});
