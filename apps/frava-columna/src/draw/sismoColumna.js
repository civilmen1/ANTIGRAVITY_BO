const { control, deDetalle } = require('../../../frava-canal/src/draw/controlDocumento');
const { grupoPasos } = require('../../../frava-muro/src/draw/desarrolloArmado');
const { areaCircular } = require('../calc/circular');
const { limiteEstribos } = require('../calc/transversal');
const { pasosCortante } = require('./cortanteColumna');

function pasosSismo(filas, controles, datos, { sismo, detalle, cuantia, cortante }, obra) {
  const { des, espiral, lu, hx, so, factor, Ach, porCuantia, corteLo, separacionConfinada: sc } = sismo;
  const v = { fc: 21, fyt: 420, recubrimiento: 40, estribo: 10, ...datos, lu, hx, so, Ach, sc, obra,
    db: datos.diametro, gX: detalle.grapasX, gY: detalle.grapasY, F: factor };
  const { b, h, circular, db, estribo, recubrimiento, fc } = v;
  const p = grupoPasos(filas, 'Confinamiento sísmico · ' + (des ? 'DES' : 'DMO'), v);
  const cita = des ? 'C.21.6.4.3, p. 393' : 'C.21.3.5.6, pp. 379–380';
  const verificar = (...args) => controles.push(deDetalle(control(...args)));
  v.menor = p('Dimensión mínima', 'Geometría', 'menor = mín(b; h)', Math.min(b, h), 'mm');
  const minimo = des ? 300 : 250;
  verificar(des ? 'Dimensión · C.21.6.1.1' : 'Dimensión · C.21.3.5.1', v.menor, minimo, 'mm', v.menor >= minimo, true);
  if (des) {
    const relacion = p('Proporción', 'C.21.6.1.2, p. 390', 'r = menor/máx(b; h)', v.menor / Math.max(b, h));
    verificar('Relación de lados · C.21.6.1.2', relacion, 0.4, '', relacion >= 0.4, true);
    verificar('Hormigón · C.21.1.4.2', fc, 21, 'MPa', sismo.cumpleHormigon, true);
    p('Umbral para diseño como viga', 'C.21.6.1, p. 390', 'Pv = Ag·fc/10000', v.Ag * fc / 10000, 'kN');
    p('Umbral para omitir Vc en Lo', 'C.21.6.5.2, p. 395', 'Plim = Ag·fc/20000', v.Ag * fc / 20000, 'kN');
  }
  const rho = des ? 'C.21.6.3.1' : 'C.21.3.5.2';
  verificar('Cuantía mínima · ' + rho, cuantia, 0.01, '', cuantia >= 0.01, true, 5);
  verificar('Cuantía máxima · ' + rho, cuantia, 0.04, '', cuantia <= 0.04, false, 5);
  verificar('Diámetro transversal · C.7.10.5.1', estribo, 10, 'mm', sismo.cumpleDiametro, true);
  p('Longitud por extremo', des ? 'C.21.6.4.1, p. 392' : cita,
    'Lo = máx(b; h; lu/6; ' + (des ? 450 : 500) + ')', sismo.longitudConfinada, 'mm');
  if (!circular) {
    const apoyo = des ? 'C.21.6.4.2, p. 393' : 'C.21.3.5.8, p. 380';
    for (const eje of ['X', 'Y']) {
      v.libre = detalle.separacion[eje.toLowerCase()];
      v.n = v['g' + eje] === v['barras' + eje] - 2 ? 1 : 2;
      v['h' + eje] = p('Apoyo ' + eje, apoyo, 'h' + eje + ' = n·(libre + db)', v.n * (v.libre + db), 'mm');
    }
    p('Distancia entre ramas', apoyo, 'hx = máx(hX; hY)', hx, 'mm');
    verificar('Ramas · ' + apoyo, hx, 350, 'mm', sismo.cumpleHx);
  }
  if (des && !circular) p('Límite por apoyo', cita, 'so = mín(150; máx(100; 100 + (350 − hx)/3))', so, 'mm');
  v.ft = p('Fluencia para cuantía', 'C.21.1.5.4, p. 373', 'ft = mín(fyt; 700)', Math.min(v.fyt, 700), 'MPa');
  v.At = p('Área transversal', 'Geometría', 'At = π·estribo²/4', areaCircular(estribo), 'mm²');
  v.bc = p('Núcleo exterior', 'Título C, pp. 25–26', 'bc = b − 2·recubrimiento', b - 2 * recubrimiento, 'mm');
  if (!circular) v.hc = p('Núcleo exterior Y', 'Título C, pp. 25–26', 'hc = h − 2·recubrimiento', h - 2 * recubrimiento, 'mm');
  p('Área confinada', 'Título C, pp. 25–26', circular ? 'Ach = π·bc²/4' : 'Ach = bc·hc', Ach, 'mm²');
  const limites = [], centro = [];
  if (circular) {
    const ref = des ? 'C.21-6, p. 393' : 'C.21-1, p. 379';
    p('Cuantía volumétrica mínima', ref, 'F = máx(' + (des ? '0.12' : '0.08') + '; 0.45·(Ag/Ach − 1))·fc/ft', factor);
    v.sq = p('Paso por cuantía', ref, 'sq = 4·At·(bc − estribo)/(bc²·F)', porCuantia[0], 'mm');
    limites.push('sq');
  } else {
    const ref = des ? 'C.21-7 y C.21-8, pp. 393–394' : 'C.21-2 y C.21-3, p. 380';
    p('Coeficiente de confinamiento', ref, des ? 'F = máx(0.30·(Ag/Ach − 1); 0.09)' : 'F = máx(0.20·(Ag/Ach − 1); 0.06)', factor);
    for (const [i, eje, lado] of [[0, 'X', 'bc'], [1, 'Y', 'hc']]) {
      v.Ash = p('Área en ' + eje, ref, 'Ash = (2 + g' + eje + ')·At', (2 + v['g' + eje]) * v.At, 'mm²');
      const clave = 'sq' + eje;
      v[clave] = p('Paso por cuantía ' + eje, ref, clave + ' = Ash·ft/(' + lado + '·fc·F)', porCuantia[i], 'mm');
      limites.push(clave);
    }
  }
  if (des || !espiral) {
    v.sg = p('Límite geométrico', cita, des ? 'sg = mín(menor/4; 6·db; so)' : 'sg = mín(8·db; 16·estribo; menor/3; 150)',
      sismo.limiteGeometrico, 'mm');
    limites.push('sg');
  }
  if (espiral) limites.push('75 + estribo');
  for (const [nombre, t] of [['sv', cortante], ['sl', corteLo]]) {
    for (const eje of ['x', 'y']) {
      if (t?.[eje]?.s == null) continue;
      const clave = nombre + eje;
      v[clave] = t[eje].s;
      limites.push(clave);
      if (t === cortante) centro.push(clave);
    }
  }
  p('Separación confinada', cita, 'sc = 10·⌊mín(' + limites.join('; ') + ')/10⌋', sc, 'mm');
  verificar('Paso factible · ' + cita, sc, 10, 'mm', sc > 0, true);
  if (espiral) {
    const libre = p('Paso libre de obra', 'C.7.10.4.3, p. 114', 'slibre = obra − estribo', obra - estribo, 'mm');
    verificar('Paso libre mínimo · C.7.10.4.3', libre, 25, 'mm', libre >= 25, true);
    verificar('Paso libre máximo · C.7.10.4.3', libre, 75, 'mm', libre <= 75);
    verificar('Paso disponible · C.7.10.4.3', sc, 25 + estribo, 'mm', sismo.cumplePaso, true);
  } else {
    v.base = p('Límite general', 'C.7.10.5.2, p. 115', 'base = mín(16·db; 48·estribo; b; h)', limiteEstribos(db, estribo, b, h), 'mm');
    centro.push('base', des ? '6·db; 150' : '2·sc');
    if (des) p('Máximo en empalme', 'C.21.6.3.2, pp. 391–392', 'se = 10·⌊sg/10⌋', sismo.separacionEmpalme, 'mm');
  }
  const ref = des ? 'C.21.6.4.5, p. 394' : 'C.21.3.5.11, p. 381';
  p('Separación central máxima', ref, 'scentro = 10·⌊mín(' + (espiral ? limites : centro).join('; ') + ')/10⌋', sismo.separacionCentral, 'mm');
  verificar('Separación de obra · ' + ref, obra, sismo.separacionCentral, 'mm', obra <= sismo.separacionCentral);
  if (!espiral) {
    const adoptado = p('Paso adoptado en Lo', cita, 'sLo = mín(obra; sc)', Math.min(obra, sc), 'mm');
    verificar('Separación en Lo · ' + cita, adoptado, sc, 'mm', adoptado > 0 && adoptado <= sc);
  }
  if (corteLo) pasosCortante(filas, controles, datos, { cortante: corteLo, detalle }, espiral ? obra : Math.min(sc, obra), true);
}

module.exports = { pasosSismo };
