const { controlesCuantia, aceroMaximo } = require('../../../frava-canal/src/draw/cuantias');
const { factorBeta1 } = require('../../../frava-viga/src/calc/flexion');
const { areaBarra } = require('../../../frava-viga/src/calc/seccion');
const { grupoPasos } = require('../../../frava-muro/src/draw/desarrolloArmado');

function minimoNervio({ tramo, bw, fc, fy }, r, f) {
  const voladizo = tramo === 'voladizo';
  const ancho = voladizo ? Math.min(2 * bw, r.bf) : bw;
  const base = Math.max(0.25 * Math.sqrt(fc), 1.4) * ancho * f.d / fy;
  const AsMin = f.AsMin ?? Math.min(base, 4 * f.AsReq / 3);
  const cita = AsMin < base ? 'C.10.5.3' : voladizo ? 'C.10.5.2' : 'C.10.5.1';
  return { ancho, base, AsMin, cita };
}

function cuantiaLoseta(d, r) {
  return 100 * r.loseta.As / (1000 * (d.hf ?? 50));
}

function cuantiaLosa(datos, r, f, franja) {
  const { fc, fy, h, hf, bw, hAbaco } = datos;
  const { d, bf, AsProvisto } = f;
  const ancho = franja?.ancho ?? 1000;
  const b = bw ?? f.b ?? ancho;
  const seccion = { fc, fy, b, d, bf, hf };
  if (r.nervio) {
    const { AsMin, cita } = minimoNervio(datos, r, f);
    return { As: bf ? AsProvisto : f.As, solicitado: !bf, areaMin: b * d, AsMin, cita, seccion };
  }
  const reparto = f === r.temperatura;
  const As = reparto && f.s ? 1000 * areaBarra(datos.diametro) / f.s : AsProvisto;
  return { As, AsMin: f.AsMin ?? franja?.AsMin ?? r.AsMin, cita: 'C.7.12.2.1',
    areaMin: ancho * h + (f.b ? b * hAbaco : 0), seccion: reparto ? null : seccion };
}

function filasCuantia(nombre, ...args) {
  return controlesCuantia(nombre, cuantiaLosa(...args)).map(([titulo, valor, criterio, estado, uso, clase]) =>
    [titulo, criterio, estado === 'Cumple', valor, uso, clase]);
}

function pasosCuantia(filas, grupo, ...args) {
  const { As, AsMin, areaMin, cita, seccion, solicitado } = cuantiaLosa(...args);
  if (!As) return;
  const datos = { ...seccion, Ap: As, AsMin, areaMin };
  const p = grupoPasos(filas, grupo, datos);
  const origen = solicitado ? 'solicitada' : 'colocada';
  p('Cuantía ' + origen + ' para el mínimo', cita, 'ρ = 100·Ap/areaMin', 100 * As / areaMin, '%');
  p('Cuantía mínima', cita, 'ρmin = 100·AsMin/areaMin', 100 * AsMin / areaMin, '%');
  if (!seccion) return;
  const { fc, b, d, bf } = seccion;
  datos.beta = factorBeta1(fc);
  datos.am = p('Bloque para εt = 0.004', 'C.10.3.5', 'am = beta·3·d/7', datos.beta * 3 * d / 7, 'mm');
  datos.Amax = p('Acero máximo', 'C.10.3.5', bf
    ? 'Amax = 0.85·fc·(b·am + (bf − b)·mín(am; hf))/fy' : 'Amax = 0.85·fc·b·am/fy',
    aceroMaximo(seccion), 'mm²');
  p('Cuantía ' + origen + ' para el máximo', 'C.10.3.5', 'ρ = 100·Ap/(b·d)', 100 * As / (b * d), '%');
  p('Cuantía máxima', 'C.10.3.5', 'ρmax = 100·Amax/(b·d)', 100 * datos.Amax / (b * d), '%');
}

function avisosCuantia(controles) {
  return controles.filter(([nombre, , ok]) => !ok && nombre.startsWith('Cuantía ')).map(([nombre]) =>
    nombre + (nombre.startsWith('Cuantía máxima') ? '. Aumente el espesor y vuelva a dimensionar el acero.' :
      '. Aumente el acero hasta alcanzar el mínimo.'));
}

module.exports = { minimoNervio, cuantiaLoseta, filasCuantia, pasosCuantia, avisosCuantia };
