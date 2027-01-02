const { serieSvg } = require('../../../frava-canal/src/costos/serieSvg');
const mecanismos = [['fatiga', 'Fatiga'], ['erosion', 'Erosión']];
function curvaEspesor(r, pca) {
  const datos = r.curva.map(p => ({ ...p, x: p.h }));
  if (r.h != null && !datos.some(p => p.x === r.h)) {
    datos.push({ ...r, x: r.h, relacion: r.relacionMaxima });
    datos.sort((a, b) => a.x - b.x);
  }
  return serieSvg({ datos, ejeX: 'Espesor (mm)', ejeY: pca ? 'Consumo (%)' : 'Uso (–)',
    series: pca ? mecanismos : [['relacion', 'Uso máximo']], limite: pca ? 100 : 1,
    techo: pca ? 200 : undefined, diseno: r.h, dec: pca ? 2 : 4 });
}

module.exports = { serieSvg, mecanismos, curvaEspesor };
