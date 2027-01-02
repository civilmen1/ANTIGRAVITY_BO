const { enCm } = require('../../../frava-canal/src/draw/numero');
const { filasCuantia } = require('./cuantiasMuro');
const { avisosCuantia } = require('./cuantiasArmado');
const { tablaVial } = require('../../../frava-vial/src/draw/documentoVial');
const { desarrolloArmadoMuro } = require('./desarrolloArmadoMuro');
const { control, num, deDetalle } = require('../../../frava-canal/src/draw/controlDocumento');
const { momentoNominal } = require('../../../frava-viga/src/calc/flexion');
const { documentoConGraficas } = require('./graficasMuro');
const { armaduras, croquisArmado } = require('./croquisArmado');

const metodo = [
  'ACI 318-08 según NSR-10, Título C. Franja de un metro de muro en voladizo (C.14.1.2). En las sustituciones, los ángulos están en radianes.',
  'C.9.2.1, p. 134 (C.9-2, C.9-5 y C.9-7). D agrupa los pesos, H el empuje del suelo y L la sobrecarga. Se combinan 1.2D y 0.9D con 1.6H. L lleva 1.6 en estática y 1.0 con sismo.',
  'Rankine (MI-DER p. 5 y 7–8). Sobre la pantalla actúa el empuje correspondiente a su altura libre. Con kh positivo se suma el incremento de Mononobe-Okabe a la fracción de altura indicada y la inercia de la pantalla. En el equilibrio global se usan las masas seleccionadas.',
  'C.10.6.4, p. 157. La separación vertical se limita por fisuración. El mínimo de junta se reparte entre caras si el pie supera 250 mm (C.14.3.2 y C.14.3.4, p. 292, C.15.8.2.2, p. 304). Para fricción se cuenta solo la cara del relleno, con μ = 0.6 (C.11.6, pp. 205–207 y C.15.8.1.4, p. 304).',
  'Gancho de pantalla de 90° sobre ambas parrillas inferiores (C.12.5, pp. 234–235). Traslapo clase B (C.12.15, pp. 252–253). En la zapata se verifica cada lado de la sección crítica (C.15.6, p. 302). Si basta el hormigón simple, se descuenta 0.05 m por vaciado contra el suelo (C.22.4.7 y C.22.5.1, pp. 423–424).',
  'Se adopta la hipótesis de zapata rígida con presión lineal. Con contacto total, qu = (Nu/B)(1 ± 6eu/B). Con contacto parcial se usa un triángulo de compresión de longitud 3(B/2 − |eu|).',
  'Se integran las cargas netas sin y con el peso de la sobrecarga en el talón. Para la combinación 0.9D se omite ese peso. La tabla resume Nu, eu y presiones del primer caso y la envolvente de esfuerzos de todas las combinaciones. Mu se toma en las caras, Vu en la cara del talón y a distancia d de la cara de la puntera.',
  'C.11.2.1.1. φVc = 0.75·0.17·mín(√f′c, 8.3)·b·d en N, con b = 1000 mm (C.11.1.2, p. 177). Para dimensionar se usa φ = 0.90. La capacidad y la deformación se verifican con el acero provisto.',
  'Pantalla (C.10.5.1 y C.10.5.3). As mín = máx(0.25√f′c, 1.4) b d/fy. Se permite limitar el mínimo a 4/3 del acero requerido. Refuerzo horizontal sobre el espesor medio (C.14.3.3 a C.14.3.5), en dos capas si el pie supera 250 mm.',
  'Las cuantías se expresan en %. Se usa b·d para flexión de pantalla y máximas (εt = 0.004, C.10.3.5). Para las mínimas sobre b·h, h es el espesor al pie en vertical, el medio en horizontal, el de zapata en sus parrillas y el ancho del dentellón en la U. Se suman las capas horizontales y de temperatura. Los longitudinales del dentellón se suman sobre su ancho por profundidad.',
  'Zapata y temperatura (C.10.5.4 y C.7.12.2.1, pp. 156 y 117). As mín = ρ b h, con h igual al espesor de zapata. El acero de temperatura se reparte en dos capas cuando el talón se arma arriba. Separación entre ejes en múltiplos de 1 cm, hasta 45 cm y tres espesores, o cinco para temperatura. Separación libre según C.7.6.1.',
];

