const { positivo } = require('./tanque');
const { bisecar } = require('./colector');

const G = 9.81;
const FUENTE = 'Reglamento técnico de diseño de cunetas y sumideros, NB 688:2007, Tablas 2–4 y §§3.6, 4.4–4.6.';
const INICIAL_SUMIDERO = {
  I: 0.01, transversal: 0.05, n: 0.016, y: 0.10, F: 0.80, C: 0.70, i: 100, calle: 16,
  anchoTributario: 8, ventana: 1.5, alturaVentana: 0.15, depresion: 0.025, rebaje: 0.60,
  longitudReja: 1.50, anchoReja: 0.60, areaLibre: 0.60, separacionBarras: 0.025,
  muro: 1, D: 0.20, Sconexion: 0.025, Lconexion: 8,
};

function izzard({ I, transversal, z = 1 / transversal, n, y, F = 1 }) {
  if (!Number.isFinite(I) || I < 0 || ![z, n, y, F].every(positivo) || F > 1) {
    throw new RangeError('Revisa la pendiente, Manning, tirante y factor de reducción de la cuneta.');
  }
  const Qo = 0.375 * Math.sqrt(I) * z / n * y ** (8 / 3);
  const T = z * y;
  return { Qo, Qadm: F * Qo, z, T, v: Qo / (T * y / 2) };
}

const tipoSumidero = (I) => I <= 0.05 ? 'ventana' : I >= 0.10 ? 'reja' : 'combinado';

function espaciamientoTabla(I) {
  if (I <= 0.004) return 50;
  if (I <= 0.006) return 60;
  if (I <= 0.010) return 70;
  return 80;
}

function tiranteEnRebaje({ y, v, Qo, depresion, rebaje, z }) {
  // Figura 13: E = Q₀²/(2g·A²) + y. La sección de la Figura 12 cambia
  // de pendiente transversal en el borde del rebaje.
  const energia = y + depresion + v ** 2 / (2 * G);
  const quiebre = rebaje / z + depresion;
  const ancho = (h) => h <= quiebre ? h * rebaje / quiebre : rebaje + (h - quiebre) * z;
  const area = (h) => h <= quiebre ? ancho(h) * h / 2
    : rebaje * quiebre / 2 + (rebaje + ancho(h)) * (h - quiebre) / 2;
  const energiaEspecifica = (h) => h + (Qo / area(h)) ** 2 / (2 * G);
  const critico = bisecar((h) => G * area(h) ** 3 / ancho(h), Qo ** 2, 0, energia);
  if (energiaEspecifica(critico) > energia * (1 + 1e-9)) return null;
  return v ** 2 > G * y / 2
    ? bisecar((h) => -energiaEspecifica(h), -energia, 0, critico)
    : bisecar(energiaEspecifica, energia, critico, energia);
}

function hsiungLi({ ventana, depresion, rebaje, z, y, v, Qo }) {
  const tg = rebaje / (rebaje * z + depresion);
  const energia = y + depresion + v ** 2 / (2 * G);
  const tirante = tiranteEnRebaje({ y, v, Qo, depresion, rebaje, z });
  if (tirante == null) return null;
  const F2 = Math.max(0, 2 * (energia / tirante - 1));
  const M = ventana * F2 / (depresion * tg);
  const K = z <= 12 ? 0.23 : z < 24 ? 0.23 + (0.20 - 0.23) * (z - 12) / 12 : 0.20;
  return ventana * (K + 0.45 / 1.12 ** M) * Math.sqrt(G * tirante ** 3);
}

function capacidadRejaEnPendiente(d, z, Qo) {
  const tirante = (Q) => (Q / (0.375 * Math.sqrt(d.I) * z / d.n)) ** (3 / 8);
  const longitud = (Q) => {
    if (Q === 0) return 0;
    const y = tirante(Q);
    const v = Q / (z * y ** 2 / 2);
    const aproximacion = 4 * v * Math.sqrt(y / G) * (d.transversalBarras ? 2 : 1);
    const lateral = 0.326 * (z / d.n * Math.sqrt(d.I)) ** 0.75 *
      Math.sqrt(Math.sqrt(Q) * Math.max(0, y - d.anchoReja / z));
    return Math.max(lateral, aproximacion);
  };
  return longitud(Qo) <= d.longitudReja ? Qo : bisecar(longitud, d.longitudReja, 0, Qo);
}

