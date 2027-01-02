const { enCm } = require('../../../frava-canal/src/draw/numero');
const { filasCuantia } = require('./cuantiasZapata');
const { control, num } = require('../../../frava-canal/src/draw/controlDocumento');
const { grupoPasos } = require('../../../frava-muro/src/draw/desarrolloArmado');
const viga = require('../../../frava-viga/src/draw/desarrolloViga');
const { esfuerzosEnlace, divisores, predeterminados } = require('../calc/medianera');
const { materiales } = require('../calc/armado');
const { documentoZapata, controlSeparacion, filasArmado, filasCorte, comprobarArmado, minimo } = require('./documentoZapata');
const { desarrollo, pasosCorte, pasosFlexion } = require('./desarrolloArmado');
const { filasUnion, controlesUnion, pasosUnion } = require('./memoriaUnion');
const { filasBaseZapata, filasApoyoZapata, verificacionesZapata, pasosZapata } = require('./memoriaZapata');
const { diagramasLongitudinales } = require('./memoriaCombinada');

const prefijo = (nombre, filas) => filas.map(([et, ...resto]) => [nombre + ' — ' + et, ...resto]);

function resumenMedianera(d, r) {
  const { viga: v, zapata1: z, interior, rigidez, levantamiento } = r, c = v.cortante;
  const reparto = [
    ['Excentricidad', num(r.e), 'm'], ['Tramo libre', num(r.Lc), 'm'],
    ['Reacción exterior R1', num(r.R1), 'kN'], ['Alivio ΔR', num(r.DeltaR), 'kN'], ['Reacción interior R2', num(r.R2), 'kN'],
    ['Levantamiento de C2', num(levantamiento.demanda), 'kN'],
  ];
  const presiones = [
    ['Presión exterior', num(r.q1), 'kPa'], ['Presión interior sin alivio', num(interior.qmax), 'kPa'],
  ];
  const enlace = [];
  const verificaciones = [
    control('Presión exterior · C.15.2.2', r.q1, d.qadm, 'kPa', r.cumplePresion1),
    control('Rigidez · C.15.13.3.1', rigidez.provisto, rigidez.minimo, 'm', rigidez.cumple, true),
    control('Levantamiento · criterio de proyecto', levantamiento.demanda, levantamiento.disponible, 'kN', levantamiento.cumple),
  ];
  for (const lado of ['superior', 'inferior']) {
    const f = v[lado], nombre = 'Viga ' + lado;
    enlace.push([nombre + ' · Mu', num(f.Mu), 'kN·m'], [nombre + ' · armado', f.barras ? f.barras + ' Ø' + d.diametroViga : '—', 'mm'],
      [nombre + ' · separación', enCm(f.separacion), 'cm']);
    verificaciones.push(control(nombre + ' · C.10.2', f.Mu, f.phiMn, 'kN·m', f.cumpleResistencia ?? false));
    if (f.barras) verificaciones.push(
      control(nombre + ' cabida · C.7.6.1', f.barras, f.nMaxCapa, 'barras', f.cumpleCabida),
      controlSeparacion(nombre + ' fisuración · C.10.6.4', f.separacion, f.sMaxFisuracion, f.cumpleFisuracion),
      control(nombre + ' deformación · C.10.3.5', f.et, .004, '', f.cumpleDuctilidad, true));
  }
  enlace.push(['Viga · Vu', num(c.Vu), 'kN'], ['Viga · φVn', num(c.phiVn), 'kN'],
    ['Estribos cerrados', 'Ø' + d.estribo + ' c/' + enCm(c.s) + ' cm', '']);
  const exterior = [['Exterior · qu', num(z.qu), 'kPa'],
    ...filasCorte('Exterior', z.cortante), ...filasArmado('Exterior transversal', z.flexion),
    ['Exterior longitudinal', z.secundario.barras + ' Ø' + d.diametro, 'mm'],
    ['Separación longitudinal', enCm(z.secundario.separacion), 'cm']];
  const grupos = [
    ['Reparto de cargas', reparto], ['Presiones de servicio', presiones], ['Viga de enlace', enlace],
    ['Zapata exterior', exterior], ['Zapata interior', prefijo('Interior', filasBaseZapata(interior))],
    ['Uniones', [
      ['C1 — Axial de diseño', num(z.Pu), 'kN'],
      ['C1 — Resistencia al aplastamiento', num(z.aplastamiento.resistencia), 'kN'],
      ...prefijo('C1', filasUnion(z)), ...prefijo('C2', filasApoyoZapata(interior)),
    ]],
  ];
  verificaciones.push(control('Cortante de viga · C.11', c.Vu, c.phiVn, 'kN', c.cumple),
    controlSeparacion('Estribos cerrados · C.15.13.4', c.s, c.sAmarre, c.s <= c.sAmarre));
  for (const [nombre, a] of [['Exterior', v.anclajeExterior], ['Interior', v.anclajeInterior]]) {
    verificaciones.push(control(nombre + ' anclaje de viga · C.15.13.2', a.disponible, a.ldh, 'mm', a.disponible >= a.ldh, true),
      control(nombre + ' doblez · C.12.5', a.alto, a.requerido, 'mm', a.cabe, true));
  }
  verificaciones.push(control('Altura exterior · C.15.7', z.dy, 150, 'mm', z.cumpleAltura, true),
    ...comprobarArmado([['Cortante exterior', z.cortante]], [['Flexión exterior', z.flexion]]),
    ...prefijo('C1', controlesUnion(z)), ...prefijo('C2', verificacionesZapata(r.entradaInterior, interior, false)));
  verificaciones.push(...filasCuantia(d, r));
  return { filas: grupos.flatMap(([, valores]) => valores), grupos, verificaciones };
}

