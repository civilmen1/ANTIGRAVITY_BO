const { positivo } = require('../../../frava-agua/src/calc/tanque');
const { exigir } = require('../../../frava-muro/src/calc/empujes');
const { seccionViga, areaBarra } = require('./seccion');

function validarForma(forma, apoyo = 'simple') {
  exigir(['rectangular', 'T', 'L', 'aislada'].includes(forma), 'Forma de sección desconocida.');
  exigir(apoyo === 'simple' || apoyo === 'voladizo', 'Apoyo desconocido.');
  exigir(apoyo === 'simple' || forma === 'rectangular', 'El voladizo sólo admite sección rectangular.');
}

function seccionT(datos) {
  const { forma, h, L, alaLibre, separacionCapas = 25 } = datos;
  validarForma(forma);
  const bw = forma === 'rectangular' ? datos.b : datos.bw;
  const base = seccionViga({ ...datos, b: bw });
  const { d: d1, anchoUtil, diametro } = base;
  exigir(positivo(separacionCapas) && separacionCapas >= 25, 'Deje al menos 25 mm libres entre capas.');

  // C.8.12. El rectángulo equivale a un ala de altura completa.
  const hf = forma === 'rectangular' ? h : datos.hf;
  let bf = bw;
  if (forma !== 'rectangular') {
    exigir(positivo(hf) && h > hf, 'El espesor del ala debe ser positivo y menor que la altura.');
    if (forma === 'aislada') {
      exigir(positivo(datos.bf) && datos.bf >= bw && hf >= bw / 2, 'Se requiere bf ≥ bw y hf ≥ bw/2 (C.8.12.4).');
      bf = Math.min(datos.bf, 4 * bw);
    } else {
      exigir(positivo(L) && Number.isFinite(alaLibre) && alaLibre >= 0, 'Revise la luz y la distancia libre al alma vecina.');
      const luz = L * 1000;
      bf = forma === 'T'
        ? Math.max(bw, Math.min(luz / 4, bw + 2 * Math.min(8 * hf, alaLibre / 2)))
        : bw + Math.min(luz / 12, 6 * hf, alaLibre / 2);
    }
  }
  const d2 = d1 - diametro - separacionCapas;
  const nMaxCapa = 1 + Math.floor(anchoUtil / (diametro + Math.max(25, diametro)) + 1e-9);
  return { ...base, forma, bw, bf, hf, d1, d2, nMaxCapa };
}

function armado({ d1, d2, diametro }, barras) {
  exigir(Array.isArray(barras) && barras.length === 2 && barras.every(Number.isSafeInteger),
    'Indique dos cantidades enteras de barras.');
  const [n1, n2] = barras;
  exigir(n1 >= 2 && n2 >= 0 && n2 <= n1, 'Se requieren al menos dos barras abajo y como máximo otras tantas arriba.');
  exigir(n2 === 0 || d2 > 0, 'La segunda capa no cabe en la altura.');
  return { d: (n1 * d1 + n2 * d2) / (n1 + n2), AsProvisto: (n1 + n2) * areaBarra(diametro) };
}

module.exports = { seccionT, armado, validarForma };
