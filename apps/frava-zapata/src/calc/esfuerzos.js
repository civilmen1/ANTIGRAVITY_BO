// Profundidades desde el terreno, en m. Las tensiones se expresan en kPa.
function esfuerzoEfectivo({ estratos, nf }, z) {
  let sigma = 0;
  for (const { z1, z2, gamma, gammaSat } of estratos) {
    if (z <= z1) break;
    const fin = Math.min(z2, z);
    const seco = Math.max(0, Math.min(fin, nf ?? fin) - z1);
    sigma += seco * gamma + (fin - z1 - seco) * (gammaSat - 9.81);
  }
  return sigma;
}

// Dentro de una capa cada tramo es lineal. Integración exacta por trapecios.
function esfuerzoMedio(perfil, a, b, critica) {
  const cortes = [a, b, ...[perfil.nf, critica].filter(z => z != null && z > a && z < b)].sort((x, y) => x - y);
  const sigma = z => esfuerzoEfectivo(perfil, Math.min(z, critica));
  let area = 0;
  for (let i = 1; i < cortes.length; i++) {
    const x = cortes[i - 1], y = cortes[i];
    area += (sigma(x) + sigma(y)) * (y - x) / 2;
  }
  return area / (b - a);
}

module.exports = { esfuerzoEfectivo, esfuerzoMedio };
