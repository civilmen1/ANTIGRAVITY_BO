const fs = require('node:fs');
const { calcularPlanos } = require('../src/draw/planosVial');
const { alternativaVial, calcularCostos } = require('../src/ui/datosCostos');

function ejecutarCaso({ id = null, tipo, datos }) {
  try {
    if (tipo === 'costos-diseno') {
      return { id, ok: true, errores: [], resultado: alternativaVial(calcularPlanos(datos)) };
    }
    if (tipo !== 'costos') throw new Error('Tipo de caso desconocido.');
    const { ok, errores, resultado } = calcularCostos(datos);
    return { id, ok, errores, resultado };
  } catch (error) {
    return { id, ok: false, errores: [error.message], resultado: null };
  }
}

const [, , entrada, salida] = process.argv;
const casos = JSON.parse(fs.readFileSync(entrada, 'utf8'));
fs.writeFileSync(salida, JSON.stringify(casos.map(ejecutarCaso)));
