const { dimensionesColumna } = require('./seccion');
const { conObservaciones } = require('./observaciones');
const { positivo, enRango } = require('../../../frava-agua/src/calc/tanque');
const { exigir, resolverCaso } = require('../../../frava-muro/src/calc/empujes');

function calcularEsbeltez(datos) {
  const caso = resolverCaso(datos, ({ lu, k = 1, Pu, M2, M1 = 0, fc = 21,
    betaDns = 0.6, cargaTransversal = false, ...dimensiones }) => {
    const { circular, b, h } = dimensionesColumna(dimensiones);
    exigir([lu, k, Pu].every(positivo), 'Las dimensiones, k y Pu deben ser positivos.');
    exigir(enRango(fc, 17, 70), 'La resistencia del hormigón debe estar entre 17 y 70 MPa.');
    exigir(enRango(betaDns, 0, 1), 'βdns debe estar entre 0 y 1.');
    exigir([M1, M2].every(Number.isFinite) && Math.abs(M1) <= Math.abs(M2) + 1e-9,
      'Se requieren momentos finitos con |M1| ≤ |M2|.');
    M2 = Math.abs(M2);
    // NSR-10 C.10-7 y C.10-17. Sin desplazamiento lateral.
    const rel = M2 === 0 ? 1 : M1 / M2;
    const radioGiro = (circular ? 0.25 : 0.30) * h; // C.10.10.1.2
    const esbeltez = k * lu / radioGiro;
    const limite = Math.min(40, 34 - 12 * rel);
    const M2min = Pu * (15 + 0.03 * h) / 1000;
    const base = { esbeltez, limite, esbelta: esbeltez > limite, M2min };
    if (!base.esbelta) return { ...base, delta: 1, Mc: M2, cumple: true };

    // NSR-10 C.8.5.1, C.10-11 a C.10-16 y C.10.10.2.1
    const Cm = cargaTransversal || M2 === 0 ? 1 : 0.6 + 0.4 * rel;
    const Ec = 4700 * Math.sqrt(fc);
    const Ig = circular ? Math.PI * h ** 4 / 64 : b * h ** 3 / 12;
    const EI = 0.4 * Ec * Ig / (1 + betaDns); // N·mm²
    const Pc = Math.PI ** 2 * EI / (k * lu) ** 2 / 1000;
    exigir(Pu < 0.75 * Pc, 'Pu alcanza o supera 0,75·Pc. La columna es inestable.');
    const delta = Math.max(1, Cm / (1 - Pu / (0.75 * Pc)));
    return { ...base, Cm, EI: EI / 1e9, Pc, delta, Mc: delta * Math.max(M2, M2min), cumple: delta <= 1.4 };
  });
  return conObservaciones(caso, true);
}

module.exports = { calcularEsbeltez };
