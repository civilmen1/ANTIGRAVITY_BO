// Web: descarga el archivo con un enlace <a download> y libera la URL blob: después.
const { nombreDe } = require('./almacen.web');

async function compartir(uri, { nombre } = {}) {
  const a = document.createElement('a');
  a.href = uri;
  a.download = nombre || nombreDe(uri) || 'archivo';
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  if (String(uri).startsWith('blob:')) setTimeout(() => URL.revokeObjectURL(uri), 60000);
}

module.exports = { compartir };
