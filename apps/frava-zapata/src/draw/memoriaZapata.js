const { deDetalle, control, num } = require('../../../frava-canal/src/draw/controlDocumento');
const { documentoZapata, comprobarArmado, minimo, filasCorte } = require('./documentoZapata');

const resistencia = a => Math.min(a.phiPnbColumna, a.phiPnbZapata);
const cortantes = [['Cortante en X', 'cortanteX'], ['Cortante en Y', 'cortanteY'], ['Punzonamiento', 'punzonamiento']];

function filasZapata(r) {
  const filas = [];
  if (r.B != null) filas.push(['Ancho B', num(r.B, 2), 'm'], ['Largo L', num(r.L, 2), 'm'], ['Altura h', num(r.h, 2), 'm']);
  filas.push(['Carga total de servicio', num(r.Ptotal, 1), 'kN'],
    ['Presión máxima de servicio', num(r.qmax, 1), 'kPa'], ['Presión mínima de servicio', num(r.qmin, 1), 'kPa'],
    ['Presión de diseño qu', num(r.qu, 1), 'kPa'], ['Combinación para qu', r.combinacion]);
  for (const [nombre, k] of cortantes) {
    filas.push(...filasCorte(nombre, r[k]));
  }
  for (const eje of ['X', 'Y']) {
    const f = r['flexion' + eje];
    filas.push(['Momento de diseño en ' + eje, num(f.Mu, 1), 'kN·m'],
      ['Acero en ' + eje, num(f.As, 0), 'mm²'], ['Barras en ' + eje, num(f.barras, 0)],
      ['Separación en ' + eje, num(f.separacion, 0), 'mm']);
  }
  filas.push(['Axial de diseño Pu', num(r.Pu, 1), 'kN'],
    ['Aplastamiento: φPnb', num(resistencia(r.aplastamiento), 0), 'kN'],
    ['Acero mínimo de pasadores', num(r.aplastamiento.AsPasadores, 0), 'mm²'],
    ['Canto útil dy', num(r.dy, 1), 'mm'], ['Longitud de desarrollo', num(r.desarrollo.ld, 0), 'mm'],
    ['Disponible en X', num(r.desarrollo.disponibleX, 0), 'mm'], ['Disponible en Y', num(r.desarrollo.disponibleY, 0), 'mm']);
  return filas;
}

function verificacionesZapata(d, r) {
  return [
    control('Presión máxima · C.15.2.2', r.qmax, d.qadm, 'kPa', r.cumplePresion, false, 1, 'qmax ≤ ' + num(d.qadm, 1) + ' kPa'),
    control('Contacto total · criterio de proyecto', r.ex / (r.B ?? d.B) + r.ey / (r.L ?? d.L), 1/6, '', r.contactoTotal, false, 5, 'ex/B + ey/L ≤ 1/6'),
    ...comprobarArmado(cortantes.map(([nombre, k]) => [nombre, r[k]]), [['Flexión en X', r.flexionX], ['Flexión en Y', r.flexionY]], d, true),
    control('Aplastamiento', r.Pu, resistencia(r.aplastamiento), 'kN', r.aplastamiento.cumple, false, 1, 'Pu ≤ ' + num(resistencia(r.aplastamiento), 1) + ' kN'),
    deDetalle(control('Altura mínima · C.15.7', r.dy, 150, 'mm', r.cumpleAltura, true, 0, 'dy ≥ 150 mm')),
    control('Desarrollo recto · C.15.6', Math.min(r.desarrollo.disponibleX, r.desarrollo.disponibleY), r.desarrollo.ld, 'mm',
      r.desarrollo.cumple ? 'Cumple' : 'Aviso', true, 0, 'Disponible en ambos ejes ≥ ' + num(r.desarrollo.ld, 0) + ' mm' + (r.desarrollo.cumple ? '' : ' · Requiere gancho')),
  ];
}

