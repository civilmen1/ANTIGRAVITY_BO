const { exigir, resolverCaso } = require('../../../frava-muro/src/calc/empujes');
const { positivo } = require('../../../frava-agua/src/calc/tanque');
const { bisecar } = require('../../../frava-agua/src/calc/colector');
const { seccionViga, areaBarra } = require('../../../frava-viga/src/calc/seccion');
const { resistencia } = require('../../../frava-viga/src/calc/vigaSismica');
const { detalleFlexion } = require('../../../frava-viga/src/calc/detalle');
const { crearSeccion } = require('./seccion');
const { detalleColumna } = require('./detalle');
const { sismoColumna } = require('./sismo');
const { limiteEstribos } = require('./transversal');

function caraViga({ bv, hv, fc, fy, recViga, deViga }, diametro, n) {
  exigir(Number.isSafeInteger(n) && n >= 2, 'Ingrese dos o más barras enteras por cara de viga.');
  exigir(positivo(diametro) && diametro <= 36, 'El diámetro de viga debe ser positivo y de hasta 36 mm.');
  // Viga admite Ø10–32. Con otro diámetro, trasladar las caras exteriores
  // para conservar el canto útil y el ancho entre ejes extremos.
  const db = Math.max(10, Math.min(32, diametro)), ajuste = db - diametro;
  const s = seccionViga({ b: bv + ajuste, h: hv + ajuste / 2, fc, fy, recubrimiento: recViga, estribo: deViga, diametro: db });
  if (ajuste) {
    s.separacionMinima = Math.max(25, diametro);
    s.nMaxCapa = 1 + Math.floor(s.anchoUtil / (diametro + s.separacionMinima) + 1e-9);
  }
  const As = n * areaBarra(diametro), rho = As / (bv * s.d);
  const minimo = Math.max(0.25 * Math.sqrt(fc), 1.4) / fy;
  return { ...s, b: bv, h: hv, diametro, n, As, rho, minimo,
    cumple: n <= s.nMaxCapa && rho >= minimo && rho <= 0.025 };
}

