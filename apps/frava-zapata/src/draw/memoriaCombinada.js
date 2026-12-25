const { deDetalle, control, num } = require('../../../frava-canal/src/draw/controlDocumento');
const { documentoZapata, metodoArmado, filasCorte, filasArmado, comprobarArmado } = require('./documentoZapata');

function resumenCombinada(d, r) {
  const cortes = [['Cortante', r.cortante], ['Punzonamiento de la columna 1', r.punzonamiento1],
    ['Punzonamiento de la columna 2', r.punzonamiento2]];
  const flexiones = [['Longitudinal inferior', r.longitudinalInferior], ['Longitudinal superior', r.longitudinalSuperior],
    ['Franja transversal 1', r.transversal1], ['Franja transversal 2', r.transversal2]];
  const filas = [
    ['Posición de la resultante', num(r.xResultante, 3), 'm'],
    ['Largo para presión uniforme', num(r.LIdeal, 2), 'm'],
    ['Excentricidad de la resultante', num(r.excentricidad, 3), 'm'],
    ['Carga total de servicio', num(r.Ptotal, 1), 'kN'],
    ['Presión máxima de servicio', num(r.qmax, 1), 'kPa'],
    ['Presión mínima de servicio', num(r.qmin, 1), 'kPa'],
    ['Presión de diseño qu', num(r.qu, 1), 'kPa'], ['Combinación para qu', r.combinacion],
  ];
  for (const [nombre, c] of cortes) {
    if (c.borde != null) filas.push([nombre, c.borde ? 'De borde' : 'Interior']);
    filas.push(...filasCorte(nombre, c));
  }
  for (const [nombre, f] of flexiones) {
    if (f.ancho != null) filas.push([nombre + ': ancho', num(f.ancho, 2), 'm']);
    filas.push(...filasArmado(nombre, f));
  }
  filas.push(['Acero transversal fuera de las franjas', num(r.transversalMinimo, 0), 'mm²/m']);
  const verificaciones = [
    control('Presión máxima · C.15.2.2', r.qmax, d.qadm, 'kPa', r.cumplePresion, false, 1, 'qmax ≤ ' + num(d.qadm, 1) + ' kPa'),
    ...comprobarArmado(cortes, flexiones, d),
    deDetalle(control('Altura mínima · C.15.7', r.dT, 150, 'mm', r.cumpleAltura, true, 0, 'dT ≥ 150 mm')),
  ];
  return { filas, verificaciones };
}

function memoriaCombinadaHtml(d, r, meta) {
  const metodo = [
    'NSR-10 C.15.10, pp. 305–306. Se adopta una zapata rígida con presión lineal. La norma no fija el procedimiento. El proyectista valida esta hipótesis con el estudio geotécnico.',
    'Desde el borde izquierdo, x1 = a1, x2 = a1 + s. Para cargas de servicio de columnas Ps = P1 + P2, xR = Σ(Pi·xi)/Ps y L uniforme = 2xR. Con pesos centrados de suelo y hormigón, e = (xR − L/2)·Ps/Ptotal. C.15.2.2, p. 299. q = Ptotal/(B·L)·(1 ± 6|e|/L).',
    'Para cada combinación mayorada se integra w(x) = B·qu(x) lineal. V = ∫w dx − ΣPi y M = ∫V dx desde el borde hasta la sección. Se revisan las caras y el punto con V = 0 entre columnas.',
    'Punzonamiento por columna, Vu = Pu − q local media·A interior. α = 40 en interior y 30 en borde con perímetro abierto. Franja transversal de ancho cx + d recortado al borde, salvo ancho ingresado. Mu = (Pu/B)·[(B − cy)/2]²/2.',
    ...metodoArmado,
  ];
  const { filas, verificaciones } = resumenCombinada(d, r);
  return documentoZapata(d, r, meta, metodo, filas, verificaciones, 'combinada');
}

module.exports = { resumenCombinada, memoriaCombinadaHtml };
