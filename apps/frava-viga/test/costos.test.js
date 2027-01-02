const test = require('node:test');
const assert = require('node:assert/strict');
const { inicial, inicialV2, compararSecciones } = require('../src/ui/datos');
const { calcular, vacio, fhwa, llevarDiseno, alternativaFila, disenoViga } = require('../src/ui/datosCostos');

const plano = datos => disenoViga({ desde: 'plano', datos }).resultado;
const rect = { ...inicial.flexion, ...inicial.cortante, L: 6 };
const ala = { ...inicialV2.flexionT, Vu: 180, fyt: 420, ramas: 2 };
const formulario = { ...inicialV2.alternativas, hormigones: [15, 21, 25, 30, 35], anchos: [300, 400] };
const { entrada, resultado } = compararSecciones(formulario);
const filas = resultado.filas.filter(f => f.estado === 'cumple').map(f => alternativaFila(entrada, f));

test('Abre sin resultado ni precios y separa el ejemplo FHWA del proyecto', () => {
  assert.deepEqual(vacio, { precios: {}, alternativas: [{ nombre: 'Alternativa 1' }, { nombre: 'Alternativa 2' }] });
  assert.equal(calcular(vacio).resultado, null);
  assert.equal(calcular(fhwa).ok, true);
  assert.deepEqual(llevarDiseno(fhwa, filas.slice(0, 2)), llevarDiseno(vacio, filas.slice(0, 2)));
});

test('Volumen y encofrado por viga para las cuatro formas, con el ancho real de la T aislada', () => {
  for (const [d, volumen, superficie] of [
    [rect, 0.9, 7.8], [ala, 1.44, 10.4], [{ ...ala, forma: 'L' }, 1.44, 11.2],
    [{ ...ala, forma: 'aislada', hf: 150, bf: 1500 }, 2.88, 21.6],
  ]) {
    const { partidas } = plano(d);
    assert.equal(partidas[0].cantidad, volumen);
    assert.ok(partidas[1].cantidad > 0);
    assert.equal(partidas[2].cantidad, superficie);
    assert.ok(partidas.every(p => p.precio == null));
  }
});

test('Solo admite filas que cumplen y transfiere el lote completo o ninguna', () => {
  assert.equal(disenoViga({ desde: 'alternativas', datos: formulario, fila: 0 }).ok, false);
  const cinco = llevarDiseno(vacio, filas.slice(0, 5));
  assert.deepEqual(cinco.alternativas, filas.slice(0, 5));
  assert.equal(llevarDiseno(cinco, filas.slice(5, 7)), null);
  assert.deepEqual(cinco.alternativas, filas.slice(0, 5));
  const seis = llevarDiseno(cinco, [filas[5]]);
  seis.alternativas[0].partidas[0].precio = '0';
  seis.alternativas[0].partidas[1].precio = '9';
  seis.alternativas[0].partidas.push({ concepto: 'Puntales' });
  const actualizado = llevarDiseno(seis, [filas[0]]);
  assert.equal(actualizado.alternativas.length, 6);
  assert.deepEqual(actualizado.alternativas[0].partidas.map(p => p.precio), ['0', '9', undefined, undefined]);
  assert.equal(actualizado.alternativas[0].partidas.at(-1).concepto, 'Puntales');
});

test('Alas distintas con el mismo nombre visible ocupan lugares diferentes', () => {
  const dos = llevarDiseno(vacio, [plano(ala), plano({ ...ala, hf: 110 })]);
  assert.equal(new Set(dos.alternativas.map(a => a.nombre)).size, 2);
  assert.equal(new Set(dos.alternativas.map(a => a.origen)).size, 2);
  assert.match(calcular(dos).avisos.join(' '), /resto de la losa/);
  const segunda = llevarDiseno(dos, [plano({ ...ala, hf: 110, Vu: 200 })]);
  assert.equal(segunda.alternativas[1].nombre, dos.alternativas[1].nombre);
  assert.equal(segunda.alternativas[1].condiciones.Vu, 200);
});

test('Descarta el cortante excesivo aunque su precio sea cero y avisa las diferencias', () => {
  const opciones = llevarDiseno(vacio, [plano(rect), plano({ ...rect, Vu: 700, L: 7, h: 510 })]);
  const [buena, mala] = opciones.alternativas;
  assert.equal(mala.cumple, false);
  for (const a of opciones.alternativas) for (const p of a.partidas) p.precio = a === buena ? 1 : 0;
  const { resultado: r } = calcular({ ...fhwa, ...opciones, precios: fhwa.precios });
  assert.deepEqual(r.orden, [0]);
  assert.match(r.avisos.join(' '), /Luz L.*Cortante Vu.*peso propio/);
});

test('Sin armado disponible queda vacía la cantidad de acero', () => {
  const a = plano({ ...ala, Mu: 10000 });
  assert.equal(a.cumple, false);
  assert.equal(a.partidas[1].cantidad, null);
});
