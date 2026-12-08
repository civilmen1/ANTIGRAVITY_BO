const { INCREMENTO_DOTACION, K1 } = require('../calc/poblacion');

const { CLASES_PRESION, DIAMETROS_PVC } = require('../calc/tuberias');

const OPCIONES_PRESION = CLASES_PRESION.map(([clase, presion]) => [String(presion), `Clase ${clase}`]);
const OPCIONES_DIAMETRO = DIAMETROS_PVC.map(([, mm]) => String(mm));

function variablesAduccion(d) {
  const variables = [{ campo: 'presionTrabajo', opciones: OPCIONES_PRESION.map(([presion]) => presion) }];
  if (d.Dmm) variables.push({ campo: 'Dmm', opciones: OPCIONES_DIAMETRO });
  if (d.Dmm && d.D2mm) variables.push({ campo: 'D2mm', opciones: OPCIONES_DIAMETRO });
  return variables;
}

function variablesPoblacion({ rangoDotacion, rangoK2 }) {
  const variables = [
    { campo: 'd', min: INCREMENTO_DOTACION[0], max: INCREMENTO_DOTACION[1], paso: 0.01 },
    { campo: 'k1', min: K1[0], max: K1[1], paso: 0.01 },
  ];
  if (rangoDotacion) {
    const [min, max] = rangoDotacion;
    variables.unshift({ campo: 'Do', min, max, paso: 1 });
  }
  if (rangoK2) {
    const [max, min] = rangoK2;
    variables.push({ campo: 'k2', min, max, paso: 0.01 });
  }
  return variables;
}

module.exports = { variablesPoblacion, variablesAduccion, OPCIONES_PRESION };