function memoriaZapataHtml(d, r, meta) {
  const metodo = [
    'ACI 318-08, según el texto de NSR-10 Título C. Zapata aislada rectangular con columna rectangular centrada. Solo cargas muerta y viva, sin viento ni sismo. Se excluyen zapatas combinadas.',
    'Servicio · NSR-10 C.15.2.2, p. 299. A = B·L. Ptotal = PD + PL + γhormigón·A·h + γsuelo·(A − cx·cy)·(Df − h). Se compara qmax con qadm bruto del estudio geotécnico.',
    'MAN-4 pp. 6–7 y MI-CIC p. 3. ex = |Mx|/P, ey = |My|/P. Con ex/B + ey/L ≤ 1/6, q = P/A·(1 ± 6ex/B ± 6ey/L). El contacto total es criterio de proyecto (EST-016 §2.11, p. 32).',
    'Despegue uniaxial en X, presión triangular con qmin = 0 y qmax = 2P/[3L·(B/2 − ex)]. En Y se intercambian B y L y se usa ey. Se excluye el despegue biaxial.',
    'NSR-10 C.15.2.1 y C.9.2.1, pp. 299 y 133. C.9-1 y C.9-2 aplicadas al axial y momentos de columna, sin peso propio. U = 1.4D o 1.2D + 1.6L. Pu = mayor axial y qu = mayor qmax de ambas combinaciones, aplicada uniformemente.',
    'Cantos en mm, barras X abajo. dx = h − rec − db/2, dy = h − rec − 1.5db y d = h − rec − db para punzonamiento. Resistencias en N con MPa y mm. NSR-10 C.9.3.2, pp. 135–137.',
    'Cortante · NSR-10 C.15.5 y C.11-3, pp. 301 y 180. En cada eje, con vuelo v y ancho transversal b, Vu = qu·b·max(0, v − di). φVc = 0.75·0.17·√f′c·b·di, con di = dx o dy.',
    'Punzonamiento · NSR-10 C.11.11.2.1 (C.11-31 a C.11-33), pp. 215–217. A d/2 de la cara, bo = 2(cx + cy + 2d). Vu = qu·[A − (cx + d)(cy + d)] si el perímetro cabe dentro de la base, y cero en otro caso.',
    'Columna interior, β = lado mayor/lado menor de columna. φVc = 0.75·√f′c·bo·d·min[0.17(1 + 2/β), 0.083(40d/bo + 2), 0.33].',
    'Flexión en la cara · NSR-10 C.15.4, pp. 300–301 y C.10.2.7. Mu = qu·b·v²/2. Se supone control por tracción, φ = 0.90. Se resuelve Mu = φ·As·fy·(di − a/2), con a = As·fy/(0.85·f′c·b).',
    minimo + ' En planta rectangular, la fracción central del acero corto es γs = 2/(lado largo/lado corto + 1) = ' + num(r.gammaS) + '.',
    'Aplastamiento · NSR-10 C.10.14.1 y C.15.8, pp. 174 y 302. A1 = cx·cy. φPnb = 0.65·0.85·f′c·A1 por elemento. En la zapata se multiplica por min(2, √(A2/A1)), con A2 máxima concéntrica y semejante a la columna. Rige el menor valor. Pasadores ≥ 0.005·A1.',
    'NSR-10 C.15.7, p. 302 y C.15.6, tabla C.12.2.2, pp. 230–236. dy ≥ 150 mm. Caso favorable, ψ = 1. ℓd = max(300 mm, fy·db/(K·√f′c)), K = 2.1 para db ≤ 20 mm y 1.7 para diámetros mayores. Si vuelo − rec < ℓd se requiere gancho, sin afectar el veredicto.',
  ];
  if (r.B != null) metodo.push('Tanteo en pasos de 5 cm desde hMin hasta 2 m. Para cada altura se toma el menor B hasta 10 m con presión y contacto admisibles, redondeando L hacia arriba y usando Df efectiva = max(Df, h). Se aumenta h por cortante, punzonamiento, flexión o altura mínima. El aplastamiento se verifica aparte.');
  return documentoZapata(d, r, meta, metodo, filasZapata(r), verificacionesZapata(d, r));
}

module.exports = { memoriaZapataHtml, filasZapata, verificacionesZapata };
