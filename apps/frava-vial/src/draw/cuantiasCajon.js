const { controlCuantia } = require('../../../frava-canal/src/draw/cuantias');
const { factorBeta1 } = require('../../../frava-viga/src/calc/flexion');
const { defecto, nombres } = require('../calc/cajonEstructura');

function cuantiasCara({ fc, fy, h, Mu }, { As, AsMin, AsTemp, d }) {
  const beta = factorBeta1(fc);
  return {
    beta, flexion: 100 * As / (1000 * d), temperatura: 100 * As / (1000 * h),
    minima: Mu > 1e-9 ? 100 * AsMin / (1000 * d) : null,
    termica: 100 * AsTemp / (1000 * h),
    maxima: 100 * 0.85 * fc * beta * 0.375 / fy,
  };
}

function revisarCuantias(entrada, r) {
  const datos = { ...defecto, ...entrada };
  const cuantias = [], avisos = new Set(r.avisos);
  for (const [id, e] of Object.entries(r.elementos)) {
    for (const [cara, a] of Object.entries(e.caras)) {
      if (!a.cumple) continue;
      const nombre = nombres[id].toLowerCase() + ', ' + cara;
      const Mu = cara === 'interior' ? e.MuPos : e.MuNeg;
      const q = cuantiasCara({ ...datos, h: e.h * 1000, Mu }, a);
      if (q.minima != null) cuantias.push(controlCuantia(nombre, 'R1, Art. 5.7.3.3.2', true, q.flexion, q.minima, q.flexion >= q.minima));
      cuantias.push(controlCuantia(nombre, 'R1, Art. 5.10.8', true, q.temperatura, q.termica, q.temperatura >= q.termica));
      const maxima = controlCuantia(nombre, 'R1, Ec. 5.5.4.2.1-2', false, q.flexion, q.maxima, q.flexion <= q.maxima);
      maxima[2] += ' (φ = 0.90)';
      cuantias.push(maxima);
    }
  }
  for (const [nombre, , , estado] of cuantias) {
    if (estado === 'No cumple') avisos.add(nombre + (nombre.startsWith('Cuantía máxima')
      ? '. Aumente el espesor o f’c.' : '. Aumente el acero colocado.'));
  }
  return { ...r, cuantias, avisos: [...avisos], cumple: r.cumple && !avisos.size };
}

module.exports = { cuantiasCara, revisarCuantias };
