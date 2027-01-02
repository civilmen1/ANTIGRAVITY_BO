const { G } = require('../../../frava-canal/src/calc/canal');
const { INCENDIO } = require('./poblacion');
const { DIAMETROS_PVC } = require('./tuberias');

const CITAS_TANQUE = {
  capacidad: 'NB 689, 8.5, p. 62',
  regulacion: 'NB 689, 8.5.1, p. 63',
  incendio: 'NB 689, 8.5.2, pp. 63–64',
  reserva: 'NB 689, 8.5.3, p. 64',
  ubicacion: 'NB 689, 8.7, pp. 64–65',
  tuberias: 'NB 689, 8.8.2, pp. 66–68',
  revancha: 'NB 689, p. 68',
  acceso: 'NB 689, pp. 68–70',
};
const CITA_LIMPIEZA = 'NB 689, 5.4.4, limpieza de captaciones por analogía';
const ALTURA_TANQUE = 'La NB 689 no fija relación altura/diámetro; criterio del proyectista.';
const DISENO_ESTRUCTURAL = 'Diseño estructural no incluido.';
const positivo = (v) => Number.isFinite(v) && v > 0;
const enRango = (v, min, max) => Number.isFinite(v) && v >= min && v <= max;
const maximoRegulacion = (alimentacion) => alimentacion === 'bombeo' ? 25 : 30;

function tuberiasPorOrificio({ Q, S, H, Dentrada, Dsalida, cargaRebose, tiempoLimpieza }) {
  const Cd = 0.60;
  const rebose = Q / 1000 / (Cd * Math.sqrt(2 * G * cargaRebose));
  const limpieza = 2 * S * Math.sqrt(H) / (Cd * tiempoLimpieza * 3600 * Math.sqrt(2 * G));
  const dimensionar = (area, minimo = 0) => {
    const Dmin = Math.max(Math.sqrt(4 * area / Math.PI), minimo);
    const comercial = DIAMETROS_PVC.find(([, mm]) => mm / 1000 >= Dmin);
    return { area, Dmin, D: comercial ? comercial[1] / 1000 : null, nominal: comercial?.[0] };
  };
  const minimoLimpieza = Dsalida == null ? 0
    : (DIAMETROS_PVC.find(([, mm]) => mm / 1000 > Dsalida)?.[1] ?? Infinity) / 1000;
  return { rebose: dimensionar(rebose, Dentrada), limpieza: dimensionar(limpieza, minimoLimpieza), Cd };
}

function revisarOrificios(tuberias, errores) {
  for (const nombre of ['rebose', 'limpieza']) {
    if (!tuberias[nombre].D) errores.push(`El diámetro de ${nombre} excede el catálogo PVC. ${CITAS_TANQUE.tuberias}.`);
  }
}

