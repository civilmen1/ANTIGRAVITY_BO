const { enCm } = require('../../../frava-canal/src/draw/numero');
const { filasCuantia } = require('./cuantiasLosa');
const { deDetalle, num } = require('../../../frava-canal/src/draw/controlDocumento');
const { refuerzoTemperatura } = require('../calc/tramo');
const { controlLosa, documentoLosa, zonas, cargasTramo, controlFlexion, cortanteYEspesor, metodoTramo } = require('./documentoLosa');

function resumenUnaDireccion(d, r, imprimir = false) {
  const filas = [...cargasTramo(r), ['Acero mínimo', num(r.AsMin, 0), 'mm²/m'],
    ['Separación máxima', enCm(r.sMax), 'cm']];
  const controles = [];
  const armado = s => s == null ? '—' : 'Ø' + d.diametro + ' c/' + enCm(s) + ' cm';
  for (const [clave, nombre] of Object.entries(zonas)) {
    const f = r.franjas[clave];
    if (!imprimir && !f) continue;
    filas.push(['Momento ' + nombre, num(f?.M, 2), 'kN·m/m'], ['Acero ' + nombre, num(f?.As, 0), 'mm²/m'],
      imprimir ? ['Separación ' + nombre, enCm(f?.s), 'cm'] : ['Armado ' + nombre, armado(f.s)],
      ['Momento resistente ' + nombre, num(f?.phiMn, 2), 'kN·m/m']);
    if (f) controles.push(controlFlexion(nombre, f, 'kN·m/m'), ...filasCuantia(nombre, d, r, f));
  }
  filas.push(['Acero de repartición', num(r.temperatura.As, 0), 'mm²/m'],
    imprimir ? ['Separación del acero de repartición', enCm(r.temperatura.s), 'cm'] :
      ['Armado de repartición', armado(r.temperatura.s)]);
  const { sMax } = refuerzoTemperatura(d.h, d.fy);
  controles.push(...filasCuantia('repartición', d, r, r.temperatura));
  controles.push(deDetalle(controlLosa('Acero de repartición · C.7.12.2.2', r.temperatura.s / 10, sMax / 10, 'cm',
    r.temperatura.s > 0 && r.temperatura.s <= sMax, false, 2, '0 < s ≤ ' + enCm(sMax) + ' cm')));
  cortanteYEspesor(r, filas, controles, d);
  return { filas, controles };
}

function memoriaUnaDireccionHtml(d, r, meta) {
  return documentoLosa('unaDireccion', d, r, meta, resumenUnaDireccion(d, r, true), [
    'Franja de un metro. b = 1000 mm, peso propio = γ·h/1000 y wu = qu·1 m.',
    ...metodoTramo(d),
    'C.10.5.4 y C.7.12. As mínimo = ρ·1000·h. C.10.6.1 y C.10.6.4, p. 157. Con fs = 2fy/3 y cc igual al recubrimiento, s ≤ mín(3h, 450, 380·280/fs − 2.5·cc, 300·280/fs)/10 cm. Se redondea 100·π·Ø²/(4As) hacia abajo al cm entero sin exceder el límite correspondiente.',
    'K = 20, 24, 28 o 10 para tramo simple, extremo, interior o voladizo, respectivamente.',
  ]);
}

module.exports = { resumenUnaDireccion, memoriaUnaDireccionHtml };
