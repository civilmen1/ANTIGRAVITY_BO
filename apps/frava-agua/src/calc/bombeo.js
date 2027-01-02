const { G } = require('../../../frava-canal/src/calc/canal');
const { positivo, enRango } = require('./tanque');
const { MATERIALES, velocidad, viscosidad, perdidaHW, perdidaDW, celeridad, tiempoCritico } = require('./tuberias');

// Reglamento de estaciones de bombeo, tablas 1, 2, 4 y 6.
const ATM = [10.3, 9.7, 9.1, 8.6, 8.1, 7.6, 7.1, 6.7, 6.3, 5.9, 5.5, 5.2, 4.9];
const VAP = [.06, .09, .12, .17, .25, .33, .44, .58, .76];
const SUCCION = [[50, .75], [75, 1.1], [100, 1.3], [150, 1.45], [200, 1.6], [250, 1.6], [300, 1.7], [400, 1.8]];
const PIEZAS = {
  rejilla: ['Rejilla', .75], pie: ['Válvula de pie', 1.75], entrada: ['Entrada normal', .5],
  codo90: ['Codo 90°', .9], codo45: ['Codo 45°', .4], curva90: ['Curva 90°', .4], curva45: ['Curva 45°', .2],
  reduccion: ['Reducción gradual', .15], ampliacion: ['Ampliación gradual', .3], compuerta: ['Compuerta', .2],
  retencion: ['Retención', 2.5], tDirecto: ['T de paso directo', .6], salida: ['Salida de tubo', 1],
};
const KW_CV = .73549875;
const noNegativo = x => Number.isFinite(x) && x >= 0;
const par = p => Array.isArray(p) && p.length === 2 && noNegativo(p[0]) && noNegativo(p[1]);

function validar(d, horizontal) {
  const errores = [];
  const exigir = (ok, texto) => { if (!ok) errores.push(texto); };
  exigir(['horizontal', 'sumergible'].includes(d.tipo), 'Selecciona una bomba horizontal o sumergible.');
  exigir(positivo(d.Qmaxd), 'Ingresa Qmáx.d positivo en L/s.');
  exigir(positivo(d.horas) && d.horas <= 24, 'Las horas de bombeo deben ser mayores que 0 y hasta 24.');
  exigir(Number.isSafeInteger(d.habitantes) && d.habitantes > 0, 'Ingresa una población entera positiva.');
  exigir([1, 2, 3].includes(d.unidades), 'Selecciona de una a tres unidades activas.');
  exigir([d.cotaMinima, d.cotaLlegada, ...(horizontal ? [d.cotaBomba] : [])].every(Number.isFinite)
    && d.cotaLlegada > d.cotaMinima && (!horizontal || d.cotaLlegada > d.cotaBomba),
  'Ingresa cotas válidas con la llegada sobre el agua mínima y el eje de la bomba horizontal.');
  exigir(noNegativo(d.residual), 'La presión residual debe ser no negativa.');
  exigir(enRango(d.altitud, 0, 6000), 'La altitud debe estar entre 0 y 6000 m.');
  const maxT = d.metodo === 'dw' ? 20 : 40;
  exigir(enRango(d.temperatura, 0, maxT), 'Ingresa una temperatura entre 0 y ' + maxT + ' °C.');
  exigir(typeof d.material === 'string' && Object.hasOwn(MATERIALES, d.material) && ['hw', 'dw'].includes(d.metodo), 'Revisa el material y el método de pérdidas.');
  exigir([d.D, d.L, d.e, d.E, d.presionTrabajo].every(positivo), 'Revisa diámetro, longitud, espesor, módulo E y presión de trabajo. Deben ser positivos.');
  exigir([d.etaBomba, d.etaMotor].every(x => positivo(x) && x <= 1), 'Las eficiencias deben ser mayores que 0 y hasta 1.');
  exigir([d.almacena, d.proteccion].every(x => typeof x === 'boolean'), 'Indica si hay almacenamiento y protección.');
  exigir([d.largo, d.ancho, d.holgura, d.sumergencia].every(positivo), 'Largo, ancho, holgura y sumergencia deben ser positivos.');
  exigir(!d.almacena || positivo(d.descanso), 'Ingresa el descanso más largo en horas, mayor que cero.');
  if (horizontal) exigir(positivo(d.Ds) && positivo(d.Ls) && noNegativo(d.cnpsRequerida),
    'Revisa diámetro y longitud positivos de succión y CNPS requerida no negativa.');
  for (const lado of horizontal ? ['S', 'I'] : ['I']) {
    const piezas = d['accesorios' + lado];
    exigir(piezas && typeof piezas === 'object' && !Array.isArray(piezas) && Object.entries(piezas).every(([k, n]) =>
      Object.hasOwn(PIEZAS, k) && Number.isSafeInteger(n) && n >= 0),
    'Revisa las piezas y sus cantidades enteras no negativas en ' + (lado === 'S' ? 'succión.' : 'impulsión.'));
  }
  const { curva, economia: e } = d;
  exigir(curva === null || (Array.isArray(curva) && curva.length === 3 && [...curva].every((p, i) =>
    par(p) && (!i || (p[0] > curva[i - 1][0] && p[1] < curva[i - 1][1])))),
  'Ingresa tres puntos no negativos de la bomba con caudal creciente y altura decreciente.');
  exigir(e === null || (Array.isArray(e?.alternativas) && enRango(e.alternativas.length, 1, 6)
    && [...e.alternativas].every(p => par(p) && positivo(p[0])) && noNegativo(e.tarifa) && noNegativo(e.tasa)
    && Number.isSafeInteger(e.anios) && e.anios > 0 && positivo(e.k1) && e.k1 >= 1),
  'Ingresa de 1 a 6 diámetros positivos, precios, tarifa y tasa no negativos, años enteros positivos y k1 ≥ 1.');
  return errores;
}

