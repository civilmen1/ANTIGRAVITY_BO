const { calcularSanitario } = require('../src/calc/sanitario');
const { particionarColector, dxfColector, codigoColector } = require('../src/draw/laminaColector');
const { calcularRed } = require('../src/calc/red');
const { datosPlantaRed, dxfRed } = require('../src/draw/plantaRed');
const { calcularAduccion } = require('../src/calc/aduccion');
const { particionar, dxfAduccion, codigoHoja } = require('../src/draw/laminaAduccion');

const { calcularTanque } = require('../src/calc/tanque');
const { calcularRompePresion } = require('../src/calc/rompePresion');
const { datosPlanoAgua, dxfAgua } = require('../src/draw/planosAgua');

const casos = {
  corto: { perfil: [[0, 100], [100, 96], [200, 97], [300, 94], [600, 90]], Q: 5, D: 0.1 },
  largo: {
    perfil: [[0, 300], [600, 250], [700, 255], [1400, 189], [1500, 193], [2300, 122], [2400, 126], [4000, 60]],
    Q: 4.5, D: 0.0762, clase: '9',
  },
  diametros: { perfil: [[0, 100], [210, 94], [350, 87], [700, 75]], Q: 5, D: 0.1016, D2: 0.0762, L1: 320 },
};

const casosObras = [
  ['tanque_circular', calcularTanque, { Qmaxd: 16.66186, Dentrada: 0.1524, Dsalida: 0.1524 }],
  ['tanque_rectangular', calcularTanque, { Qmaxd: 8, forma: 'rectangular', relacion: 1.5,
    incendio: true, Qi: 16, Dentrada: 0.1016, Dsalida: 0.1016 }],
  ['crp_automatica', calcularRompePresion, { Q: 2, Dentrada: 0.0508, Dsalida: 0.0508 }],
  ['crp_aduccion', calcularRompePresion, { aduccion: calcularAduccion(casos.largo), tiempo: 8, B: 0.75 }],
];

const casosRed = {
  abierta: { Pf: 2500, nudos: 'R 0 0 100 R\nA 100 0 80 1\nB 200 0 80 1\nC 300 0 80 1',
    tramos: 'T1 R A\nT2 A B\nT3 B C', diametrosPorTramo: { T1: 0.0762, T2: 0.0762, T3: 0.0762 } },
  cerrada: { Pf: 2500, nudos: 'R -100 0 100 R\nA 0 0 80 0,5\nB 100 0 80 0,75\nC 100 100 80 1\nD 0 100 80 0,5',
    tramos: 'T1 R A\nT2 A B\nT3 B C\nT4 C D\nT5 D A' },
  dosMallas: { Pf: 2500, nudos: 'R -100 0 100 R\nA 0 0 80 0,5\nB 100 0 80 0,75\nC 100 100 80 1\nD 0 100 80 0,5\nE 200 0 80 0,5\nF 200 100 80 0,5',
    tramos: 'T1 R A\nT2 A B\nT3 B C\nT4 C D\nT5 D A\nT6 B E\nT7 E F\nT8 F C' },
};

function colectorLineal(cantidad, L, pendiente, P) {
  return { P, Dot: 122.019,
    camaras: Array.from({ length: cantidad }, (_, i) => `C${i + 1} ${L * i} 0 ${100 - pendiente * L * i}`).join('\n'),
    tramos: Array.from({ length: cantidad - 1 }, (_, i) => `T${i + 1} C${i + 1} C${i + 2}`).join('\n'),
  };
}

const casosColector = {
  colector_largo: colectorLineal(30, 50, 0.01, 8193),
  colector_caidas: colectorLineal(5, 45, 0.15, 100000),
};

if (require.main === module) {
  const meta = { fecha: '08/12/2026', version: '1.0.0' };
  const salidas = Object.entries(casos).flatMap(([caso, entrada]) => {
    const r = calcularAduccion(entrada);
    if (!r.ok) throw new Error(r.errores.join('\n'));
    return particionar(r).map(({ numero, escalaH, escalaV }) => ({
      tipo: 'aduccion', caso, codigo: codigoHoja(numero), escalaH, escalaV, dxf: dxfAduccion(r, meta, numero),
    }));
  });
  for (const [caso, calcular, entrada] of casosObras) {
    const r = calcular(entrada);
    if (!r.ok) throw new Error(r.errores.join('\n'));
    const { escala, cajetin } = datosPlanoAgua(r, meta);
    salidas.push({ tipo: 'obra', caso, obra: r.obra, codigo: cajetin.lamina, escala, dxf: dxfAgua(r, meta) });
  }
  const red = calcularRed(casosRed.cerrada);
  if (!red.ok) throw new Error(red.errores.join('\n'));
  const { escala, cajetin } = datosPlantaRed(red, meta);
  salidas.push({ tipo: 'obra', caso: 'red_cerrada', obra: 'red', codigo: cajetin.lamina, escala, dxf: dxfRed(red, meta) });
  for (const [caso, entrada] of Object.entries(casosColector)) {
    const r = calcularSanitario(entrada);
    if (!r.ok) throw new Error(r.errores.join('\n'));
    for (const { numero, escalaH, escalaV } of particionarColector(r)) {
      // El validador aplica el contrato de hojas de perfil con escala H/V y guitarra.
      salidas.push({ tipo: 'aduccion', caso, codigo: codigoColector(numero), escalaH, escalaV,
        dxf: dxfColector(r, meta, numero) });
    }
  }
  process.stdout.write(JSON.stringify(salidas));
}

module.exports = { casos, casosObras, casosRed, casosColector };
