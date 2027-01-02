function vistasLosa(tipo) {
  const vistas = [['planta', 'Planta'], ['perfil', 'Perfil']];
  if (tipo !== 'directo') vistas.unshift(['3d', '3D']);
  if (['unaDireccion', 'nervada'].includes(tipo)) vistas.push(['transversal', 'Transversal']);
  if (tipo === 'sinVigas') vistas.push(['detalle', 'Detalle']);
  return vistas;
}

// Medidas de representación cuando la memoria no recibe los datos opcionales de la lámina.
function medidasEsquema(tipo, d, medidas) {
  if (tipo === 'directo') return {};
  if (tipo === 'panel') return { extension: medidas?.extension ?? Math.min(1, d.la / 2) };
  return {
    ancho: medidas?.ancho ?? (tipo === 'nervada' ? 4.8 : 5),
    extension: medidas?.extension ?? Math.min(1, d.ln),
  };
}

function notaVista(tipo, id, d, medidas, esquinas) {
  if (tipo === 'sinVigas') return id === 'planta' ? 'Dirección 1 horizontal. Acero superior discontinuo e inferior continuo.' : '';
  if (id === '3d') return '';
  if (tipo === 'directo') return id === 'perfil' ? 'Los apoyos y el espesor son esquemáticos.' : '';
  if (id === 'perfil' && tipo === 'nervada') return 'Corte longitudinal por el eje del nervio. El acero superior se representa de forma esquemática.';
  if (id !== 'planta') return '';
  const { ancho, extension } = medidasEsquema(tipo, d, medidas);
  if (esquinas) return 'Refuerzo en ' + esquinas.cuales.join(', ') + ' de lado ' + esquinas.lado.toFixed(2) +
    ' m. Las barras discontinuas son superiores y las continuas son inferiores. Extensión de borde ' +
    (medidas ? 'indicada' : 'ilustrativa') + ' de ' + extension.toFixed(2) + ' m.';
  if (tipo === 'panel') return 'Extensión superior ' + (medidas ? 'indicada' : 'ilustrativa') + ' de ' + extension.toFixed(2) + ' m. P1 y P2: acero inferior en la luz corta y en la larga. P3 y P4: acero superior en la corta y en la larga.';
  return 'Ancho representado de ' + ancho.toFixed(2) + ' m.' +
    (tipo === 'vigueta' ? ' Cada trazo discontinuo indica un eje de colocación.' : '');
}

module.exports = { vistasLosa, medidasEsquema, notaVista };