function presionTabla(tabla, paso, x) {
  const i = Math.min(Math.floor(x / paso), tabla.length - 2);
  const fraccion = x / paso - i;
  return { i, paso, fraccion, inferior: tabla[i], superior: tabla[i + 1],
    valor: tabla[i] + fraccion * (tabla[i + 1] - tabla[i]) };
}

function tramo(d, caudal, D, L, piezas) {
  const Q = caudal / 1000, v = velocidad(Q, D), material = MATERIALES[d.material];
  const friccion = d.metodo === 'hw' ? { hf: perdidaHW({ Q, D, L, C: material.C }) }
    : perdidaDW({ Q, D, L, k: material.k_mm / 1000, nu: viscosidad(d.temperatura) });
  const K = Object.entries(piezas).reduce((s, [k, n]) => s + PIEZAS[k][1] * n, 0);
  const local = K * v ** 2 / (2 * G);
  return { ...friccion, caudal, D, L, v, K, local, perdida: friccion.hf + local };
}

function hidraulica(r, Q, D = r.entrada.D) {
  const d = r.entrada;
  const s = d.tipo === 'horizontal' ? tramo(d, Q / r.enMarcha, d.Ds, d.Ls, d.accesoriosS) : null;
  const i = tramo(d, Q, D, d.L, d.accesoriosI);
  const regimen = r.hi + i.perdida + d.residual;
  return { s, i, regimen, Hb: r.hs + (s?.perdida ?? 0) + regimen };
}

// Diferencias divididas de Newton. La abscisa de catálogo corresponde a una unidad.
function alturaBombas(r, Q) {
  const [[x, a], [y, b], [z, c]] = r.entrada.curva;
  const q = Q / r.enMarcha, m = (b - a) / (y - x);
  return a + (q - x) * (m + (q - y) * ((c - b) / (z - y) - m) / (z - x));
}

function cruce(r) {
  const { curva } = r.entrada;
  let a = curva[0][0] * r.enMarcha, b = curva[2][0] * r.enMarcha;
  const diferencia = Q => alturaBombas(r, Q) - hidraulica(r, Q).Hb;
  if (diferencia(a) < 0 || diferencia(b) > 0) return null;
  if (diferencia(a) === 0) return a;
  for (let i = 0; i < 64; i++) {
    const q = (a + b) / 2;
    if (diferencia(q) > 0) a = q;
    else b = q;
  }
  return b;
}