function filasElemento(e) {
  return [
    ['cortante Vu', num(e.Vu, 1), 'kN/m'], ['resistencia φVc', num(e.phiVc, 1), 'kN/m'],
    ['momento Mu', num(e.Mu, 1), 'kN·m/m'], ['altura útil d', num(e.d, 0), 'mm'],
    ['acero requerido', num(e.AsRequerido, 0), 'mm²/m'], ['acero mínimo', num(e.AsMinimo, 0), 'mm²/m'],
    ['acero adoptado', num(e.As, 0), 'mm²/m'], ['separación', enCm(e.separacion), 'cm'],
    ['acero provisto', num(e.AsProvisto, 0), 'mm²/m'],
  ];
}

function filasDetalle(r) {
  const { pantalla: e, junta } = r, a = e.anclaje;
  return [
    ['Pantalla: acero mínimo en la junta', num(e.AsJunta, 0), 'mm²/m'],
    ['Pantalla: separación máxima por fisuración', enCm(e.sFisuracion), 'cm'],
    ['Pantalla: altura disponible para el gancho', num(a.disponible, 0), 'mm'],
    ['Pantalla: longitud del gancho ldh', num(a.ldh, 0), 'mm'],
    ['Pantalla: pata de 90°', a.sentido === 'talon' ? 'talón' : a.sentido ?? 'No cabe'],
    ['Pantalla: traslapo clase B', num(a.traslapo, 0), 'mm'],
    ['Junta: cortante Vu', num(junta.Vu, 1), 'kN/m'],
    ['Junta: resistencia φVn', num(junta.phiVn, 1), 'kN/m'],
    ...(r.sFisuracionZapata ? [['Zapata: separación máxima por fisuración', enCm(r.sFisuracionZapata), 'cm']] : []),
    ...(r.dentellon ? [
      ['Dentellón: anclaje superior', r.dentellon.anclaje.arriba ?? 'No cabe'],
      ['Dentellón: desarrollo recto', num(r.dentellon.anclaje.ld), 'mm'],
      ['Dentellón: desarrollo con gancho', num(r.dentellon.anclaje.ldh), 'mm'],
      ['Dentellón: longitud de la U', num(r.dentellon.longitud), 'mm'],
    ] : []),
    ['Zapata: momento de hormigón simple', num(r.momentoSimple, 2), 'kN·m/m'],
  ];
}

// Mantener el redondeo de control cuando el valor y el límite parecen iguales.
function detalleEnCm(nombre, mm, limite, cumple, minimo = false) {
  const fila = control(nombre, mm == null ? null : mm / 10, limite / 10, 'cm', cumple, minimo);
  for (const i of [1, 2]) fila[i] = fila[i].replace(/(\.\d*?)0+ cm$/, '$1 cm').replace('. cm', ' cm');
  return deDetalle(fila);
}