function calcularTanque(datos = {}) {
  const {
    poblacion, Qmaxd = poblacion?.Qmaxd, alimentacion = 'gravedad', C = 25, t = 1,
    incendio = false, densidad, Qi = densidad == null ? poblacion?.Qi
      : INCENDIO[densidad < 100 ? 'baja' : densidad <= 300 ? 'media' : 'alta'],
    duracionIncendio = poblacion?.duracionIncendio ?? 2, horasReserva = 4,
    forma = 'circular', H = 2.5, relacion = 1, revancha = 0.2, cargaRebose = 0.1,
    tiempoLimpieza = 4, Dentrada, Dsalida, pendienteFondo = 1, cotaFondo, nivelFreatico,
  } = datos;
  const errores = [], avisos = [], notas = [
    ALTURA_TANQUE, DISENO_ESTRUCTURAL,
    `El proyectista deberá justificar las consideraciones (${CITAS_TANQUE.capacidad}).`,
    'La NB 689, 8.5.4, permite otros volúmenes con justificación técnico-económica.',
    `Distancia al alcantarillado > 30 m en suelo impermeable y > 45 m en suelo permeable (${CITAS_TANQUE.ubicacion}).`,
    `Inspección de 0,60 × 0,60 m (${CITAS_TANQUE.acceso}).`,
  ];
  const CITAS = CITAS_TANQUE;
  if (!positivo(Qmaxd)) errores.push(`Ingresa Qmáx.d mayor que 0 l/s. ${CITAS.regulacion}.`);
  if (!['gravedad', 'bombeo'].includes(alimentacion)) errores.push('Selecciona gravedad o bombeo.');
  const Cmax = maximoRegulacion(alimentacion);
  if (!enRango(C, 15, Cmax)) errores.push(`C debe estar entre 15 y ${Cmax} %. ${CITAS.regulacion}.`);
  if (!enRango(t, 1, Number.MAX_VALUE)) errores.push(`El período de regulación debe ser ≥ 1 día. ${CITAS.regulacion}.`);
  if (incendio && (!Object.values(INCENDIO).includes(Qi) || !enRango(duracionIncendio, 2, 4)
    || (densidad != null && !positivo(densidad)))) {
    errores.push(`Para incendio ingresa una densidad válida o Qi de 10, 16 o 32 l/s y una duración de 2 a 4 h. ${CITAS.incendio}.`);
  }
  if (!positivo(horasReserva)) errores.push(`Las horas de reserva deben ser positivas. ${CITAS.reserva}.`);
  if (!['circular', 'rectangular'].includes(forma)) errores.push('Selecciona una forma de tanque.');
  if (!positivo(H) || (forma === 'rectangular' && !positivo(relacion))) errores.push('H y la relación L/B aplicable deben ser positivas.');
  if (!enRango(revancha, 0.2, Number.MAX_VALUE)) errores.push(`Revancha mínima de 0,20 m. ${CITAS.revancha}.`);
  if (!enRango(pendienteFondo, 1, Number.MAX_VALUE)) errores.push(`Pendiente del fondo mínima de 1 %. ${CITAS.tuberias}.`);
  if (!positivo(cargaRebose) || !positivo(tiempoLimpieza) || tiempoLimpieza > 4) {
    errores.push(`Ingresa carga de rebose positiva y tiempo de limpieza mayor que 0 y de hasta 4 h. ${CITAS.tuberias}.`);
  }
  if ([Dentrada, Dsalida].some((v) => v != null && !positivo(v))) errores.push('Los diámetros de entrada y salida deben ser positivos.');
  if ([cotaFondo, nivelFreatico].some((v) => v != null && !Number.isFinite(v))) errores.push('Las cotas deben ser finitas.');
  if (nivelFreatico != null && cotaFondo == null) errores.push('Ingresa la cota de fondo para verificar el nivel freático.');
  const Vr = C / 100 * Qmaxd * 86.4 * t;
  const Vi = incendio ? 3.6 * Qi * duracionIncendio : 0;
  const Vre = 3.6 * Qmaxd * horasReserva;
  const volumen = Math.max(Vr, Vi, Vre);
  if (!errores.length && !positivo(volumen)) errores.push('La capacidad calculada está fuera del rango numérico.');
  const unidades = datos.unidades ?? (volumen > 50 ? 2 : 1);
  if (!Number.isSafeInteger(unidades) || unidades < (volumen > 50 ? 2 : 1)) {
    errores.push(`Verifica el número de unidades. Para capacidad > 50 m³ se requieren al menos dos. ${CITAS.ubicacion}.`);
  }
  const entrada = { Qmaxd, alimentacion, C, t, incendio, Qi, densidad, duracionIncendio, horasReserva, forma, H,
    relacion, revancha, cargaRebose, tiempoLimpieza, Dentrada, Dsalida, pendienteFondo, cotaFondo, nivelFreatico, unidades };
  const base = { obra: 'tanque', entrada, errores, avisos, notas, citas: CITAS };
  if (errores.length) return { ...base, ok: false };

  const volumenUnidad = volumen / unidades;
  const S = volumenUnidad / H;
  const D = forma === 'circular' ? Math.sqrt(4 * S / Math.PI) : null;
  const B = D ?? Math.sqrt(S / relacion);
  const L = D ?? B * relacion;
  const alturaTotal = H + revancha;
  const tuberias = tuberiasPorOrificio({ Q: Qmaxd, S, H, Dentrada, Dsalida, cargaRebose, tiempoLimpieza });
  tuberias.entrada = { Q: Qmaxd / Math.max(1, unidades - 1), D: Dentrada };
  tuberias.salida = { D: Dsalida, alturaMin: Math.max(0.1, (Dsalida ?? 0) / 3),
    alturaMax: Dsalida == null ? null : Math.max(0.1, Dsalida / 2) };
  if (![S, B, L, alturaTotal].every(positivo)) errores.push('La geometría está fuera del rango numérico.');
  revisarOrificios(tuberias, errores);
  if (!Dentrada) notas.push(`Confirma que el diámetro de rebose sea al menos el de entrada. ${CITAS.tuberias}.`);
  notas.push(Dsalida == null ? `Confirma que la limpieza sea al menos un diámetro comercial mayor que la salida. ${CITA_LIMPIEZA}.`
    : `Limpieza: al menos un diámetro comercial mayor que la salida. ${CITA_LIMPIEZA}.`);
  if (volumen > 50) notas.push(`Prever cámara de limpieza. ${CITAS.tuberias}.`);
  if (alturaTotal > 1.2) notas.push(`Prever escalera interior. ${CITAS.acceso}.`);
  const separacionFreatica = nivelFreatico == null ? null : cotaFondo - nivelFreatico;
  if (separacionFreatica != null && separacionFreatica < 0.5) {
    avisos.push(`El fondo debe quedar ≥ 0,50 m sobre el nivel freático. ${CITAS.ubicacion}.`);
  }
  if (tuberias.salida.alturaMin >= H) avisos.push(`La altura de salida supera o alcanza el tirante útil. ${CITAS.tuberias}.`);
  return { ...base, ok: !errores.length, Vr, Vi, Vre, volumen, volumenUnidad, S, D, B, L,
    H, alturaTotal, unidades, tuberias, separacionFreatica };
}

module.exports = { calcularTanque, CITA_LIMPIEZA, CITAS_TANQUE, ALTURA_TANQUE, DISENO_ESTRUCTURAL, positivo, enRango,
  maximoRegulacion, tuberiasPorOrificio, revisarOrificios };