function compararDiametros(r) {
  const { economia, L, presionTrabajo, Qmaxd, D } = r.entrada;
  const { tarifa, tasa, anios, k1 } = economia;
  const factor = tasa ? -Math.expm1(-anios * Math.log1p(tasa)) / tasa : anios;
  const volumenAnual = Qmaxd / k1 * 86.4 * 365;
  let recomendada = null;
  const alternativas = economia.alternativas.map(([diametro, precio]) => {
    const { i, Hb, regimen } = hidraulica(r, r.Qb, diametro);
    const energia = volumenAnual * 1000 * Hb * KW_CV / (75 * r.eta * 3600);
    const inversion = precio * L, energiaVP = energia * tarifa * factor;
    return { D: diametro, precio, v: i.v, Hb, regimen, energia, inversion, energiaVP, total: inversion + energiaVP,
      valida: enRango(i.v, .3, 2) && regimen <= presionTrabajo };
  });
  alternativas.forEach((a, j) => {
    if (a.valida && (recomendada === null || a.total < alternativas[recomendada].total)) recomendada = j;
  });
  if (recomendada === null) r.avisos.push('Ninguna alternativa satisface velocidad y presión en régimen. Revisa los diámetros y la clase de presión (NB 689, p. 48 y Reg. A, p. 162).');
  else if (alternativas[recomendada].D !== D) r.avisos.push('Revisa el diámetro. La alternativa ' + (recomendada + 1) + ' ofrece el costo mínimo admisible en valor presente (Reg. EB 2.8.3.2, p. 235).');
  return { factor, volumenAnual, alternativas, recomendada };
}