function controlesDetalle(r) {
  const { pantalla: e, junta } = r, a = e.anclaje;
  const filas = [control('Fricción en junta · C.11.6, pp. 205–207', junta.Vu, junta.phiVn, 'kN/m', junta.cumple)];
  const detalle = (...args) => filas.push(deDetalle(control(...args)));
  filas.push(detalleEnCm('Fisuración · C.10.6.4, p. 157', e.separacion, e.sFisuracion,
    !!e.separacion && e.separacion <= e.sFisuracion));
  detalle('Gancho · C.12.5, pp. 234–235', a.disponible, a.ldh, 'mm', a.ldh != null && a.disponible >= a.ldh, true);
  detalle('Pata · C.12.5, pp. 234–235', a.sentido === 'puntera' ? a.haciaPunta : a.haciaTalon, a.alto, 'mm', !!a.sentido, true);
  detalle('Traslapo clase B · C.12.15, pp. 252–253', a.traslapo, 300, 'mm', a.traslapo >= 300, true);
  for (const [nombre, parte] of [['Puntera', r.puntera], ['Talón', r.talonZapata]]) {
    for (const [lado, b] of [['exterior', parte.anclaje], ['interior', parte.anclajeInterior]]) {
      const titulo = nombre + ' · ' + lado + ' · ';
      if (b.tipo === 'sin acero') detalle(titulo + 'C.22.5.1, p. 424', parte.Mu, r.momentoSimple, 'kN·m/m', b.cumple);
      else {
        const recta = b.tipo === 'recta';
        detalle(titulo + 'C.15.6, p. 302 · ' + (recta ? 'C.12.2, p. 230' : 'C.12.5, p. 234'),
          b.disponible, recta ? b.ld : b.ldh, 'mm', b.ld != null && (recta || b.disponible >= b.ldh), true);
        if (!recta && b.ld != null) detalle(titulo + 'doblez · C.7.1.2, p. 103', b.libre, b.alto, 'mm', b.libre >= b.alto, true);
      }
    }
  }
  if (r.dentellon) {
    const b = r.dentellon.anclaje;
    detalle('Dentellón · anclaje superior', b.disponibleArriba, b.arriba === 'recta' ? b.ld : b.ldh, 'mm', !!b.arriba, true);
    detalle('Dentellón · anclaje inferior', b.disponibleAbajo, b.ldh, 'mm', b.ldh != null && b.disponibleAbajo >= b.ldh, true);
    detalle('Dentellón · ancho para doblar la U', b.ancho, b.minimoDoblez, 'mm', b.cabe, true);
  }
  if (r.sFisuracionZapata) {
    for (const [nombre, e] of [['Puntera', r.puntera], ['Talón', r.talonZapata], ['Dentellón', r.dentellon]]) {
      if (e) filas.push(detalleEnCm(nombre + ' · fisuración voluntaria', e.separacion, r.sFisuracionZapata,
        !!e.separacion && e.separacion <= r.sFisuracionZapata));
    }
  }
  return filas;
}

