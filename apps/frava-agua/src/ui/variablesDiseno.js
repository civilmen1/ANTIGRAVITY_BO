const { INCREMENTO_DOTACION, K1 } = require('../calc/poblacion');
const { maximoRegulacion } = require('../calc/tanque');
const { DIAMETROS: DIAMETROS_SANITARIO } = require('../calc/sanitario');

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

// El límite mantiene los índices de la malla en el rango de enteros seguros.
const mallaPositiva = (campo, paso) => ({ campo, min: paso, max: Number.MAX_SAFE_INTEGER * paso, paso });

function variablesTanque(d) {
  return [
    { campo: 'C', min: 15, max: maximoRegulacion(d.alimentacion), paso: 1 },
    mallaPositiva('H', 0.1),
    ...(d.forma === 'rectangular' ? [mallaPositiva('relacion', 0.1)] : []),
  ];
}

const variablesRompePresion = [
  { campo: 'tiempo', min: 5, max: 10, paso: 1 },
  mallaPositiva('H', 0.05),
];

module.exports = { variablesPoblacion, variablesAduccion, variablesTanque, variablesRompePresion, OPCIONES_PRESION };

function variablesRed(tramos) {
  return tramos.map(({ Dmin }, i) => ({
    campo: `diametro${i}`, opciones: OPCIONES_DIAMETRO.filter((mm) => Number(mm) / 1000 >= Dmin),
  }));
}
module.exports.variablesRed = variablesRed;

function variablesSanitario(tramos) {
  return [
    { campo: 'C', min: 60, max: 80, paso: 1 },
    { campo: 'CE', min: 5, max: 10, paso: 1 },
    ...tramos.map((_, i) => ({
      campo: `diametro${i}`, opciones: DIAMETROS_SANITARIO.map(String),
      visible: (datos) => Boolean(datos[`diametro${i}`]),
    })),
  ];
}
module.exports.variablesSanitario = variablesSanitario;

function variablesPluvial(tramos, superficie, diametros) {
  const variables = superficie && superficie.min < superficie.max
    ? [{ campo: 'C', min: superficie.min, max: superficie.max, paso: 0.01 }] : [];
  return variables.concat(tramos.map((t) => ({
    campo: `diametro-${t.id}`, opciones: diametros.map(String),
    visible: (d) => Boolean(d[`diametro-${t.id}`]),
  })));
}

function variablesSumidero(tipo) {
  return tipo === 'reja' ? [] : [{ campo: 'ventana', min: 0.60, max: 1.50, paso: 0.05 }];
}

module.exports.variablesPluvial = variablesPluvial;
module.exports.variablesSumidero = variablesSumidero;

function variablesCaptacion(tipo) {
  const { DIAMETROS } = require('../calc/captacion');
  const opciones = DIAMETROS.map(String);
  return ['Dc', ...(tipo === 'ladera' ? ['dPantalla'] : []), 'Drebose'].map((campo) => ({ campo, opciones }));
}

module.exports.variablesCaptacion = variablesCaptacion;
