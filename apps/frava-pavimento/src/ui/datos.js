const { camposEnCm } = require('../../../frava-canal/src/draw/numero');
const { entradaMotor } = require('../../../frava-canal/src/costos/datosCostos');
const { valoresNumericos } = require('../../../frava-agua/src/ui/datosPoblacion');
const { PSI_MPA, CM_IN } = require('../calc/aashto93');
const { calcularFlexible } = require('../calc/flexible');
const { calcularRigido } = require('../calc/rigido');
const { calcularTransito } = require('../calc/transito');

const motores = {
  mecanicista: require('../calc/mecanicista').calcularMecanicista,
  drenaje: require('../calc/drenaje').calcularDrenaje,
  piso: require('../calc/piso').calcularPiso,
  pca: require('../calc/pca').calcularPca,
  flexible: calcularFlexible, rigido: calcularRigido, transito: calcularTransito,
  losa: require('../calc/losa').calcularLosa, juntas: require('../calc/juntas').calcularJuntas,
  pasadores: require('../calc/pasadores').calcularPasadores, amarre: require('../calc/amarre').calcularAmarre,
};
const eje = (cargaT, tipo = 'sencillo') => ({ tipo, cargaT });
const alabeo = { L: 4.5, W: 3.6, alphaT: 10.8, dTsuperior: -10, dTinferior: -4 };
const fatiga = { Sc: 4 };
const apoyo = { h: 0.25, E: 28, nu: 0.15, k: 27 };
const friccion = { gammaC: 22.5, f: 1.5 };
const inicial = {
  mecanicista: {
    W18: 4000000, R: 90, So: 0.44, Sw: 0.04, C: 1,
    carpeta: { h: 16.5, E: 2999.266, nu: 0.35 },
    base: { h: 15, E: 144.8442, nu: 0.35, tratamiento: 'granular' },
    subbase: { h: 19, E: 123.3677, nu: 0.35 },
    subrasante: { E: 35.59814, nu: 0.45 },
    carga: { a: 10.8, D: 32.4, q: 548.584 },
  },
  piso: {
    h: 180, fck: 30, k: 50, fR1: 2, fR4: 2.2,
    junta: { tipo: 'serrada', pasador: 16, separacion: 300, e: 5 }, retraccion: { L: 6, fy: 500 },
    cargas: [
      { nombre: 'Estantería espalda con espalda', tipo: 'puntual', apoyos: 2, x: 400, lado: 100, placa: 10, valor: 70, clase: 'estanteria', ubicacion: 'interior' },
      { nombre: 'Pata junto a junta', tipo: 'puntual', lado: 100, placa: 10, valor: 70, clase: 'estanteria', ubicacion: 'junta' },
      { nombre: 'Rueda de montacargas', tipo: 'puntual', lado: 180, valor: 30, clase: 'dinamica', ubicacion: 'borde' },
      { nombre: 'Bloques apilados', tipo: 'uniforme', valor: 40 },
      { nombre: 'Muro divisorio', tipo: 'lineal', valor: 12, ubicacion: 'interior' },
    ],
  },
  pca: {
    modo: 'dimensionar', k: 35, MR: 4.2, LSF: 1.1, juntas: 'trabazon', berma: true,
    transito: { tpdc: 120, crecimiento: 3, anios: 20 },
    ejes: [
      { tipo: 'simple', carga: 60, por1000: 900 }, { tipo: 'simple', carga: 110, por1000: 800 },
      { tipo: 'tandem', carga: 180, por1000: 250 }, { tipo: 'tridem', carga: 250, por1000: 60 },
    ],
  },
  losa: { ...apoyo, P: 44.5, a: 0.15 },
  juntas: { h: 0.20, E: 27, nu: 0.15, k: 100, L: 2.1, base: 'granular', alphaT: 9.5,
    dT: 30, epsilon: 0.0003, ...friccion },
  pasadores: { ...apoyo, P: 40, fc: 28, posicion: 'borde', separacion: 0.30, ancho: 3.6,
    Kc: 409, abertura: 2.5, Ed: 200000 },
  amarre: { h: 0.25, W: 3.6, diametro: 12.7, fy: 414, factorFr: 0.75, ...friccion },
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

const camposPca = {
  modo: ['Modo'], h: ['Espesor de losa', 'mm'], k: ['Reacción k', 'MN/m³'],
  MR: ['Módulo de rotura MR', 'MPa'], LSF: ['Factor de seguridad de carga LSF'],
  juntas: ['Transferencia en juntas'], berma: ['Berma de hormigón'],
  tipo: ['Subbase'], espesor: ['Espesor de subbase', 'mm'],
  camiones: ['Camiones totales en el carril'], tpdc: ['TPDC inicial en ambos sentidos', 'camiones/día'],
  crecimiento: ['Crecimiento anual', '%'], anios: ['Periodo', 'años'],
  direccion: ['Factor de dirección'], carril: ['Factor de carril'],
};

const campos = {
  k1: ['Constante k1', 'psi'], k2: ['Exponente k2'], humedad: ['Humedad'],
  tratamiento: ['Tratamiento'], tipo: ['Tipo'], meses: ['Duración', 'meses'],
  Qc: ['Compresión no confinada Qc a 7 días', 'MPa'], estabilidad: ['Estabilidad Marshall', 'kN'],
  MR: ['MR especificado', 'MPa'], CV: ['Coeficiente de variación CV', '%'], IQI: ['IQI'],
  porosidad: ['Porosidad efectiva', 'fracción'], permeabilidad: ['Permeabilidad', 'm/día'],
  bombeo: ['Bombeo', '%'], pendiente: ['Pendiente longitudinal', '%'], ancho: ['Ancho', 'm'],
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

const reglas = {
  valoresNumericos,
  textos: ['humedad', 'tratamiento', 'modo', 'juntas', 'berma', 'nombre', 'tipo', 'ubicacion', 'clase', 'pavimento', 'base', 'posicion'],
  opcional: (k, datos, grupo) => ['a', 'roca', 'IQI'].includes(k) ||
    (k === 'E' && 'meses' in datos) || (k === 'espesor' && grupo === 'carpeta'),
};

function calcular(tipo, datos) {
  if (tipo === 'costos') return require('./configCostos').calcular(datos);
  const entrada = entradaMotor(datos ?? {}, reglas);
  const salida = motores[tipo](entrada);
  if (salida.ok) {
    const r = salida.resultado;
    r.avisos = salida.avisos;
    r.notas = salida.notas;
  }
  return { entrada, ...salida, errores: salida.errores.map(errorSeparacion) };
}

const camposLosa = {
  h: ['Espesor de losa h', 'm'], E: ['Módulo del concreto E', 'GPa'], nu: ['Poisson ν'],
  k: ['Reacción k', 'MN/m³'], P: ['Carga P', 'kN'], a: ['Radio de contacto a', 'm'],
  L: ['Longitud L', 'm'], W: ['Ancho W', 'm'],
  alphaT: ['Expansión térmica αt', 'µm/m/°C'], dTsuperior: ['Variación superior', '°C'],
  dTinferior: ['Variación inferior', '°C'], Sc: campos.Sc, base: ['Base'],
  dT: ['Construcción menos mínima media mensual ΔT', '°C'], epsilon: ['Retracción ε'],
  gammaC: ['Peso unitario γc', 'kN/m³'], f: ['Fricción f'], posicion: ['Posición de la carga'],
  separacion: ['Separación entre centros', 'cm'], ancho: ['Ancho de losa', 'm'],
  Kc: ['Soporte del pasador Kc', 'GPa/m'], abertura: ['Abertura z', 'mm'],
  Ed: ['Módulo del acero Ed', 'MPa'], fc: campos.fc, diametro: ['Diámetro', 'mm'],
  fy: ['Fluencia fy', 'MPa'], factorFr: ['Factor de trabajo fr/fy'],
};

const camposPasadores = (datos, guardar = false) => camposEnCm(datos, camposLosa, guardar, 'm');

function errorSeparacion(texto) {
  return texto.replace('entre 0,2 y 0,6 m', 'entre 20 y 60 cm')
    .replace('separación de al menos 0,20 m', 'separación de al menos 20 cm')
    .replace('Separación debe estar entre 150 y 600.', 'Separación de pasadores debe estar entre 15 y 60 cm.');
}

const ejemplo = 'Ejemplo · MAR p. 45';
const apoyoMAR = { h: ejemplo, E: ejemplo, nu: ejemplo, k: ejemplo };
const friccionMAR = { gammaC: 'MAR p. 29', f: 'MAR p. 29' };
const termico = 'Ejemplo · MAR pp. 23–27';
const junta = 'Ejemplo · MAR p. 40';
const barra = 'Ejemplo · MAR p. 35';
const fuentes = {
  losa: { ...apoyoMAR, a: ejemplo, P: ejemplo, L: termico, W: termico, alphaT: termico,
    dTsuperior: termico, dTinferior: termico, Sc: 'FRAVA · ejemplo' },
  juntas: { h: termico, E: termico, nu: termico, k: termico, L: 'FRAVA · ejemplo',
    base: junta, dT: junta, alphaT: junta, epsilon: junta, ...friccionMAR },
  pasadores: { ...apoyoMAR, P: 'FRAVA · ejemplo', fc: 'FRAVA · ejemplo', posicion: 'MAR p. 65',
    separacion: 'PCA 1975 · MAR p. 66', ancho: termico, Kc: 'Valor superior del intervalo · MAR p. 62',
    abertura: 'Ejemplo · MAR p. 63', Ed: 'Ejemplo · MAR p. 63' },
  amarre: { h: barra, W: barra, diametro: barra, fy: barra, factorFr: 'FHWA · MAR p. 35', ...friccionMAR },
};

function origenLosa(tipo, k, valor) {
  const defecto = inicial[tipo][k] ?? (tipo === 'losa' ? alabeo[k] ?? fatiga[k] : undefined);
  return valor === defecto ? fuentes[tipo][k] : 'Usuario';
}

module.exports = { camposPasadores, errorSeparacion, motores, camposPca, inicial, campos, calcular, camposLosa, fuentes, origenLosa, alabeo, fatiga };
