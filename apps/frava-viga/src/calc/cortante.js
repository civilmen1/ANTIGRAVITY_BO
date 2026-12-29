const { positivo } = require('../../../frava-agua/src/calc/tanque');
const { exigir } = require('../../../frava-muro/src/calc/empujes');
const { resolverViga } = require('./observaciones');
const { areaBarra, seccionViga } = require('./seccion');

function verificarCortante(datos) {
  const { b, d, fc, estribo } = seccionViga(datos);
  const { Vu, ramas = 2, fyt = 420 } = datos;
  exigir(Number.isFinite(Vu) && Vu >= 0, 'El cortante Vu debe ser no negativo.');
  exigir(Number.isFinite(ramas) && ramas >= 2, 'Se requieren al menos dos ramas.');
  exigir(positivo(fyt), 'La fluencia del estribo debe ser positiva.');

  // NSR-10 C.11.1.2, C.11-3, C.9.3.2.3 y C.11.4.7.9. Fuerzas en kN.
  const raiz = Math.min(Math.sqrt(fc), 8.3);
  const Vc = 0.17 * raiz * b * d / 1000;
  const Av = ramas * areaBarra(estribo);
  const r = dimensionarCortante({ bw: b, d, Vc, Av, Vu, fc, fyt });
  exigir(r.s == null || r.s >= 10, 'La separación de estribos resulta menor que 10 mm.');
  return r;
}

// C.11-15. El aporte computable de una columna se limita por C.11.4.7.9.
function resistenciaCortante({ Vc, Av, d }, fyt, s, limite = Infinity) {
  const aporte = Av * Math.min(fyt, 420) * d / s / 1000;
  return { aporte, phiVn: 0.75 * (Vc + Math.min(aporte, limite)) };
}

function dimensionarCortante({ bw: b, d, Vc, Av, Vu, fc, fyt }) {
  const raiz = Math.min(Math.sqrt(fc), 8.3);
  const phiVc = 0.75 * Vc;
  const VsMax = 0.66 * raiz * b * d / 1000;
  const base = { d, Vc, phiVc, Av, VsMax };
  if (Vu <= 0.5 * phiVc) { // C.11.4.6.1, ficha §10.7
    return { ...base, estribos: 'ninguno', Vs: 0, s: null, phiVn: phiVc, cumple: true };
  }

  // C.11.4.2 y C.11-13. El validador usa la raíz sin limitar para Av,mín.
  const fuerza = Av * Math.min(fyt, 420);
  const sMinimo = fuerza / Math.max(0.062 * Math.sqrt(fc) * b, 0.35 * b);
  const Vs = Vu <= phiVc ? 0 : Vu / 0.75 - Vc;
  // C.11.4.5.1 y C.11.4.5.3, C.11-15.
  const sMaximo = Vs > VsMax / 2 ? Math.min(d / 4, 300) : Math.min(d / 2, 600);
  const sCalculo = Vs > 0 ? fuerza * d / (Vs * 1000) : null;
  const s = 10 * Math.floor(Math.min(sMinimo, sMaximo, sCalculo ?? Infinity) / 10 + 1e-9);
  const phiVn = s ? resistenciaCortante(base, fyt, s).phiVn : phiVc; // C.11-1 y C.11-2
  return { ...base, estribos: Vs > 0 ? 'calculo' : 'minimo', Vs, sMinimo, sMaximo, sCalculo,
    s, phiVn, cumple: s > 0 && Vs <= VsMax };
}

const calcularCortante = datos => resolverViga('cortante', datos, verificarCortante);
module.exports = { calcularCortante, dimensionarCortante, resistenciaCortante };
