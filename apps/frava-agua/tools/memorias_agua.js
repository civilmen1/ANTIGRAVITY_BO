const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { casosColectorTabla, casoPluvialTabla, casoRedTabla, casosAduccionTabla, casos, NORTE, ESTE } = require('./casos_agua');
const { BASE } = require('../src/calc/tablaPuntos');
const { calcularSanitario } = require('../src/calc/sanitario');
const { calcularPluvial } = require('../src/calc/pluvial');
const { calcularRed } = require('../src/calc/red');
const { calcularAduccion } = require('../src/calc/aduccion');
const { entradaMemoria } = require('../src/draw/documentoAgua');
const { memoriaSanitarioHtml } = require('../src/draw/memoriaSanitario');
const { memoriaPluvialHtml, CITAS: PLUVIAL } = require('../src/draw/memoriaPluvial');
const { memoriaRedHtml } = require('../src/draw/memoriaRed');
const { memoriaAduccionHtml } = require('../src/draw/memoriaAduccion');

function filasPuntos(puntos, tramos, extras) {
  return puntos.map((p) => {
    const anteriores = tramos.filter((t) => t.b === p.id).map((t) => t.a);
    const fila = [p.id, p.y, p.x, p.terreno ?? p.cota, p.reservorio ? 'Reservorio' : '', ...anteriores];
    return [...fila, ...Array(BASE.length - fila.length).fill(''), ...extras(p, tramos.find((t) => t.a === p.id))];
  });
}

function generarMemorias() {
  const meta = { fecha: '08/12/2026' };
  const salidas = {};
  const agregar = (nombre, tipo, filas, datos, campos, r, memoria, resumen = {}) => {
    if (!r.ok) throw new Error(`${nombre}: ${r.errores.join('\n')}`);
    const entrada = entradaMemoria(tipo, filas, datos, campos);
    salidas[nombre] = { entrada, html: memoria(r, meta, entrada), resumen: { puntos: filas.map(([id]) => id), ...resumen } };
  };

  const colector = casosColectorTabla.colector_largo;
  for (const modo of ['longitud', 'area']) {
    const tramos = colector.tramos.map((t) => ({ ...t, area_ha: modo === 'area' ? 0.001 * t.L : undefined }));
    const datos = { ...colector, tramos };
    const r = calcularSanitario(datos);
    const origenes = new Set(tramos.map((t) => t.a));
    const tramoSalida = r.tramos.find((t) => !origenes.has(t.b))?.id;
    const filas = filasPuntos(datos.camaras, tramos, (p, t) => [p.descarga, t?.via, undefined, t?.area_ha]);
    agregar(`sanitario-${modo}`, 'sanitario', filas, datos, {
      P: ['Población de diseño', 'hab'], Dot: ['Dotación futura', 'L/hab·d'],
      C: ['Retorno C', '%', 80, r.citas.caudales], CE: ['Conexiones erradas', '%', 10, r.citas.caudales],
      metodo: ['Método de punta', '', 'harmon', r.citas.caudales],
    }, r, memoriaSanitarioHtml, { QDT: r.caudales?.QDT, tramoSalida, sumaA: r.sumaA });
  }

  const pluvial = calcularPluvial(casoPluvialTabla);
  const filasPluvial = filasPuntos(casoPluvialTabla.camaras, casoPluvialTabla.tramos, (_, t) => [t?.area_ha, t?.C]);
  agregar('pluvial', 'pluvial', filasPluvial, casoPluvialTabla, {
    estacion: ['Estación IDF', '', pluvial.entrada.estacion, PLUVIAL.idf],
    f: ['Período de retorno', 'años', pluvial.entrada.f, PLUVIAL.retorno],
    n: ['Rugosidad de Manning', '', pluvial.entrada.n, PLUVIAL.hidraulica],
  }, pluvial, memoriaPluvialHtml);

  const red = calcularRed(casoRedTabla);
  const filasRed = filasPuntos(casoRedTabla.nudos, casoRedTabla.tramos, (p) => [p.demanda]);
  agregar('red', 'red', filasRed, casoRedTabla, {
    Pf: ['Población de diseño', 'hab'], material: ['Material general', '', 'pvc', red.citas.diametro],
  }, red, memoriaRedHtml, { presionMin: red.presionMin });

  const aduccion = calcularAduccion(casosAduccionTabla.corto);
  const perfil = casos.corto.perfil;
  const filasAduccion = perfil.map(([distancia, z], i) => [
    String(i + 1), NORTE, ESTE + distancia, z, i === 0 ? 'Captación' : i === perfil.length - 1 ? 'Tanque' : '', i ? String(i) : '',
  ]);
  agregar('aduccion', 'aduccion', filasAduccion, { Q: casos.corto.Q, Dmm: casos.corto.D * 1000 }, {
    Q: ['Caudal Q', 'L/s'], Dmm: ['Diámetro interior del primer tramo', 'mm'],
    metodo: ['Método de pérdidas', '', aduccion.entrada.metodo, aduccion.citas.hw],
  }, aduccion, memoriaAduccionHtml);
  const { casoBombeo } = require('./casos_agua');
  const { entradaBombeo, memoriaBombeoHtml } = require('../src/draw/memoriaBombeo');
  salidas.bombeo = { entrada: entradaBombeo(casoBombeo), html: memoriaBombeoHtml(casoBombeo, meta),
    resumen: { Qb: casoBombeo.Qb, Hb: casoBombeo.Hb } };
  return salidas;
}

if (require.main === module) {
  const salidas = Object.entries(generarMemorias());
  const carpeta = join(__dirname, 'salida', 'memorias');
  mkdirSync(carpeta, { recursive: true });
  for (const [nombre, { html }] of salidas) writeFileSync(join(carpeta, `${nombre}.html`), html);
  const resumen = Object.fromEntries(salidas.map(([nombre, salida]) => [nombre, salida.resumen]));
  writeFileSync(join(carpeta, 'resumen.json'), JSON.stringify(resumen, null, 2) + '\n');
}

module.exports = { generarMemorias };
