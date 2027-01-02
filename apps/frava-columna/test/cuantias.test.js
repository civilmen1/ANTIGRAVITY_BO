const test = require('node:test');
const assert = require('node:assert/strict');
const { camposEnCm } = require('../../frava-canal/src/draw/numero');
const { calcular, inicial, campos, medidasObra } = require('../src/ui/datos');
const { disenoColumna } = require('../src/ui/datosCostos');
const { veredictoColumna } = require('../src/draw/acerosColumna');
const { controlesTransversal } = require('../src/draw/memoriaTransversal');
const { memoriaVerificarHtml } = require('../src/draw/memoriaVerificar');
const { planoColumnaHtml, planoColumnaDxf } = require('../src/draw/planosColumna');

const espiral = { seccion: 'circular', refuerzoTransversal: 'espiral' };

test('Diagrama y Verificar distinguen Ø12 insuficiente y 16 Ø32 por encima del máximo', () => {
  for (const tipo of ['diagrama', 'verificar']) {
    for (const [cambio, indice] of [[{ diametro: 12 }, 0], [{ diametro: 32, barrasX: 5, barrasY: 5 }, 1]]) {
      const { entrada, resultado } = calcular(tipo, { ...inicial[tipo], ...cambio });
      const { cumple, cuantias, aviso } = veredictoColumna(entrada, resultado);
      assert.equal(cumple, false);
      assert.equal(cuantias.length, 2);
      assert.equal(cuantias[indice][3], 'No cumple');
      assert.equal(cuantias[1 - indice][3], 'Cumple');
      assert.match(aviso, indice ? /Reduzca/ : /Aumente/);
    }
  }
});

test('DMO y DES aplican el paso de Lo y distinguen los dos sentidos de cortante', () => {
  for (const disipacion of ['moderada', 'especial']) {
    const { entrada, resultado } = calcular('verificar', { ...inicial.verificar, disipacion, Pu: 150, Vux: 200, Vuy: 200 });
    const { cuantias } = veredictoColumna(entrada, resultado, 100);
    const des = disipacion === 'especial';
    assert.equal(cuantias.length, des ? 10 : 8);
    for (const eje of ['X', 'Y']) {
      const fila = nombre => cuantias.find(([titulo]) => titulo.includes(' · ' + nombre + ' · '));
      assert.equal(fila('confinamiento ' + eje)[1], des ? '1.23 %' : '0.70 %');
      assert.equal(fila('estribos por cortante ' + eje)[1], '0.39 %');
      assert.equal(fila('estribos por cortante ' + eje + ' en Lo')?.[1], des ? '0.98 %' : undefined);
    }
    assert.equal(veredictoColumna(entrada, resultado, 0).cuantias.length, 4);
  }
});

test('El formulario transversal muestra cm, admite coma y conserva los mm del diseño', () => {
  const d = camposEnCm(inicial.transversal, campos);
  assert.equal(d.separacion, '30');
  assert.equal(inicial.transversal.separacion, 300);
  const resolver = separacion => calcular('transversal', camposEnCm({ ...d, ...espiral, separacion }, campos, true));
  for (const incompleto of ['', ',']) assert.equal(resolver(incompleto).ok, false);
  const { entrada, resultado } = resolver('5,5');
  assert.equal(entrada.separacion, 55);
  const filas = controlesTransversal(entrada, resultado);
  assert.deepEqual(filas.find(f => f[0].startsWith('Cuantía')).slice(0, 4),
    ['Cuantía mínima · espiral · C.10.9.3', '1.33 %', '≥ 1.12 %', 'Cumple']);
  const rect = calcular('transversal', inicial.transversal);
  assert.equal(controlesTransversal(rect.entrada, rect.resultado).some(f => f[0].startsWith('Cuantía')), false);
});

test('La espiral de 8 cm falla en pantalla, memoria, lámina, DXF y costos aunque el motor acepte el cortante', () => {
  const datos = { ...inicial.verificar, ...espiral, Vux: 200 };
  const { entrada, resultado } = calcular('verificar', datos);
  assert.equal(resultado.cumple, true);
  const medidas = medidasObra({ altura: '3', separacionEstribos: '8' });
  assert.equal(medidas.separacionEstribos, 80);
  const v = veredictoColumna(entrada, resultado, medidas.separacionEstribos);
  assert.equal(v.cumple, false);
  assert.deepEqual(v.cuantias.at(-1).slice(1, 4), ['0.91 %', '≥ 1.12 %', 'No cumple']);
  assert.match(v.aviso, /Reduzca el paso/);
  const html = memoriaVerificarHtml(entrada, resultado, { medidas });
  assert.match(html, /Veredicto global · No cumple/);
  assert.match(html, /Cuantías · espiral/);
  for (const generar of [planoColumnaHtml, planoColumnaDxf]) {
    const plano = generar({ tipo: 'verificar', datos: entrada, ...medidas });
    assert.match(plano, /No cumple/);
    assert.match(plano, /Espiral Ø10 paso 8 cm/);
  }
  const costo = separacionEstribos => disenoColumna({ tipo: 'verificar', datos, ...medidasObra({ altura: '3', separacionEstribos }) }).resultado;
  assert.equal(costo('8').cumple, false);
  assert.equal(costo('5').cumple, true);
  assert.ok(costo('5').partidas[1].cantidad > costo('8').partidas[1].cantidad);
});

test('Una diferencia inferior al redondeo sigue incumpliendo el mínimo volumétrico', () => {
  const datos = { ...inicial.transversal, ...espiral, separacion: 50 };
  const limite = calcular('transversal', datos).resultado.pasoMaximoPorCuantia;
  const { entrada, resultado } = calcular('transversal', { ...datos, separacion: limite + 0.0001 });
  const [fila] = veredictoColumna(entrada, resultado).cuantias;
  assert.equal(fila[3], 'No cumple');
  assert.notEqual(fila[1], fila[2].slice(2));
});

test('En Lo la espiral conserva el paso de obra y los estribos circulares se confinan', () => {
  for (const disipacion of ['moderada', 'especial']) {
    for (const refuerzoTransversal of ['espiral', 'estribos']) {
      const datos = { ...inicial.verificar, seccion: 'circular', disipacion, refuerzoTransversal, Vux: 10 };
      const { entrada, resultado } = calcular('verificar', datos);
      const { cuantias } = veredictoColumna(entrada, resultado, 80);
      assert.equal(cuantias.length, 5);
      const cita = disipacion === 'moderada' ? 'C.21.3.5.5' : 'C.21.6.4.4';
      assert.equal(cuantias.at(-1)[0], 'Cuantía mínima · confinamiento · ' + cita);
      assert.deepEqual(cuantias.at(-1).slice(1, 4), refuerzoTransversal === 'espiral'
        ? ['0.91 %', '≥ 1.12 %', 'No cumple'] : ['1.22 %', '≥ 1.12 %', 'Cumple']);
    }
  }
});