function calcularNudo(datos) {
  const avisos = [], notas = [];
  const caso = resolverCaso(datos, d => {
    const { b, h, fc, fy, fyt, armado, columnaSuperior, H, nVigas, bv, hv, AsLosa, excentricidad, nTrans, bt, ht } = d;
    exigir((d.seccion ?? 'rectangular') === 'rectangular' && (d.refuerzoTransversal ?? 'estribos') === 'estribos',
      'El nudo requiere columna rectangular con estribos.');
    exigir(typeof columnaSuperior === 'boolean' && (!columnaSuperior || positivo(H)), 'Indique si hay columna superior y, si existe, H positiva.');
    exigir([1, 2].includes(nVigas) && [0, 1, 2].includes(nTrans), 'Se admiten una o dos vigas y de cero a dos transversales.');
    exigir(!nTrans || [bt, ht].every(positivo), 'Las dimensiones transversales deben ser positivas.');
    exigir([fc, fy, fyt, bv, hv, d.recViga, d.deViga, armado?.estribo].every(positivo), 'Revise materiales, dimensiones y estribos.');
    exigir([armado.recubrimiento, AsLosa, excentricidad].every(x => Number.isFinite(x) && x >= 0) && excentricidad < b / 2,
      'Recubrimiento, acero de losa y excentricidad deben ser no negativos. La excentricidad debe ser menor que b/2.');
    const { Ast, punto, resumen } = crearSeccion({ b, h, fc, fy, armado });
    const cargas = [];
    function menorMomento(tramo, min, max) {
      exigir([min, max].every(Number.isFinite) && min <= max, 'Revise Pu mín. y máx. de la columna ' + tramo + '.');
      exigir(max <= resumen.phiPnMax && min >= -0.9 * Ast * fy / 1000,
        'Carga axial fuera de los límites de la columna ' + tramo + '. Revise la sección en «Verificar».');
      const extremos = [min, max].map(Pu => ({ tramo, Pu, ...punto(bisecar(c => punto(c).Pn, Pu, 0, 20 * h)) }));
      cargas.push(...extremos);
      return Math.min(...extremos.map(p => p.Mn));
    }
    const MncInf = menorMomento('inferior', d.PuInfMin, d.PuInfMax);
    const MncSup = columnaSuperior ? menorMomento('superior', d.PuSupMin, d.PuSupMax) : 0;
    const Pu = Math.max(...cargas.map(p => p.Pu));
    const { detalle, cumpleSeparacion } = detalleColumna(d);
    const z = sismoColumna({ ...d, Pu }, { detalle, cuantia: resumen.cuantia }, [], []);
    const { des } = z, interior = nVigas === 2;
    const superior = caraViga(d, d.dSup, d.nSup), inferior = caraViga(d, d.dInf, d.nInf);
    const negativa = { ...superior, As: superior.As + AsLosa };
    const momentos = {
      MnNeg: resistencia(negativa, inferior, 'As', fy), MnPos: resistencia(inferior, superior, 'As', fy),
      MprNeg: resistencia(negativa, inferior, 'As', 1.25 * fy), MprPos: resistencia(inferior, superior, 'As', 1.25 * fy),
    };
    const MnNeg = momentos.MnNeg.M, MnPos = momentos.MnPos.M;
    const MprNeg = momentos.MprNeg.M, MprPos = momentos.MprPos.M;
    const SumaMnc = MncInf + MncSup, SumaMnb = interior ? MnNeg + MnPos : Math.max(MnNeg, MnPos);
    const relacion = SumaMnc / SumaMnb, umbral = b * h * fc / 10000;
    const exigeFuerte = !des || Pu > umbral, cumpleFuerte = !exigeFuerte || relacion >= 1.2;

    const Tneg = momentos.MprNeg.T / 1000, Tpos = momentos.MprPos.T / 1000;
    const sentidos = (interior ? [['ambas', Tneg + Tpos, MprNeg + MprPos]]
      : [['negativo', Tneg, MprNeg], ['positivo', Tpos, MprPos]]).map(([nombre, T, M]) => {
      const Vcol = columnaSuperior ? M / H : 0;
      return { nombre, T, M, Vcol, Vj: T - Vcol };
    });
    const { Vcol, Vj, nombre: sentido } = sentidos.reduce((a, b) => b.Vj > a.Vj ? b : a);
    const Hj = nTrans ? Math.max(hv, ht) : hv;
    const coberturaL = Math.min(bv, b) * hv / (b * Hj);
    const coberturaT = nTrans ? Math.min(bt, h) * ht / (h * Hj) : 0;
    const cubreLongitudinal = coberturaL >= 0.75, cubreTransversal = coberturaT >= 0.75;
    const pares = Number(interior && cubreLongitudinal) + Number(nTrans === 2 && cubreTransversal);
    const gamma = [1, 1.2, 1.7][pares], R = Math.min(Math.sqrt(fc), 8.3);
    const bj = bv >= b ? b : Math.min(b, bv + h, b - 2 * excentricidad), Aj = bj * h;
    const phiVn = 0.85 * gamma * R * Aj / 1000, cumpleCortante = !des || phiVn >= Vj;

    const { estribo, diametro, recubrimiento } = armado;
    const reducido = des && interior && nTrans === 2 && bv >= 0.75 * b && bt >= 0.75 * h && hv === ht;
    const At = areaBarra(estribo);
    const minimo = des ? z.factor * fc / Math.min(fyt, 700) * (reducido ? 0.5 : 1)
      : Math.max(0.062 * Math.sqrt(fc), 0.35) / Math.min(fyt, 420);
    const ejes = [b, h].map((lado, i) => {
      const eje = 'XY'[i], grapas = detalle['grapas' + eje], Av = (2 + grapas) * At;
      const ancho = des ? lado - 2 * recubrimiento : lado;
      const paso = des ? z.porCuantia[i] * (reducido ? 2 : 1) : Av / (minimo * ancho);
      return { eje, grapas, Av, ancho, paso };
    });
    const limite = des ? (reducido ? 150 : z.limiteGeometrico) : limiteEstribos(diametro, estribo, b, h);
    const sNudo = 10 * Math.floor(Math.min(limite, ...ejes.map(e => e.paso)) / 10 + 1e-9);
    const cumplePaso = sNudo >= 10, nEstribos = cumplePaso ? Math.ceil(Hj / sNudo - 1e-9) : null;
    const gancho = s => des ? Math.max(fy * s.diametro / (5.4 * Math.sqrt(fc)), 8 * s.diametro, 150)
      : detalleFlexion(s, s.anchoUtil / (s.n - 1)).ldh;
    const hRequerido = interior && des ? 20 * Math.max(d.dSup, d.dInf) : null;
    const ldhDisponible = interior ? null : h - recubrimiento - estribo;
    const ldhSup = interior ? null : gancho(superior), ldhInf = interior ? null : gancho(inferior);
    const cumpleAnclaje = interior ? !des || h >= hRequerido : Math.max(ldhSup, ldhInf) <= ldhDisponible;
    const cumpleVigas = superior.cumple && inferior.cumple;
    const cumpleColumna = z.cumpleGeometria && z.cumpleCuantia && z.cumpleHx && z.cumpleDiametro && z.cumpleHormigon && cumpleSeparacion;
    const cumple = cumpleFuerte && cumpleCortante && cumplePaso && cumpleAnclaje && cumpleVigas && cumpleColumna;
    if (!cumpleFuerte) avisos.push('Aumente la resistencia de las columnas (C.21-4). Como alternativa, ' + (des
      ? 'ignore su rigidez y resistencia y aplique C.21.13 (C.21.6.2.3).'
      : 'confine hasta la cimentación, en máximo 10 % de las columnas del piso (C.21.3.6.3).'));
    if (!cumpleCortante) avisos.push('Aumente el área efectiva del nudo o mejore el confinamiento (C.21.7.4.1).');
    if (!cumplePaso) avisos.push('Aumente el diámetro del estribo para lograr un paso de al menos 1 cm (' + (des ? 'C.21.7.3' : 'C.11-13') + ').');
    if (!cumpleAnclaje) avisos.push('Aumente h o reduzca el diámetro de viga (' + (interior ? 'C.21.7.2.3' : des ? 'C.21-9' : 'C.12.5.2') + ').');
    for (const [cara, s] of [['superior', superior], ['inferior', inferior]]) {
      const acciones = [];
      if (s.rho < s.minimo) acciones.push('aumente el acero (C.10-3)');
      if (s.rho > 0.025) acciones.push('reduzca el acero (' + (des ? 'C.21.5.2.1' : 'C.21.3.4.3') + ')');
      if (s.n > s.nMaxCapa) acciones.push('ensanche la viga para alojar las barras (C.7.6.1)');
      if (acciones.length) avisos.push('Viga, cara ' + cara + ' · ' + acciones.join(' y ') + '.');
    }
    if (!z.cumpleGeometria) avisos.push('Aumente el lado menor de la columna (' + (des ? 'C.21.6.1' : 'C.21.3.5.1') + ').');
    if (!z.cumpleCuantia) avisos.push('Ajuste el acero de la columna al intervalo de 1 % a 4 % (' + (des ? 'C.21.6.3.1' : 'C.21.3.5.2') + ').');
    if (!z.cumpleHx) avisos.push('Reduzca la distancia entre ramas a 35 cm como máximo (' + (des ? 'C.21.6.4.2' : 'C.21.3.5.8') + ').');
    if (!z.cumpleDiametro) avisos.push('Use estribos de al menos Ø10 en la columna (C.7.10.5.1).');
    if (!z.cumpleHormigon) avisos.push('Use hormigón de al menos 21 MPa en DES (C.21.1.4.2).');
    if (!cumpleSeparacion) avisos.push('Aumente la separación libre entre barras de columna (C.7.6.3).');
    notas.push('Se revisa un plano del pórtico. Repita para el otro. Use cargas axiales de las combinaciones sísmicas.',
      'La disipación la define el estudio sísmico. Solo se considera acero de losa desarrollado dentro del ancho efectivo.',
      'Mn positivo excluye el ala comprimida de la losa. La planilla incluye solo estribos y grapas del nudo, sin ganchos.');
    if (bv > b) notas.push('Las barras fuera del núcleo necesitan el refuerzo de C.21.7.3.3.');
    if (!exigeFuerte) notas.push('Pu ≤ Ag·f’c/10. C.21-4 se muestra como referencia (C.21.6.1).');
    if (!des) notas.push('En DMO, φVn es una referencia sin veredicto (C.21.7.4).');
    return { ...resumen, Ast, cargas, Pu, umbral, detalle, cumpleSeparacion, z, superior, inferior, momentos,
      dSupViga: superior.d, dInfViga: inferior.d, AsSup: superior.As, AsInf: inferior.As,
      MnNeg, MnPos, MprNeg, MprPos, MncInf, MncSup, SumaMnc, SumaMnb, relacion, exigeFuerte, cumpleFuerte,
      Tneg, Tpos, sentidos, sentido, Vcol, Vj, Hj, coberturaL, coberturaT, cubreLongitudinal, cubreTransversal,
      pares, gamma, R, bj, Aj, phiVn, exigeCortante: des, cumpleCortante, reducido, At, minimo, ejes, limite,
      sNudo, cumplePaso, nEstribos, hRequerido, ldhDisponible, ldhSup, ldhInf, cumpleAnclaje, cumpleVigas, cumpleColumna, cumple, avisos, notas };
  });
  return { ...caso, avisos, notas };
}

module.exports = { calcularNudo };
