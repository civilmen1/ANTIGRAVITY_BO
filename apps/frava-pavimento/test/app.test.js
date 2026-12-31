const test = require('node:test');
const assert = require('node:assert/strict');
const { calcular, inicial } = require('../src/ui/datos');
const { vacio, fhwa } = require('../src/ui/datosCostos');
const { casos, memorias } = require('../tools/memorias_pavimento');
const { OBRAS, abrir, volver } = require('../src/ui/menu');

test('Las diez obras dan una memoria válida y conservan el historial', () => {
  // La comparación económica abre sin precios ni resultado: su memoria se revisa con el ejemplo publicado.
  assert.equal(calcular('costos', vacio).ok, false);
  for (const { id } of OBRAS) {
    assert.equal(volver(abrir('inicio', id)), 'inicio');
    const { entrada, resultado, ok } = calcular(id, id === 'costos' ? fhwa : inicial[id]);
    assert.ok(ok);
    const html = memorias[id](entrada, resultado, { revision: 1, revisiones: [
      { rev: 0, motivo: 'Emisión' }, { rev: 1, motivo: 'Ajuste de prueba' },
    ] });
    assert.deepEqual([...html.matchAll(/<h2>(.*?)<\/h2>/g)].map(m => m[1]), [
      '1. Datos de entrada', '2. Método y ecuaciones', '3. Desarrollo numérico',
      id === 'costos' ? '4. Comparación económica' : '4. Resultados', '5. Verificaciones', '6. Observaciones', '7. Control del documento',
    ]);
    assert.match(html, /Emisión.*Ajuste de prueba/s);
    assert.match(html, /Cálculo: FRAVA Pavimento v1\.1\.0/);
    assert.doesNotMatch(html, /FRAVA Canal|undefined|NaN/);
  }
});

test('El formulario acepta coma decimal y distingue opcionales de valores borrados', () => {
  const d = casos['flexible-cbr'];
  const calculo = calcular('flexible', { ...d, So: '0,49', base: { ...d.base, a: '' } });
  assert.ok(calculo.ok);
  assert.equal(calculo.entrada.So, 0.49);
  assert.ok(!('a' in calculo.entrada.base));
  assert.ok(!('Mr' in calculo.entrada));
  assert.equal(calcular('flexible', { ...d, CBR: '10' }).ok, false);
  assert.equal(calcular('flexible', { ...d, pi: '' }).ok, false);
  assert.equal(calcular('transito', { ...inicial.transito, crecimiento: '' }).ok, false);
});

test('La losa fuera del intervalo conserva el aviso y la verificación negativa', () => {
  const { entrada, resultado } = calcular('rigido', { ...inicial.rigido, W18: 1e9 });
  assert.equal(resultado.cumple, false);
  const html = memorias.rigido(entrada, resultado);
  assert.match(html, /No cumple/);
  assert.ok(resultado.avisos.every(aviso => html.includes(aviso)));
});

test('Flota TESA, LEF rígidos y escape de texto del usuario', () => {
  const { SN, ...d } = inicial.transito;
  assert.deepEqual(d.vehiculos.map(v => v.ejes.map(e => e.cargaT)), [[6, 11], [6, 11], [6, 18], [7, 15, 18], [7, 15, 23]]);
  const vehiculos = [{ ...d.vehiculos[4], nombre: '<bus>' }];
  const { entrada, resultado } = calcular('transito', { ...d, vehiculos, pavimento: 'rigido', D: 25 });
  assert.ok(calcular('rigido', { ...inicial.rigido, W18: resultado.W18 }).ok);
  const html = memorias.transito(entrada, resultado);
  assert.match(html, /DAP-04 p. 12/);
  assert.match(html, /Factor camión: &lt;bus&gt;/);
  assert.doesNotMatch(html, /<bus>/);
});

