const { cuentaGrupo: grupoPasos, desarrolloHtml, num } = require('./controlDocumento');
const { propiedades } = require('../calc/secciones');
const { G, bordoLibreUSBR } = require('../calc/canal');

// Cada grupo conserva sus propios símbolos, incluso cuando cambia la sección.
function geometriaPasos(pasos, grupo, datos, y, campos = 'APRT') {
  const { seccion = 'trapezoidal', dims = datos } = datos;
  const v = { ...datos, ...dims, y, g: G };
  const p = grupoPasos(pasos, grupo, v);
  const h = propiedades(seccion, v, y);
  let formulas;
  if (seccion === 'circular') {
    p('Ángulo mojado', 'θ = 2·acos(1 − 2·y/D)', 2 * Math.acos(1 - 2 * y / v.D), 'rad');
    formulas = ['D²·(θ − sin(θ))/8', 'θ·D/2', 'D·sin(θ/2)'];
  } else if (seccion === 'parabolica') {
    p('Semiespejo', 'X = √(2·p·y)', h.T / 2, 'm');
    formulas = ['4·X·y/3', 'X·√(1 + (X/p)²) + p·ln(X/p + √(1 + (X/p)²))', '2·X'];
  } else if (seccion === 'rectangular' || v.z === 0) {
    formulas = ['b·y', 'b + 2·y', null];  // T es la solera dada.
  } else if (seccion === 'triangular' || v.b === 0) {
    formulas = ['z·y²', '2·y·√(1 + z²)', '2·z·y'];
  } else {
    formulas = ['y·(b + z·y)', 'b + 2·y·√(1 + z²)', 'b + 2·z·y'];
  }
  if (campos.includes('A')) p('Área mojada', 'A = ' + formulas[0], h.A, 'm²');
  if (campos.includes('P')) p('Perímetro mojado', 'P = ' + formulas[1], h.P, 'm');
  if (campos.includes('R')) p('Radio hidráulico', 'R = A/P', h.R, 'm');
  if (campos.includes('T') && formulas[2]) p('Espejo', 'T = ' + formulas[2], h.T, 'm');
  v.T = h.T;
  return { v, p };
}

function normal(pasos, datos, y, titulo = 'Tirante normal') {
  const estado = geometriaPasos(pasos, titulo + ' · y = ' + num(y) + ' m', datos, y);
  const { p, v } = estado;
  p('Comprobación de Manning', 'Qn = A·R^(2/3)·√(S)/n', v.A * v.R ** (2 / 3) * Math.sqrt(v.S) / v.n, 'm³/s');
  return estado;
}

function critico(pasos, datos, yc) {
  if (yc == null) return;
  const { p, v } = geometriaPasos(pasos, 'Tirante crítico · yc = ' + num(yc) + ' m', datos, yc, 'AT');
  p('Comprobación de yc · objetivo 1', 'Fr² = Q²·T/(g·A³)', v.Q ** 2 * v.T / (G * v.A ** 3));
}

function energia({ p }, { V, Fr, E }) {
  p('Velocidad', 'V = Q/A', V, 'm/s');
  if (Fr != null) p('Froude', 'Fr = V/√(g·A/T)', Fr);
  p('Energía específica', 'E = y + V²/(2·g)', E, 'm');
}

function bordo(pasos, Q, y, grupo = 'Bordo libre · USBR', coeficienteComun = false) {
  const { C, BL } = bordoLibreUSBR(Q, y);
  const v = { Q, y, C };
  const p = grupoPasos(pasos, grupo, v, 'USBR');
  if (!coeficienteComun) {
    p('Caudal en pies cúbicos', 'Qc = Q·35.3147', Q * 35.3147, 'pie³/s');
    if (v.Qc > 20 && v.Qc < 3000) {
      p('Interpolación logarítmica', 'C = 1.5 + ln(Qc/20)/ln(3000/20)', C);
    }
  }
  p('Tirante en pies', 'Y = y/0.3048', y / 0.3048, 'pie');
  const limite = v.Qc <= 20 ? ' · C = 1.5 hasta 20 pie³/s' : v.Qc >= 3000 ? ' · C = 2.5 desde 3000 pie³/s' : '';
  p('Resguardo en pies' + limite, 'B = √(C·Y)', Math.sqrt(C * v.Y), 'pie');
  p('Bordo libre mínimo', 'BL = máx(0.10; 0.3048·B)', BL, 'm');
  return BL;
}

const desarrolloCanalHtml = pasos => desarrolloHtml(pasos, { maxDecimales: 6 });

module.exports = {
  grupoPasos,
  desarrolloCanalHtml,
  geometriaPasos,
  normal,
  critico,
  energia,
  bordo
};
