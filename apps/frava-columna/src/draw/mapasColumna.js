const { enCm } = require('../../../frava-canal/src/draw/numero');
const { verificarColumna } = require('../calc/verificar');
const { calcularDiagrama } = require('../calc/diagrama');
const { calcularEsbeltez } = require('../calc/esbeltez');
const { calcularTransversal } = require('../calc/transversal');
const { calcularAcero } = require('../calc/compresionAcero');
const { calcularMadera } = require('../calc/madera');
const { curvasInteraccion } = require('./diagramaSvg');

const { calcularNudo } = require('../calc/nudo');
const ids = {
  nudo: ['jerarquia'],
  diagrama: ['interaccion'], verificar: ['interaccion', 'biaxial'], esbeltez: ['amplificacion'],
  transversal: ['separacion'], 'acero-armada': ['uso'], madera: ['uso'],
};
const idsMapas = tipo => Object.hasOwn(ids, tipo) ? ids[tipo] : [];
const eje = (nombre, unidad, decimales = 2) => ({ nombre, unidad, decimales });
const fuerza = nombre => eje(nombre, 'kN', 1);
const momento = nombre => eje(nombre, 'kN·m', 1);

// Incluir exactamente el dato de diseño, incluso junto al borde del dominio.
function muestras(a, b, dato) {
  const serie = Array.from({ length: 17 }, (_, i) => i === 16 ? b : a + (b - a) * i / 16);
  if (dato >= a && dato <= b) serie[Math.round(16 * (dato - a) / (b - a))] = dato;
  return serie;
}

