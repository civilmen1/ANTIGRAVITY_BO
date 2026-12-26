const test = require('node:test');
const assert = require('node:assert/strict');
const { calcular, inicial } = require('../src/ui/datos');
const { casos, memorias } = require('../tools/memorias_pavimento');
const { OBRAS, abrir, volver } = require('../src/ui/menu');

test('Las nueve obras abren con memoria válida y conservan el historial', () => {
  for (const { id } of OBRAS) {
    assert.equal(volver(abrir('inicio', id)), 'inicio');
    const { entrada, resultado, ok } = calcular(id, inicial[id]);
    assert.ok(ok);
    const html = memorias[id](entrada, resultado, { revision: 1, revisiones: [
      { rev: 0, motivo: 'Emisión' }, { rev: 1, motivo: 'Ajuste de prueba' },
    ] });
    assert.deepEqual([...html.matchAll(/<h2>(.*?)<\/h2>/g)].map(m => m[1]), [
      '1. Datos de entrada', '2. Método y ecuaciones', '3. Desarrollo numérico',
      '4. Resultados', '5. Verificaciones', '6. Observaciones', '7. Control del documento',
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
