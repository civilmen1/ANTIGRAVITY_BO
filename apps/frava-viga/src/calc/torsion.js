const { exigir } = require('../../../frava-muro/src/calc/empujes');
const { positivo } = require('../../../frava-agua/src/calc/tanque');
const { espesorAdoptado: arriba } = require('../../../frava-pavimento/src/calc/aashto93');
const { seccionViga, areaBarra } = require('./seccion');
const { calcularCortante } = require('./cortante');
const { calcularFlexion, momentoNominal } = require('./flexion');
const { detalleFlexion } = require('./detalle');
const { resolverViga } = require('./observaciones');

function verificarTorsion(p) {
  const { b, h, fc, fy, fyt, recubrimiento, estribo, ramas, diametro, diametroTorsion: db,
    caraTraccion, Mu, Vu, Tu, origen, ladosAla, hf } = p;
  exigir([fc, fy, fyt, diametro, db, recubrimiento, estribo].every(positivo), 'Revise los materiales, recubrimiento y diámetros.');
  exigir(Number.isInteger(ramas) && ramas >= 2, 'Indique al menos dos ramas en cantidad entera.');
  exigir([Mu, Vu, Tu].every(x => Number.isFinite(x) && x >= 0), 'Mu, Vu y Tu deben ser no negativos.');
  exigir(['superior', 'inferior'].includes(caraTraccion), 'Seleccione la cara en tracción.');
  exigir(['equilibrio', 'compatibilidad'].includes(origen), 'Seleccione el origen del torque.');
  exigir([0, 1, 2].includes(ladosAla) && (!ladosAla || (positivo(hf) && hf < h)), 'Revise los lados del ala y su espesor, menor que h.');
  const traccion = seccionViga(p), opuesta = seccionViga({ ...p, diametro: db });
  const { d, cc, sMaxFisuracion } = traccion;
  exigir(h > 2 * cc + diametro + db, 'Aumente la altura para alojar las dos caras.');
  exigir(sMaxFisuracion > 0 || (!Mu && h <= 900), 'Revise el recubrimiento por fisuración (C.10-4).');

  const R = Math.min(Math.sqrt(fc), 8.3), fyd = Math.min(fyt, 420), fyl = Math.min(fy, 420);
  const vuelo = ladosAla ? Math.min(h - hf, 4 * hf) : 0;
  const A0 = b * h, p0 = 2 * (b + h);
  const A2 = ladosAla ? A0 + ladosAla * vuelo * hf : A0, p2 = p0 + 2 * ladosAla * vuelo;
  const usaAla = ladosAla > 0 && A2 ** 2 / p2 >= A0 ** 2 / p0;
  const Acp = usaAla ? A2 : A0, pcp = usaAla ? p2 : p0;
  const forma = Acp ** 2 / pcp / 1e6;
  const Tumbral = 0.75 * 0.083 * R * forma, Tmaximo = 0.75 * 0.33 * R * forma;
  const considera = Tu >= Tumbral;
  const Td = !considera ? 0 : origen === 'equilibrio' ? Tu : Math.min(Tu, Tmaximo);

  const xo = b - 2 * recubrimiento - estribo, yo = h - 2 * recubrimiento - estribo;
  const Aoh = xo * yo, ph = 2 * (xo + yo), Ao = 0.85 * Aoh;
  const corte = calcularCortante(p);
  exigir(corte.ok, corte.errores.join(' '));
  const { Vc, Vs, VsMax, sMaximo: sCortante = null } = corte.resultado;
  const esfuerzo = Math.hypot(Vu * 1000 / (b * d), Td * 1e6 * ph / (1.7 * Aoh ** 2));
  const esfuerzoMax = 0.75 * (Vc * 1000 / (b * d) + 0.66 * R);
  const Ab = areaBarra(estribo), Atr = Td * 1e6 / (1.5 * Ao * fyd), Avs = Vs * 1000 / (fyd * d);
  const sCalculo = considera ? Ab / (Avs / ramas + Atr) : corte.resultado.sCalculo ?? null;
  const sMinimo = considera ? 2 * Ab * fyd / Math.max(0.062 * Math.sqrt(fc) * b, 0.35 * b) : corte.resultado.sMinimo ?? null;
  const sTorsion = considera ? Math.min(ph / 8, 300) : null;
  const limites = [sCalculo, sMinimo, sTorsion, sCortante].filter(x => x != null);
  const s = considera ? 10 * Math.floor(Math.min(...limites) / 10 + 1e-9) : corte.resultado.s;
  exigir(s == null || s >= 10, 'La separación de estribos resulta menor que 1 cm. Aumente la sección o el estribo.');
  const phiTn = considera ? 1.5 * Ao * (Ab - Avs * s / ramas) * fyd / s / 1e6 : null;

  const Al = Atr * ph * fyd / fyl;
  const AlMin = considera ? Math.max(0, 0.42 * Math.sqrt(fc) * Acp / fyl - Math.max(Atr, 0.175 * b / fyd) * ph * fyd / fyl) : 0;
  const AlReq = Math.max(Al, AlMin), areaT = areaBarra(db), area = areaBarra(diametro);
  const sepLimite = h > 900 ? Math.min(300, sMaxFisuracion) : 300;
  // Ambos límites dan una cota inferior al número de intervalos por lado.
  const niveles = considera ? arriba(Math.max(yo / sepLimite, AlReq * yo / (ph * areaT)), 1, 1) - 1 : 0;
  const paso = yo / (niveles + 1);
  const AlCara = AlReq * (xo + paso) / ph, AlLado = AlReq * paso / ph;
  const r = { d, cc, R, fyd, fyl, vuelo, A0, p0, A2, p2, usaAla, Acp, pcp, Tumbral, Tmaximo, considera, Td,
    xo, yo, Aoh, ph, Ao, Vc, Vs, VsMax, esfuerzo, esfuerzoMax, Ab, Atr, Avs, sCalculo, sMinimo, sTorsion,
    sCortante, limites, s, phiTn, Al, AlMin, AlReq, area, areaT, sepLimite, sMaxFisuracion, niveles, paso,
    AlCara, AlLado, prolongacion: b + d, traccion, opuesta, controles: [] };
  function comprobar(clave, nombre, cita, valor, limite, unidad, minimo, accion) {
    const cumple = minimo ? valor >= limite : valor <= limite;
    r[clave] = cumple;
    r.controles.push({ nombre, cita, valor, limite, unidad, minimo, cumple, accion });
  }
  comprobar('cumpleSeccion', 'Interacción cortante y torsión', 'C.11-18', esfuerzo, esfuerzoMax, 'MPa', false, 'Aumente la sección.');
  comprobar('cumpleCortante', 'Cortante en estribos', 'C.11.4.7.9', Vs, VsMax, 'kN', false, 'Aumente el ancho o el canto útil.');
  r.cumpleTorsion = r.cumpleLateral = r.cumpleDiametro = true;
  if (considera) {
    comprobar('cumpleTorsion', 'Resistencia φTn', 'C.11-20', phiTn, Td, 'kN·m', true, 'Aumente el diámetro del estribo.');
    if (niveles) comprobar('cumpleLateral', 'Separación libre lateral', 'C.7.6.1', (paso - db) / 10, 2.5, 'cm', true, 'Aumente la sección o el diámetro lateral.');
    comprobar('cumpleDiametro', 'Diámetro longitudinal', 'C.11.5.6.2', Math.min(diametro, db), Math.max(10, 0.042 * s), 'mm', true, 'Aumente el diámetro menor.');
  }
  const flexion = Mu ? calcularFlexion({ ...p, barras: undefined }) : null;
  if (flexion) exigir(flexion.ok, flexion.errores.join(' '));
  const { AsReq, AsMin, As: AsFlexion } = flexion?.resultado ?? { AsReq: 0, AsMin: 0, As: 0 };
  r.armado = AsReq != null;
  if (!r.armado) {
    // Solo se informa el discriminante cuando calcularFlexion no encontró raíz real.
    r.disc = d ** 2 - 4 * (fy / (1.7 * fc * b)) * (Mu * 1e6 / 0.9 / fy);
    comprobar('cumpleFlexion', 'Discriminante de flexión', 'C.10.2', r.disc, 0, 'mm²', true, 'Aumente la sección para resistir Mu.');
    return { ...r, cumple: false };
  }
  const borde = considera ? arriba(xo / 300, 1) + 1 : 2;
  const fis = Mu ? arriba(traccion.anchoUtil / sMaxFisuracion, 1) + 1 : 2;
  const nTraccion = Math.max(borde, fis, arriba((AsFlexion + AlCara) / area, 1));
  const nCompresion = Math.max(borde, arriba(AlCara / areaT, 1));
  const AsTraccion = nTraccion * area, AsProvisto = AsTraccion - AlCara;
  const AlDispuesto = AsTraccion - AsFlexion + (nCompresion + 2 * niveles) * areaT;
  const resistencia = momentoNominal(traccion, AsProvisto), total = momentoNominal(traccion, AsTraccion);
  r.cumpleFlexion = r.cumpleDuctilidad = true;
  if (Mu) {
    comprobar('cumpleFlexion', 'Resistencia φMn', 'C.10.2', resistencia.phiMn, Mu, 'kN·m', true, 'Aumente el canto útil.');
    comprobar('cumpleDuctilidad', 'Deformación con toda la tracción', 'C.10.3.5', total.et, 0.004, '', true, 'Aumente la sección o reduzca el acero de tracción.');
  }
  for (const [clave, cara, sec, n] of [
    ['cabeTraccion', 'Tracción', traccion, nTraccion], ['cabeCompresion', 'Compresión', opuesta, nCompresion],
  ]) {
    comprobar(clave, 'Cabida · ' + cara, 'C.7.6.1', n, sec.nMaxCapa, '', false, 'Aumente el ancho o revise el diámetro.');
  }
  const detalle = detalleFlexion(traccion, traccion.anchoUtil / (nTraccion - 1));
  const detalleT = detalleFlexion(opuesta, opuesta.anchoUtil / (nCompresion - 1));
  return { ...r, AsReq, AsMin, AsFlexion, borde, fis, nTraccion, nCompresion, AsTraccion, AsProvisto, AlDispuesto,
    resistencia, total, phiMn: resistencia.phiMn, detalleTraccion: detalle, detalleT,
    cumpleCabida: r.cabeTraccion && r.cabeCompresion, cumple: r.controles.every(c => c.cumple) };
}

