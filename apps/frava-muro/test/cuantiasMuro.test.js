const test = require('node:test');
const assert = require('node:assert/strict');
const { inicial, calcular } = require('../src/ui/datos');
const { calcularArmado } = require('../src/calc/armado');
const { memoriaArmadoHtml } = require('../src/draw/memoriaArmado');
const { planoMuroHtml, planoMuroDxf } = require('../src/draw/planosMuro');
const { planillaMuro, acerosMuroCsv } = require('../src/draw/acerosMuro');
const { filasCuantia } = require('../src/draw/cuantiasMuro');

function armado(cambios = {}) {
  const caso = calcular('armado', { ...inicial.armado, ...cambios }, calcularArmado);
  assert.equal(caso.ok, true);
  const { entrada, resultado } = caso;
  return { caso, filas: filasCuantia(entrada, resultado), html: memoriaArmadoHtml(entrada, resultado, {}) };
}

test('Muro base · diez controles de detalle y sus sustituciones en la memoria', () => {
  const { filas, html } = armado();
  assert.deepEqual(filas.map(f => f.slice(0, 3)), [
    ['Cuantía mínima · pantalla, flexión · C.10.5.1', '0.43 %', '≥ 0.33 %'],
    ['Cuantía máxima · pantalla, flexión · C.10.3.5', '0.43 %', '≤ 1.84 % (εt = 0.004)'],
    ['Cuantía mínima · pantalla, vertical por cara · C.14.3.2 y C.15.8.2.2', '0.37 %', '≥ 0.060 %'],
    ['Cuantía mínima · cara frontal, vertical · C.14.3.2', '0.061 %', '≥ 0.060 %'],
    ['Cuantía mínima · pantalla, horizontal · C.14.3.3', '0.20 %', '≥ 0.20 %'],
    ['Cuantía mínima · puntera · C.7.12.2.1', '0.18 %', '≥ 0.18 %'],
    ['Cuantía máxima · puntera · C.10.3.5', '0.22 %', '≤ 1.84 % (εt = 0.004)'],
    ['Cuantía mínima · talón · C.7.12.2.1', '0.34 %', '≥ 0.18 %'],
    ['Cuantía máxima · talón · C.10.3.5', '0.40 %', '≤ 1.84 % (εt = 0.004)'],
    ['Cuantía mínima · zapata, temperatura · C.7.12.2.1', '0.18 %', '≥ 0.18 %'],
  ]);
  assert.ok(filas.every(f => f[3] === 'Cumple' && f[5] === 'detalle'));
  assert.equal(html.match(/<td>Cuantía (mínima|máxima) ·/g).length, 10);
  assert.equal(html.match(/class="concepto">Cuantía (mínima|máxima)</g).length, 10);
  assert.ok(html.includes('Refuerzo horizontal: cuantía mínima</td><td>0.20</td><td>%'));
  assert.ok(html.includes('Ø16 c/12 cm'));
  assert.ok(html.includes('≤ 25.5 cm'));
  assert.ok(html.includes('10.4 cm</td><td>≥ 2.5 cm'));
});

test('Una cara recibe todo el mínimo vertical y omite la cara frontal', () => {
  const { filas } = armado({ espesorBase: .25, espesorCorona: .2, H: 3, B: 2.2, puntera: .5 });
  assert.equal(filas.length, 9);
  assert.equal(filas.find(f => f[0].includes('vertical por cara'))[2], '≥ 0.12 %');
  assert.ok(!filas.some(f => f[0].includes('cara frontal')));
});

test('Dentellón · U, longitudinales, flexión y control voluntario de fisuración', () => {
  const { filas, html } = armado({ dentellonX: 1, dentellonAncho: .4, dentellonProfundidad: .6, fisuracionZapata: true });
  assert.equal(filas.length, 13);
  assert.deepEqual(filas.slice(-3).map(f => f[1]), ['0.19 %', '0.24 %', '0.28 %']);
  assert.ok(html.includes('Dentellón · Flexión'));
  assert.equal(html.match(/fisuración voluntaria<\/td><td>\d+ cm<\/td><td>≤ 19.25 cm/g).length, 3);
});

test('El exceso de acero del talón aparece en el aviso, el resumen y los planos', () => {
  const { caso, filas, html } = armado({ espesorZapata: .25 });
  assert.equal(caso.resultado.cumple, false);
  assert.deepEqual(filas.find(f => f[0].includes('máxima · talón')).slice(1, 4),
    ['4.01 %', '≤ 1.84 % (εt = 0.004)', 'No cumple']);
  assert.ok(caso.avisos.some(a => /Cuantía máxima · talón.*Aumente/.test(a)));
  assert.match(html, /class="resumen"><strong class="no">Veredicto global · No cumple/);
  // Verificar que el plano también revisa la máxima si recibe un veredicto favorable.
  const directo = { ...caso, resultado: { ...caso.resultado, cumple: true } };
  for (const plano of [planoMuroHtml, planoMuroDxf]) assert.ok(plano('armado', directo).includes('Veredicto global · No cumple'));
});

test('El CSV conserva los diámetros en mm y expresa las separaciones en cm', () => {
  const { caso } = armado();
  const csv = acerosMuroCsv(planillaMuro(caso.entrada, caso.resultado));
  assert.match(csv, /^Posicion,Diametro_mm,Separacion_cm,/);
  assert.match(csv, /\nPantalla,16,12,/);
  assert.equal(caso.resultado.pantalla.separacion, 120);
});

test('Pantalla · se cita la excepción de 4/3 y se omiten cuantías sin armado', () => {
  const corta = armado({ H: 3, B: 3, puntera: .5, kh: 0 });
  assert.equal(corta.filas[0][0], 'Cuantía mínima · pantalla, flexión · C.10.5.3');
  const delgada = armado({ H: 7.5, B: 5.2, puntera: 1.2, espesorBase: .3, espesorZapata: .7 });
  assert.equal(delgada.caso.resultado.pantalla.AsProvisto, null);
  assert.ok(!delgada.filas.some(f => /pantalla, (flexión|vertical)/.test(f[0])));
});

test('Una falla de cuantía por sí sola cambia el veredicto sin redondear el área', () => {
  const evaluar = defecto => calcular('armado', inicial.armado, d => {
    const motor = calcularArmado(d);
    assert.equal(motor.resultado.cumple, true);
    const frente = motor.resultado.frente;
    frente.AsProvisto = frente.As - defecto;
    return motor;
  });
  assert.equal(evaluar(0.5e-6).resultado.cumple, true);
  const fuera = evaluar(2e-6);
  assert.equal(fuera.resultado.cumple, false);
  assert.match(fuera.avisos.join(' '), /Cuantía mínima · cara frontal.*Aumente el acero/);
});
