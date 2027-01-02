const { diametroPielInicial } = require('./detalle');
const { resolverCaso } = require('../../../frava-muro/src/calc/empujes');

const norma = 'ACI 318-08, según el texto de NSR-10 Título C';
const alcanceAla = 'En secciones con ala sólo se considera momento positivo (ala comprimida). No se cuenta acero de compresión.';
const alcance = {
  torsion: ['Sección rectangular maciza de peso normal, sin presfuerzo ni carga axial. El ala solo interviene en Acp y pcp.',
    'Use las acciones simultáneas a d del apoyo para secciones más próximas, salvo torque concentrado en ese tramo. En ese caso diseñe en la cara (C.11.5.2.4).'],
  sismica: ['El estudio sísmico del proyecto define la capacidad de disipación. No se aplica la dispensa de C.10.5.3.',
    'El acero de la losa puede aumentar Mpr y no se cuenta. Se supone Pu = 0.',
    'Sin empalmes en el nudo (C.21.3.4.5) ni en DES a menos de 2h de su cara (C.21.5.2.3).',
    'No se revisan el cortante del nudo ni columna fuerte–viga débil.'],
  flexionT: [alcanceAla, 'El ancho efectivo del ala es el de C.8.12; la resistencia se obtiene de las hipótesis de C.10.2.'],
  flechaT: [alcanceAla, 'Carga uniforme e inercia efectiva de Branson (C.9-8).'],
  alternativas: [alcanceAla,
    'Cada fila es la menor altura, en pasos del paso indicado, con la que cumplen flexión, cortante máximo y flecha; no es un diseño completo: faltan estribos, anclajes y detalles.',
    "f'c se toma igual al número de la designación del hormigón; el calculista confirma esa equivalencia.",
    "Los hormigones con f'c menor que 17 MPa no son admisibles como hormigón estructural (C.1.1.1).",
    'El peso propio incluye sólo el alma. Incluya la losa en la carga muerta.',
    'Se comprueba el cortante máximo en el apoyo sin dimensionar los estribos.'],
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
  if (datos.recubrimiento < 40) avisos.push('Recubrimiento menor de 40 mm (C.7.7.1, p. 109).');
  if (tipo === 'alternativas' || tipo === 'sismica' || tipo === 'torsion') return salida;
  if (tipo === 'flexion' || tipo === 'flexionT') {
    notas.push(`Apoyos laterales cada 50·b como máximo, equivalente a ${(50 * (r.bf ?? datos.b) / 1000).toFixed(2)} m (C.10.4.1, p. 155).`,
      'Prolongue 150 mm dentro del apoyo al menos 1/3 de las barras inferiores en vigas simples o 1/4 en continuas (C.12.11.1, p. 245).',
      'La separación mínima también rige entre empalmes (C.7.6.4, p. 107).');
    if (r.detalle?.piel) notas.push(`C.10.6.7 (p. 157) no fija el diámetro de piel. Se adopta Ø${datos.diametroPiel ?? diametroPielInicial} mm sin contar su aporte a la resistencia.`);
    if (tipo === 'flexionT' && !r.barras) {
      avisos.push('No se encontró un armado suficiente en dos capas.');
      return salida;
    }
    if (r.cumpleCabida === false) avisos.push(`Las barras no caben. Máximo ${r.nMaxCapa} por capa (C.7.6.1). ` +
      (tipo === 'flexion' ? 'Aumente b, use barras mayores o dos capas en «Sección T», forma rectangular.' : 'Aumente el ancho del alma o revise el armado.'));
    if (r.AsReq === null || r.cumpleDuctilidad === false || r.cumpleResistencia === false)
      avisos.push('La sección no alcanza a flexión. Aumente la sección de la viga.');
    if (r.cumpleResistencia === false) avisos.push('El momento resistente φMn es menor que Mu.');
    if (r.cumpleDuctilidad === false) avisos.push('La deformación εt no alcanza 0.004.');
    if (r.cumpleMinimo === false) avisos.push('El acero provisto no alcanza el mínimo aplicable.');
    if (r.cumpleFisuracion === false) avisos.push('La separación supera el máximo por fisuración.');
    const dispensa = tipo === 'flexion' ? r.As !== null && r.As < r.AsMin : r.cumpleMinimo && r.AsProvisto < r.AsMin;
    if (dispensa) avisos.push('Se aplicó la dispensa de 4/3 del acero requerido (C.10.5.3).');
  } else if (tipo === 'cortante') {
    if (!r.cumple) avisos.push('Vs supera el máximo permitido por C.11.4.7.9.');
  } else {
    if ((datos.barras[0] ?? datos.barras) > r.nMaxCapa)
      avisos.push(`Las barras no caben. Máximo ${r.nMaxCapa} por capa (C.7.6.1).`);
    if (!r.cumpleViva) avisos.push('La flecha inmediata por carga viva supera su límite.');
    if (!r.cumpleTotal) avisos.push('La flecha diferida más la de carga viva supera el límite total.');
    if (datos.h < r.hMinimo) avisos.push('La altura h es menor que la mínima sin calcular flechas de la tabla C.9.5(a).');
  }
  return salida;
}

module.exports = { norma, resolverViga };