function calcularSumidero(entrada = {}) {
  const d = { ...INICIAL_SUMIDERO, ...entrada };
  const r = { ok: false, entrada: d, errores: [], avisos: [] };
  const { I, y, C, i, calle, anchoTributario, D, Sconexion, Lconexion } = d;
  if (![I, i, calle, anchoTributario, C, d.muro].every(positivo) || C > 1 || anchoTributario > calle) {
    r.errores.push('Revisa la pendiente longitudinal de aproximación, intensidad, ancho tributario, altura de muros y C.');
    return r;
  }
  try {
    Object.assign(r, izzard(d));
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    r.errores.push(error.message);
    return r;
  }
  const tipo = d.puntoBajo && d.tipoBajo ? d.tipoBajo : tipoSumidero(I);
  r.tipo = tipo;
  if (y > 0.13) r.errores.push('El agua en el cordón supera 0,13 m (Tabla 2).');
  if (r.v < 0.75 || r.v > 3) r.avisos.push('Velocidad de aproximación fuera de 0,75–3,00 m/s (Tabla 2).');
  if (I > 0.03) r.avisos.push('Pendiente superior al rango de la Tabla 3. Se conserva el tope de 80 m para el cálculo.');
  if (![D, Sconexion, Lconexion].every(positivo) || D < 0.20 || Sconexion <= 0.02 || Lconexion > 15) {
    r.errores.push('La conexión requiere D ≥ 200 mm, pendiente > 2 % y longitud ≤ 15 m.');
  }
  const ventana = tipo !== 'reja';
  const reja = tipo !== 'ventana';
  if (ventana && (![d.ventana, d.alturaVentana, d.depresion, d.rebaje].every(positivo) ||
      (!d.puntoBajo && (d.ventana < 0.60 || d.ventana > 1.50)))) {
    r.errores.push('Revisa el rebaje, la altura y la longitud de abertura de la ventana (0,60–1,50 m en pendiente).');
  }
  if (reja && (![d.longitudReja, d.anchoReja, d.areaLibre, d.separacionBarras].every(positivo) ||
      d.areaLibre > d.longitudReja * d.anchoReja || d.separacionBarras > 0.025)) {
    r.errores.push('Revisa dimensiones y área libre de la reja. Separación entre barras ≤ 2,5 cm.');
  }
  if (r.errores.length) return r;

  let Qventana = 0, Qreja = 0;
  if (d.puntoBajo) {
    if (ventana) {
      const carga = y + d.depresion;
      const orificio = carga > d.alturaVentana;
      Qventana = d.ventana * (orificio ? 3.101 * d.alturaVentana * Math.sqrt(carga - d.alturaVentana / 2)
        : 1.703 * carga ** 1.5);
      r.regimenVentana = orificio ? 'Orificio' : 'Vertedero';
    }
    if (reja) {
      const vertedero = 1.655 * 2 * (d.longitudReja + d.anchoReja) * y ** 1.5;
      const orificio = 2.91 * d.areaLibre * Math.sqrt(y);
      Qreja = y <= 0.12 ? vertedero : y >= 0.42 ? orificio : Math.min(vertedero, orificio);
      r.regimenReja = y <= 0.12 ? 'Vertedero' : y >= 0.42 ? 'Orificio' : 'Transición, menor capacidad';
    }
  } else {
    if (ventana) {
      Qventana = hsiungLi({ ...d, z: r.z, v: r.v, Qo: r.Qo });
      if (Qventana == null) {
        r.errores.push('La energía de aproximación no permite resolver el tirante en el rebaje (Figura 13).');
        return r;
      }
      r.regimenVentana = 'Hsiung–Li';
      if (r.z < 12 || r.z > 48) r.avisos.push('Hsiung–Li fuera de los valores tabulados de z (12 a 48).');
      if (I > 0.03 && tipo === 'ventana') r.avisos.push('La selección por pendiente indica ventana. Revisar el límite de 3 % de la descripción de este tipo.');
    }
    if (reja) {
      Qreja = capacidadRejaEnPendiente(d, r.z, r.Qo);
      r.regimenReja = 'Hsiung–Li para reja en pendiente';
    }
  }
  const seguridad = tipo === 'ventana' ? 1.25 : tipo === 'reja' ?
    (d.puntoBajo || d.transversalBarras ? 2 : 1.65) : (d.puntoBajo || !d.transversalBarras ? 1.5 : 1.8);
  const teorica = tipo === 'combinado' ? 0.67 * (d.puntoBajo ? Qreja : Qventana + Qreja) : Qventana + Qreja;
  const captacion = teorica / seguridad;
  const qMetro = C * (i / 3.6e6) * anchoTributario;
  const distanciaTabla = espaciamientoTabla(I);
  const distanciaCalle = calle > 20 ? 50 : Infinity;
  const distanciaCuneta = r.Qadm / qMetro;
  const distanciaCaptacion = captacion / qMetro;
  const espaciamiento = Math.min(distanciaTabla, distanciaCalle, distanciaCuneta, distanciaCaptacion);
  if (distanciaCaptacion < Math.min(distanciaTabla, distanciaCalle, distanciaCuneta)) {
    r.avisos.push('La capacidad de captación reduce el espaciamiento respecto al límite de cuneta y calle.');
  }
  return { ...r, ok: true, Qventana, Qreja, seguridad, captacion, qMetro,
    distanciaTabla, distanciaCalle, distanciaCuneta, distanciaCaptacion, espaciamiento };
}

module.exports = { FUENTE, INICIAL_SUMIDERO, izzard, tipoSumidero, espaciamientoTabla, hsiungLi, calcularSumidero };
