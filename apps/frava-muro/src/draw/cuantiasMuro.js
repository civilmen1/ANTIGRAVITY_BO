const { controlesCuantia } = require('../../../frava-canal/src/draw/cuantias');
const { revisarCuantias } = require('./cuantiasArmado');

// Franja de un metro, salvo los longitudinales que ocupan todo el dentellón.
function cuantiasMuro(d, r) {
  const { fc = 21, fy = 420, espesorBase, espesorCorona, espesorZapata, dentellonAncho } = d;
  const b = 1000, pie = espesorBase * 1000, z = espesorZapata * 1000;
  const seccion = e => ({ b, d: e.d, fc, fy });
  const lista = [];
  function bruta(nombre, e, h, cita = 'C.7.12.2.1', AsMin = e.AsMinimo ?? e.As) {
    if (!e.AsProvisto) return;
    lista.push({ nombre, b, h, base: 'b·h', areaMin: b * h, cita, AsMin,
      As: e.AsProvisto * (e.capas ?? 1), seccion: e !== r.pantalla && e.d && seccion(e) });
  }
  const p = r.pantalla;
  if (p.AsProvisto) {
    const AsMin = Math.min(p.AsMinimo, 4 * p.AsRequerido / 3);
    lista.push({ nombre: 'pantalla, flexión', As: p.AsProvisto, AsMin, base: 'b·d', areaMin: b * p.d,
      cita: AsMin < p.AsMinimo ? 'C.10.5.3' : 'C.10.5.1', seccion: seccion(p) });
    bruta('pantalla, vertical por cara', p, pie, 'C.14.3.2 y C.15.8.2.2', p.AsJunta);
  }
  if (r.frente) bruta('cara frontal, vertical', r.frente, pie, 'C.14.3.2');
  bruta('pantalla, horizontal', r.horizontal, (espesorBase + espesorCorona) * 500, 'C.14.3.3');
  bruta('puntera', r.puntera, z);
  bruta('talón', r.talonZapata, z);
  bruta('zapata, temperatura', r.temperatura, z);
  if (r.dentellon) {
    const w = dentellonAncho * 1000, D = d.dentellonProfundidad * 1000;
    bruta('dentellón', r.dentellon, w);
    const l = r.dentellon.longitudinal;
    if (l.AsProvisto) lista.push({ nombre: 'dentellón, longitudinal', As: l.AsProvisto, AsMin: l.As,
      w, D, areaMin: w * D, base: 'w·D', cita: 'C.7.12.2.1' });
  }
  return lista;
}

function filasCuantia(d, r) {
  return cuantiasMuro(d, r).flatMap(q => controlesCuantia(q.nombre, q));
}

function revisarMuro(caso) {
  return revisarCuantias(caso, filasCuantia);
}

module.exports = { cuantiasMuro, filasCuantia, revisarMuro };
