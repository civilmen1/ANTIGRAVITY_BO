const { enCm } = require('../../../frava-canal/src/draw/numero');
const { filasCuantia } = require('./cuantiasColumna');
const { verificarColumna } = require('../calc/verificar');
const { detalleColumna } = require('../calc/detalle');
const { positivo } = require('../../../frava-agua/src/calc/tanque');

const separacionInicial = 150;

function errorObra({ altura, separacionEstribos }) {
  if (!positivo(altura) || !positivo(separacionEstribos)) {
    return 'La altura y la separación de estribos deben ser positivas.';
  }
}

function avisoSeparacion(cortante, separacion, sismo, estribo = 10, decimales = 2) {
  if (sismo?.espiral && separacion < 25 + estribo) return 'El paso libre de obra debe ser ≥ 2.5 cm (C.7.10.4.3).';
  const limite = sismo?.separacionCentral ?? cortante?.separacionMaxima;
  if (limite != null && positivo(separacion) && separacion > limite) {
    return limite === 0 ? 'No hay separación admisible en pasos de 1 cm. Revise el armado.'
      : `Separación de obra de ${enCm(separacion, decimales)} cm excesiva. Use como máximo ${enCm(limite, decimales)} cm.`;
  }
}

// Cotas en mm. Compartir el mismo índice de nivel en el despiece, la elevación y la jaula.
function nivelesEstribos(H, s, sismo) {
  if (!sismo) return { piezas: Math.floor(H / s + 1e-9) + 1 };
  const sc = Math.min(s, sismo.separacionConfinada);
  if (!sc) return { piezas: 0, sc };
  if (sc < s) {
    const n = Math.ceil(sismo.longitudConfinada / sc - 1e-9);
    const R = H - 2 * n * sc;
    if (R > 0) {
      const m = Math.ceil(R / s - 1e-9);
      const piezas = 2 * n + m + 1;
      // Avanzar desde los dos extremos con el paso de obra. El sobrante queda en el centro.
      const nivel = i => {
        const j = Math.min(i, piezas - 1 - i);
        const z = j <= n ? j * sc : n * sc + (j - n) * s;
        return i === j ? z : H - z;
      };
      return { piezas, sc, nivel };
    }
  }
  const piezas = Math.floor(H / sc + 1e-9) + 1;
  return { piezas, sc, nivel: i => H / 2 + (i - (piezas - 1) / 2) * sc };
}

function despiece({ tipo, datos, altura, separacionEstribos, resultado }) {
  // Un nudo sin paso admisible conserva la sección para explicar el fallo, con cero niveles dibujados.
  const error = tipo === 'nudo' ? null : errorObra({ altura, separacionEstribos });
  if (error) throw new Error(error);
  const { b, h, D, armado } = datos;
  const { barrasX, barrasY, diametro, recubrimiento = 40, estribo = 10 } = armado;
  const circular = datos.seccion === 'circular';
  const espiral = circular && datos.refuerzoTransversal === 'espiral';
  const cantidad = circular ? armado.barras : 2 * barrasX + 2 * (barrasY - 2);
  if (!resultado && ['moderada', 'especial'].includes(datos.disipacion)) {
    const ver = verificarColumna(datos);
    if (!ver.ok) throw new Error(ver.errores.join(' '));
    resultado = ver.resultado;
  }
  const sismo = resultado?.sismo;
  const niveles = tipo === 'nudo' ? { piezas: resultado.nEstribos ?? 0 } : espiral ? { piezas: 1 } : nivelesEstribos(altura * 1000, separacionEstribos, sismo);
  const perimetro = circular ? Math.PI * (D - 2 * recubrimiento - estribo) : 2 * (b + h - 4 * recubrimiento);
  // C.7.10.4.4: 1,5 vueltas de anclaje en cada extremo.
  const longitud = espiral ? (altura * 1000 / separacionEstribos + 3) * Math.hypot(perimetro, separacionEstribos)
    : perimetro;
  const { grapasX, grapasY, separacion } = resultado?.detalle ?? detalleColumna(datos).detalle;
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
    ...(sismo ? { sismo } : {}), ...niveles, longitud: longitud / 1000 };
}

function planillaAceros(caso) {
  const { diametro, cantidad, estribo, espiral, piezas, longitud, grapas } = despiece(caso);
  let total = 0;
  function fila(posicion, db, n, longitud) {
    const peso = n * longitud * Math.PI * (db / 1000) ** 2 / 4 * 7850;
    total += peso;
    return [posicion, db, n, longitud.toFixed(2), peso.toFixed(1)].join(',');
  }
  const filas = [
    ...(caso.tipo === 'nudo' ? [] : [fila('Longitudinal', diametro, cantidad, caso.altura)]),
    fila(espiral ? 'Espiral' : 'Estribo', estribo, piezas, longitud),
    ...grapas.map(g => fila('Grapa ' + g.eje, estribo, piezas * g.trazos.length, g.longitud)),
  ];
  return { filas, total };
}

function acerosCsv(caso) {
  const { filas, total } = planillaAceros(caso);
  return ['Posicion,Diametro_mm,Cantidad,Longitud_m,Peso_kg', ...filas, 'Total,,,,' + total.toFixed(1), ''].join('\n');
}

function veredictoColumna(entrada, r, separacion, decimales = 2) {
  const paso = avisoSeparacion(r?.cortante, separacion, r?.sismo, entrada.armado?.estribo, decimales);
  const cuantias = filasCuantia(entrada, r, separacion);
  const fallas = cuantias.filter(f => f[3] === 'No cumple');
  const acciones = new Set(fallas.map(([nombre]) => nombre.includes('longitudinal')
    ? (nombre.includes('máxima') ? 'Reduzca el acero longitudinal.' : 'Aumente el acero longitudinal.')
    : nombre.includes('espiral') ? 'Reduzca el paso o aumente el diámetro de la espiral (C.10.9.3).'
    : 'Reduzca la separación o aumente el acero transversal.'));
  const aviso = [paso, ...acciones].filter(Boolean).join(' ') || undefined;
  const faltaSeparacion = !!(r?.cortante || r?.sismo) && !(separacion > 0);
  const cumple = !faltaSeparacion && !aviso && (r?.cumple ?? (r?.cumpleCuantia && r?.cumpleSeparacion));
  return { aviso, faltaSeparacion, cumple, cuantias };
}

module.exports = { veredictoColumna, planillaAceros, separacionInicial, errorObra, avisoSeparacion, despiece, acerosCsv };
