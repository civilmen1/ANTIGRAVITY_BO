const test = require('node:test');
const assert = require('node:assert/strict');
const { MENU, abrir } = require('../src/ui/menu');
const { INICIAL, entradaMotor } = require('../src/ui/formulario');
const { calcularCanal, REVESTIMIENTOS } = require('../src/calc/canal');
const { calcular, vacio, fhwa, llevarDiseno, disenoCostos } = require('../src/ui/datosCostos');

const canal = cambios => disenoCostos({ ...INICIAL, ...cambios }).resultado;
const llevar = (d, a) => llevarDiseno(d, a.origen, a);

test('Comparación cierra Conducción y abre vacía, separada del ejemplo FHWA', () => {
  assert.equal(MENU.filter(o => o.grupo === 'Conducción').at(-1).id, 'costos');
  assert.equal(abrir('canal', 'costos'), 'costos');
  assert.deepEqual(vacio, { precios: {}, alternativas: [{ nombre: 'Alternativa 1' }, { nombre: 'Alternativa 2' }] });
  assert.equal(calcular(vacio).resultado, null);
  assert.equal(calcular(fhwa).ok, true);
  assert.deepEqual(llevar(fhwa, canal()), llevar(vacio, canal()));
  assert.equal(canal({ Q: '0' }), null);
});

test('Cada combinación compatible conserva las cantidades por metro y el veredicto del motor', () => {
  for (const [revestimiento, material] of Object.entries(REVESTIMIENTOS)) {
    for (const seccion of material.secciones) {
      const d = { ...INICIAL, seccion, revestimiento, longitud: '275' };
      const r = calcularCanal(entradaMotor(d));
      const a = canal(d);
      assert.equal(a.cumple, r.cumple);
      assert.equal(a.partidas.length, material.revestido ? 2 : 1);
      assert.equal(a.partidas.at(-1).cantidad, r.excavacionPorM);
      assert.ok(a.partidas.every(p => p.precio == null));
      if (material.revestido) {
        assert.equal(a.partidas[0].cantidad, r.cantidadRevestimientoPorM);
        assert.equal(a.partidas[0].unidad, material.unidad);
      }
    }
  }
  assert.equal(canal().nombre, 'Concreto 7.5 cm · trapezoidal · z 1');
  assert.equal(canal({ revestimiento: 'tierra', S: '0.4', z: '0.5' }).cumple, false);
  assert.equal(canal({ revestimiento: 'geomembrana', seccion: 'triangular', z: '1,5' }).nombre,
    'Geomembrana HDPE · triangular · z 1.5');
});

test('Cambiar caudal, pendiente o longitud actualiza cantidades y conserva precios, incluido cero', () => {
  const d = llevar(vacio, canal());
  const [a] = d.alternativas;
  a.partidas[0].precio = '0';
  a.partidas[1].precio = '25';
  const b = canal({ Q: '1,25', S: '0.12', unidadPendiente: '%', longitud: '200' });
  const nuevo = llevar(d, b);
  assert.equal(nuevo.alternativas[1], vacio.alternativas[1]);
  assert.deepEqual(nuevo.alternativas[0].partidas.map(p => p.precio), ['0', '25']);
  assert.notEqual(nuevo.alternativas[0].partidas[0].cantidad, a.partidas[0].cantidad);
  assert.deepEqual(b.condiciones, { caudal: 1.25, pendiente: 1.2 });
  assert.equal(canal({ S: '0.05' }).origen, a.origen);
});

test('Las decisiones visibles distinguen diseños con nombres iguales', () => {
  for (const [base, cambio] of [
    [{}, { criterioBL: 'practico' }], [{}, { espesor: '10' }], [{}, { z: '2' }],
    [{ modo: 'fijo' }, { b: '0.75' }], [{ modo: 'fijo', seccion: 'circular' }, { D: '2' }],
    [{ modo: 'fijo', seccion: 'parabolica' }, { p: '0.75' }],
    [{ modo: 'fijo', seccion: 'parabolica', definirParabola: 'espejo' }, { H: '1' }],
    [{ revestimiento: 'mamposteria' }, { varianteN: 'horton' }],
    [{ revestimiento: 'tierra' }, { sinuoso: true }], [{ revestimiento: 'tierra' }, { suelo: 'arcilla_firme' }],
  ]) {
    const a = canal(base), b = canal({ ...base, ...cambio });
    assert.notEqual(a.origen, b.origen);
    const dos = llevar(llevar(vacio, a), b);
    assert.notEqual(dos.alternativas[0].nombre, dos.alternativas[1].nombre);
    assert.doesNotMatch(calcular(dos).avisos.join(' '), /infiltración/);
  }
});

test('Avisos de alcance, geomembrana, pérdidas y condiciones distintas incluso sin precios', () => {
  const uno = llevar(vacio, canal());
  assert.match(calcular(uno).avisos.join(' '), /por metro de canal/);
  assert.doesNotMatch(calcular(uno).avisos.join(' '), /anclaje|infiltración|condiciones/);
  const dos = llevar(uno, canal({ revestimiento: 'geomembrana', Q: '0.9', S: '2' }));
  const avisos = calcular(dos).avisos.join(' ');
  for (const texto of ['anclaje', 'cubierta de suelo', 'infiltración', 'Caudal', 'Pendiente', '‰', 'm³/s'])
    assert.ok(avisos.includes(texto));
});

test('Las planillas identifican la base por metro y excluyen un diseño barato con talud insuficiente', () => {
  const { baseCostos, importarCostos } = require('../src/ui/datosCostos');
  const { csvCostos, filasCostos } = require('../src/costos/tablaCostos');
  const { escribirXlsx, leerXlsx } = require('../../frava-agua/src/calc/xlsx');
  const tierra = { revestimiento: 'tierra', S: '0.4' };
  const alternativas = [canal(tierra), canal({ ...tierra, z: '0.5' })];
  alternativas.forEach((a, i) => { a.partidas[0].precio = i ? '0' : '20'; });
  const { entrada, resultado } = calcular({ ...fhwa, alternativas });
  assert.equal(resultado.elegida, 0);
  assert.equal(resultado.alternativas[1].inversion, 0);
  assert.match(csvCostos(entrada, resultado, baseCostos), /por metro de canal/);
  const filas = filasCostos(alternativas.map((a, i) => ({ ...a, inversion: resultado.alternativas[i].inversion })), baseCostos);
  const libro = leerXlsx(escribirXlsx([{ nombre: 'COSTOS', filas }]), 'COSTOS');
  assert.match(libro.filas[1][2], /por metro de canal/);
  assert.equal(importarCostos(libro.filas, entrada.periodo, alternativas)[1].inversion, 0);
});

test('La leyenda distingue las alternativas aunque sus nombres empiecen igual', () => {
  const { nombresLeyenda } = require('../src/costos/graficasCostos');
  const leyenda = nombres => nombresLeyenda(nombres.map(nombre => ({ nombre })));
  assert.deepEqual(leyenda(['Hormigón · ACI 318-08 · TMN 19 mm', 'Hormigón · ACI 318-08 · TMN 37.5 mm']), ['TMN 19 mm', 'TMN 37.5 mm']);
  assert.deepEqual(leyenda(['Muro de gravedad en H-21', 'Muro de gravedad en H-25']), ['1 · Muro de gravedad', '2 · Muro de gravedad']);
  assert.deepEqual(leyenda(['A · B', 'A']), ['A · B', 'A']);
  assert.deepEqual(leyenda(['Única · mezcla']), ['Única · mezcla']);
});
