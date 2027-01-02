// MS-2, 6.ª ed., según UN-06, diap. 16, 19–20. Límite superior inclusivo.
const factores = [
  [420, 1.47],
  [431, 1.39],
  [443, 1.32],
  [456, 1.25],
  [470, 1.19],
  [482, 1.14],
  [495, 1.09],
  [508, 1.04],
  [522, 1],
  [535, 0.96],
  [546, 0.93],
  [559, 0.89],
  [573, 0.86],
  [585, 0.83],
  [598, 0.81],
  [610, 0.78],
  [625, 0.76],
];
const vma4 = { 1.18: 22.5, 2.36: 20, 4.75: 17, 9.5: 15, 12.5: 14, 19: 13, 25: 12, 37.5: 11, 50: 10.5, 63: 10 };
const vmaInvias = { 10: 16, 19: 15, 25: 14, 38: 13 };
const categorias = ['liviano', 'medio', 'pesado'];
const prensa = { kN: 1, kgf: 0.00980665, lbf: 0.0044482216, mm: 1, '0.01 pulg': 0.254 };
const magnitudes = {
  va: ['Va', '%'],
  vma: ['VMA', '%'],
  vfa: ['VFA', '%'],
  estabilidad: ['Estabilidad', 'kN'],
  flujo: ['Flujo', 'mm'],
  relacion: ['Estabilidad/flujo', 'kN/mm'],
  llenanteLigante: ['Llenante/ligante', ''],
  densidad: ['Densidad', 'kg/m³'],
  gmb: ['Gmb', ''],
  gmm: ['Gmm', ''],
  pbe: ['Pbe', '%'],
  vbe: ['Vbe', '%'],
  pb: ['Pb', '%'],
};
function criterios(inv, i, tmn, maximo) {
  return {
    golpes: (inv ? [50, 75, 75] : [35, 50, 75])[i],
    estabilidadMin: (inv ? [5, 7.5, 9] : [3.336, 5.338, 8.006])[i],
    flujoMin: inv ? 2 : 8 * 0.254,
    flujoMax: inv ? [4, 4, 3.5][i] : [18, 16, 14][i] * 0.254,
    vaMin: inv && i === 2 ? 4 : 3,
    vaMax: inv && i === 2 ? 6 : 5,
    vfaMin: !inv && !i ? 70 : 65,
    vfaMax: [80, 78, 75][i],
    vmaMin: inv ? vmaInvias[maximo] : vma4[tmn],
    llenanteLiganteMin: inv ? 0.8 : 0.6,
    llenanteLiganteMax: 1.2,
    ...(inv && { relacionMin: [2, 3, 3][i], relacionMax: [4, 5, 6][i] }),
  };
}
module.exports = { factores, categorias, prensa, magnitudes, criterios };
