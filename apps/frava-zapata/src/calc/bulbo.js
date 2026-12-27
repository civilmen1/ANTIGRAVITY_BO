// Boussinesq integrado por Newmark. El signo de a permite restar esquinas exteriores.
function esquina(m, n) {
  const t = m * n / Math.sqrt(1 + m * m + n * n);
  return (Math.atan(t) + t * (1 / (1 + m * m) + 1 / (1 + n * n))) / (2 * Math.PI);
}

function bulbo(B, L, x, z) {
  const n = L / (2 * z);
  return 2 * (esquina((x + B / 2) / z, n) - esquina((x - B / 2) / z, n));
}

function profundidadDiez(B, L) {
  let a = 0, b = 10 * B;
  for (let i = 0; i < 45; i++) {
    const z = (a + b) / 2;
    if (bulbo(B, L, 0, z) > .1)
      a = z;
    else
      b = z;
  }
  return (a + b) / 2;
}

module.exports = {
  esquina,
  bulbo,
  profundidadDiez
};
