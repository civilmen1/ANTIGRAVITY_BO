const { controlCuantia } = require('../../../frava-canal/src/draw/cuantias');
const { enCm, num } = require('../../../frava-canal/src/draw/numero');
const { control, deDetalle } = require('../../../frava-canal/src/draw/controlDocumento');
const { grupoPasos } = require('../../../frava-muro/src/draw/desarrolloArmado');
const { areaCircular } = require('../calc/circular');
const { dimensionesColumna } = require('../calc/seccion');
const { productoCuantiaPaso } = require('../calc/transversal');

function detalleEnCm(nombre, mm, limite, cumple, minimo = false) {
  const fila = control(nombre, mm / 10, limite / 10, 'cm', cumple, minimo);
  const valor = cumple ? enCm(mm) : Number(num(mm / 10, 2, limite / 10));
  fila[1] = valor + ' cm';
  fila[2] = (minimo ? '≥ ' : '≤ ') + enCm(limite) + ' cm';
  return deDetalle(fila);
}

function cuantiasColumna(d, r, obra) {
  if (!r || r.cuantia == null) return [];
  const { circular, b, h } = dimensionesColumna(d);
  const { fc = 21, fyt = 420, cuantiaMax = 0.04, armado } = d;
  const { estribo: dt = d.diametroTransversal ?? 10, recubrimiento = 40 } = armado ?? d;
  const Ag = circular ? areaCircular(b) : b * h;
  const Dc = b - 2 * recubrimiento, At = areaCircular(dt);
  const z = r.sismo;
  const filas = [];
  if (armado) {
    const longitudinal = { valor: r.cuantia, min: 0.01, formula: 'Ast/Ag', minimo: '0.01',
      datos: { Ast: r.Ast ?? r.cuantia * Ag, Ag, tope: cuantiaMax } };
    filas.push({ ...longitudinal, nombre: 'longitudinal', cita: 'C.10.9.1', max: cuantiaMax, maximo: 'tope' });
    if (z) filas.push({ ...longitudinal, nombre: 'longitudinal, sismo', cita: z.des ? 'C.21.6.3.1' : 'C.21.3.5.2',
      max: 0.04, maximo: '0.04' });
  }
  const paso = armado ? obra : d.separacion;
  if (!(paso > 0)) return filas;
  const sLo = z && !z.espiral ? Math.min(paso, z.separacionConfinada) : paso;
  for (const [corte, zona, s] of [[r.cortante, '', paso], [z?.corteLo, ' en Lo', sLo]]) {
    if (!corte || !(s > 0)) continue;
    for (const [eje, t] of [['X', corte.x], ['Y', corte.y]]) {
      if (t?.s == null) continue;
      const { Av, bw } = t;
      filas.push({ nombre: 'estribos por cortante ' + (circular ? 'resultante' : eje) + zona, cita: 'C.11.4.6.3',
        valor: Av / (bw * s), min: Math.max(0.062 * Math.sqrt(fc), 0.35) / Math.min(fyt, 420),
        formula: 'Av/(bw·10·sCm)', minimo: 'máx(0.062·√fc; 0.35)/mín(fyt; 420)', datos: { Av, bw, sCm: s / 10, fc, fyt } });
    }
  }
  if (!(sLo > 0)) return filas;
  const ft = Math.min(fyt, 700);
  if (circular && (z || (d.refuerzoTransversal === 'espiral' && (!armado || r.cortante)))) {
    const Ach = z?.Ach ?? areaCircular(Dc);
    filas.push({ nombre: z ? 'confinamiento' : 'espiral', cita: !z ? 'C.10.9.3' : z.des ? 'C.21.6.4.4' : 'C.21.3.5.5',
      valor: armado ? productoCuantiaPaso(Dc, dt) / sLo : r.cuantia,
      min: z?.factor ?? r.cuantiaMinima ?? 0.45 * (Ag / Ach - 1) * fc / ft,
      formula: '4·At·(Dc − dt)/(Dc²·10·sCm)',
      minimo: z ? 'máx(' + (z.des ? '0.12' : '0.08') + '; 0.45·(Ag/Ach − 1))·fc/mín(fyt; 700)'
        : '0.45·(Ag/Ach − 1)·fc/mín(fyt; 700)',
      datos: { At, Dc, dt, sCm: sLo / 10, Ag, Ach, fc, fyt } });
  } else if (z && !circular) {
    for (const [eje, bc] of [['X', Dc], ['Y', h - 2 * recubrimiento]]) {
      const Ash = (2 + r.detalle['grapas' + eje]) * At;
      filas.push({ nombre: 'confinamiento ' + eje, cita: z.des ? 'C.21.6.4.4' : 'C.21.3.5.7',
        valor: Ash / (bc * sLo), min: z.factor * fc / ft, formula: 'Ash/(bc·10·sCm)', minimo: 'F·fc/ft',
        datos: { Ash, bc, sCm: sLo / 10, F: z.factor, fc, ft } });
    }
  }
  return filas;
}

function filasCuantia(d, r, obra) {
  const filas = [];
  for (const { nombre, valor, min, max, cita } of cuantiasColumna(d, r, obra)) {
    filas.push(controlCuantia(nombre, cita, true, 100 * valor, 100 * min, valor >= min));
    if (max != null) filas.push(controlCuantia(nombre, cita, false, 100 * valor, 100 * max, valor <= max));
  }
  return filas;
}

function pasosCuantia(filas, d, r, obra) {
  for (const q of cuantiasColumna(d, r, obra)) {
    const paso = grupoPasos(filas, 'Cuantías · ' + q.nombre, q.datos);
    paso('Cuantía colocada', q.cita, 'ρ = 100·' + q.formula, 100 * q.valor, '%');
    paso('Cuantía mínima', q.cita, 'ρmin = 100·' + q.minimo, 100 * q.min, '%');
    if (q.max != null) paso('Cuantía máxima', q.cita, 'ρmax = 100·' + q.maximo, 100 * q.max, '%');
  }
}

module.exports = { filasCuantia, pasosCuantia, detalleEnCm };