function calcularBombeo(datos = {}) {
  const d = { ...datos, E: MATERIALES[datos?.material]?.E ?? datos?.E };
  const horizontal = d.tipo === 'horizontal', errores = validar(d, horizontal);
  const avisos = [], notas = [], controles = [];
  const r = { obra: 'bombeo', entrada: d, ok: !errores.length, errores, avisos, notas, controles };
  if (!r.ok) return r;
  function verificar(clave, nombre, valor, signo, limite, unidad, cita, medida, protegido = false) {
    const minimo = signo.startsWith('>') || signo === '≥';
    const tolerancia = Number.EPSILON * Math.max(1, Math.abs(limite));
    const ok = protegido || (valor != null && ({
      '≥': valor >= limite - tolerancia, '≤': valor <= limite + tolerancia, '>': valor > limite, '<': valor < limite,
    })[signo]);
    controles.push({ nombre, valor, signo, limite, unidad, cita, minimo, ok, protegido });
    r[clave] = (r[clave] ?? true) && ok;
    if (!ok) avisos.push(nombre + '. ' + medida + ' (' + cita + ').');
  }
  r.Qb = d.Qmaxd * 24 / d.horas;
  r.enMarcha = Math.min(d.unidades, 2);
  r.qUnidad = r.Qb / r.enMarcha;
  r.minUnidades = d.habitantes > 20000 ? 3 : d.habitantes >= 5000 ? 2 : 1;
  r.instaladas = d.unidades + 1;
  verificar('cumpleUnidades', 'Unidades activas', d.unidades, '≥', r.minUnidades, 'ud', 'NB 689, 7.7.2, pp. 56–57', 'Aumenta las unidades activas');
  if (d.horas >= 12) avisos.push('Se aconseja bombear menos de 12 h/día (Reg. A 4.3.2, p. 156).');
  r.hs = horizontal ? d.cotaBomba - d.cotaMinima : 0;
  r.hi = d.cotaLlegada - (horizontal ? d.cotaBomba : d.cotaMinima);
  const { s, i, Hb, regimen } = hidraulica(r, r.Qb);
  Object.assign(r, { s, i, Hb, regimen, v: i.v, vs: s?.v ?? null, perdidaS: s?.perdida ?? 0, perdidaI: i.perdida,
    vsMax: null, sumergenciaMin: null, cnps: null, Hatm: null, Hvap: null,
    cumpleSuccion: true, cumpleSumergencia: true, cumpleCnps: true, cumpleCurva: true });
  if (horizontal) {
    const { Ds } = d;
    r.filaSuccion = SUCCION.filter(([mm]) => Ds * 1000 >= mm).at(-1) ?? SUCCION[0];
    r.vsMax = Math.min(.9, r.filaSuccion[1]);
    const camara = 'Reg. EB 2.7.5, p. 227';
    const succion = (...args) => verificar('cumpleSuccion', ...args);
    succion('Velocidad de succión', s.v, '≥', .6, 'm/s', 'Reg. A 4.3.3.1, p. 156', 'Reduce Ds');
    succion('Velocidad de succión', s.v, '≤', r.vsMax, 'm/s', 'Reg. A p. 156 y Reg. EB Tabla 4, p. 231', 'Aumenta Ds');
    succion('Diámetro de succión', Ds * 1000, '>', d.D * 1000, 'mm', 'Reg. EB 2.8.3.1, p. 234', 'Aumenta Ds por encima de D');
    succion('Altura de succión', r.hs, '<', 4, 'm', 'NB 689, Tabla 7.1, p. 55', 'Baja el eje de la bomba');
    succion('Holgura', d.holgura, '≥', .5 * Ds, 'm', camara, 'Aumenta la holgura');
    succion('Holgura', d.holgura, '≤', 1.5 * Ds, 'm', camara, 'Reduce la holgura');
    r.limitesS = [2.5 * Ds + .1, 2.5 * s.v ** 2 / (2 * G) + .2, 1.5 * Ds, .5];
    r.sumergenciaMin = Math.max(...r.limitesS);
    const estricto = r.limitesS[1] === r.sumergenciaMin || r.limitesS[2] === r.sumergenciaMin;
    verificar('cumpleSumergencia', 'Sumergencia', d.sumergencia, estricto ? '>' : '≥', r.sumergenciaMin, 'm', 'NB 689, 7.6.2, p. 53 y ' + camara, 'Aumenta la sumergencia');
  } else notas.push('Sumergible: confirma sumergencia, holgura y CNPS con el fabricante.');
  const velocidadI = 'NB 689, 6.4.6.2, p. 48';
  verificar('cumpleVelocidad', 'Velocidad de impulsión', i.v, '≥', .3, 'm/s', velocidadI, 'Reduce D');
  verificar('cumpleVelocidad', 'Velocidad de impulsión', i.v, '≤', 2, 'm/s', velocidadI, 'Aumenta D');
  if (i.v > 1.5) avisos.push('Con riesgo de ariete se recomienda menos de 1.50 m/s (' + velocidadI + ').');
  r.Deconomico = 1.3 * (d.horas / 24) ** .25 * Math.sqrt(r.Qb / 1000);
  r.Qop = d.curva ? cruce(r) : null;
  r.Hop = r.Qop == null ? null : hidraulica(r, r.Qop).Hb;
  if (d.curva) verificar('cumpleCurva', 'Caudal de operación', r.Qop, '≥', r.Qb, 'L/s', 'NB 689, 7.5, p. 52', 'Selecciona una curva que cruce el sistema y cubra Qb');
  else avisos.push('Sin curva de fabricante no se verifica el punto de operación.');
  if (horizontal) {
    r.atm = presionTabla(ATM, 500, d.altitud);
    r.vap = presionTabla(VAP, 5, d.temperatura);
    r.Hatm = r.atm.valor;
    r.Hvap = r.vap.valor;
    r.sCritica = hidraulica(r, Math.max(r.Qb, r.Qop ?? 0)).s;
    r.cnps = r.Hatm - r.Hvap - r.hs - r.sCritica.perdida;
    verificar('cumpleCnps', 'CNPS disponible', r.cnps, '≥', d.cnpsRequerida + .3, 'm', 'NB 689, 7.7.1.1, p. 54', 'Baja la bomba o reduce la pérdida de succión');
  }
  r.eta = d.etaMotor * d.etaBomba;
  const CV = r.qUnidad * Hb / (75 * r.eta);
  r.potenciaUnidad = { CV, kW: CV * KW_CV };
  r.potenciaMarcha = r.potenciaUnidad.kW * r.enMarcha;
  r.grupo = d.habitantes >= 5000 ? r.potenciaUnidad.kW * r.instaladas / 2 : null;
  r.energiaDia = r.potenciaMarcha * d.horas;
  r.energiaM3 = r.energiaDia / (d.Qmaxd * 86.4);
  verificar('cumpleEficiencia', 'Eficiencia de bomba', d.etaBomba * 100, '>', 70, '%', 'Reg. EB 2.7.2, p. 222', 'Selecciona una bomba más eficiente');
  const p = d.presionTrabajo;
  r.a = celeridad({ D: d.D, e: d.e, E: d.E });
  r.Tr = tiempoCritico(d.L, r.a);
  r.vAriete = 1.05 * i.v;
  r.dH = r.a * r.vAriete / G;
  r.estatica = r.hi;
  r.Hmax = r.hi + r.dH;
  r.Hmin = r.hi - r.dH;
  r.necesitaProteccion = r.Hmax > 4 * p / 3 || r.Hmin < 0;
  const proteger = 'Instala protección contra el ariete con estudio propio';
  verificar('cumpleAriete', 'Máxima sin protección', r.Hmax, '≤', 4 * p / 3, 'm', 'Reg. A 4.4.3, p. 162', proteger, d.proteccion && r.Hmax > 4 * p / 3);
  verificar('cumpleAriete', 'Mínima sin protección', r.Hmin, '≥', 0, 'm', 'Reg. A 4.4.4, p. 162', proteger, d.proteccion && r.Hmin < 0);
  verificar('cumplePresion', 'Presión estática', r.hi, '≤', .8 * p, 'm', 'NB 689, 6.4.8, p. 48', 'Aumenta la clase de presión');
  verificar('cumplePresion', 'Presión en régimen', regimen, '≤', p, 'm', 'Reg. A 4.4.3, p. 162', 'Aumenta la clase de presión o reduce las pérdidas');
  r.motivos = [d.L < 20 * Hb && 'L < 20·Hb', i.v > 1 && 'v > 1 m/s', regimen > 2 * p / 3 && 'presión en régimen > 2/3 de la admisible'].filter(Boolean);
  if (r.motivos.length) avisos.push('Se requiere estudio detallado de ariete por ' + r.motivos.join(', ') + ' (Reg. A 4.4.5.1, p. 163).');
  r.volumen = d.almacena ? d.Qmaxd * d.descanso * 3.6 : 0;
  r.alturaUtil = r.volumen / (d.largo * d.ancho);
  r.cotaFondo = d.cotaMinima - d.sumergencia - d.holgura;
  r.cotaMaxima = d.cotaMinima + r.alturaUtil;
  r.economia = d.economia ? compararDiametros(r) : null;
  r.cumple = controles.every(c => c.ok);
  notas.push('Se revisa la presión mínima a la salida de la bomba. Comprueba los puntos altos del perfil por separado.',
    'La energía diaria corresponde al día de máximo consumo. El fabricante define la potencia comercial del motor.',
    'El costo excluye bombas y operación comunes a las alternativas.');
  if (!d.almacena) notas.push('Sin almacenamiento, el caudal de la fuente debe cubrir el bombeo.');
  if (r.necesitaProteccion) notas.push('Se necesita protección contra el ariete con estudio propio. ' + (d.proteccion ? 'Declarada por el proyectista.' : 'Pendiente de instalar.'));
  if (![Hb, r.a, r.Tr, r.Hmax, r.energiaM3, r.cotaMaxima, ...(r.economia?.alternativas.map(a => a.total) ?? [])].every(Number.isFinite)) {
    errores.push('Los datos exceden el rango numérico del cálculo.');
    r.ok = false;
    r.cumple = false;
  }
  return r;
}

module.exports = { calcularBombeo, PIEZAS, hidraulica, alturaBombas };
