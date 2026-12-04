function nombreDxf(prefijo, lamina, fecha) {
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${prefijo}_${lamina}_${fecha.getFullYear()}-${mes}-${dia}.dxf`;
}

module.exports = { nombreDxf };
