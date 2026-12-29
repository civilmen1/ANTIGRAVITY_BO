const { exigir, resolverCaso } = require('../../../frava-muro/src/calc/empujes');
const { positivo, enRango } = require('../../../frava-agua/src/calc/tanque');
const { nombres, reglas, interpolar, resistenciaMedia } = require('./resistenciaMedia');
const T = require('./tablas');

const niveles = [null, 'suave', 'moderada', 'extrema'];
const { intervaloAire, dentroAire, curvaPruebas, durabilidad } = require('./durabilidad');
const base = { uso: 'estructural', regla: 'aci', ejecucion: 'buenas', ensayos: 30, aireIncorporado: null,
  pesoEspecificoCemento: 3150, reduccionAgua: 0, ajusteGrava: 0, cementoMinimo: 0, volumen: 1,
  desperdicio: 0, metodoArena: 'volumen', formaGrava: 'triturada', ensayo: {}, exposicion: {} };
const exposicionBase = { F: 'F0', S: 'S0', P: 'P0', C: 'C0' };
const notas = [
  'ACI 211.1-91, edición métrica para agua sin aire incorporado, y ACI 211.1-81 rev. 1985 para agua con aire incorporado.',
  'ACI 318-08 según NSR-10 C.5.3. APNB 1225001 es un anteproyecto. Se leyeron los comentarios R5.3.2 y R5.4.1 de la parte 2 (2016), no el articulado. Consulte la norma vigente en IBNORCA.',
  'De CBH-87 no se tiene el texto. La planilla boliviana CHARCAS declara «Terminología según CBH-87» y usa fcm = 1,35·fck + 15 kg/cm² para condiciones buenas, igual a la fila «buenas» de la UPV. Las otras dos filas vienen de la UPV.',
  'Por simplificación, f’c (cilindro, ACI) y fck (CBH-87) se comparan con el mismo número.',
  'La durabilidad se toma de NSR-10 C.4.3.1. No se consiguió la tabla de CBH-87 ni la de la APNB.',
  'Las tablas de a/c son para cemento tipo I, cilindros a 28 días y árido de 20 a 25 mm. Un cemento boliviano IP cambia la relación a/c–resistencia. Esta dosificación es el punto de partida de una mezcla de prueba que debe ajustar el laboratorio.',
];

function validar(d) {
  const { grava, arena, ensayo, exposicion } = d;
  exigir(enRango(d.fc, 10, 60), 'La resistencia debe estar entre 10 y 60 MPa.');
  exigir(T.tmn.includes(d.tmn) && Object.keys(T.agua.sinAire).includes(d.asentamiento), 'Revise el tamaño máximo y el asentamiento.');
  exigir(enRango(d.moduloFinura, 2.4, 3), 'El módulo de finura debe estar entre 2.4 y 3.0.');
  exigir(enRango(d.pesoEspecificoCemento, 2700, 3300), 'El peso específico del cemento debe estar entre 2700 y 3300 kg/m³.');
  for (const [nombre, a] of [['grava', grava], ['arena', arena]]) {
    exigir(enRango(a?.pesoEspecifico, 2000, 3500), 'Revise el peso específico de la ' + nombre + ' (2000–3500 kg/m³).');
    exigir(a.pesoSuelto == null || positivo(a.pesoSuelto), 'El peso suelto de la ' + nombre + ' debe ser positivo.');
    for (const k of ['humedad', 'absorcion']) exigir(!(k in a) || enRango(a[k], 0, 20),
      'Revise humedad y absorción de la ' + nombre + ' (0–20 %).');
  }
  exigir(positivo(grava.pesoCompactado) && grava.pesoCompactado < grava.pesoEspecifico,
    'El peso compactado debe ser positivo e inferior al peso específico de la grava.');
  exigir(reglas.includes(d.regla) && Object.keys(T.cbh).includes(d.ejecucion) && ['simple', 'estructural', 'preesforzado'].includes(d.uso),
    'Revise la regla, la ejecución y el uso del hormigón.');
  exigir(niveles.includes(d.aireIncorporado) && ['volumen', 'peso'].includes(d.metodoArena) &&
    ['triturada', 'rodada'].includes(d.formaGrava), 'Revise el aire, el método para la arena y la forma de la grava.');
  exigir(d.desviacion == null || positivo(d.desviacion), 'La desviación debe ser positiva.');
  exigir(Number.isInteger(d.ensayos) && d.ensayos >= 1, 'Indique una cantidad entera y positiva de ensayos.');
  exigir(enRango(d.reduccionAgua, 0, 30) && enRango(d.ajusteGrava, -10, 10), 'Reducción de agua de 0 a 30 % y ajuste de grava de −10 a 10 %.');
  exigir(enRango(d.cementoMinimo, 0, Infinity), 'El cemento mínimo debe ser cero o positivo.');
  exigir(positivo(d.volumen) && enRango(d.desperdicio, 0, 30), 'Indique volumen positivo y desperdicio de 0 a 30 %.');
  exigir(ensayo && typeof ensayo === 'object' && !Array.isArray(ensayo), 'Revise los valores de laboratorio.');
  for (const [k, min, max] of [['agua', 80, 300], ['aire', 0, 10], ['ac', 0.25, 1], ['volumenGrava', 0.3, 0.95]])
    exigir(ensayo[k] == null || enRango(ensayo[k], min, max), 'Laboratorio · ' + k + ' debe estar entre ' + min + ' y ' + max + '.');
  exigir(exposicion && typeof exposicion === 'object' && !Array.isArray(exposicion) &&
    Object.entries(exposicion).every(([k, v]) => Object.keys(T.exposicion).includes(v) && v[0] === k), 'Clase de exposición inválida.');
}

