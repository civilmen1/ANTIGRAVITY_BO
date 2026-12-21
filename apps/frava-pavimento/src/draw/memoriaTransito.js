const { num } = require('../../../frava-canal/src/draw/controlDocumento');
const { documentoPavimento } = require('./documentoPavimento');

function filasTransito(r) {
  return [
    ['Factor de crecimiento G', num(r.G)], ['Ejes equivalentes W18', num(r.W18, 0), 'ejes'],
    ...r.filas.map(v => ['Factor camión: ' + v.nombre, num(v.factorVehiculo)]),
  ];
}

function memoriaTransitoHtml(e, r, meta) {
  return documentoPavimento('transito', e, r, meta, [
    'Lx = carga (t)/0.45359237 en kips. L2 = 1, 2 o 3 para sencillo, tándem o trídem. β18 = β(18,1).',
    e.pavimento === 'flexible'
      ? 'DAP-03 p. 46. Gt = log[(4.2−pt)/2.7]. β(L,n) = 0.40 + 0.081·(L+n)^3.23/[(SN+1)^5.19·n^3.23]. log(1/LEF) = 4.79·log[19/(Lx+L2)] + 4.33·log L2 + Gt/β(Lx,L2) − Gt/β18.'
      : 'DAP-04 p. 12. D en pulgadas. Gt = log[(4.5−pt)/3]. β(L,n) = 1 + 3.63·(L+n)^5.20/[(D+1)^8.46·n^3.52]. log(1/LEF) = 4.62·log[19/(Lx+L2)] + 3.28·log L2 + Gt/β(Lx,L2) − Gt/β18.',
    'G = [(1+g)^años − 1]/g. Si g = 0, G = años. Factor camión = Σ LEF. W18 = 365·G·DS·DL·Σ(TMDA·factor camión). Distribución por sentido y carril según TESA-9 p. 9-7.',
  ], filasTransito(r), 'DS y DL en (0, 1]. Revise los supuestos de carga y la estructura usada para los LEF antes de diseñar.');
}

module.exports = { filasTransito, memoriaTransitoHtml };
