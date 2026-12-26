const { resolverCarga } = require('../../../frava-canal/src/calc/aforos');
const { CITAS: CITAS_ADUCCION } = require('./aduccion');
const { CITAS_TANQUE, CITA_LIMPIEZA, DISENO_ESTRUCTURAL, positivo, enRango, tuberiasPorOrificio, revisarOrificios } = require('./tanque');

const CITAS_CRP = {
  camara: 'Reglamento NB 689, 6.1.2, pp. 171–172',
  carga: 'Francis, en Villón, HCanales 3.0, Vertederos',
  inspeccion: 'NB 689, 5.4.4 (analogía con vertientes)',
  tuberias: `${CITAS_TANQUE.tuberias} (criterio de tanque)`,
  presion: CITAS_ADUCCION.presion,
};

function datosCamaraAduccion(aduccion, indice) {
  const camara = aduccion?.camaras?.[indice];
  if (!camara) return {};
  const puntos = aduccion.puntos.filter((p) => p.x === camara.x);
  return {
    Dentrada: puntos[0]?.D, Dsalida: puntos.at(-1)?.D,
    desnivel: puntos.length > 1 ? puntos[0].piezo - puntos.at(-1).piezo : undefined,
  };
}

function calcularRompePresion(datos = {}) {
  const { aduccion, camara = 0, Q = aduccion?.entrada.Q, tiempo = 5, H = 0.6,
    cargaRebose = 0.1, tiempoLimpieza = 4, B: ancho } = datos;
  const sugeridos = datosCamaraAduccion(aduccion, camara);
  const { Dentrada = sugeridos.Dentrada ?? aduccion?.tramos?.[0]?.D,
    Dsalida = sugeridos.Dsalida ?? aduccion?.tramos?.at(-1)?.D, desnivel = sugeridos.desnivel } = datos;
  const citas = CITAS_CRP;
  const errores = [], avisos = [], notas = [
    `Dos cámaras interconectadas por un vertedero sumergido. ${citas.camara}.`,
    'Altura útil del agua elegida por el proyectista.',
    `Inspección de 0,60 × 0,60 m. ${citas.inspeccion}.`,
    DISENO_ESTRUCTURAL,
  ];
  const volumenRetencion = Q / 1000 * tiempo * 60;
  const areaRetencion = volumenRetencion / H;
  const B = Math.max(0.60, ancho ?? Math.sqrt(areaRetencion / 3));
  const L = Math.max(3 * 0.60, areaRetencion / B);
  const S = B * L;
  const volumen = S * H;
  if (!positivo(Q)) errores.push('Ingresa un caudal positivo en l/s.');
  if (!enRango(tiempo, 5, 10)) errores.push(`La retención debe ser de 5 a 10 min. ${citas.camara}.`);
  if (!positivo(H) || (ancho != null && !positivo(ancho)) || !positivo(B) || !positivo(L)) errores.push('Verifica la altura útil y el ancho de la cámara.');
  if ([Dentrada, Dsalida].some((v) => v != null && !positivo(v))) errores.push('Los diámetros de entrada y salida deben ser positivos.');
  if (desnivel != null && !enRango(desnivel, 0, Number.MAX_VALUE)) errores.push('El desnivel de aducción debe ser finito y no negativo.');
  if (!positivo(cargaRebose) || !positivo(tiempoLimpieza) || tiempoLimpieza > 4) {
    errores.push(`Ingresa carga de rebose positiva y tiempo de limpieza mayor que 0 y de hasta 4 h. ${citas.tuberias}.`);
  }
  const entrada = { Q, tiempo, H, B, Dentrada, Dsalida, desnivel, cargaRebose, tiempoLimpieza, camara };
  const base = { obra: 'rompePresion', entrada, citas, notas, errores, avisos };
  if (errores.length) return { ...base, ok: false };

  if (volumen > volumenRetencion + 1e-10) {
    avisos.push(`Dimensión mínima por inspección; el volumen resulta mayor que el de retención. ${citas.inspeccion}.`);
  }
  notas.push(Dsalida == null ? `Confirma que la limpieza sea al menos un diámetro comercial mayor que la salida. ${CITA_LIMPIEZA}.`
    : `Limpieza: al menos un diámetro comercial mayor que la salida. ${CITA_LIMPIEZA}.`);
  const francis = resolverCarga({ tipo: 'francis', L: B, N: 0, Q: Q / 1000 });
  if (!francis.ok) return { ...base, ok: false, errores: [`No se pudo resolver la carga de Francis. ${citas.carga}.`] };
  const cargaFrancis = francis.h;
  if (cargaFrancis >= H) errores.push(`La carga de Francis debe ser menor que la altura útil. ${citas.carga}.`);
  notas.push('Carga de Francis con cresta a todo el ancho. Verificar la sumersión con los niveles de operación.');
  notas.push(desnivel == null
    ? `Desnivel por definir con el perfil de aducción y la presión de trabajo. ${citas.presion}.`
    : `Desnivel piezométrico ${datos.desnivel == null ? 'tomado de la aducción' : 'introducido por el proyectista a partir de la aducción'}. ${citas.presion}.`);
  if (!Dentrada) notas.push(`Confirma que el diámetro de rebose sea al menos el de entrada. ${citas.tuberias}.`);
  const tuberias = tuberiasPorOrificio({ Q, S, H, Dentrada, Dsalida, cargaRebose, tiempoLimpieza });
  revisarOrificios(tuberias, errores);
  tuberias.entrada = { Q, D: Dentrada };
  tuberias.salida = { D: Dsalida };
  return { ...base, ok: !errores.length, volumen, volumenRetencion, S, B, L, L1: L - L / 3, L2: L / 3,
    H, alturaTotal: H + 0.2, cargaFrancis, cotaCresta: H - cargaFrancis, desnivel, tuberias };
}

module.exports = { calcularRompePresion, datosCamaraAduccion, CITAS_CRP };
