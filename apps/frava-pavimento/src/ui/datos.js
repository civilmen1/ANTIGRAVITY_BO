const { valoresNumericos } = require('../../../frava-agua/src/ui/datosPoblacion');
const { enRango } = require('../../../frava-agua/src/calc/tanque');
const { PSI_MPA, CM_IN } = require('../calc/aashto93');
const { calcularFlexible } = require('../calc/flexible');
const { calcularRigido } = require('../calc/rigido');
const { calcularTransito } = require('../calc/transito');

const motores = { flexible: calcularFlexible, rigido: calcularRigido, transito: calcularTransito };
const eje = (cargaT, tipo = 'sencillo') => ({ tipo, cargaT });
const inicial = {
  flexible: {
    W18: 2139916, R: 80, So: 0.49, pi: 4.2, pt: 2.5, Mr: 18641 / PSI_MPA,
    carpeta: { a: 0.42 }, base: { E: 37050 / PSI_MPA, a: 0.12, m: 1.1 },
    subbase: { E: 37050 / PSI_MPA, a: 0.11, m: 1.1 }, redondeo: 1, subbaseMin: 4 * CM_IN,
  },
  rigido: {
    W18: 5970149, R: 90, So: 0.342, pi: 4.5, pt: 1.5, Sc: 650 / PSI_MPA,
    Ec: 4e6 / PSI_MPA, J: 3.2, Cd: 1, Mr: 5161 / PSI_MPA,
    subbase: { espesor: 6 * CM_IN, E: 15000 / PSI_MPA }, roca: 1.5, LS: 1,
  },
  transito: {
    pavimento: 'flexible', SN: 3, pt: 2.5, anios: 20, crecimiento: 0.03, DS: 0.5, DL: 1,
    // TESA-9, Cuadro 9.2. Los aforos y la tasa son ilustrativos.
    vehiculos: [
      { nombre: 'Buses grandes', tmda: 30, ejes: [eje(6), eje(11)] },
      { nombre: 'Camión mediano', tmda: 40, ejes: [eje(6), eje(11)] },
      { nombre: 'Camión grande 2 ejes', tmda: 20, ejes: [eje(6), eje(18, 'tandem')] },
      { nombre: 'Camión grande 3 ejes', tmda: 15, ejes: [eje(7), eje(15, 'tandem'), eje(18, 'tandem')] },
      { nombre: 'Camión articulado', tmda: 10, ejes: [eje(7), eje(15, 'tandem'), eje(23, 'tridem')] },
    ],
  },
};

const campos = {
  W18: ['Tránsito de diseño W18', 'ejes'], R: ['Confiabilidad R', '%'],
  So: ['Desviación estándar So'], pi: ['Serviciabilidad inicial pi'], pt: ['Serviciabilidad final pt'],
  Mr: ['Módulo resiliente de subrasante Mr', 'MPa'], CBR: ['CBR', '%'],
  E: ['Módulo E', 'MPa'], a: ['Coeficiente a'], m: ['Drenaje m'],
  redondeo: ['Paso de redondeo', 'cm'], subbaseMin: ['Subbase mínima', 'cm'],
  Sc: ['Módulo de rotura promedio S’c', 'MPa'], Ec: ['Módulo del concreto Ec', 'MPa'],
  fc: ['Resistencia f’c', 'MPa'], J: ['Transferencia de carga J'], Cd: ['Drenaje Cd'],
  k: ['Reacción de diseño k', 'MPa/m'], espesor: ['Espesor', 'cm'],
  roca: ['Profundidad de roca', 'm'], LS: ['Pérdida de soporte LS'],
  pavimento: ['Pavimento'], SN: ['SN supuesto'], D: ['Losa supuesta D', 'cm'],
  anios: ['Periodo de diseño', 'años'], crecimiento: ['Crecimiento anual', 'fracción'],
  DS: ['Distribución por sentido DS'], DL: ['Distribución por carril DL'],
  tmda: ['TMDA', 'veh/día'], cargaT: ['Carga del grupo', 't'],
};

// El formulario conserva el texto mientras se edita. Solo se omiten los opcionales vacíos.
function entradaMotor(datos) {
  if (Array.isArray(datos)) return datos.map(entradaMotor);
  const entrada = {};
  for (const [k, valor] of Object.entries(datos)) {
    if (typeof valor === 'object') entrada[k] = entradaMotor(valor);
    else if (['nombre', 'tipo', 'pavimento'].includes(k)) entrada[k] = valor;
    else {
      const n = valoresNumericos(datos, [k])[k];
      if (n == null && ['a', 'roca'].includes(k)) continue;
      entrada[k] = n ?? NaN;
    }
  }
  return entrada;
}

function calcular(tipo, datos) {
  const entrada = entradaMotor(datos);
  const salida = motores[tipo](entrada);
  if (salida.ok) {
    const r = salida.resultado;
    r.avisos = salida.avisos;
    r.notas = salida.notas;
    if (tipo === 'rigido') r.cumple = enRango(r.Dreq / CM_IN, 5, 14);
  }
  return { entrada, ...salida };
}

module.exports = { inicial, campos, calcular };
