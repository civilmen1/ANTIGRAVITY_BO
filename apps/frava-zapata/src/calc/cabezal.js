const { unionCentrada } = require('./unionMomento');
const { pruebasUnion, avisoTraccion, notaColumna } = require('./union');
const { positivo } = require('../../../frava-agua/src/calc/tanque');
const { exigir, resolverCaso } = require('../../../frava-muro/src/calc/empujes');
const { COMBINACIONES, materiales, cantos, cortante, punzonamiento, flexion, comprobar, documentar } = require('./armado');

// C.15.5.4. Distancia con signo, positiva hacia fuera de la sección.
function fraccion(distancia, dp) {
  return Math.min(1, Math.max(0, 0.5 + distancia / dp));
}

// NSR-10 C.15.11.3 · f′c en MPa, área en mm², carga en kN.
function limiteServicioPilote(fc, areaMm2) {
  return 0.25 * fc * areaMm2 / 1000;
}

function verificarCabezal(datos) {
  const { nx, ny, sx = 0, sy = 0, borde, dp, h, cx, cy, empotramiento = 100,
    PD, PL = 0, Radm, gammaHormigon = 24, MxD = 0, MxL = 0, MyD = 0, MyL = 0 } = datos;
  exigir([1, 2, 3].includes(nx) && [1, 2, 3].includes(ny) && nx * ny >= 2,
    'Se requiere una retícula de 2 a 9 pilotes con hasta 3 por lado.');
  exigir([borde, dp, h, cx, cy, PD, Radm, gammaHormigon, empotramiento].every(positivo),
    'Las dimensiones, carga muerta, capacidad y peso específico deben ser positivos.');
  exigir(Number.isFinite(PL) && PL >= 0, 'La carga viva debe ser no negativa.');
  exigir([sx, sy].every(Number.isFinite) && (nx === 1 || sx > dp) && (ny === 1 || sy > dp),
    'La separación entre pilotes debe superar su diámetro.');
  exigir(borde >= dp / 2, 'El pilote se sale del cabezal.');
  const { fc, fy, rec, db } = materiales(datos);
  const { fcPilote = fc } = datos;
  exigir(positivo(fcPilote), 'La resistencia del concreto del pilote debe ser positiva.');
  exigir([MxD, MxL, MyD, MyL].every(Number.isFinite), 'Los momentos deben ser números finitos.');
  exigir(nx > 1 || (MxD === 0 && MxL === 0), 'Una sola fila no resiste momento en X.');
  exigir(ny > 1 || (MyD === 0 && MyL === 0), 'Una sola fila no resiste momento en Y.');
  const B = (nx - 1) * sx + 2 * borde, L = (ny - 1) * sy + 2 * borde;
  exigir(cx < B && cy < L, 'La columna no cabe en el cabezal.');
  const { base, dx: dX, dy: dY, d } = cantos(h, rec, db, empotramiento);

  // C.15.2.2–3. Retícula centrada, con Mx desplazando la resultante en x.
  const puntos = [];
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < ny; j++) {
      puntos.push({ x: (i - (nx - 1) / 2) * sx, y: (j - (ny - 1) / 2) * sy });
    }
  }
  const Sx2 = puntos.reduce((s, p) => s + p.x ** 2, 0);
  const Sy2 = puntos.reduce((s, p) => s + p.y ** 2, 0);
  const reacciones = (P, Mx, My) => puntos.map(({ x, y }) =>
    P / puntos.length + (Sx2 ? Mx * x / Sx2 : 0) + (Sy2 ? My * y / Sy2 : 0));
  const W = gammaHormigon * B * L * h;
  const Rs = reacciones(PD + PL + W, MxD + MxL, MyD + MyL);
  const Rmax = Math.max(...Rs), Rmin = Math.min(...Rs);
  const r = { B, L, pilotes: puntos.length, W, Rmax, Rmin, cumpleCapacidad: Rmax <= Radm,
    sinTraccion: Rmin >= 0, dX, dY, d, Pu: 0, RuMax: 0, cumpleAltura: base >= 300 };

  const dd = d / 1000, b1 = cx + dd, b2 = cy + dd;
  const ejes = [
    { eje: 'X', coord: 'x', cara: cx / 2, ancho: L, de: dX, Vu: 0, Mu: 0 },
    { eje: 'Y', coord: 'y', cara: cy / 2, ancho: B, de: dY, Vu: 0, Mu: 0 },
  ];
  const demandas = [];
  let Vp = 0;
  for (const [nombre, fd, fl] of COMBINACIONES) {
    const P = fd * PD + fl * PL;
    const Ru = reacciones(P, fd * MxD + fl * MxL, fd * MyD + fl * MyL);
    r.Pu = Math.max(r.Pu, P);
    if (Math.max(...Ru) > r.RuMax) {
      r.RuMax = Math.max(...Ru);
      r.combinacion = nombre;
    }
    for (const e of ejes) {
      for (const signo of [1, -1]) {
        let V = 0, M = 0;
        const seccion = e.cara + e.de / 1000;
        puntos.forEach((p, i) => {
          const x = signo * p[e.coord];
          V += Ru[i] * fraccion(x - seccion, dp);
          M += Ru[i] * Math.max(0, x - e.cara);
        });
        e.Vu = Math.max(e.Vu, V);
        e.Mu = Math.max(e.Mu, M);
      }
    }
    const fuera = puntos.map(({ x, y }, i) => Ru[i] *
      fraccion(Math.max(Math.abs(x) - b1 / 2, Math.abs(y) - b2 / 2), dp));
    const V = fuera.reduce((s, f) => s + f, 0);
    const momento = eje => fuera.reduce((s, f, i) => s + f * puntos[i][eje], 0);
    demandas.push({ Vu: V, Mx: momento('x'), My: momento('y'), fueraPilotes: fuera, puntos });
    Vp = Math.max(Vp, V);
  }
  for (const { eje, ancho, de, Vu, Mu } of ejes) {
    r['cortante' + eje] = cortante(Vu, ancho, de, fc);
    r['flexion' + eje] = flexion(Mu, ancho, de, h, fc, fy, rec, db);
  }
  r.punzonamientoColumna = punzonamiento(Vp, 2 * (b1 + b2) * 1000, cx, cy, d, fc);

  // CR15.5. En una fila también puede gobernar el corte recto de borde a borde.
  const diametro = dp + dd, circulo = Math.PI * diametro;
  const interior = borde >= diametro / 2;
  const perimetro = interior ? circulo : Math.min(circulo, circulo / 4 + 2 * borde,
    Math.min(nx, ny) === 1 ? 2 * borde : Infinity);
  const perimetrosSolapados = (nx > 1 && sx < diametro) || (ny > 1 && sy < diametro);
  r.punzonamientoPilote = {
    ...punzonamiento(r.RuMax, perimetro * 1000, dp, dp, d, fc, interior ? 40 : 20),
    tipo: interior ? 'interior' : 'recortado', perimetrosSolapados,
  };
  r.metodoSeccionalObligatorio = puntos.some(({ x, y }) => Math.hypot(x, y) > 2 * (h - empotramiento / 1000));

  // C.15.11.3, NSR-10. Área en mm² y límites en kN.
  const Ag = Math.PI * (dp * 1000) ** 2 / 4;
  const limiteServicio = limiteServicioPilote(fcPilote, Ag), limiteMayorado = 0.35 * fcPilote * Ag / 1000;
  r.pilote = { limiteServicio, limiteMayorado, cumple: Rmax <= limiteServicio && r.RuMax <= limiteMayorado };
  unionCentrada(r, { ...datos, B, L, fc, fy, rec, db, base }, demandas);
  const resultado = comprobar(r, [
    ...pruebasUnion(r),
    [r.cumpleCapacidad, 'La reacción máxima supera la capacidad admisible del pilote.'],
    [r.sinTraccion, 'Hay pilotes en tracción en servicio.'],
    [r.cortanteX.cumple, 'Se supera la resistencia a cortante en X.'],
    [r.cortanteY.cumple, 'Se supera la resistencia a cortante en Y.'],
    [r.punzonamientoColumna.cumple, 'Falla el punzonamiento de la columna.'],
    [r.punzonamientoPilote.cumple, 'Falla el punzonamiento del pilote más cargado.'],
    [r.flexionX.cumple, 'La sección no alcanza a flexión en X.'],
    [r.flexionY.cumple, 'La sección no alcanza a flexión en Y.'],
    [r.pilote.cumple, 'Se supera el esfuerzo axial límite del pilote (C.15.11.3).'],
    [r.cumpleAltura, 'No se alcanza la altura mínima de 300 mm sobre el refuerzo.'],
  ]);
  resultado.cumple = resultado.cumple && r.cumpleUnion;
  if (r.traccionUnion) resultado.avisos.push(avisoTraccion);
  if (perimetrosSolapados) resultado.avisos.push('Perímetros solapados: el calculista revisa el perímetro conjunto, CR15.5.');
  for (const { eje, Vu } of ejes) {
    if (Vu === 0) resultado.avisos.push('Cortante nulo en ' + eje + ': revise el cortante junto a la columna, CR15.5.4.');
  }
  return resultado;
}

function calcularCabezal(datos) {
  const salida = resolverCaso(datos, verificarCabezal);
  return documentar(salida, [
    ...(salida.resultado?.traccionUnion ? [notaColumna] : []),
    'La capacidad admisible del pilote es un dato del estudio geotécnico; puede obtenerse en Capacidad del pilote.',
    'Cabezal rígido con pilotes articulados en su cabeza y reacción concentrada en el eje (C.15.2.3).',
    'Método seccional (C.11.11 y C.15.5.4). Si ningún pilote dista de la columna más de dos veces la altura sobre el pilote, C.15.5.3 permite también el modelo puntal-tensor del Apéndice C-A, que aquí no se usa.',
    'Los límites de esfuerzo del pilote son los de C.15.11.3, artículo propio de NSR-10.',
    'No se revisan el efecto de grupo, el asentamiento, la carga lateral ni el diseño del pilote.',
  ]);
}

module.exports = { calcularCabezal, limiteServicioPilote };
