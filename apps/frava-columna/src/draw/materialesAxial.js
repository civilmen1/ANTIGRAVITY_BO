const { num: numeroVisible } = require('../../../frava-canal/src/draw/numero');
const { calcularAcero } = require('../calc/compresionAcero');
const { calcularMadera } = require('../calc/madera');
const { positivo } = require('../../../frava-agua/src/calc/tanque');

const esAxial = tipo => tipo === 'acero-armada' || tipo === 'madera';

function errorAxial(altura, r) {
  if (!positivo(altura)) return 'La altura de la columna debe ser positiva.';
  if (r.cumpleParedes === false) return 'Pared esbelta según B4.1. Sin resistencia calculada no se genera la lámina.';
  if (r.caras?.some(c => altura * 1000 <= 2 * c.lineas))
    return 'La altura no deja espacio para la celosía entre las dos placas extremas.';
}

// Coordenadas locales en mm, con el origen en el centro del pie de la cara.
function reparto({ datos: d, altura }, r) {
  const H = altura * 1000;
  const doble = d.celosia === 'doble';
  return (r.caras ?? []).map(({ eje, lineas: w, paso }) => {
    const libre = H - 2 * w;
    const n = Math.max(1, Math.ceil(libre / (doble ? paso : paso / 2) - 1e-9));
    const tramo = libre / n;
    const diagonales = [];
    for (let i = 0; i < n; i++) {
      const x = (i % 2 ? 1 : -1) * w / 2, z = w + i * tramo;
      diagonales.push([[x, z], [-x, z + tramo]]);
      if (doble) diagonales.push([[-x, z], [x, z + tramo]]);
    }
    const placas = [0, H - w].map(z => [[-w/2,z], [w/2,z], [w/2,z+w], [-w/2,z+w]]);
    return { eje: eje.toUpperCase(), w, placas, diagonales, tramo, paso: doble ? tramo : 2 * tramo,
      angulo: Math.atan2(w, tramo) * 180 / Math.PI, largo: Math.hypot(w, tramo) };
  });
}

function despieceAxial(caso) {
  const { datos: d, altura, tipo } = caso;
  const madera = tipo === 'madera';
  const { ok, resultado: r, errores } = (madera ? calcularMadera : calcularAcero)(d);
  if (!ok) throw new Error(errores.join(' '));
  const error = errorAxial(altura, r);
  if (error) throw new Error(error);
  return piezasAxiales(caso, r);
}

// El perfil y los tramos se conocen incluso sin resistencia calculada.
function piezasAxiales(caso, r, soloSeccion = false) {
  const { datos: d, tipo, altura } = caso;
  const madera = tipo === 'madera';
  const caras = r.caras ?? r.tramos ?? [];
  const caben = !soloSeccion && caras.every(c => altura * 1000 > 2 * c.lineas);
  const [nombre, cantidad] = madera
    ? [d.seccion === 'circular' ? `Madera Ø${d.diametro}` : `Madera ${d.b} × ${d.h}`, 1]
    : {
      'cuatro-angulares': [`Angular L ${d.ala} × ${d.espesor}`, 4],
      'dos-canales': [`Canal ${d.altura} × ${d.ala}`, 2],
      cajon: [`Cajón ${d.ancho} × ${d.alto} × ${d.espesor}`, 1],
      'i-soldada': [`I soldada ${d.alto} × ${d.ancho}`, 1],
    }[d.forma];
  return { r, madera, nombre, cantidad, caras: caben ? reparto(caso, { caras }) : [] };
}

function planillaMateriales(caso, piezas) {
  const { datos: d, altura } = caso;
  const { r, madera, nombre, cantidad, caras } = piezas;
  let total = r.peso == null ? null : r.peso * altura;
  const filas = [['Posicion', 'Cantidad', 'Unidad', 'Longitud_m', 'Peso_kg'],
    [nombre, cantidad, 'ud', altura, total?.toFixed(2)]];
  if (madera) filas.push(['Volumen de madera', numeroVisible(r.area * altura / 1e6), 'm3', '', '']);
  for (const { eje, diagonales, largo, w } of caras) {
    const n = 2 * diagonales.length;
    const peso = n * largo * d.anchoBarra * d.espesorBarra * 7850 / 1e9;
    total += peso;
    filas.push([`Diagonal cara ${eje} ${d.anchoBarra} × ${d.espesorBarra}`, n, 'ud', numeroVisible(largo / 1000), peso.toFixed(2)],
      ['Placa extrema cara ' + eje, 4, 'ud', w / 1000, '']);
  }
  filas.push(['Total', '', '', '', total?.toFixed(2)]);
  return { filas, total };
}

function filasMateriales(caso, piezas) {
  return planillaMateriales(caso, piezas).filas;
}

function materialesCsv(caso) {
  return filasMateriales(caso, despieceAxial(caso)).map(f => f.join(',')).join('\n') + '\n';
}

module.exports = { planillaMateriales, piezasAxiales, esAxial, errorAxial, despieceAxial, filasMateriales, materialesCsv };
