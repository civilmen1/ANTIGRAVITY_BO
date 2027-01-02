const { enCm } = require('../../../frava-canal/src/draw/numero');
const { areaBarra } = require('../../../frava-viga/src/calc/seccion');
const { bordes, capasEsquina } = require('../calc/panel');

function errorPlano(calculo, extension) {
  if (!calculo.ok) return calculo.errores.join(' ');
  if (!Number.isFinite(extension) || extension <= 0 || extension > calculo.entrada.la / 2) {
    return 'Indique una extensión superior mayor que cero y no mayor que la mitad de la luz corta.';
  }
  const e = calculo.resultado.esquinas;
  if (e && Object.keys(capasEsquina).some(k => e[k].AsProvisto == null)) {
    return 'No hay una separación viable para el refuerzo de esquina.';
  }
  if (Object.values(calculo.resultado.armado).some(f => f && !f.s)) {
    return 'No hay una separación viable para todas las barras del panel.';
  }
}

const piezas = (reparto, s) => Math.floor(reparto * 1000 / s + 1e-9) + 1;

function armadoLosa(calculo, extension, parcial = false) {
  const error = errorPlano(calculo, extension);
  if (error && !parcial) throw new Error(error);
  const { entrada: d, resultado: r } = calculo;
  const { la, lb, diametro = 10 } = d;
  const continuos = [...bordes[d.caso]];
  const barras = [];
  function agregar(posicion, clave, bordes, longitud) {
    if (!bordes.length) return;
    const { s, M } = r.armado[clave];
    if (!s) return;
    const vertical = clave.startsWith('a');
    const reparto = vertical ? lb : la;
    const cantidad = bordes.length * piezas(reparto, s);
    barras.push({ posicion, vertical, bordes, longitud, cantidad, s, M });
  }
  agregar('Inferior corta', 'aPos', [null], la);
  agregar('Inferior larga', 'bPos', [null], lb);
  for (const [nombre, eje, lados] of [['corta', 'a', ['N', 'S']], ['larga', 'b', ['E', 'O']]]) {
    agregar('Superior ' + nombre + ' continua', eje + 'Neg', lados.filter(b => continuos.includes(b)), extension);
    agregar('Superior ' + nombre + ' discontinua', eje + 'NegDiscontinuo', lados.filter(b => !continuos.includes(b)), extension);
  }
  const refuerzo = [], e = r.esquinas;
  if (e) for (const [clave, posicion] of Object.entries(capasEsquina)) {
    const { s } = e[clave];
    if (s) refuerzo.push({ posicion, vertical: clave.endsWith('A'), superior: clave.startsWith('superior'),
      longitud: e.lado, s, cantidad: e.cuales.length * piezas(e.lado, s) });
  }
  return { d, r, diametro, extension, continuos, barras, refuerzo };
}

function errorDatosTramo(calculo, ancho) {
  if (!calculo.ok) return calculo.errores.join(' ');
  if (!Number.isFinite(ancho) || ancho <= 0) return 'Indique un ancho positivo.';
}

function modeloMaterialesVigueta(calculo, ancho) {
  const error = errorDatosTramo(calculo, ancho);
  if (error) throw new Error(error);
  const { entrada: d, resultado: r } = calculo;
  return { d, r, ancho, nervios: Math.ceil(ancho * 1000 / d.paso - 1e-9) };
}

function errorTramo(calculo, ancho, extension) {
  const error = errorDatosTramo(calculo, ancho);
  if (error) return error;
  const { entrada: d, resultado: r } = calculo;
  if (r.tipoVigueta) {
    if (!r.serie) return 'No se genera la lámina porque ninguna serie cumple y no se eligió una manualmente.';
    return;
  }
  if (!Number.isFinite(extension) || extension < 0 || (d.tramo !== 'simple' && !extension)) {
    return 'Indique una extensión positiva para las barras superiores. En tramo simple puede ser cero.';
  }
  if (['interior', 'extremo'].includes(d.tramo) && extension > d.ln) return 'La extensión supera la luz.';
  if (r.nervio && !Math.round(ancho * 1000 / d.s)) return 'El ancho no alcanza para un nervio.';
  if (r.franjas && (!r.temperatura.s || Object.values(r.franjas).some(f => f && !f.s))) {
    return 'No hay una separación viable para todas las barras.';
  }
}

function trazosLongitudinales({ ln, tramo }, extension, franjas, longitudinal) {
  const { positivo, negativoInterior, negativoExterior } = franjas;
  if (positivo) longitudinal('Inferior', positivo, ln, [[0, ln]], false);
  if (negativoInterior) {
    const vuelo = tramo === 'voladizo';
    const trazos = vuelo ? [[0, ln]] : [[ln - extension, ln]];
    if (tramo === 'interior') trazos.push([0, extension]);
    longitudinal('Superior interior', negativoInterior, vuelo ? ln + extension : extension, trazos, true);
  }
  if (negativoExterior) longitudinal('Superior exterior', negativoExterior, extension, [[0, extension]], true);
}

function armadoTramo(calculo, ancho, extension, parcial = false) {
  const error = errorTramo(calculo, ancho, extension);
  if (error && !parcial) throw new Error(error);
  const { entrada: d, resultado: r } = calculo;
  const { ln, diametro = 10 } = d;
  const barras = [];
  const modelo = { d, r, ancho, extension, diametro, barras };
  if (r.tipoVigueta) {
    const { nervios } = modeloMaterialesVigueta(calculo, ancho);
    return { ...modelo, nervios, d: { ...d, s: d.paso, tramo: 'simple' } };
  }
  if (r.nervio) {
    const nervios = Math.round(ancho * 1000 / d.s);
    const n = r.nervio.positivo?.barras;
    if (n) barras.push({ posicion: 'Nervio inferior', cantidad: nervios * n, longitud: ln });
    return { ...modelo, nervios };
  }

  function longitudinal(posicion, { s }, longitud, trazos, superior) {
    if (!s) return;
    barras.push({ posicion, s, longitud, trazos, superior, cantidad: trazos.length * piezas(ancho, s) });
  }
  trazosLongitudinales(d, extension, r.franjas, longitudinal);
  const { s } = r.temperatura;
  if (s) barras.push({ posicion: 'Temperatura', s, longitud: ancho, cantidad: piezas(ln, s) });
  return modelo;
}

function acerosLosaCsv({ barras, diametro: base, refuerzo = [], r }, lamina = false) {
  const filas = ['Posicion,Diametro_mm,Cantidad,Longitud_m,Peso_kg'];
  // Solo la planilla por franjas incluye separaciones. La lámina tiene cinco columnas fijas.
  const conPaso = r?.direcciones && !lamina;
  if (conPaso) filas[0] += ',Separacion_cm';
  let total = 0;
  for (const { posicion, cantidad, longitud, s, diametro = base } of [...barras, ...refuerzo]) {
    const kgMetro = areaBarra(diametro) * 7850 / 1e6;
    const peso = cantidad * longitud * kgMetro;
    total += peso;
    const fila = [posicion, diametro, cantidad, longitud.toFixed(2), peso.toFixed(1)];
    if (conPaso) fila.push(s ? enCm(s) : '');
    filas.push(fila.join(','));
  }
  return [...filas, 'Total,,,,' + total.toFixed(1) + (conPaso ? ',' : '')].join('\n') + '\n';
}

module.exports = { trazosLongitudinales, modeloMaterialesVigueta, errorTramo, armadoTramo, errorPlano, armadoLosa, acerosLosaCsv };
