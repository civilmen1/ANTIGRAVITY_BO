// Losa también importa este escritor. Mantenerlo independiente de los motores de cálculo.
// El escritor común ya aplicó el origen y la escala al centro. Conservar su handle.
function circulosDxf(dxf, corte) {
  const radios = corte.trazos.filter(t => t.radio).map(t => t.radio * corte.factor);
  if (!radios.length) return dxf;
  let i = 0;
  return dxf.replace(/^LWPOLYLINE\n(  5\n[^\n]+\n330\n[^\n]+\n100\nAcDbEntity\n  8\nS-CONC-RBAR\n)100\nAcDbPolyline\n 90\n1\n 70\n0\n( 10\n[^\n]+\n 20\n[^\n]+\n)/gm,
    (_, cab, centro) => `CIRCLE\n${cab}100\nAcDbCircle\n${centro} 30\n0\n 40\n${radios[i++]}\n`);
}

module.exports = { circulosDxf };