function memoriaArmadoHtml(d, r, meta) {
  const filas = [['Coeficiente de empuje activo Ka', num(r.Ka)]];
  const controles = [...controlesDetalle(r), ...filasCuantia(d, r)];
  const avisos = [...new Set([...(r.avisos ?? []), ...avisosCuantia(controles)])];
  filas.push(...filasDetalle(r));
  const resumen = [];
  const barras = armaduras(d, r);
  const dimensionamiento = [];
  for (const barra of barras) {
    const { nombre, e, db, rotulo } = barra;
    if (e === r.dentellon?.longitudinal) {
      filas.push([nombre, rotulo, 'mm'], ['Acero longitudinal mínimo', num(e.As), 'mm²'],
        ['Acero longitudinal provisto', num(e.AsProvisto), 'mm²']);
      continue;
    }
    if (e === r.frente) {
      filas.push(['Cara frontal: acero', num(e.As, 0), 'mm²/m'], ['Cara frontal: separación', enCm(e.separacion), 'cm']);
    } else if (e === r.horizontal) {
      filas.push(['Refuerzo horizontal: cuantía mínima', num(100 * e.cuantia), '%'],
        ['Refuerzo horizontal: acero total', num(e.As, 0), 'mm²/m'],
        ['Refuerzo horizontal: capas', e.capas],
        ['Refuerzo horizontal: separación por capa', enCm(e.separacion), 'cm']);
    } else if (e === r.temperatura) {
      filas.push(['Refuerzo de temperatura: acero', num(e.As, 0), 'mm²/m'],
        ['Refuerzo de temperatura: capas', e.capas],
        ['Refuerzo de temperatura: separación', enCm(e.separacion), 'cm']);
    } else {
      if (e === r.puntera) {
        const m = r.mayorado;
        filas.push(['Carga vertical mayorada Nu', num(m.Nu, 1), 'kN/m'],
          ['Excentricidad mayorada eu', num(m.eu), 'm'],
          ['Presión mayorada en la puntera', num(m.quPuntera, 1), 'kPa'],
          ['Presión mayorada en el talón', num(m.quTalon, 1), 'kPa']);
      }
      filas.push([nombre + ': gobierna Mu', e.combinacionM], [nombre + ': gobierna Vu', e.combinacionV]);
      if (e.anclajeInterior) filas.push([nombre + ': anclaje exterior', e.anclaje.tipo ?? 'No cabe'],
        [nombre + ': anclaje interior', e.anclajeInterior.tipo ?? 'No cabe']);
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
      resumen.push([nombre, rotulo]);
      const flexion = control(nombre + ' · Flexión', resistencia?.phiMn, e.Mu, 'kN·m/m',
        !!resistencia && resistencia.phiMn >= e.Mu && resistencia.et >= 0.005, true, 2,
        'φMn ≥ Mu = ' + num(e.Mu, 2) + ' kN·m/m, εt ≥ 0.005');
      if (resistencia) flexion[1] = 'φMn = ' + flexion[1] + ', εt = ' + num(resistencia.et, 5);
      controles.push(flexion,
        control(nombre + ' · C.11.2.1.1 · Cortante', e.Vu, e.phiVc, 'kN/m', e.cumpleCortante));
    }
    filas.push([nombre + (e.cara ? ' · cara ' + e.cara : ''), rotulo, '']);
    controles.push(detalleEnCm(nombre + ' · C.7.6.1 · Separación libre', e.separacion == null ? null : e.separacion - db,
      Math.max(db, 25), e.cumpleSeparacion, true));
  }
  const combinaciones = '<h3>Combinaciones por metro de muro</h3><p>M en kN·m/m y V en kN/m. En el talón, M positivo indica tracción superior.</p>' +
    tablaVial(r.combinaciones.map(c => [c.nombre, ...['Mpantalla', 'Vpantalla', 'Mpuntera', 'Vpuntera', 'Mtalon', 'Vtalon'].map(k => num(c[k], 1))]),
      ['Combinación', 'M pant.', 'V pant.', 'M punt.', 'V punt.', 'M talón', 'V talón']) +
    tablaVial(r.combinaciones.map(c => [c.nombre, num(c.Nu, 1), num(c.eu), num(c.quPuntera, 1), num(c.quTalon, 1)]),
      ['Combinación', 'Nu (kN/m)', 'eu (m)', 'Puntera (kPa)', 'Talón (kPa)']);
  const comparacion = dimensionamiento.length ? '<h3>Dimensionamiento por metro</h3>' +
    tablaVial(dimensionamiento, ['Elemento', 'As req. (mm²/m)', 'As prov. (mm²/m)', 'As req./prov.', 'εt con As req.']) : '';
  const criterios = [...metodo];
  if (r.hidraulica) criterios.push('C.9.2.1 incluye el agua del suelo en H. Se mayoran por 1.6 el empuje efectivo, el agua y la subpresión. El peso saturado sobre el talón entra en D. Hipótesis de cálculo: subpresión triangular en toda la base, sumada al contacto efectivo para calcular los vuelos. El sismo se combina solo en estado drenado.');
  if (r.dentellon) criterios.push('Dentellón en voladizo. Se compara el pasivo completo con el activo drenado y se arma igual en ambas caras. Las fracciones de proyecto solo reducen la resistencia al deslizamiento. Los longitudinales se miden por metro de muro.');
  return documentoConGraficas('armado', d, { ...r, avisos }, meta, criterios, filas, controles, `<figure>${croquisArmado(d, r)}</figure>${combinaciones}${comparacion}`, resumen, desarrolloArmadoMuro(d, r, barras));
}

module.exports = { memoriaArmadoHtml, filasElemento, filasDetalle };
