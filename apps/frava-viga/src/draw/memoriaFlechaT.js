const { pasosFlecha } = require('./desarrolloViga');
const { num } = require('../../../frava-canal/src/draw/controlDocumento');
const { documentoViga } = require('./documentoViga');
const { flecha } = require('./memoriaFlecha');

const flechaT = documentoViga({
  tipo: 'flechaT',
  pasos: pasosFlecha,
  metodo: [
    'C.8.12 y C.9.5 (pp. 140–146). Se usa el centroide del acero de tracción. La inercia bruta incluye el alma y las alas salientes. La distancia yt llega a la fibra traccionada (C.9-9 y C.9-10).',
    'Branson (C.9-8). Se evalúa la fisuración para cada carga uniforme. El voladizo solo admite sección rectangular. Para la flecha inmediata, 1 kN/m equivale a 1 N/mm.',
    'C.9-11. Sin acero de compresión, el multiplicador diferido coincide con ξ. Se añade el incremento inmediato por carga viva.',
    'Tabla C.9.5(a). Para la altura de referencia se usa K = 16 en apoyo simple y 8 en voladizo. Límites editables según tabla C.9.5(b).',
  ],
  filas: r => [
    ['Canto útil d', num(r.d, 1), 'mm'],
    ['Distancia a la fibra traccionada yt', num(r.yt, 1), 'mm'],
    ...flecha.filas(r),
  ],
  verificaciones: flecha.verificaciones,
});

module.exports = { flechaT, memoriaFlechaTHtml: flechaT.html };
