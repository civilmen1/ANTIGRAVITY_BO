const { resolverCaso } = require('../../../frava-muro/src/calc/empujes');

const norma = 'ACI 318-08, según el texto de NSR-10 Título C';
const alcance = {
  flexion: [
    'Viga rectangular con acero de tracción en una capa; no se cuenta acero de compresión.',
    'La longitud de desarrollo es la del caso simplificado para barras inferiores, con estribos al menos mínimos.',
  ],
  cortante: ['Estribos perpendiculares al eje; el cortante se toma en la sección que indique el calculista.'],
  flecha: ['Viga simplemente apoyada con carga uniforme; inercia efectiva de Branson (C.9-8).'],
};

function resolverViga(tipo, datos, verificar) {
  const salida = resolverCaso(datos, verificar);
  const { avisos, notas, resultado: r } = salida;
  notas.push('Norma: ' + norma + '.', ...alcance[tipo]);
  if (!r) return salida;
  if (tipo === 'flexion') {
    if (r.AsReq === null || r.cumpleDuctilidad === false || r.cumpleResistencia === false)
      avisos.push('La sección no alcanza a flexión. Aumente la sección de la viga.');
    if (r.cumpleResistencia === false) avisos.push('El momento resistente φMn es menor que Mu.');
    if (r.cumpleDuctilidad === false) avisos.push('La deformación εt no alcanza 0.004.');
    if (r.cumpleMinimo === false) avisos.push('El acero provisto no alcanza el mínimo aplicable.');
    if (r.cumpleFisuracion === false) avisos.push('La separación supera el máximo por fisuración.');
    if (r.As !== null && r.As < r.AsMin) avisos.push('Se aplicó la dispensa de 4/3 del acero requerido (C.10.5.3).');
  } else if (tipo === 'cortante') {
    if (!r.cumple) avisos.push('Vs supera el máximo permitido por C.11.4.7.9.');
  } else {
    if (!r.cumpleViva) avisos.push('La flecha inmediata por carga viva supera su límite.');
    if (!r.cumpleTotal) avisos.push('La flecha diferida más la de carga viva supera el límite total.');
    if (datos.h < r.hMinimo) avisos.push('La altura h es menor que la mínima sin calcular flechas de la tabla C.9.5(a).');
  }
  return salida;
}

module.exports = { norma, resolverViga };
