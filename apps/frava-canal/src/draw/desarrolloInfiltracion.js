const { grupoPasos, desarrolloCanalHtml, normal } = require('./desarrolloHidraulico');
const { METODOS_INFILTRACION } = require('../calc/infiltracion');
const { tiranteNormal } = require('../calc/canal');

const unidad = 'm³/s por km';

function perdida(pasos, grupo, estado, metodo, P, coeficientes) {
  const { nombre, clave, formula, ecuacion } = METODOS_INFILTRACION[metodo];
  const v = { ...estado, p: estado.P };
  const p = grupoPasos(pasos, grupo, v, 'Villón ' + ecuacion);
  if (clave === 'K') {
    v.Kcm = coeficientes.find(c => c.dato === 'K (cm/s)').valor;
    p(nombre + ' · permeabilidad', 'Ku = Kcm·10^6/100', coeficientes.find(c => c.dato === 'K (m/s)').valor * 1e6, 'µm/s');
  } else if (clave)
    v[clave] = coeficientes.find(c => c.dato === clave).valor;
  p(nombre, 'Pinf = ' + formula.replace('·K·', '·(Ku/10^6)·'), P, unidad);
}

function desarrolloInfiltracion(r, comparacion) {
  const pasos = [];
  const e = r.entrada;
  const datos = { ...e, Q: e.Q0, z: e.Z };
  const inicio = normal(pasos, datos, r.y);
  inicio.p('Velocidad inicial', 'v = Q/A', r.v, 'm/s');
  for (const c of comparacion) {
    if (c.P != null && c.metodo !== e.metodo) perdida(pasos, 'Comparación', inicio.v, c.metodo, c.P, c.coeficientes);
  }
  perdida(pasos, 'Método elegido', inicio.v, e.metodo, r.P, r.coeficientes);
  const v = { ...e, Pinf: r.P, p: r.p, Qf: r.Qf };
  const a = grupoPasos(pasos, 'Inicio del tramo', v);
  a('Tasa diaria', 'I = Pinf·86400/(p·1000)', r.tasa, 'm/día');
  a('Pérdida relativa inicial', 'r0 = Pinf/Q0', r.r0, 'km⁻¹');
  const fin = { ...datos, Q: r.Qf };
  const final = normal(pasos, fin, tiranteNormal(fin), 'Comprobación del caudal final');
  final.p('Velocidad final', 'v = Q/A', r.Qf / final.v.A, 'm/s');
  v.Pf = r.rf * r.Qf;
  perdida(pasos, 'Final del tramo', final.v, e.metodo, v.Pf, r.coeficientes);
  const p = grupoPasos(pasos, 'Balance · criterio ' + e.criterioR, v, 'Villón 2.9');
  p('Pérdida relativa final', 'rf = Pf/Qf', r.rf, 'km⁻¹');
  const expresion = { promedio: '(r0 + rf)/2', constante: 'Pinf/Q0', final: 'Pf/Qf' };
  p('Tasa aplicada', 'r = ' + expresion[e.criterioR], r.r, 'km⁻¹');
  p('Comprobación del caudal', 'Qsal = Q0·(1 − r·L)', r.Qf, 'm³/s');
  p('Pérdida total', 'ΔQ = Q0·r·L', r.perdidaTotal, 'm³/s');
  p('Eficiencia', 'η = 100·Qf/Q0', 100 * r.eficiencia, '%');
  const rev = r.revestimiento;
  if (rev) {
    Object.assign(v, rev, { y: r.y });
    const q = grupoPasos(pasos, 'Revestimiento', v, 'Villón p. 39');
    q('Permeabilidad', 'Kr = kRevestimiento·10^6/100', rev.Kms * 1e6, 'µm/s');
    q('Uginchus', 'Pu = 1000·(Kr/10^6)·(y/espesor)·(b + y·√(1 + Z²))', rev.uginchus.P, unidad);
    q('Factor de Uginchus', 'Pa = factorUginchus·Pinf', rev.factor.P, unidad);
    q('Hinds', 'Ph = 0.0122·p·1000/86400', rev.hinds.P, unidad);
    q('Caudal revestido', 'Qr = Q0·(1 − r·L)', rev.Qf, 'm³/s');
    q('Eficiencia revestida', 'ηr = 100·Qr/Q0', 100 * rev.eficiencia, '%');
  }
  return desarrolloCanalHtml(pasos, r.entrada);
}

module.exports = { desarrolloInfiltracion };
