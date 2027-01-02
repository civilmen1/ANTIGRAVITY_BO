const { controlesCuantia, aceroMaximo } = require('../../../frava-canal/src/draw/cuantias');
const { grupoPasos } = require('../../../frava-muro/src/draw/desarrolloArmado');
const { factorBeta1 } = require('../calc/flexion');

function cuantiasViga(tipo, datos, r) {
  const { fc = 21, fy = 420, fyt = 420, hf } = datos;
  const b = datos.forma && datos.forma !== 'rectangular' ? datos.bw : datos.b;
  const filas = [];
  function estribos(nombre, q, s, cita = 'C.11.4.6.3') {
    if (q.s == null || !s) return;
    const areaMin = b * s;
    const AsMin = areaMin * Math.max(0.062 * Math.sqrt(fc), 0.35) / Math.min(fyt, 420);
    filas.push({ nombre, As: q.Av, AsMin, areaMin, b, s, fc, fyt, cita });
  }
  if ((tipo === 'flexion' || tipo === 'flexionT') && r.barras) {
    const { d, dt = d, bf = b, AsReq, AsProvisto: As } = r;
    const AsMin = AsReq == null ? r.AsMin : Math.min(r.AsMin, 4 * AsReq / 3);
    filas.push({ nombre: 'tracción', As, AsMin, areaMin: b * d, b, d,
      cita: AsMin < r.AsMin ? 'C.10.5.3' : 'C.10.5.1', cumpleMax: r.cumpleDuctilidad,
      seccion: { b, d, dt, bf, hf, fc, fy } });
  }
  if (tipo === 'torsion') {
    if (r.considera) {
      estribos('estribos cerrados', { s: r.s, Av: 2 * r.Ab }, r.s, 'C.11.5.5.2');
      if (r.armado) filas.push({ nombre: 'longitudinal de torsión', As: r.AlDispuesto,
        AsMin: r.AlMin, areaMin: r.Acp, Acp: r.Acp, cita: 'C.11.5.5.3' });
    } else estribos('estribos', { s: r.s, Av: datos.ramas * r.Ab }, r.s);
    if (r.armado && datos.Mu) filas.push(...cuantiasViga('flexion', datos,
      { ...r, barras: r.nTraccion, AsProvisto: r.AsTraccion }));
  }
  if (tipo === 'cortante') estribos('estribos', r, r.s);
  if (tipo === 'sismica') {
    const maximos = r.controles.filter(c => c.clave === 'cumpleCuantia' && !c.minimo);
    for (const cara of ['superior', 'inferior']) {
      const { d, minimo: AsMin, maximo: AsMax } = r[cara];
      for (const zona of ['Apoyo', 'Centro']) {
        const As = r[cara]['As' + zona];
        const nombre = cara + ', ' + zona.toLowerCase();
        const maximo = maximos.find(c => c.nombre.toLowerCase().startsWith(cara + ' · ' + zona.toLowerCase()));
        filas.push({ nombre, As, AsMin, AsMax, areaMin: b * d, b, d, cita: maximo.cita, cumpleMax: maximo.cumple });
      }
    }
    estribos('estribos en extremo', r.extremo, r.separacionConfinada);
    estribos('estribos en centro', r.centro, r.separacionCentral);
  }
  return filas;
}

function filasCuantia(tipo, datos, r) {
  return cuantiasViga(tipo, datos, r).flatMap(q => controlesCuantia(q.nombre, q));
}

function pasosCuantia(filas, tipo, datos, r) {
  for (const q of cuantiasViga(tipo, datos, r)) {
    const { nombre, As, AsMin, areaMin, cita, seccion, s } = q;
    const valores = { ...q, ...seccion };
    const paso = grupoPasos(filas, 'Cuantías · ' + nombre, valores);
    if (q.Acp) {
      paso('Cuantía colocada', cita, 'ρ = 100·As/Acp', 100 * As / areaMin, '%');
      paso('Cuantía mínima', cita, 'ρmin = 100·AsMin/Acp', 100 * AsMin / areaMin, '%');
      continue;
    }
    if (s) {
      valores.Av = As;
      paso('Cuantía colocada', cita, 'ρv = 100·Av/(b·s)', 100 * As / areaMin, '%');
      paso('Cuantía mínima', cita, 'ρmin = 100·máx(0.062·√fc; 0.35)/mín(fyt; 420)', 100 * AsMin / areaMin, '%');
      continue;
    }
    paso('Cuantía colocada', cita, 'ρ = 100·As/(b·d)', 100 * As / areaMin, '%');
    paso('Cuantía mínima', cita, 'ρmin = 100·AsMin/(b·d)', 100 * AsMin / areaMin, '%');
    const maxima = seccion ? 'C.10.3.5' : cita;
    if (seccion) {
      const { fc, dt, b, bf } = seccion;
      valores.beta = factorBeta1(fc);
      valores.am = paso('Bloque para εt = 0.004', maxima, 'am = beta·3·dt/7', valores.beta * 3 * dt / 7, 'mm');
      valores.AsMax = paso('Acero máximo', maxima, bf === b ? 'AsMax = 0.85·fc·b·am/fy'
        : 'AsMax = 0.85·fc·(b·am + (bf − b)·mín(am; hf))/fy', aceroMaximo(seccion), 'mm²');
    }
    paso('Cuantía máxima', maxima, 'ρmax = 100·AsMax/(b·d)', 100 * valores.AsMax / areaMin, '%');
  }
}

module.exports = { filasCuantia, pasosCuantia };