function diagramasEnlace(d, r) {
  const L = d.a1 + d.s, cortes = r.casos[0].secciones.map(p => p.x);
  const cargas = r.casos.map(c => ({ ...c, puntos: [c.xm] }));
  const curvas = cargas.map(c => {
    const xs = new Set([0, d.a1, c.xm, d.B1, L, ...cortes, ...Array.from({length: 49}, (_, i) => d.B1 * i / 48)]);
    return [...xs].sort((a, b) => a - b).flatMap(x => {
      const p = esfuerzosEnlace(c, x);
      if (x === d.a1) return [esfuerzosEnlace(c, x, false), p];
      return x === L ? [p, { ...p, V: 0 }] : [p];
    });
  });
  return diagramasLongitudinales(curvas, cargas, L, cortes, r.viga, true);
}

function memoriaMedianeraHtml(entrada, r, meta) {
  const d = { ...predeterminados, Df: entrada.hv, ...entrada };
  const { viga: v, zapata1: z } = r, c = v.cortante;
  const { filas, verificaciones } = resumenMedianera(d, r);
  const metodo = [
    'NSR-10 C.15.10. El calculista confirma la hipótesis de presión uniforme y viga rígida sin contacto con el suelo. Se toman momentos en C2. No se aplica el Método Directo.',
    'C.9.2.1 y C.15.2.2. Presión bruta de servicio contra qadm. Para resistencia se envuelven 1.4D y 1.2D + 1.6L. Desde el lindero w = R1/B1 hasta B1. Tras C1 se tiene V = w·x − P y M = P·(x − a1) − w·x²/2. Desde B1 el cortante es constante y M cierra en C2.',
    'C.15.13.3.1. Luz entre ejes dividida por 20, 30 o 40 para DES, DMO o DMI. C.15.13.1 no se verifica para fuerza axial sísmica.',
    'C.10.2 a C.10.6. Una capa por cara. Se incrementa el número de barras por fisuración y se reevalúan cabida, resistencia y ductilidad. C.15.13.2 y C.12.5. Barras continuas con gancho para fy completa en ambos extremos de la viga, sin reducción por exceso de acero.',
    'C.11 y C.15.13.4. Se compara el cortante a d de cada cara bajo la base exterior con el del tramo libre. Estribos cerrados de dos ramas con fyt de 420 MPa en toda la longitud.',
    'C.15.4 a C.15.8. Zapata exterior en voladizo desde la viga y unión de C1 sobre la viga. Interior centrada con P2 completa y el incremento de peso por la viga. El descuento de acero excedente en ganchos solo se aplica a las parrillas.',
    minimo,
  ];
  const pasos = [], mat = materiales(d);
  const datos = { ...d, ...r, cx1: d.c1x, cx2: d.c2x, gc: d.gammaHormigon, gs: d.gammaSuelo, divisor: divisores[d.disipacion] };
  const cuenta = grupoPasos(pasos, 'Equilibrio y servicio', datos);
  cuenta('Excentricidad', 'Geometría', 'e = B1/2 − a1', r.e, 'm');
  cuenta('Luz libre', 'Geometría', 'Lc = s + a1 − B1 − B2/2', r.Lc, 'm');
  cuenta('Peso libre', 'C.15.2.2', 'Wv = gc·bv·hv·Lc', r.Wv, 'kN');
  cuenta('Base, viga y suelo', 'C.15.2.2', 'W1 = B1·(gc·(L1·h1 + bv·(hv − h1)) + gs·((L1 − bv)·(Df − h1) + bv·(Df − hv)))', r.W1, 'kN');
  cuenta('Reacción exterior', 'C.15.10', 'R1 = (PD1 + PL1)·s/(s − e)', r.R1, 'kN');
  cuenta('Alivio', 'Equilibrio', 'ΔR = R1 − PD1 − PL1', r.DeltaR, 'kN');
  cuenta('Reacción interior', 'Equilibrio', 'R2 = PD2 + PL2 − DeltaR', r.R2, 'kN');
  cuenta('Presión exterior', 'C.15.2.2', 'q1 = (R1 + Wv/2 + W1)/(B1·L1)', r.q1, 'kPa');
  cuenta('Dimensión mínima', 'C.15.13.3.1', 'H = s/divisor', r.rigidez.minimo, 'm');
  cuenta('Peso estabilizador', 'Levantamiento', 'N = 0.9·PD2', r.levantamiento.disponible, 'kN');
  for (const t of r.casos) {
    const q = grupoPasos(pasos, 'Viga · ' + t.nombre, { ...datos, ...t });
    q('Axial exterior', 'C.9.2.1', 'P = fd·PD1 + fl·PL1', t.P, 'kN');
    q('Reacción', 'C.15.10', 'R = P·s/(s − e)', t.R, 'kN');
    q('Levantamiento', 'Equilibrio', 'ΔRu = R − P', t.R - t.P, 'kN');
    q('Carga lineal', 'C.15.10', 'w = R/B1', t.w, 'kN/m');
    q('Sección crítica', 'C.15.4', 'xm = máx(P/w; a1 + cx1/2)', t.xm, 'm');
    q('Momento superior', 'Estática', 'Ms = P·(xm − a1) − w·xm²/2', t.Ms, 'kN·m');
    q('Momento inferior', 'Proyecto', 'Mi = máx(w·(a1 − cx1/2)²/2; fd·Wv·(Lc)/8)', t.Mi, 'kN·m');
    q('Cortante libre', 'Proyecto', 'Vlibre = R − P + fd·Wv/2', t.Vlibre, 'kN');
    for (const p of t.secciones) grupoPasos(pasos, 'Viga · ' + t.nombre, { ...t, x: p.x })(
      'Cortante a d', 'C.11', p.x > d.a1 ? 'V = w·x − P' : 'V = w·x', p.V, 'kN');
    const esfuerzos = [t.Vlibre, ...t.secciones.map(p => Math.abs(p.V))];
    pasos.push(['Viga · ' + t.nombre, 'Cortante crítico', 'C.11',
      'Vu = máx(' + ['Vlibre', ...t.secciones.map((_, i) => '|V' + (i + 1) + '|')].join('; ') + ')',
      'máx(' + esfuerzos.join('; ') + ')', t.Vu, 'kN']);
    q('Presión de diseño exterior', 'C.15.5', 'qu = (R + fd·Wv/2)/(B1·L1)', t.qu, 'kPa');
  }
  for (const lado of ['superior', 'inferior']) {
    const f = v[lado], lista = [];
    const seccion = viga.pasosSeccion(f.entrada, f, lista);
    viga.pasosFlexion(f.entrada, f, lista, seccion);
    if (f.entrada.barras) {
      const { b, diametro, recubrimiento, estribo } = f.entrada;
      grupoPasos(lista, 'Fisuración y anclaje', { b, db: diametro, rec: recubrimiento, de: estribo, tope: f.sMaxFisuracion })(
        'Barras por fisuración', 'C.10.6.4', 'n = 1 + ⌈(b − 2·(rec + de) − db)/tope⌉', f.barras, '',
        red => 1 + Math.ceil((b - 2 * (recubrimiento + estribo) - diametro) / red(f.sMaxFisuracion) - 1e-9));
    }
    pasos.push(...prefijo('Viga ' + lado, lista.filter(p => p[0] !== 'Detalle de barras')));
  }
  const corte = grupoPasos(pasos, 'Cortante y detalle de viga', { ...datos, ...c, paso: c.s, dbv: d.diametroViga,
    cc: d.recubrimientoViga + d.estribo, k: d.recubrimientoViga + d.estribo >= 65 ? .7 : 1 });
  pasosCorte(pasos, 'Cortante y detalle de viga', c, d.bv, c.d, d.fc, { limite: true });
  corte('Estribos requeridos', 'C.11-1', 'Vs = máx(0; Vu/0.75 − Vc)', c.Vs, 'kN');
  corte('Tope de amarre', 'C.15.13.4', 'sA = 10·⌊mín(500·bv; 500·hv; 300)/10⌋', c.sAmarre, 'mm→cm');
  corte('Área de dos ramas', 'C.11.4', 'Av = 2·π·estribo²/4', c.Av, 'mm²');
  const limites = ['sAmarre', 'sMinimo', 'sMaximo', 'sCalculo'].filter(k => c[k] != null);
  if (c.sMinimo != null) {
    corte('Por refuerzo mínimo', 'C.11-13', 'sMinimo = Av·420/máx(0.062·√fc·bv·1000; 350·bv)', c.sMinimo, 'mm→cm');
    corte('Máximo de cálculo', 'C.11.4.5', c.Vs > c.VsMax / 2 ? 'sMaximo = mín(d/4; 300)' : 'sMaximo = mín(d/2; 600)', c.sMaximo, 'mm→cm');
  }
  if (c.sCalculo != null) corte('Por demanda', 'C.11-15', 'sCalculo = Av·420·d/(Vs·1000)', c.sCalculo, 'mm→cm');
  corte('Separación final', 'C.15.13.4', 'se = 10·⌊mín(' + limites.join('; ') + ')/10⌋', c.s, 'mm→cm',
    red => 10 * Math.floor(Math.min(...limites.map(k => red(c[k]))) / 10 + 1e-9));
  corte('Altura para gancho', 'C.12.5', 'Hg = hv·1000 − 2·cc', v.anclajeExterior.alto, 'mm');
  corte('Aporte de estribos', 'C.11-15', 'Ves = Av·420·d/(paso·1000)', c.aporte, 'kN');
  corte('Resistencia', 'C.11.4.7.9', 'φVn = 0.75·(Vc + mín(aporte; VsMax))', c.phiVn, 'kN');
  corte('Desarrollo a fy', 'C.12.5', 'ldh = máx(150; 8·dbv; 0.24·fy·dbv·k/mín(√fc; 8.3))', v.anclajeExterior.ldh, 'mm');
  corte('Disponible exterior', 'C.15.13.2', 'Le = (a1 + cx1/2)·1000 − cc', v.anclajeExterior.disponible, 'mm');
  corte('Disponible interior', 'C.15.13.2', 'Li = cx2·1000 − cc', v.anclajeInterior.disponible, 'mm');
  const ext = grupoPasos(pasos, 'Zapata exterior', { ...datos, ...z, ...mat });
  ext('Vuelo', 'Geometría', 'v = (L1 − bv)/2', z.vuelo, 'm');
  ext('Canto transversal', 'C.15.7', 'd = 1000·h1 − rec − db/2', z.d, 'mm');
  ext('Canto longitudinal', 'C.15.7', 'dy = 1000·h1 − rec − 1.5·db', z.dy, 'mm');
  ext('Cortante', 'C.15.5', 'Vu = qu·B1·máx(0; vuelo − d/1000)', z.cortante.Vu, 'kN');
  pasosCorte(pasos, 'Zapata exterior', z.cortante, d.B1, z.d, d.fc, {limite: true});
  ext('Momento en la cara', 'C.15.4', 'Mu = qu·B1·vuelo²/2', z.flexion.Mu, 'kN·m');
  pasosFlexion(pasos, 'Exterior transversal', z.flexion, d.B1, z.d, d.h1, mat);
  pasosFlexion(pasos, 'Exterior longitudinal', z.secundario, d.L1, z.dy, d.h1, mat);
  pasosUnion(pasos, { ...d, cx: d.c1x, cy: d.c1y, B: 2 * d.a1, L: d.bv, h: d.hv }, z,
    { alturaParrilla: d.h1, diametroApoyo: Math.max(d.diametro, d.diametroViga) });
  cuenta('Reemplazo de relleno', 'C.15.2.2', 'sobre = (gc − gs)·bv·(hv − h2)·(B2 − cx2)/2', r.sobre, 'kN');
  cuenta('Carga interior sin alivio', 'Proyecto', 'PD = PD2 + Wv/2 + sobre', r.entradaInterior.PD, 'kN');
  pasos.push(...prefijo('Interior', pasosZapata(r.entradaInterior, r.interior)));
  return documentoZapata(d, r, meta, metodo, filas, verificaciones, 'medianera', '', null, desarrollo(pasos, d, r), diagramasEnlace(d, r));
}

module.exports = { resumenMedianera, memoriaMedianeraHtml };
