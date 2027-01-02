const { valoresNumericos } = require('./datosPoblacion');
const { PIEZAS, calcularBombeo } = require('../calc/bombeo');
const { MATERIALES } = require('../calc/tuberias');

const fabricante = { ayuda: 'El valor del ejemplo debe reemplazarse por el dato del fabricante.' };
const etiquetas = {
  Qmaxd: ['Caudal máximo diario', 'L/s'], horas: ['Bombeo diario', 'h'], habitantes: ['Población', 'hab'],
  unidades: ['Unidades activas'], cotaMinima: ['Nivel mínimo del agua', 'm'], cotaBomba: ['Eje de la bomba', 'm'],
  cotaLlegada: ['Cota de llegada', 'm'], residual: ['Presión residual', 'm'], altitud: ['Altitud', 'm'],
  temperatura: ['Temperatura', '°C'], Ds: ['Diámetro interior de succión', 'mm'], Ls: ['Longitud de succión', 'm'],
  sumergencia: ['Sumergencia', 'm'], holgura: ['Holgura al fondo', 'cm'], cnpsRequerida: ['CNPS requerida', 'm', fabricante],
  D: ['Diámetro interior de impulsión', 'mm'], L: ['Longitud de impulsión', 'm'], e: ['Espesor', 'mm'],
  E: ['Módulo de elasticidad E', 'kgf/m²', fabricante], presionTrabajo: ['Presión de trabajo', 'm.c.a.'],
  etaBomba: ['Eficiencia de la bomba', 'fracción'], etaMotor: ['Eficiencia del motor', 'fracción'],
  largo: ['Largo', 'm'], ancho: ['Ancho', 'm'], descanso: ['Descanso más largo', 'h'],
  tarifa: ['Tarifa', 'Bs/kWh'], tasa: ['Tasa anual', 'fracción'], anios: ['Período', 'años'], k1: ['Factor k1'],
};
const piezas = Object.keys(PIEZAS);
for (const lado of ['S', 'I']) for (const k of piezas) etiquetas[lado + k] = [PIEZAS[k][0], 'ud'];
const puntos = [1, 2, 3], opciones = [1, 2, 3, 4, 5, 6];
for (const j of puntos) {
  etiquetas['q' + j] = ['Caudal ' + j, 'L/s'];
  etiquetas['H' + j] = ['Altura ' + j, 'm'];
}
for (const j of opciones) {
  etiquetas['D' + j] = ['Diámetro ' + j, 'mm'];
  etiquetas['precio' + j] = ['Precio ' + j, 'Bs/m'];
}
const vacio = { ...Object.fromEntries(Object.keys(etiquetas).map(k => [k, ''])), tipo: 'horizontal', material: 'pvc',
  metodo: 'hw', proteccion: false, almacena: false, conCurva: false, comparar: false, cantidad: '2' };
const ejemplo = {
  Qmaxd: '5', horas: '12', habitantes: '4000', unidades: '1', cotaMinima: '100', cotaBomba: '102.5',
  cotaLlegada: '152', residual: '0', altitud: '2500', temperatura: '15', Ds: '127', Ls: '6',
  Spie: '1', Scurva90: '1', Sreduccion: '1', sumergencia: '0.60', holgura: '15', cnpsRequerida: '3',
  D: '101.6', L: '800', Iampliacion: '1', Iretencion: '1', Icompuerta: '1', Icurva45: '4', Isalida: '1',
  e: '4.5', E: '300000000', presionTrabajo: '90', etaBomba: '0.75', etaMotor: '0.90', conCurva: true,
  q1: '0', H1: '92', q2: '8', H2: '78', q3: '12', H3: '64', largo: '2', ancho: '2',
};

function camposBombeo(d) {
  const horizontal = d.tipo === 'horizontal';
  return ['Qmaxd', 'horas', 'habitantes', 'unidades', 'cotaMinima', ...(horizontal ? ['cotaBomba'] : []),
    'cotaLlegada', 'residual', ...(horizontal ? ['altitud'] : []), ...(horizontal || d.metodo === 'dw' ? ['temperatura'] : []),
    ...(horizontal ? ['Ds', 'Ls', 'cnpsRequerida'] : []), 'D', 'L', 'e', ...(!MATERIALES[d.material]?.E ? ['E'] : []),
    'presionTrabajo', 'etaBomba', 'etaMotor', 'largo', 'ancho', 'sumergencia', 'holgura', ...(d.almacena ? ['descanso'] : [])];
}

function formularioBombeo(d, poblacion) {
  const n = valoresNumericos(d, Object.keys(etiquetas));
  const accesorios = lado => Object.fromEntries(piezas.map(k => [k, n[lado + k] ?? 0]));
  const { tipo, material, metodo, almacena, proteccion } = d;
  const entrada = Object.fromEntries(camposBombeo(d).map(k => [k, n[k]]));
  return calcularBombeo({ ...entrada, tipo, material, metodo, almacena, proteccion,
    Qmaxd: n.Qmaxd ?? poblacion?.Qmaxd, dePoblacion: n.Qmaxd == null && !!poblacion,
    altitud: tipo === 'horizontal' ? n.altitud : 0, temperatura: tipo === 'horizontal' || metodo === 'dw' ? n.temperatura : 0,
    ...(tipo === 'horizontal' ? { Ds: n.Ds / 1000, accesoriosS: accesorios('S') } : {}),
    D: n.D / 1000, e: n.e / 1000, holgura: n.holgura / 100, accesoriosI: accesorios('I'),
    curva: d.conCurva ? puntos.map(j => [n['q' + j], n['H' + j]]) : null,
    economia: d.comparar ? { tarifa: n.tarifa, tasa: n.tasa, anios: n.anios, k1: n.k1,
      alternativas: opciones.slice(0, Number(d.cantidad)).map(j => [n['D' + j] / 1000, n['precio' + j]]) } : null });
}

module.exports = { etiquetas, piezas, opciones, puntos, ejemplo, vacio, camposBombeo, formularioBombeo };
