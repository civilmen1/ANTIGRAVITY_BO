const test = require('node:test');
const assert = require('node:assert/strict');
const { inicial, calcular } = require('../src/ui/datos');
const { vacio, fhwa, llevarDiseno, disenoLosa, aceroSinVigas } = require('../src/ui/datosCostos');

const losa = (tipo, cambios = {}, extension = 1, ancho = 5) =>
  disenoLosa({ tipo, datos: { ...inicial[tipo], ...cambios }, ancho, extension }).resultado;
const llevar = (datos, a) => llevarDiseno(datos, a.origen, a);
const cerca = (x, y) => assert.ok(Math.abs(x - y) < 1e-8, x + ' ≠ ' + y);

test('Abre sin resultado y la primera transferencia descarta los importes de la FHWA', () => {
  assert.deepEqual(vacio, { precios: {}, alternativas: [{ nombre: 'Alternativa 1' }, { nombre: 'Alternativa 2' }] });
  assert.equal(calcular('costos', vacio).resultado, null);
  assert.equal(calcular('costos', fhwa).ok, true);
  assert.deepEqual(llevar(fhwa, losa('panel')), llevar(vacio, losa('panel')));
});

test('Cantidades por m² en el orden de cada sistema y sin precios iniciales', () => {
  for (const [tipo, unidades, cantidades] of [
    ['panel', 'm³ kg m²', [0.15, 6.35033685, 1]],
    ['unaDireccion', 'm³ kg m²', [0.18, 5.32962467, 1]],
    ['nervada', 'm³ kg m² m³', [1 / 12, 3.66588028, 1, 1 / 6]],
    ['vigueta', 'm ud m³ kg', [2 * 4.7 / 4.5, 2, 0.0908, 0.7065]],
    ['sinVigas', 'm³ kg m²', [0.22, 11.08062575, 1]],
  ]) {
    const a = losa(tipo);
    assert.equal(a.cumple, true);
    assert.deepEqual(a.partidas.map(p => p.unidad), unidades.split(' '));
    a.partidas.forEach((p, i) => {
      cerca(p.cantidad, cantidades[i]);
      assert.equal(p.precio, undefined);
    });
  }
  const caseton = losa('nervada', { aligeramiento: 'removible', pesoAligeramiento: 0 }).partidas.at(-1);
  assert.equal(caseton.unidad, 'm²');
  cerca(caseton.cantidad, 5 / 6);
});

test('Sin vigas en vano interior y extremo, recorte, medios ejes y gancho completo', () => {
  const kgMetro = Math.PI * 25 * 7850 / 1e6;
  for (const extremo of [false, true]) {
    const direcciones = [{ l: 4, extremo, c: 400 }, { l: 5, extremo, c: 400 }];
    const piezas = [-0.1, 0, 2, 5, 5.1].map(y => ({ puntos: [[-0.3, y], [4.5, y]] }));
    const barras = [{ i: 0, piezas, gancho: extremo ? { longitud: 150 } : null }];
    const kg = aceroSinVigas({ r: { direcciones }, barras, diametro: 10 });
    // En el extremo entran tres barras y media. En el interior, dos equivalentes.
    cerca(kg, kgMetro * (extremo ? 3.5 * 4.35 / (4.2 * 5.2) : 2 * 4 / 20));
  }
});

test('Voladizo nervado incluye la extensión del acero superior en el tramo vecino', () => {
  const datos = { ...inicial.nervada, tramo: 'voladizo', ln: 1.5 };
  const { loseta, nervio } = calcular('nervada', datos).resultado;
  const kg = losa('nervada', datos, 1.2).partidas[1].cantidad;
  cerca(kg, (loseta.As + nervio.negativoInterior.As * 2.7 / (0.6 * 1.5)) * 0.00785);
});

test('No presupone acero ante errores de plano, tramo o armado', () => {
  assert.equal(losa('panel', {}, 3).partidas[1].cantidad, null);
  assert.equal(losa('unaDireccion', {}, 1, 0).partidas[1].cantidad, null);
  assert.equal(losa('nervada', { cargaViva: 100 }).partidas[1].cantidad, null);
  assert.equal(losa('sinVigas', { cargaViva: 100 }).partidas[1].cantidad, null);
});

test('Repetir actualiza medidas, conserva precios y distingue hormigones de igual espesor', () => {
  const datos = llevar(vacio, losa('panel'));
  datos.alternativas[0].partidas[0].precio = '0';
  datos.alternativas[0].partidas[1].precio = '8';
  datos.alternativas[0].partidas.push({ concepto: 'Apuntalamiento' });
  const dos = llevar(llevar(datos, losa('panel', { la: 3.5 })), losa('panel', { fc: 30 }));
  const [a, b] = dos.alternativas;
  assert.equal(a.condiciones.luz, 3.5);
  assert.notEqual(a.nombre, b.nombre);
  assert.deepEqual(a.partidas.map(p => p.precio), ['0', '8', undefined, undefined]);
  assert.equal(a.partidas.at(-1).concepto, 'Apuntalamiento');
});

test('Advierte luces y cargas distintas y excluye la losa que falla aunque cueste cero', () => {
  const datos = llevar(llevar(vacio, losa('panel')), losa('unaDireccion', { h: 120 }));
  datos.alternativas.forEach((a, i) => a.partidas.forEach(p => { p.precio = i ? 0 : 1; }));
  const { resultado } = calcular('costos', { ...fhwa, alternativas: datos.alternativas });
  assert.deepEqual(resultado.orden, [0]);
  assert.match(resultado.avisos.join(' '), /Luz libre.*Carga viva.*misma continuidad/);
});
