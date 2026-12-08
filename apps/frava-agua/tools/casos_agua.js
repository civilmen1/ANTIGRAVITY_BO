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
  process.stdout.write(JSON.stringify(salidas));
}

module.exports = { casos, casosObras };
