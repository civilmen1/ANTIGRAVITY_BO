const { seleccionarUnion } = require('./unionMomento');
const { validarDiametroPasador, traccionUnion } = require('./union');
const { positivo, enRango } = require('../../../frava-agua/src/calc/tanque');
const { exigir } = require('../../../frava-muro/src/calc/empujes');
const { espesorAdoptado: redondearArriba } = require('../../../frava-pavimento/src/calc/aashto93');
const { calcularZapata, cumpleTanteo, resolverZapata } = require('./zapata');

// Ficha §11.10. Los pasos enteros evitan acumular error al aumentar B y L.
function tantear(datos) {
  const { relacion = 1, hMin = 0.30, cx, cy, Df = hMin } = datos;
  exigir(enRango(relacion, 0.5, 3), 'La relación L/B debe estar entre 0.5 y 3.');
  exigir(enRango(hMin, 0.20, 2), 'hMin debe estar entre 0.20 y 2 m.');
  exigir(positivo(cx) && positivo(cy), 'Las dimensiones de la columna deben ser positivas.');
  exigir(Number.isFinite(Df), 'La profundidad debe ser un número finito.');
  validarDiametroPasador(datos.diametroPasador);
  exigir(positivo(datos.fcColumna ?? datos.fc ?? 21), 'La resistencia de la columna debe ser positiva.');
  const nucleo = traccionUnion(datos);
  const seleccion = nucleo.traccion ? seleccionarUnion(datos, nucleo.casos) : null;
  const inicio = redondearArriba((cx + 0.10) / 0.05, 1, 12);
  for (let h = hMin; h <= 2; h = Math.round((h + 0.05 + 1e-9) * 100) / 100) {
    let planta;
    for (let paso = inicio; paso <= 200; paso++) {
      const B = paso / 20, L = redondearArriba(relacion * B / 0.05, 1) / 20;
      if (cy >= L) continue;
      const { resultado } = calcularZapata({ ...datos, B, L, h, Df: Math.max(Df, h) }, seleccion);
      if (resultado?.cumplePresion && resultado.contactoTotal) {
        planta = { ...resultado, B, L, h };
        break;
      }
    }
    exigir(planta, 'No hay zapata de hasta 10 m que cumpla la presión admisible y el contacto total.');
    if (cumpleTanteo(planta)) return planta;
  }
  throw new RangeError('No hay altura de hasta 2 m que cumpla.');
}

function dimensionarZapata(datos) {
  return resolverZapata(datos, tantear);
}

module.exports = { dimensionarZapata };
