const { num } = require('../../../frava-canal/src/draw/controlDocumento');
const { documentoViga } = require('./documentoViga');
const { flecha } = require('./memoriaFlecha');

const flechaT = documentoViga({
  tipo: 'flechaT',
  metodo: [
    'C.8.12 y C.9.5 (pp. 140–146). d es el canto al centroide del acero de tracción. Ig = Σ(Ii + Ai·Δyi²) para el alma y las alas salientes. yt se mide desde el centroide bruto hasta la fibra traccionada.',
    'Ec = 4700√f’c, n = 200000/Ec. Mcr = 0.62√f’c·Ig/yt (C.9-9 y C.9-10). Para el eje neutro agrietado x, u = máx(0, x − hf). Icr = (bf·x³ − (bf − bw)·u³)/3 + n·As·(d − x)².',
    'Branson (C.9-8). k = mín(1, (Mcr/Ma)³), Ie = mín(Ig, k·Ig + (1 − k)·Icr). Para apoyo simple Ma = w·L²/8 y δ = 5w·L⁴/(384·Ec·Ie). En voladizo Ma = w·L²/2 y δ = w·L⁴/(8·Ec·Ie).',
    'C.9-11. δviva = δ(wD + wL) − δ(wD), λΔ = ξ, δdiferida = ξ·δ(wD + fracción sostenida·wL), δtotal = δviva + δdiferida.',
    'Tabla C.9.5(a). hmín = L·(0.4 + fy/700)/K, con K = 16 en apoyo simple y 8 en voladizo. Límites editables según tabla C.9.5(b).',
  ],
  filas: r => [
    ['Canto útil d', num(r.d, 1), 'mm'],
    ['Distancia a la fibra traccionada yt', num(r.yt, 1), 'mm'],
    ...flecha.filas(r),
  ],
  verificaciones: flecha.verificaciones,
});

module.exports = { flechaT, memoriaFlechaTHtml: flechaT.html };
