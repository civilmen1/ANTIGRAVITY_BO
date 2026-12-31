const { capasPlano } = require('../draw/planosPavimento');

const vacio = { periodo: 35, precios: {}, alternativas: [{ nombre: 'Flexible' }, { nombre: 'Rígido' }] };
const obra = (anio, costo, usuario, vida) => ({ concepto: 'Rehabilitación', anio, costo, usuario, vida });
const fhwa = {
  periodo: 35, tasa: 4, tasaMin: 2, tasaMax: 6, fuenteTasa: 'FHWA-SA-98-079 p. 7',
  precios: { moneda: 'miles de USD', fecha: '1998-09', fuente: 'FHWA-SA-98-079 tablas 2.18 a 2.20' },
  alternativas: [
    { nombre: 'Alternativa 1', cumple: true, inversion: 975, usuarioInicial: 200,
      intervenciones: [obra(10, 200, 269, 10), obra(20, 200, 361, 10), obra(30, 200, 485, 10)] },
    { nombre: 'Alternativa 2', cumple: true, inversion: 1100, usuarioInicial: 300,
      intervenciones: [obra(15, 325, 269, 15), obra(30, 325, 361, 15)] },
  ],
};
const origenes = { flexible: 'Flexible', rigido: 'Rígido', pca: 'Rígido PCA' };

function llevarDiseno(d, tipo, entrada, resultado) {
  // Los precios del ejemplo publicado no se mezclan con los de un proyecto.
  if (d === fhwa) d = vacio;
  const alternativas = [...d.alternativas];
  let nombre = origenes[tipo];
  let i = alternativas.findIndex(a => a.origen === tipo);
  if (i < 0) i = alternativas.findIndex(a => a.nombre === nombre && !a.origen && !a.partidas && (a.inversion == null || a.inversion === ''));
  if (i < 0) {
    i = alternativas.length;
    let sufijo = 2;
    while (alternativas.some(a => a.nombre === nombre)) nombre = origenes[tipo] + ' ' + sufijo++;
  }
  if (i >= 6) return null;
  const { inversion, partidas = [], ...previo } = alternativas[i] ?? {};
  const capas = capasPlano({ tipo, entrada, resultado }).capas.map(c => ({
    ...partidas.find(p => p.capa === c.capa), capa: c.capa, concepto: c.nombre, espesor: c.cm,
  }));
  alternativas[i] = { nombre, ...previo, origen: tipo, cumple: resultado.cumple,
    partidas: [...capas, ...partidas.filter(p => !p.capa)] };
  return { ...d, alternativas };
}
module.exports = { vacio, fhwa, llevarDiseno, origenes };
