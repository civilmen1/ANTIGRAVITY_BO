const { calcularCamarasPurga } = require('../calc/camarasPurga');
const { CITAS } = require('../calc/aduccion');
const { calcularTanque } = require('../calc/tanque');
const { calcularRompePresion } = require('../calc/rompePresion');
const { VACIOS } = require('./ejemplos');

function camposRecibidos(datos, entrada, campos) {
  return campos.filter(k => datos[k] == null && entrada[k] != null);
}

function conectarTanque(datos, poblacion, aduccion) {
  const base = { ...datos, poblacion };
  if (aduccion?.entrada.destino !== 'tanque') return calcularTanque(base);

  const { llegada, Q, Qmaxd } = aduccion.entrada;
  const H = datos.H ?? Number(VACIOS.tanque.H);
  const sugerencias = {
    Dentrada: aduccion.tramos.at(-1).D,
    cotaFondo: llegada - H,
    ...(poblacion ? {} : { Qmaxd }),
  };
  const deAduccion = camposRecibidos(datos, sugerencias, Object.keys(sugerencias));
  for (const campo of deAduccion) base[campo] = sugerencias[campo];
  const r = calcularTanque(base);
  if (r.entrada.cotaFondo + H > llegada + 0.01) {
    r.avisos.push(`La aducción se calculó para un nivel menor que el nivel máximo de agua del tanque. ${CITAS.piezo}.`);
  }
  if (Q < r.entrada.Qmaxd * 0.995) {
    r.avisos.push(`El caudal de la aducción es menor que el Qmáx.d del tanque. ${CITAS.caudal}.`);
  }
  return { ...r, deAduccion, sugerencias, llegada };
}

function conectarCamara(datos, aduccion) {
  if (!aduccion) return calcularRompePresion(datos);
  const camara = aduccion.camaras[datos.camara] ? datos.camara : 0;
  const r = calcularRompePresion({ ...datos, aduccion, camara });
  const deAduccion = camposRecibidos(datos, r.entrada, ['Q', 'Dentrada', 'Dsalida', 'desnivel']);
  if (!aduccion.camaras.length) r.avisos.push('La aducción calculada no requiere cámaras rompe presión');
  return { ...r, deAduccion };
}

function conectarPurgas(datos, aduccion) {
  return calcularCamarasPurga({ ...datos, material: datos.material || undefined, aduccion });
}

module.exports = { conectarPurgas, conectarTanque, conectarCamara };