function limites(d) {
  const exp = { ...exposicionBase, ...d.exposicion };
  const clases = Object.values(exp).map(v => T.exposicion[v]);
  const maximos = clases.map(([ac]) => ac).filter(Boolean);
  const acMaximo = maximos.length ? Math.min(...maximos) : null;
  const fcMinimo = d.uso === 'simple' && !acMaximo ? 0 : Math.max(...clases.map(([, f]) => f));
  const topes = [];
  for (const [k, factor] of [['dimensionMinima', 1/5], ['separacionLibre', 3/4], ['espesorLosa', 1/3]]) {
    if (d[k] == null) continue;
    exigir(positivo(d[k]), 'Las dimensiones y la separación deben ser positivas.');
    topes.push(d[k] * factor);
  }
  const tmnMaximo = topes.length ? Math.min(...topes) : null;
  const aire = intervaloAire(exp.F, d.tmn, d.fc);
  return { acMaximo, fcMinimo, tmnMaximo, ...aire,
    cumpleResistencia: d.fc >= fcMinimo, cumpleTmn: tmnMaximo == null || d.tmn <= tmnMaximo + 1e-9,
    cumpleAire: niveles.indexOf(d.aireIncorporado) >= niveles.indexOf(aire.aireMinimo) &&
      (d.ensayo.aire == null || dentroAire(d.ensayo.aire, aire.aireLimites)) };
}

function dosificar(d, { agua, aire, volumenGrava, acMaximo }, acResistencia, densidadFresca) {
  const { grava, arena } = d;
  const limite = Math.min(acResistencia, acMaximo ?? Infinity);
  const cemento = Math.max(agua / limite, d.cementoMinimo);
  const ac = agua / cemento;
  const rige = cemento === d.cementoMinimo && ac < limite ? 'cemento mínimo'
    : limite < acResistencia ? 'durabilidad' : 'resistencia';
  const G = volumenGrava * grava.pesoCompactado;
  const A = d.metodoArena === 'peso' ? densidadFresca - agua - cemento - G :
    (1 - (agua / 1000 + cemento / d.pesoEspecificoCemento + G / grava.pesoEspecifico + aire / 100)) * arena.pesoEspecifico;
  if (A <= 0) return null;

  const humeda = (peso, a) => peso * (1 + (a.humedad ?? 0) / 100);
  const aporte = (peso, a) => peso * ((a.humedad ?? 0) - (a.absorcion ?? 0)) / 100;
  const aguaCorregida = agua - aporte(G, grava) - aporte(A, arena);
  const gravaHumeda = humeda(G, grava), arenaHumeda = humeda(A, arena);
  const cantidades = factor => ({ agua: aguaCorregida * factor, grava: gravaHumeda * factor, arena: arenaHumeda * factor });
  const litros = (peso, a) => a.pesoSuelto == null ? null : peso * (50 / cemento) / a.pesoSuelto * 1000;
  const volumen = d.volumen * (1 + d.desperdicio / 100);
  return { acResistencia, ac, rige, cemento, bolsas: cemento / 50, gravaSeca: G, arenaSeca: A,
    volumenArena: A / arena.pesoEspecifico, aguaCorregida, gravaHumeda, arenaHumeda,
    densidad: aguaCorregida + cemento + gravaHumeda + arenaHumeda, proporcion: cantidades(1 / cemento),
    porBolsa: { ...cantidades(50 / cemento), arenaLitros: litros(A, arena), gravaLitros: litros(G, grava) },
    total: { ...cantidades(volumen), cemento: cemento * volumen, bolsas: Math.ceil(cemento / 50 * volumen - 1e-9) } };
}

