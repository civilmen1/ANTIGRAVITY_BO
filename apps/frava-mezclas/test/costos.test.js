const test = require('node:test');
const assert = require('node:assert/strict');
const { ejemplo, calcularObra } = require('../src/ui/datos');
const { entradaAsfalto, ejemploAsfalto } = require('../src/ui/datosAsfalto');
const { calcularAsfalto } = require('../src/calc/asfalto');
const { nombres } = require('../src/calc/resistenciaMedia');
const { alternativaHormigon, alternativaAsfalto, vacio, fhwa, calcular, llevarDiseno,
  avisos, importarCostos, baseCostos } = require('../src/ui/datosCostos');
const { csvCostos, filasCostos } = require('../../frava-canal/src/costos/tablaCostos');
const { leerXlsx, escribirXlsx } = require('../../frava-agua/src/calc/xlsx');

function hormigon(cambios = {}) {
  const [caso] = calcularObra('diseno', { ...ejemplo, ...cambios }).casos;
  return alternativaHormigon(caso.entrada, caso.resultado);
}

const marshall = entradaAsfalto(ejemploAsfalto);
function asfalto(cambios = {}) {
  const datos = { ...marshall, ...cambios };
  return alternativaAsfalto(datos, calcularAsfalto(datos).resultado);
}

test('Abre sin comparación y el ejemplo de la FHWA se descarta al transferir', () => {
  assert.deepEqual(vacio, { precios: {}, alternativas: [{ nombre: 'Alternativa 1' }, { nombre: 'Alternativa 2' }] });
  assert.equal(calcular(vacio).resultado, null);
  assert.equal(calcular(fhwa).ok, true);
  const a = hormigon();
  assert.deepEqual(llevarDiseno(fhwa, a.origen, a), llevarDiseno(vacio, a.origen, a));
});

test('Cada regla usa su dosificación por m³ y aplica el desperdicio solo una vez', () => {
  for (const [regla, nombre] of Object.entries(nombres)) {
    const d = { ...ejemplo, regla, volumen: 12, desperdicio: 5 };
    const r = calcularObra('diseno', d).casos[0].resultado;
    const q = r.dosificaciones[regla], a = alternativaHormigon(d, r);
    assert.ok(a.nombre.includes(nombre));
    assert.deepEqual(a.partidas.map(p => p.cantidad),
      [q.cemento / 50, q.arenaSeca / 1500, q.gravaSeca / 1480, q.aguaCorregida / 1000].map(x => x * 1.05));
    assert.ok(a.partidas.every(p => p.precio == null));
  }
  assert.equal(hormigon({ fc: 40, regla: 'apnb' }), null);
  assert.equal(alternativaAsfalto(marshall, { dosificacion: [] }), null);
});

test('Cambiar la resistencia conserva precios y actualiza cantidades. Cambiar de unidad borra solo su precio', () => {
  const a = hormigon(), b = hormigon({ fc: 28 });
  const d = llevarDiseno(vacio, a.origen, a);
  d.alternativas[0].partidas.forEach((p, i) => { p.precio = String(i); });
  const nuevo = llevarDiseno(d, b.origen, b);
  assert.deepEqual(nuevo.alternativas[0].partidas.map(p => p.precio), ['0', '1', '2', '3']);
  assert.notEqual(nuevo.alternativas[0].partidas[0].cantidad, a.partidas[0].cantidad);
  const arena = { ...ejemplo.arena, pesoSuelto: undefined };
  const grava = { ...ejemplo.grava, pesoSuelto: undefined };
  const c = hormigon({ arena });
  const filas = llevarDiseno(nuevo, c.origen, c).alternativas[0].partidas;
  assert.deepEqual(filas.map(p => p.precio), ['0', undefined, '2', '3']);
  assert.deepEqual(filas.map(p => p.unidad), ['bolsa', 'kg', 'm³', 'm³']);
  const q = calcularObra('diseno', ejemplo).casos[0].resultado.dosificaciones.aci;
  assert.deepEqual(hormigon({ arena, grava }).partidas.slice(1, 3).map(p => p.cantidad), [q.arenaHumeda, q.gravaHumeda]);
});

test('Marshall conserva los nombres y convierte cada masa a toneladas con desperdicio', () => {
  const aridos = ['Grava', 'Arena'].map((nombre, i) => ({ ...marshall.aridos[0], nombre, proporcion: i ? 40 : 60 }));
  const a = asfalto({ aridos, desperdicio: 3 });
  assert.deepEqual(a.partidas.map(p => p.concepto), ['Asfalto', 'Grava', 'Arena']);
  assert.ok(a.partidas.every(p => p.unidad === 't'));
  assert.equal(a.origen, asfalto({ aridos, transito: 'liviano' }).origen);
  const total = calcularAsfalto(marshall).resultado.diseno.densidad * 1.03 / 1000;
  assert.ok(Math.abs(a.partidas.reduce((s, p) => s + p.cantidad, 0) - total) < 1e-12);
});

test('Los avisos distinguen aditivos, condiciones, criterios y familias de mezclas', () => {
  const a = hormigon({ reduccionAgua: 10 });
  const texto = avisos({ alternativas: [a, hormigon({ fc: 28, exposicion: { S: 'S2' } }),
    asfalto(), asfalto({ criterio: 'invias', transito: 'liviano' })] }).join(' ');
  for (const t of ['solo de materiales', 'aditivo reductor', '«' + a.nombre + '»', 'criterios distintos',
    'estructuras completas', 'Si una mezcla dura menos', 'Resistencia', 'Exposición S', 'Tránsito', 'misma exigencia'])
    assert.ok(texto.includes(t), t);
  assert.deepEqual(avisos(fhwa), []);
});

test('Se descarta la mezcla que falla aunque cueste cero. CSV y Excel identifican la base de comparación', () => {
  const alternativas = [hormigon({ exposicion: { S: 'S2' } }), hormigon({ tmn: 37.5 })].map((a, precio) =>
    ({ ...a, partidas: a.partidas.map(p => ({ ...p, precio })) }));
  const { entrada, resultado } = calcular({ ...fhwa, alternativas });
  assert.equal(resultado.elegida, 1);
  assert.match(csvCostos(entrada, resultado, baseCostos), /por m³ de mezcla/);
  const filas = filasCostos(alternativas.map((a, i) => ({ ...a, inversion: resultado.alternativas[i].inversion })), baseCostos);
  assert.equal(filas[1][2], 'Inversión por m³ de mezcla');
  const libro = escribirXlsx([{ nombre: 'COSTOS', filas }]);
  const leidas = importarCostos(leerXlsx(libro, 'COSTOS').filas, entrada.periodo, alternativas);
  assert.equal(leidas.length, 2);
  leidas.forEach((a, i) => assert.ok(Math.abs(a.inversion - resultado.alternativas[i].inversion) < 1e-9));
});
