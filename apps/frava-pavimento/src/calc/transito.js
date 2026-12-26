const { positivo } = require('../../../frava-agua/src/calc/tanque');
const { factorEquivalencia } = require('./aashto93');

function calcularTransito(datos) {
  // TESA-9 §9.5.2, p. 9-7. Distribuciones editables por sentido y carril.
  const { anios, crecimiento = 0, DS = 0.5, DL = 1, vehiculos } = datos ?? {};
  const errores = [], notas = [
    'Factor de crecimiento por interés compuesto, criterio del proyectista: la fuente no trae fórmula',
    'Cargas por eje ingresadas por el proyectista; verifique los límites legales vigentes (D.S. 25629 no disponible en la biblioteca)',
  ];
  const salida = { ok: false, errores, avisos: [], notas, resultado: null };
  if (!Number.isSafeInteger(anios) || anios <= 0) errores.push('Ingresa un número entero positivo de años.');
  if (!Number.isFinite(crecimiento) || crecimiento <= -1) errores.push('El crecimiento anual debe superar −100 %.');
  if (![DS, DL].every(v => positivo(v) && v <= 1)) errores.push('DS y DL deben ser mayores que 0 y hasta 1.');
  if (!Array.isArray(vehiculos) || !vehiculos.length) errores.push('Ingresa al menos un vehículo.');
  if (errores.length) return salida;

  // expm1 y log1p evitan perder precisión con tasas cercanas a cero.
  const G = crecimiento === 0 ? anios : Math.expm1(anios * Math.log1p(crecimiento)) / crecimiento;
  const filas = [];
  let W18 = 0;
  for (const [i, vehiculo] of vehiculos.entries()) {
    const { nombre, tmda, ejes } = vehiculo ?? {};
    if (!Number.isFinite(tmda) || tmda < 0 || !Array.isArray(ejes) || !ejes.length) {
      errores.push(`Vehículo ${i + 1}: ingresa un TMDA no negativo y al menos un eje.`);
      continue;
    }
    let factorVehiculo = 0;
    for (const eje of ejes) {
      const f = factorEquivalencia({ ...datos, eje: eje?.tipo, cargaT: eje?.cargaT });
      if (!f.ok) errores.push(...f.errores.map(e => `Vehículo ${i + 1}: ${e}`));
      else factorVehiculo += f.resultado.LEF;
    }
    const aporte = tmda * 365 * G * DS * DL * factorVehiculo;
    filas.push({ nombre, factorVehiculo, W18: aporte });
    W18 += aporte;
  }
  if (!Number.isFinite(W18)) errores.push('El tránsito está fuera del rango numérico.');
  return errores.length ? salida : { ...salida, ok: true, resultado: { G, W18, filas } };
}

module.exports = { calcularTransito };