function mezcla(datos) {
  const d = { ...base, ...datos };
  validar(d);
  const { ensayo, aireIncorporado: nivel } = d;
  const i = T.tmn.indexOf(d.tmn), tipo = nivel ? 'conAire' : 'sinAire';
  const descuento = d.formaGrava === 'rodada' ? (nivel ? 15 : 18) : 0;
  const agua = ensayo.agua ?? (T.agua[tipo][d.asentamiento][i] - descuento) * (1 - d.reduccionAgua / 100);
  const aire = ensayo.aire ?? T.aire[nivel || 'atrapado'][i];
  const pares = T.mf.map((mf, j) => [mf, T.volumenGrueso[i][j]]);
  const volumenGrava = ensayo.volumenGrava ?? interpolar(pares, d.moduloFinura) * (1 + d.ajusteGrava / 100);
  const avisos = [], dosificaciones = {}, motivo = {}, diferenciaCemento = {};
  const r = { ...limites(d), agua, aire, volumenGrava, resistenciaMedia: resistenciaMedia(d),
    dosificaciones, motivo, diferenciaCemento, avisos, notas };
  if (!r.cumpleResistencia) avisos.push('La resistencia es menor que el mínimo de ' + r.fcMinimo + ' MPa.');
  if (!r.cumpleTmn) avisos.push('El tamaño máximo supera el límite geométrico.');
  if (!r.cumpleAire) avisos.push('Revise el aire incorporado · nivel mínimo ' + r.aireMinimo +
    ', intervalo ' + r.aireLimites.join('–') + ' %, valor obtenido ' + aire + ' %.');
  for (const [k, nombre] of Object.entries({ agua: 'agua', aire: 'aire', ac: 'a/c', volumenGrava: 'volumen de grava' }))
    if (ensayo[k] != null) avisos.push('Se usó el valor de laboratorio de ' + nombre + ' en lugar de la tabla.');
  const curva = curvaPruebas(d, r.aireLimites);
  r.curvaPruebas = curva;
  const tabla = curva ?? T.ac[tipo];
  r.origenAc = curva ? 'pruebas' : ensayo.ac != null ? 'ensayo' : 'tabla';
  if (curva && d.fc > 35) avisos.push('CR5.3.3 · Considere aumentar la resistencia media requerida con mezclas de laboratorio.');
  if (r.origenAc === 'tabla' && d.uso !== 'simple') {
    if (d.fc < 21) avisos.push('C.5.4.1 · Sin registros ni pruebas se requiere aprobación del diseñador y alcanzar f’c + 8.3 = ' +
      (d.fc + 8.3).toFixed(2) + ' MPa.');
    if (d.fc > 35) avisos.push('C.5.4.1 · Para f’c mayor de 35 MPa no se admite la tabla sin mezclas de prueba.');
  }
  for (const k of reglas) {
    const f = r.resistenciaMedia[k];
    dosificaciones[k] = motivo[k] = null;
    if (f == null) motivo[k] = 'Sin registro suficiente, APNB solo se aplica hasta 35 MPa.';
    else if (curva && (f < curva[0][0] || f > curva.at(-1)[0]))
      motivo[k] = 'Media de ' + f.toFixed(2) + ' MPa fuera de la curva. Ensaye con a/c ' +
        (f < curva[0][0] ? 'mayor que ' + curva[0][1] : 'menor que ' + curva.at(-1)[1]) + '.';
    else if (ensayo.ac == null && f > tabla[tabla.length - 1][0])
      motivo[k] = 'Resistencia media fuera de la tabla. Hacen falta mezclas de prueba.';
    else {
      if (r.origenAc === 'tabla' && f < 14) avisos.push(nombres[k] + ' · Por debajo de la tabla se usó la a/c de 14 MPa.');
      const q = dosificaciones[k] = dosificar(d, r, ensayo.ac ?? interpolar(tabla, f), T.densidadFresca[tipo][i]);
      if (!q) motivo[k] = 'La cantidad de arena no es positiva. Revise los materiales.';
      if (q?.rige === 'durabilidad') avisos.push(nombres[k] + ' · Rige la durabilidad.');
      if (q?.aguaCorregida < 0) avisos.push(nombres[k] + ' · Los áridos aportan agua en exceso. Revise la humedad antes de dosificar.');
    }
    if (motivo[k]) avisos.push(nombres[k] + ' · ' + motivo[k]);
    if (k !== 'aci') diferenciaCemento[k] = dosificaciones[k] && dosificaciones.aci
      ? dosificaciones[k].cemento - dosificaciones.aci.cemento : null;
  }
  const controles = durabilidad(d, dosificaciones[d.regla], avisos);
  Object.assign(r, controles);
  r.cumple = !Object.values(controles).includes(false) && r.cumpleResistencia && r.cumpleTmn && r.cumpleAire && !!dosificaciones[d.regla];
  return r;
}

function calcularMezcla(datos) {
  const salida = resolverCaso(datos, mezcla);
  if (salida.ok) Object.assign(salida, { avisos: salida.resultado.avisos, notas });
  return salida;
}

module.exports = { calcularMezcla, base, exposicionBase, niveles };
