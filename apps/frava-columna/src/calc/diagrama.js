const { detalleColumna } = require('./detalle');
const { conObservaciones } = require('./observaciones');
const { resolverCaso } = require('../../../frava-muro/src/calc/empujes');
const { crearSeccion } = require('./seccion');

function calcularDiagrama(datos) {
  const avisos = [];
  const caso = resolverCaso(datos, d => {
    const { h, dt, fy, Ast, beta1, balanceado, punto, resumen } = crearSeccion(d);
    // NSR-10 C.10.3.4 y C.9.3.2.1
    const Pn = -Ast * fy / 1000;
    return {
      ...resumen, ...detalleColumna(d, avisos), Ast, beta1, balanceado,
      traccionControlada: punto(0.375 * dt),
      traccionPura: { Pn, phiPn: 0.90 * Pn },
      curva: Array.from({ length: 26 }, (_, i) => punto(h * (1.30 - 0.05 * i))),
    };
  });
  return conObservaciones({ ...caso, avisos }, false, datos?.seccion);
}

module.exports = { calcularDiagrama };
