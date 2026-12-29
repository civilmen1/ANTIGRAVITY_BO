const { detalleColumna } = require('../calc/detalle');
const { positivo } = require('../../../frava-agua/src/calc/tanque');

const separacionInicial = 150;

function errorObra({ altura, separacionEstribos }) {
  if (!positivo(altura) || !positivo(separacionEstribos)) {
    return 'La altura y la separación de estribos deben ser positivas.';
  }
}

function avisoSeparacion(cortante, separacion) {
  const limite = cortante?.separacionMaxima;
  if (limite != null && positivo(separacion) && separacion > limite) {
    return limite === 0 ? 'No hay separación admisible en pasos de 10 mm. Revise el armado.'
      : `Separación de obra de ${separacion} mm excesiva. Use como máximo ${limite} mm.`;
  }
}

function despiece({ datos, altura, separacionEstribos }) {
  const error = errorObra({ altura, separacionEstribos });
  if (error) throw new Error(error);
  const { b, h, D, armado } = datos;
  const { barrasX, barrasY, diametro, recubrimiento = 40, estribo = 10 } = armado;
  const circular = datos.seccion === 'circular';
  const espiral = circular && datos.refuerzoTransversal === 'espiral';
  const cantidad = circular ? armado.barras : 2 * barrasX + 2 * (barrasY - 2);
  const estribos = Math.floor(altura * 1000 / separacionEstribos + 1e-9) + 1;
  const perimetro = circular ? Math.PI * (D - 2 * recubrimiento - estribo) : 2 * (b + h - 4 * recubrimiento);
  // C.7.10.4.4: 1,5 vueltas de anclaje en cada extremo.
  const longitud = espiral ? (altura * 1000 / separacionEstribos + 3) * Math.hypot(perimetro, separacionEstribos)
    : perimetro;
  const { grapasX, grapasY, separacion } = detalleColumna(datos).detalle;
  const grapas = [];
  for (const [eje, n, k, libre, largo] of [['X', barrasX, grapasX, separacion.x, h], ['Y', barrasY, grapasY, separacion.y, b]]) {
    if (!k) continue;
    const longitud = (largo - 2 * recubrimiento) / 1000;
    const trazos = [];
    for (let i = 1; i <= k; i++) {
      // Con dos mitades iguales, alternar desde ambas esquinas hacia el centro.
      const reflejar = n % 2 === 0 && k % 2 === 0 && i > k / 2;
      const j = k === n - 2 ? i : reflejar ? n - 1 - 2 * (k + 1 - i) : 2 * i;
      const u = (libre + diametro) * (j - (n - 1) / 2) / 1000;
      trazos.push([-longitud / 2, longitud / 2].map(t => eje === 'X' ? [u, t] : [t, -u]));
    }
    grapas.push({ eje, longitud, trazos });
  }
  return { grapas, barrasX, barrasY, diametro, recubrimiento, estribo, cantidad, espiral,
    piezas: espiral ? 1 : estribos, longitud: longitud / 1000 };
}

function acerosCsv(caso) {
  const { diametro, cantidad, estribo, espiral, piezas, longitud, grapas } = despiece(caso);
  let total = 0;
  function fila(posicion, db, n, longitud) {
    const peso = n * longitud * Math.PI * (db / 1000) ** 2 / 4 * 7850;
    total += peso;
    return [posicion, db, n, longitud.toFixed(2), peso.toFixed(1)].join(',');
  }
  return ['Posicion,Diametro_mm,Cantidad,Longitud_m,Peso_kg',
    fila('Longitudinal', diametro, cantidad, caso.altura),
    fila(espiral ? 'Espiral' : 'Estribo', estribo, piezas, longitud),
    ...grapas.map(g => fila('Grapa ' + g.eje, estribo, piezas * g.trazos.length, g.longitud)),
    'Total,,,,' + total.toFixed(1), ''].join('\n');
}

module.exports = { separacionInicial, errorObra, avisoSeparacion, despiece, acerosCsv };