test('Losa de hormigón ofrece solo memorias y valida los campos de las secciones activas', () => {
  const obras = OBRAS.filter(o => o.grupo === 'Losa de hormigón');
  assert.deepEqual(obras.map(o => o.id), ['losa', 'juntas', 'pasadores', 'amarre']);
  for (const { id, entregables } of obras) {
    assert.deepEqual(entregables, ['Memoria']);
    assert.equal(calcular(id, { ...inicial[id], h: '' }).ok, false);
  }
  const ambos = { ...casos['losa-alabeo'], Sc: '4,5' };
  const { entrada, resultado } = calcular('losa', ambos);
  assert.equal(resultado.alabeo.dTa, -3);
  assert.ok(resultado.fatiga);
  const html = memorias.losa(entrada, resultado, { origenes: { h: 'Pavimento rígido · AASHTO 93' } });
  assert.match(html, /Pavimento rígido · AASHTO 93/);
  assert.match(html, /Coeficiente de Bradbury Cx/);
  assert.match(html, /Repeticiones admisibles/);
  assert.equal(calcular('losa', { ...ambos, dTsuperior: '' }).ok, false);
  assert.equal(calcular('losa', { ...ambos, Sc: '' }).ok, false);
});

test('El croquis y el reparto identifican el pasador crítico y distribuyen media carga', () => {
  const { repartoPasadores } = require('../src/draw/memoriaPasadores');
  for (const posicion of ['borde', 'interior']) {
    const { entrada, resultado } = calcular('pasadores', { ...inicial.pasadores, posicion });
    const { filas, svg } = repartoPasadores(entrada, resultado);
    assert.equal(filas.length, resultado.pasadores + 1);
    assert.equal(filas[posicion === 'borde' ? 1 : 7][2], '1.000');
    const carga = filas.slice(1).reduce((s, fila) => s + Number(fila[3]), 0);
    assert.ok(Math.abs(carga - entrada.P / 2) <= resultado.pasadores * 0.005);
    assert.ok(memorias.pasadores(entrada, resultado).includes(svg));
  }
});

test('La memoria de amarre distingue los dos orígenes de longitud', () => {
  for (const [id, origen] of [['amarre-fhwa', 'Tabla FHWA'], ['amarre-sin-tabla', 'Adherencia']]) {
    const { entrada, resultado } = calcular('amarre', casos[id]);
    assert.ok(memorias.amarre(entrada, resultado).includes('Origen de la longitud</td><td>' + origen));
  }
});

test('El contraste rígido puede rechazar una losa dentro del intervalo de aplicación', () => {
  const transito = { pavimento: 'rigido', D: 15, pt: 2.5, anios: 20, crecimiento: 0.03,
    vehiculos: [{ nombre: 'Camión', tmda: 200, ejes: [{ tipo: 'sencillo', cargaT: 11 }] }] };
  const W18 = calcular('transito', transito).resultado.W18;
  const datos = { ...inicial.rigido, pt: 2.5, W18 };
  assert.equal(calcular('rigido', datos).resultado.cumple, true);
  const { entrada, resultado: r, avisos } = calcular('rigido', { ...datos, transito });
  assert.equal(r.contraste.cumple, false);
  assert.equal(r.cumple, false);
  assert.match(avisos.join(), /Tránsito.*21.59 cm/);
  assert.match(memorias.rigido(entrada, r), /Contraste · Losa[^]*No cumple/);
  assert.match(calcular('rigido', { ...entrada, pt: 2 }).avisos.join(), /pt de Tránsito/);
  assert.equal(calcular('rigido', { ...datos, W18: W18 * 1.0000005, transito }).ok, true);
});

test('El formulario omite los campos opcionales vacíos por estación y por tratamiento', () => {
  const estaciones = [{ meses: '0,5', Mr: '30', E: '' }, { meses: '11,5', Mr: '50', E: '125' }];
  const { Mr, Sc, ...d } = inicial.rigido;
  const rigido = calcular('rigido', { ...d, estaciones, MR: '4,2', CV: '15', IQI: '' });
  assert.ok(rigido.ok);
  assert.equal(rigido.resultado.estaciones[0].E, d.subbase.E);
  assert.equal(rigido.resultado.estaciones[1].E, 125);
  const flexible = calcular('flexible', { ...inicial.flexible, base: { tratamiento: 'cemento', Qc: '4', a: '' },
    carpeta: { estabilidad: '9', espesor: '' } });
  assert.equal(flexible.resultado.capas[0].D, 3.5 * 2.54);
  assert.equal(flexible.resultado.contraste, null);
});
