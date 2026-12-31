const { numero } = require('../../../frava-agua/src/calc/tablaPuntos');
const { leerCargas } = require('../calc/piso');

const unidades = { puntual: 'kN', lineal: 'kN/m', uniforme: 'kN/m²' };
const claves = ['nombre', 'tipo', 'valor', 'clase', 'ubicacion', 'apoyos', 'lado', 'placa', 'x', 'y'];
const columnas = ['Nombre', 'Tipo', 'Valor', 'Clase', 'Ubicación', 'Apoyos', 'Lado_mm', 'Placa_mm', 'X_mm', 'Y_mm'];
const filasCargas = cargas => [columnas, ...cargas.map(c => claves.map(k => c[k] ?? ''))];

function csvFilas(filas) {
  const celda = v => {
    // Un número negativo no es una fórmula: debe abrirse como número.
    const texto = /^[\s]*[=+@-]/.test(v) && !/^-\d+(\.\d+)?$/.test(v) ? "'" + v : String(v);
    return /[",\r\n]/.test(texto) ? '"' + texto.replace(/"/g, '""') + '"' : texto;
  };
  return filas.map(f => f.map(celda).join(',')).join('\r\n') + '\r\n';
}

const normalizar = v => String(v ?? '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
function importarCargas(filas) {
  const datos = filas.filter(f => f.some(v => String(v ?? '').trim()));
  if (normalizar(datos[0]?.[0]) === 'nombre' && normalizar(datos[0]?.[1]) === 'tipo') {
    const cabecera = datos.shift();
    if (columnas.some((v, i) => normalizar(v) !== normalizar(cabecera[i]))) throw new Error('Usa las columnas en el orden de la plantilla.');
  }
  const cargas = datos.map(f => {
    if (f.slice(claves.length).some(v => String(v).trim())) throw new Error('Sobran columnas. Revisa el separador decimal.');
    const c = {};
    claves.forEach((k, i) => {
      const v = String(f[i] ?? '').trim();
      if (!v) return;
      c[k] = k === 'nombre' ? v : ['tipo', 'clase', 'ubicacion'].includes(k) ? normalizar(v) : numero(v);
    });
    if (c.tipo === 'uniforme') delete c.ubicacion;
    if (c.tipo !== 'puntual') for (const k of claves.slice(5)) delete c[k];
    if ((c.apoyos ?? 1) === 1) delete c.x;
    if (c.apoyos !== 4) delete c.y;
    return c;
  });
  leerCargas(cargas);
  return cargas;
}

const csvCargas = cargas => csvFilas(filasCargas(cargas));
module.exports = { csvFilas, filasCargas, csvCargas, importarCargas, unidades };