function mapa(tipo, id, d, r) {
  let motor, kx, ky, ejeX, ejeY, titulo, nota, contorno, xs, ys, punto;
  let magnitud = 'Uso', unidad = '–', limite = 1, campo = 'relacion', ey = 1;
  if (id === 'jerarquia') {
    motor = calcularNudo;
    kx = 'b'; ky = 'h';
    ejeX = eje('Ancho b', 'mm'); ejeY = eje('Canto h', 'mm');
    magnitud = 'ΣMnc/ΣMnb'; limite = 1.2;
    titulo = 'Columna fuerte y viga débil';
    nota = 'Cargas, vigas y armado fijos. La isolínea 1.20 es referencia donde no se exige C.21-4. En blanco, fuera del dominio.';
  } else if (id === 'interaccion' || id === 'biaxial') {
    motor = verificarColumna;
    kx = 'Mux';
    ejeX = momento(kx);
    const diag = r.curva ? r : calcularDiagrama(d).resultado;
    const { diseno } = curvasInteraccion(diag);
    const maxM = Math.max(...diseno.map(([m]) => m));
    if (id === 'interaccion') {
      ky = 'Pu';
      ejeY = fuerza(ky);
      titulo = 'Interacción axial y flexión';
      const x = d.Mux ?? diag.balanceado.phiMn, y = d.Pu ?? diag.balanceado.phiPn;
      if (x > 0 && y > 0) punto = { x, y, texto: d.Pu ? 'Diseño' : 'Balance' };
      xs = muestras(Math.min(maxM * .005, x > 0 ? .7 * x : Infinity), Math.max(1.1 * maxM, 1.3 * x), x);
      ys = muestras(Math.min(diag.phiPnMax * .005, y > 0 ? .7 * y : Infinity), Math.max(1.1 * diag.phiPnMax, 1.3 * y), y);
      const curva = diseno.filter(([m, p]) => m >= xs[0] && p >= ys[0]);
      if (curva[0]?.[1] === diag.phiPnMax) curva.unshift([xs[0], diag.phiPnMax]);
      contorno = curva.length ? [curva] : [];
      nota = 'Sección y armado fijos. Uso 1.00 delimita la resistencia para Muy = ' + (d.Muy ?? 0).toFixed(1) +
        ' kN·m. El trazo negro es la curva uniaxial' + (d.Muy ? ', de referencia para Muy = 0.0.' : '.') +
        (d.Pu && x <= 0 ? ' Mux de diseño fuera del dominio positivo.' : '');
    } else {
      ky = 'Muy';
      ejeY = momento(ky);
      titulo = 'Flexión biaxial';
      xs = muestras(Math.min(0, d.Mux * 1.3), Math.max(maxM * 1.1, 1.3 * d.Mux), d.Mux);
      ys = muestras(Math.min(0, d.Muy * 1.3), Math.max(maxM * 1.1, 1.3 * d.Muy), d.Muy);
      nota = 'Sección, armado y Pu fijos. Dentro de la línea 1.00, la carga no supera la resistencia.';
    }
  } else if (id === 'amplificacion') {
    motor = calcularEsbeltez;
    kx = 'Pu'; ky = 'lu'; ey = 1000;
    ejeX = fuerza(kx); ejeY = eje('Longitud libre', 'm');
    campo = 'delta'; magnitud = 'δ'; limite = 1.4;
    titulo = 'Amplificación de momentos';
    nota = 'Sección, rigidez, apoyos y momentos fijos. Por encima de δ = 1.40 se supera el límite.';
    // Despejar Pu en C.10-11 y dejar una muestra por encima del cruce.
    const critica = r.esbelta ? .75 * r.Pc : Infinity;
    const cruce = r.esbelta ? critica * (1 - r.Cm / limite) : 0;
    const fin = Math.max(1.3 * d.Pu, .4 * (r.Pc ?? 0), cruce + (cruce - .3 * d.Pu) / 15);
    xs = muestras(.3 * d.Pu, Math.min(fin, critica), d.Pu);
  } else if (id === 'separacion') {
    motor = calcularTransversal;
    kx = 'diametroLongitudinal'; ky = 'diametroTransversal';
    ejeX = eje('Ø longitudinal', 'mm'); ejeY = eje('Ø transversal', 'mm');
    const espiral = r.nucleo != null;
    campo = espiral ? 'pasoMaximoPorCuantia' : 'separacionMaxima';
    magnitud = 's máx'; unidad = 'cm'; limite = d.separacion / 10;
    titulo = espiral ? 'Paso máximo por cuantía' : 'Separación máxima de estribos';
    nota = 'Sección y separación adoptada fijas. Donde el máximo es menor que ' + enCm(d.separacion) +
      ' cm, se requiere reducir la separación. Revise también el diámetro' + (espiral ? ' y el paso libre.' : '.');
  } else {
    const madera = tipo === 'madera';
    motor = madera ? calcularMadera : calcularAcero;
    kx = madera ? 'N' : 'Pu'; ky = madera ? 'Lx' : 'L'; ey = 1000;
    ejeX = fuerza(kx); ejeY = eje(ky, 'm');
    titulo = 'Uso en compresión axial';
    nota = 'Sección, material y apoyos fijos' + (madera ? ', con Ly constante' : '') +
      '. Uso ≤ 1.00 indica capacidad axial suficiente. Los demás controles se verifican aparte.';
    const carga = d[kx], capacidad = r.Nadm ?? r.phiPn;
    xs = muestras(Math.min(.7 * carga, .8 * capacidad), Math.min(madera ? 5000 : 50000,
      Math.max(1.3 * carga, 1.1 * capacidad)), carga);
    ys = muestras(Math.max(madera ? .2 : .5, .7 * d[ky] / ey), Math.min(madera ? 12 : 20, 1.3 * d[ky] / ey), d[ky] / ey);
  }
  const x = d[kx], y = d[ky] / ey;
  xs ??= muestras(.7 * x, 1.3 * x, x);
  ys ??= muestras(.7 * y, 1.3 * y, y);
  if (id !== 'interaccion') punto = { x, y, texto: 'Diseño' };
  const escalaValor = id === 'separacion' ? 10 : 1;
  const valores = ys.map(v => xs.map(u => {
    const caso = motor({ ...d, [kx]: u, [ky]: v * ey });
    const valor = caso.resultado?.[campo];
    return caso.ok && Number.isFinite(valor) ? valor / escalaValor : null;
  }));
  // Al acercarse a la inestabilidad, mantener visibles las bandas próximas al límite.
  const niveles = id === 'amplificacion' && valores.some(fila => fila.some(v => v > 5))
    ? [1.1, 1.2, 1.3, 1.6, 2, 3, 5, 10, 20, 50] : undefined;
  return { id, xs, ys, valores, niveles, punto, ejeX, ejeY, titulo, magnitud, unidad, decimales: id === 'amplificacion' ? 3 : 2, nota,
    escala: { x: 1, y: ey, valor: escalaValor }, limite: { valor: limite, texto: 'Límite' }, contorno };
}

function mapasColumna(tipo, caso, id) {
  if (!caso?.ok || !caso.entrada || !caso.resultado || caso.resultado.cumpleParedes === false) return [];
  return idsMapas(tipo).filter(k => !id || k === id).map(k => mapa(tipo, k, caso.entrada, caso.resultado));
}

module.exports = { idsMapas, mapasColumna };
