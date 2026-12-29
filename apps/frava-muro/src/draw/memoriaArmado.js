const { tablaVial } = require('../../../frava-vial/src/draw/documentoVial');
const { desarrolloArmadoMuro } = require('./desarrolloArmadoMuro');
const { control, num, deDetalle } = require('../../../frava-canal/src/draw/controlDocumento');
const { momentoNominal } = require('../../../frava-viga/src/calc/flexion');
const { documentoConGraficas } = require('./graficasMuro');
const { armaduras, croquisArmado } = require('./croquisArmado');

const metodo = [
  'ACI 318-08 según NSR-10, Título C. Franja de un metro de muro en voladizo (C.14.1.2). No se incluyen el sismo ni el empuje hidrostático. En las sustituciones, los ángulos están en radianes.',
  'C.9-2 (p. 134). U = 1.2D + 1.6(L + H). Se mayoran por 1.2 los pesos del hormigón y del relleno, y por 1.6 el empuje del terreno y la sobrecarga.',
  'Rankine (MI-DER p. 5 y 7–8). Para h = H − espesor de zapata, Vu = 1.6 Ka cos(i) (γh²/2 + qh) y Mu = 1.6 Ka cos(i) (γh³/6 + qh²/2) al pie de la pantalla.',
  'Se adopta la hipótesis de zapata rígida con presión lineal. Con contacto total, qu = (Nu/B)(1 ± 6eu/B). Con contacto parcial se usa un triángulo de compresión de longitud 3(B/2 − |eu|).',
  'Se integran las cargas netas sin y con el peso de la sobrecarga en el talón. La tabla resume Nu, eu y presiones del primer caso y la envolvente de esfuerzos de ambos. Mu se toma en las caras, Vu en la cara del talón y a distancia d de la cara de la puntera.',
  'C.11.2.1.1. φVc = 0.75·0.17·√f′c·b·d en N, con b = 1000 mm. Para dimensionar se usa φ = 0.90. La capacidad y la deformación se verifican con el acero provisto.',
  'Pantalla (C.10.5.1 y C.10.5.3). As mín = máx(0.25√f′c, 1.4) b d/fy. Se permite limitar el mínimo a 4/3 del acero requerido. Refuerzo horizontal sobre el espesor medio (C.14.3.3 a C.14.3.5), en dos capas si el pie supera 250 mm.',
  'Zapata y temperatura (C.10.5.4 y C.7.12.2.1, pp. 156 y 117). As mín = ρ b h, con h igual al espesor de zapata. Separación entre ejes en múltiplos de 10 mm, hasta 450 mm y tres espesores, o cinco para temperatura. Separación libre según C.7.6.1.',
];

function filasElemento(e) {
  return [
    ['cortante Vu', num(e.Vu, 1), 'kN/m'], ['resistencia φVc', num(e.phiVc, 1), 'kN/m'],
    ['momento Mu', num(e.Mu, 1), 'kN·m/m'], ['altura útil d', num(e.d, 0), 'mm'],
    ['acero requerido', num(e.AsRequerido, 0), 'mm²/m'], ['acero mínimo', num(e.AsMinimo, 0), 'mm²/m'],
    ['acero adoptado', num(e.As, 0), 'mm²/m'], ['separación', num(e.separacion, 0), 'mm'],
    ['acero provisto', num(e.AsProvisto, 0), 'mm²/m'],
  ];
}

function memoriaArmadoHtml(d, r, meta) {
  const filas = [['Coeficiente de empuje activo Ka', num(r.Ka)]];
  const controles = [];
  const resumen = [];
  const barras = armaduras(d, r);
  const dimensionamiento = [];
  for (const barra of barras) {
    const { nombre, e, db, rotulo } = barra;
    if (e === r.horizontal) {
      filas.push(['Refuerzo horizontal: cuantía mínima', num(e.cuantia, 4)],
        ['Refuerzo horizontal: acero total', num(e.As, 0), 'mm²/m'],
        ['Refuerzo horizontal: capas', e.capas],
        ['Refuerzo horizontal: separación por capa', num(e.separacion, 0), 'mm']);
    } else if (e === r.temperatura) {
      filas.push(['Refuerzo de temperatura: acero', num(e.As, 0), 'mm²/m'],
        ['Refuerzo de temperatura: separación', num(e.separacion, 0), 'mm']);
    } else {
      if (e === r.puntera) {
        const m = r.mayorado;
        filas.push(['Carga vertical mayorada Nu', num(m.Nu, 1), 'kN/m'],
          ['Excentricidad mayorada eu', num(m.eu), 'm'],
          ['Presión mayorada en la puntera', num(m.quPuntera, 1), 'kPa'],
          ['Presión mayorada en el talón', num(m.quTalon, 1), 'kPa']);
      }
      for (const [dato, valor, unidad] of filasElemento(e)) filas.push([nombre + ': ' + dato, valor, unidad]);
      const seccion = { b: 1000, d: e.d, fc: d.fc, fy: d.fy };
      const resistencia = e.AsProvisto > 0 ? momentoNominal(seccion, e.AsProvisto) : null;
      barra.resistencia = resistencia;
      // Conservar la referencia del dimensionamiento, separada de la comprobación de capacidad.
      if (e.AsRequerido > 0) {
        const requerido = momentoNominal(seccion, e.AsRequerido);
        dimensionamiento.push([nombre, num(e.AsRequerido, 1), num(e.AsProvisto, 1),
          num(e.AsRequerido / e.AsProvisto, 2), num(requerido.et, 5)]);
      }
      resumen.push([nombre, rotulo.replaceAll(' ', '').replace('c/', ' c/'), 'mm']);
      const flexion = control(nombre + ' · Flexión', resistencia?.phiMn, e.Mu, 'kN·m/m',
        !!resistencia && resistencia.phiMn >= e.Mu && resistencia.et >= 0.005, true, 2,
        'φMn ≥ Mu = ' + num(e.Mu, 2) + ' kN·m/m, εt ≥ 0.005');
      if (resistencia) flexion[1] = 'φMn = ' + flexion[1] + ', εt = ' + num(resistencia.et, 5);
      controles.push(flexion,
        control(nombre + ' · C.11.2.1.1 · Cortante', e.Vu, e.phiVc, 'kN/m', e.cumpleCortante));
    }
    filas.push([nombre + (e.cara ? ' · cara ' + e.cara : ''), rotulo, 'mm']);
    controles.push(deDetalle(control(nombre + ' · C.7.6.1 · Separación libre', e.separacion == null ? null : e.separacion - db,
      Math.max(db, 25), 'mm', e.cumpleSeparacion, true, 0)));
  }
  const comparacion = dimensionamiento.length ? '<h3>Dimensionamiento por metro</h3>' +
    tablaVial(dimensionamiento, ['Elemento', 'As req. (mm²/m)', 'As prov. (mm²/m)', 'As req./prov.', 'εt con As req.']) : '';
  return documentoConGraficas('armado', d, r, meta, metodo, filas, controles, `<figure>${croquisArmado(d, r)}</figure>${comparacion}`, resumen, desarrolloArmadoMuro(d, r, barras));
}

module.exports = { memoriaArmadoHtml, filasElemento };