function calcularTorsion(datos) {
  const salida = resolverViga('torsion', datos, verificarTorsion);
  const { resultado: r, notas, avisos } = salida;
  if (!r) return salida;
  for (const c of r.controles) if (!c.cumple) avisos.push(c.nombre + ' · ' + c.cita + '. ' + c.accion);
  if (!r.considera) {
    notas.push('Tu es menor que el umbral. Se desprecia la torsión y solo el cortante determina los estribos (C.11.5.1).');
    if (datos.h > 900) notas.push('Revise el acero de piel en «Flexión» (C.10.6.7).');
  } else {
    notas.push('Estribos cerrados con gancho de 135° alrededor de una barra longitudinal. Ancle en ambos extremos y prolongue el refuerzo b + d más allá del punto donde deja de ser necesario (C.11.5.4 y C.11.5.6.3).',
      'Se conserva todo el acero de la zona comprimida aunque C.11.5.3.9 permite descontarlo.',
      datos.origen === 'equilibrio' ? 'En equilibrio se conserva todo Tu (C.11.5.2.1).' :
        'Redistribuya los momentos y cortantes a los elementos vecinos (C.11.5.2.2).');
    if (datos.ramas > 2) notas.push('Solo las ramas exteriores resisten torsión (CR11.5.3.8).');
  }
  return salida;
}

module.exports = { calcularTorsion };
