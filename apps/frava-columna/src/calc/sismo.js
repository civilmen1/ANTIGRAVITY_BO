const { positivo, enRango } = require('../../../frava-agua/src/calc/tanque');
const { exigir } = require('../../../frava-muro/src/calc/empujes');
const { dimensionesColumna } = require('./seccion');
const { areaCircular } = require('./circular');
const { limiteEstribos, productoCuantiaPaso } = require('./transversal');
const { cortanteColumna } = require('./cortante');

const abajo = s => 10 * Math.floor(s / 10 + 1e-9);

function sismoColumna(datos, { detalle, cuantia, cortante }, avisos, notas) {
  const { disipacion, lu = 2700, fc = 21, fyt = 420, Pu, armado } = datos;
  const des = disipacion === 'especial';
  exigir(des || disipacion === 'moderada', 'Capacidad de disipación no válida.');
  exigir(positivo(lu) && positivo(fyt), 'La luz libre y la fluencia transversal deben ser positivas.');
  const { circular, b, h } = dimensionesColumna(datos);
  const espiral = datos.refuerzoTransversal === 'espiral';
  exigir(!espiral || circular, 'El confinamiento sísmico con espiral requiere sección circular.');
  const { diametro: db, estribo: de = 10, recubrimiento: rec = 40, barrasX, barrasY } = armado;
  const menor = Math.min(b, h), mayor = Math.max(b, h);
  const longitudConfinada = Math.max(mayor, lu / 6, des ? 450 : 500);
  const { grapasX, grapasY, separacion } = detalle;
  const paso = (libre, n, g) => (libre + db) * (g === n - 2 ? 1 : 2);
  const hx = circular ? null : Math.max(paso(separacion.x, barrasX, grapasX), paso(separacion.y, barrasY, grapasY));
  const so = circular ? 100 : Math.max(100, Math.min(150, 100 + (350 - hx) / 3));
  const limiteGeometrico = des ? Math.min(menor / 4, 6 * db, so)
    : espiral ? null : Math.min(8 * db, 16 * de, menor / 3, 150);

  const Ag = circular ? areaCircular(b) : b * h;
  const bc = b - 2 * rec, hc = h - 2 * rec;
  const Ach = circular ? areaCircular(bc) : bc * hc;
  const ft = Math.min(fyt, 700), At = areaCircular(de);
  const razon = Ag / Ach - 1;
  const factor = circular ? Math.max(des ? 0.12 : 0.08, 0.45 * razon) * fc / ft
    : Math.max((des ? 0.30 : 0.20) * razon, des ? 0.09 : 0.06);
  const porCuantia = circular ? [productoCuantiaPaso(bc, de) / factor]
    : [[grapasX, bc], [grapasY, hc]].map(([g, lado]) => (2 + g) * At * ft / (lado * fc * factor));

  // C.21.6.5.2. Se omite conservadoramente el segundo condicionante.
  const sinVc = des && Pu * 1000 < Ag * fc / 20;
  const corteLo = sinVc && cortante ? cortanteColumna(datos, detalle, avisos, true) : null;
  const limiteCorte = t => Math.min(t?.x?.s ?? Infinity, t?.y?.s ?? Infinity);
  const sc = abajo(Math.min(limiteGeometrico ?? Infinity, ...porCuantia, limiteCorte(cortante), limiteCorte(corteLo),
    espiral ? 75 + de : Infinity));
  const separacionCentral = espiral ? sc : abajo(Math.min(des ? Math.min(6 * db, 150) : 2 * sc,
    limiteEstribos(db, de, b, h), limiteCorte(cortante)));
  const separacionEmpalme = des && !espiral ? abajo(limiteGeometrico) : null;
  const cumpleGeometria = des ? menor >= 300 && menor / mayor >= 0.4 : menor >= 250;
  const cumpleCuantia = enRango(cuantia, 0.01, 0.04);
  const cumpleHx = circular || hx <= 350, cumpleDiametro = de >= 10, cumpleHormigon = !des || fc >= 21;
  const cumplePaso = sc > 0 && (!espiral || sc >= 25 + de);
  if (!cumpleGeometria) avisos.push(des
    ? 'DES exige lado menor ≥ 300 mm y relación menor/mayor ≥ 0.4 (C.21.6.1.1 y C.21.6.1.2).'
    : 'DMO exige dimensión mínima de 250 mm (C.21.3.5.1).');
  if (!cumpleCuantia) avisos.push('La cuantía longitudinal debe estar entre 1 % y 4 % (' + (des ? 'C.21.6.3.1' : 'C.21.3.5.2') + ').');
  if (!cumpleHx) avisos.push('La distancia hx entre ramas supera 350 mm (' + (des ? 'C.21.6.4.2' : 'C.21.3.5.8') + ').');
  if (!cumpleDiametro) avisos.push('El diámetro transversal debe ser ≥ 10 mm (C.21.3.5.8 y C.7.10.5.1).');
  if (!cumpleHormigon) avisos.push('DES exige hormigón de al menos 21 MPa (C.21.1.4.2).');
  if (!sc) avisos.push('No hay separación confinada positiva en pasos de 10 mm (' + (des ? 'C.21.6.4' : 'C.21.3.5') + ').');
  if (espiral && sc < 25 + de) avisos.push('El paso libre resulta inferior a 25 mm (C.7.10.4.3 y C.21).');
  if (des && Pu * 1000 <= Ag * fc / 10) avisos.push('Pu ≤ Ag·f’c/10. El elemento se diseña como viga (C.21.6.1, p. 390).');
  notas.push('El estudio sísmico del proyecto define la capacidad de disipación.',
    'Vu debe incluir el cortante por capacidad (' + (des ? 'C.21.6.5.1, p. 395' : 'C.21.3.3, p. 377') + ').',
    'Para el nudo y la columna fuerte–viga débil use «Nudo viga–columna» en secciones rectangulares con estribos. No se revisan columnas bajo muros discontinuos.',
    'Empalme a tracción en la mitad central (' + (des ? 'C.21.6.3.2, pp. 391–392' : 'C.21.3.5.3, p. 379') + ').');
  if (des && circular) notas.push('En sección circular se adopta so = 100 mm, el valor más exigente (C.21.6.4.3).');
  if (corteLo) notas.push('Por seguridad se toma Vc = 0 en Lo al ser Pu < Ag·f’c/20 (C.21.6.5.2, p. 395).');
  return { des, espiral, lu, longitudConfinada, hx, so, limiteGeometrico, factor, Ach, porCuantia, corteLo,
    separacionConfinada: sc, separacionCentral, separacionEmpalme,
    cumpleGeometria, cumpleCuantia, cumpleHx, cumpleDiametro, cumpleHormigon, cumplePaso,
    cumple: cumpleGeometria && cumpleCuantia && cumpleHx && cumpleDiametro && cumpleHormigon && cumplePaso };
}

module.exports = { sismoColumna };
