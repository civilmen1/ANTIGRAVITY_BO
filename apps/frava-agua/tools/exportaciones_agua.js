const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { calcularSanitario } = require('../src/calc/sanitario');
const { calcularPluvial } = require('../src/calc/pluvial');
const { calcularRed } = require('../src/calc/red');
const { calcularAduccion } = require('../src/calc/aduccion');
const { leerTablaPuntos } = require('../src/calc/tablaPuntos');
const { exportarAgua, aduccionEpanet } = require('../src/draw/exportaciones');
const { casosAduccionTabla, casosColectorTabla, casoPluvialTabla, casoRedTabla, ESTE, NORTE } = require('./casos_agua');

function calcularCasos() {
  const sanitario = calcularSanitario(casosColectorTabla.colector_largo);
  const pluvial = calcularPluvial(casoPluvialTabla);
  const red = calcularRed(casoRedTabla);
  const aduccion = calcularAduccion(casosAduccionTabla.largo);
  const tablaAduccion = leerTablaPuntos(casosAduccionTabla.largo.perfil.map(([x, z], i, perfil) =>
    [String(i + 1), NORTE, ESTE + x, z,
      i === 0 ? 'Captación' : i === perfil.length - 1 ? 'Tanque' : '', i ? String(i) : '']));
  const tabla = (nodos) => ({ puntos: nodos.map((n) => ({
    id: n.id, x: n.x, y: n.y, z: n.terreno ?? n.cota, descripcion: n.reservorio ? 'Reservorio' : '',
  })) });
  return {
    sanitario: { r: sanitario, tabla: tabla(sanitario.camaras) },
    pluvial: { r: pluvial, tabla: tabla(pluvial.camaras) },
    red: { r: red, tabla: tabla(red.nudos) },
    aduccion: { r: aduccion, tabla: tablaAduccion },
  };
}

function generar() {
  const casos = calcularCasos();
  const carpeta = join(__dirname, 'salida', 'exportaciones');
  mkdirSync(carpeta, { recursive: true });
  const resumen = {};
  for (const [tipo, { r, tabla }] of Object.entries(casos)) {
    const gravedad = tipo === 'sanitario' || tipo === 'pluvial';
    if (!r.ok) throw new Error(r.errores.join('\n'));
    const salidas = gravedad
      ? [['sewercad', 'sewercad.xlsx'], ['landxml', 'civil3d.xml']]
      : [['watercad', 'watercad.xlsx'], ['dxf', 'tuberias3d.dxf']];
    salidas.push(['pnezd', 'puntos.csv']);
    for (const [formato, nombre] of salidas) {
      writeFileSync(join(carpeta, `${tipo}-${nombre}`), exportarAgua(tipo, formato, r, tabla));
    }
    if (tipo !== 'pluvial') {
      writeFileSync(join(carpeta, `${tipo}.inp`), exportarAgua(tipo, tipo === 'sanitario' ? 'swmm' : 'epanet', r, tabla));
    }
    const datos = { tramos: r.tramos.length, puntos: tabla.puntos.length };
    if (gravedad) datos.camaras = r.camaras.length;
    if (tipo === 'sanitario') datos.Qsalida = r.Qsalida;
    if (tipo === 'pluvial') {
      datos.area_ha = casoPluvialTabla.tramos.reduce((s, t) => s + t.area_ha, 0);
      const aguasArriba = new Set(r.tramos.map((t) => t.a));
      datos.Qsalida = r.tramos.reduce((q, t) => aguasArriba.has(t.b) ? q : q + t.Q, 0);
    }
    if (tipo === 'red') datos.demanda = r.Qdemanda;
    if (tipo === 'aduccion') {
      if (!r.camaras.length) throw new Error('El caso de aducción debe tener cámaras rompe presión.');
      const estaciones = new Set([...r.entrada.perfil.map(([x]) => x), ...r.tramos.map((t) => t.desde)]);
      datos.tramos = estaciones.size - 1;
      datos.demanda = r.entrada.Q;
      datos.presiones = aduccionEpanet(r, tabla).presiones;
    }
    resumen[tipo] = datos;
  }
  writeFileSync(join(carpeta, 'resumen.json'), JSON.stringify(resumen, null, 2) + '\n');
}

if (require.main === module) generar();
module.exports = { calcularCasos };
