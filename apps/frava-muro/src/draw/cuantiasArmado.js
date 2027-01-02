const { aceroMaximo } = require('../../../frava-canal/src/draw/cuantias');
const { factorBeta1 } = require('../../../frava-viga/src/calc/flexion');
const { grupoPasos } = require('./desarrolloArmado');

function avisosCuantia(controles) {
  const fallas = controles.filter(f => f[0].startsWith('Cuantía ') && f[3] === 'No cumple');
  const avisos = [];
  for (const [nombre] of fallas) {
    const aviso = nombre + (nombre.startsWith('Cuantía máxima')
      ? '. Aumente el canto y vuelva a dimensionar el acero.' : '. Aumente el acero hasta alcanzar el mínimo.');
    avisos.push(aviso);
  }
  return avisos;
}

function revisarCuantias(caso, filasCuantia) {
  if (!caso.ok) return caso;
  const r = caso.resultado;
  const fallas = avisosCuantia(filasCuantia(caso.entrada, r));
  if (!fallas.length) return caso;
  const avisos = [...new Set([...(r.avisos ?? caso.avisos ?? []), ...fallas])];
  return { ...caso, avisos, resultado: { ...r, cumple: false, avisos } };
}

function pasosDeSecciones(filas, secciones, momentoResistente) {
  for (const q of secciones) {
    const { As, AsMin, areaMin, seccion, base, cita } = q;
    const valores = { ...q, ...seccion };
    const paso = grupoPasos(filas, 'Cuantías · ' + q.nombre, valores);
    paso('Cuantía colocada', cita, 'ρ = 100·As/(' + base + ')', 100 * As / areaMin, '%');
    const minimo = q.sCm ? 'ρmin = 100·máx(0.062·√fc; 0.35)/420' : 'ρmin = 100·AsMin/(' + base + ')';
    paso('Cuantía mínima', cita, minimo, 100 * AsMin / areaMin, '%');
    if (!seccion) continue;
    const { fc, b, d } = seccion;
    if (momentoResistente && q.Mu > 0) {
      valores.phiMn = paso('Momento resistente', 'C.10.2.7', 'phiMn = 0.9·As·fy·(d − As·fy/(1.7·fc·b))/10^6', momentoResistente(q), 'kN·m');
      paso('Aprovechamiento a flexión', 'C.15.4', 'U = Mu/phiMn', q.Mu / valores.phiMn, '');
    }
    const norma = 'C.10.3.5';
    valores.beta = factorBeta1(fc);
    valores.am = paso('Bloque para εt = 0.004', norma, 'am = beta·3·d/7', valores.beta * 3 * d / 7, 'mm');
    valores.AsMax = paso('Acero máximo', norma, 'AsMax = 0.85·fc·b·am/fy', aceroMaximo(seccion), 'mm²');
    if (base !== 'b·d') paso('Cuantía colocada para el máximo', norma, 'ρ = 100·As/(b·d)', 100 * As / (b * d), '%');
    paso('Cuantía máxima', norma, 'ρmax = 100·AsMax/(b·d)', 100 * valores.AsMax / (b * d), '%');
  }
}

module.exports = { avisosCuantia, revisarCuantias, pasosDeSecciones };
