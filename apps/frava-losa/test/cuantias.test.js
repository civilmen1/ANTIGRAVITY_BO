const test = require('node:test');
const assert = require('node:assert/strict');
const { enCm, camposEnCm } = require('../../frava-canal/src/draw/numero');
const { aceroMaximo, controlesCuantia } = require('../../frava-canal/src/draw/cuantias');
const { momentoNominal } = require('../../frava-viga/src/calc/flexion');
const { calcular, inicial, campos } = require('../src/ui/datos');
const { memoriaPanelHtml, resumenPanel } = require('../src/draw/memoriaPanel');

test('Separaciones en cm y edición de un diseño anterior en mm', () => {
  assert.deepEqual([270, 125, 373.33].map(enCm), ['27', '12.5', '37.33']);
  const guardado = JSON.parse(JSON.stringify({ ...inicial.sinVigas, estribos: 'si', separacionRamas: 125 }));
  const formulario = camposEnCm(guardado, campos);
  assert.equal(formulario.separacionRamas, '12.5');
  assert.equal(formulario.sEstribo, '8');
  assert.deepEqual(camposEnCm(formulario, campos, true), guardado);
  for (const separador of ['.', ',']) {
    formulario.sEstribo = '7' + separador;
    assert.equal(camposEnCm(formulario, campos, true).sEstribo, 70);
    formulario.sEstribo += '5';
    const caso = calcular('sinVigas', camposEnCm(formulario, campos, true));
    assert.ok(caso.ok);
    assert.equal(caso.entrada.sEstribo, 75);
  }
  formulario.sEstribo = '';
  const error = calcular('sinVigas', camposEnCm(formulario, campos, true));
  assert.equal(error.ok, false);
  assert.match(error.errores.join(' '), /8.9 cm/);
});

test('En el máximo rectangular y T, momentoNominal da εt = 0.004', () => {
  for (const fc of [21, 35, 70]) for (const ala of [{}, { bf: 600, hf: 50 }, { bf: 600, hf: 150 }]) {
    const seccion = { fc, fy: 420, b: 120, d: 300, ...ala };
    const As = aceroMaximo(seccion);
    const bloque = momentoNominal({ ...seccion, b: ala.bf ?? seccion.b }, As);
    const alas = 0.85 * fc * (ala.bf - seccion.b) * ala.hf / seccion.fy;
    const { et } = bloque.a > ala.hf ? momentoNominal(seccion, As - alas) : bloque;
    assert.ok(Math.abs(et - 0.004) < 1e-15);
  }
});

test('La tolerancia de la mínima se aplica al área antes de redondear', () => {
  for (const diferencia of [0.9e-6, 1.1e-6]) {
    const [fila] = controlesCuantia('repartición', { As: 300 - diferencia, AsMin: 300, areaMin: 150000, cita: 'C.7.12.2.1' });
    assert.equal(fila[3], diferencia < 1e-6 ? 'Cumple' : 'No cumple');
  }
});

for (const tipo of ['panel', 'unaDireccion', 'nervada', 'sinVigas', 'vigueta']) {
  test(tipo + ' · cuantías según el refuerzo disponible', () => {
    const nombre = tipo[0].toUpperCase() + tipo.slice(1);
    const resumen = require('../src/draw/memoria' + nombre)['resumen' + nombre];
    const { entrada, resultado } = calcular(tipo, { ...inicial[tipo],
      ...(['unaDireccion', 'nervada'].includes(tipo) ? { tramo: 'extremo' } : {}),
      ...(tipo === 'sinVigas' ? { abaco: 'si' } : {}) });
    const { filas, controles } = resumen(entrada, resultado);
    const momentos = controles.filter(([t]) => t.startsWith('Momento ') && !t.includes('borde del ábaco'));
    const cuantias = controles.filter(([t]) => t.startsWith('Cuantía '));
    assert.equal(cuantias.length, 2 * momentos.length + Number(tipo === 'unaDireccion'));
    assert.ok(cuantias.every(f => f[5] === 'detalle' && f[3].includes('%')));
    if (tipo === 'nervada') assert.ok(cuantias.some(f => f[3].includes('solicitado')));
    if (resultado.loseta) assert.deepEqual(filas.find(f => f[0] === 'Cuantía mínima de la loseta'),
      ['Cuantía mínima de la loseta', '0.18', '%']);
  });
}

test('El panel que supera la máxima indica qué cambiar y omite capas inviables', () => {
  const { entrada, resultado } = calcular('panel', { ...inicial.panel, h: 90, la: 4.5, cargaViva: 12, fc: 17 });
  const { controles } = resumenPanel(entrada, resultado);
  assert.ok(controles.some(f => f[0].startsWith('Cuantía máxima') && !f[2]));
  assert.match(memoriaPanelHtml(entrada, resultado), /Cuantía máxima[^<]+Aumente el espesor/);
  const imposible = calcular('panel', { ...inicial.panel, cargaViva: 5000 });
  assert.ok(!resumenPanel(imposible.entrada, imposible.resultado).controles.some(f => f[0].startsWith('Cuantía')));
});

test('El costo conserva el diseño en mm y anota las separaciones en cm', () => {
  const { disenoLosa } = require('../src/ui/datosCostos');
  const datos = { ...inicial.sinVigas, estribos: 'si', h: 210, cargaViva: 4, sEstribo: 75, separacionRamas: 125 };
  const { resultado } = disenoLosa({ tipo: 'sinVigas', datos });
  assert.match(resultado.origen, /-125-75-/);
  assert.equal(resultado.partidas.find(p => p.clave === 'refuerzo').nota, 'Estribos · filas c/7.5 cm · ramas c/12.5 cm');
});
