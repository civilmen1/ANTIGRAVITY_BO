const { cbh, factorEnsayos } = require('./tablas');

const nombres = { aci: 'ACI 318-08', apnb: 'APNB 1225001', cbh: 'CBH-87' };
const reglas = Object.keys(nombres);

// Las llamadas se limitan al dominio tabulado, sin extrapolar.
function interpolar(pares, x) {
  const i = pares.findIndex(([limite]) => x <= limite);
  if (i === 0) return pares[0][1];
  const [a, b] = pares[i - 1], [c, d] = pares[i];
  return b + (d - b) * (x - a) / (c - a);
}

function resistenciaMedia({ fc, desviacion, ensayos = 30, ejecucion = 'buenas' }) {
  const [a, b] = cbh[ejecucion];
  const media = { cbh: a * fc + b };
  if (desviacion != null && ensayos >= 15) {
    const s = desviacion * interpolar(factorEnsayos, Math.min(30, ensayos));
    const f = Math.max(fc + 1.34 * s, (fc <= 35 ? fc - 3.5 : 0.9 * fc) + 2.33 * s);
    return { ...media, aci: f, apnb: f };
  }
  return { ...media, aci: fc < 21 ? fc + 7 : fc <= 35 ? fc + 8.3 : 1.1 * fc + 5,
    apnb: fc <= 35 ? fc + 8.5 : null };
}

module.exports = { nombres, reglas, interpolar, resistenciaMedia };
