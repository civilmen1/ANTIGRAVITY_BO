const test = require('node:test');
const assert = require('node:assert/strict');
const { camposEnCm } = require('../../frava-canal/src/draw/numero');
const { campos, inicial, inicialV2, calcular, calcularSeccion } = require('../src/ui/datos');
const { calcularPlano } = require('../src/ui/plano');
const { flexion } = require('../src/draw/memoriaFlexion');
const { flexionT } = require('../src/draw/memoriaFlexionT');
const { cortante } = require('../src/draw/memoriaCortante');
const { sismica } = require('../src/draw/memoriaSismica');
const { armadoSismico } = require('../src/draw/armadoSismico');
const { planoVigaHtml, planoVigaDxf } = require('../src/draw/planosViga');

function cuantias(memoria, { entrada, resultado }) {
  return memoria.verificaciones(entrada, resultado).filter(([titulo]) => titulo.startsWith('Cuantía'));
}

test('Tracción usa el mínimo aplicable y la máxima coincide con ductilidad', () => {
  for (const cambio of [{}, { Mu: 20 }, { barras: 5, diametro: 32 }, { Mu: 900 }]) {
    const c = calcular('flexion', { ...inicial.flexion, ...cambio });
    const filas = cuantias(flexion, c);
    if (!c.resultado.barras) {
      assert.deepEqual(filas, []);
      continue;
    }
    const [min, max] = filas;
    assert.equal(min[0], 'Cuantía mínima · tracción · C.10.5.' + (cambio.Mu === 20 ? 3 : 1));
    assert.equal(max[0], 'Cuantía máxima · tracción · C.10.3.5');
    assert.match(max[2], /εt = 0.004/);
    assert.equal(max[3], cambio.diametro ? 'No cumple' : 'Cumple');
    assert.equal(max[3] === 'Cumple', c.resultado.cumpleDuctilidad);
  }
});

test('T con dos capas y bloque en el alma usa dt para el bloque y bw·d para ambas cuantías', () => {
  const c = calcularSeccion('flexionT', { ...inicialV2.flexionT, forma: 'aislada', bf: 400,
    hf: 150, Mu: 700, n1: 4, n2: 4, separacionCapas: 35 });
  const r = c.resultado;
  assert.equal(r.enAla, false);
  assert.equal(r.dt, 537.5);
  assert.equal(r.d, 507.5);
  const [min, max] = cuantias(flexionT, c);
  const am = 0.85 * 3 * 537.5 / 7;
  const limite = 0.85 * 21 * (300 * am + 100 * 150) / 420;
  assert.equal(min[1], max[1]);
  assert.equal(max[1], (100 * r.AsProvisto / (300 * 507.5)).toFixed(2) + ' %');
  assert.ok(max[2].includes((100 * limite / (300 * 507.5)).toFixed(2) + ' %'));
  assert.equal(max[3], 'No cumple');
  assert.match(flexionT.html(c.entrada, r), /Cuantía máxima/);
});

test('Cortante solo muestra cuantía con estribos exigidos y limita fyt a 420', () => {
  for (const Vu of [20, 70, 180]) {
    const c = calcular('cortante', { ...inicial.cortante, Vu, fyt: 500 });
    const filas = cuantias(cortante, c);
    assert.equal(filas.length, Vu === 20 ? 0 : 1);
    if (filas.length) {
      assert.equal(filas[0][0], 'Cuantía mínima · estribos · C.11.4.6.3');
      assert.equal(filas[0][2], '≥ 0.083 %');
    }
  }
});

test('DMO y DES verifican cada cara y usan el paso colocado en cada zona', () => {
  for (const disipacion of ['moderada', 'especial']) {
    const c = calcular('sismica', { ...inicialV2.sismica, disipacion });
    const filas = cuantias(sismica, c);
    assert.equal(filas.length, 10);
    for (const cara of ['superior', 'inferior']) for (const zona of ['apoyo', 'centro']) {
      const cita = disipacion === 'especial' ? 'C.21.5.2.1' : 'C.21.3.4.3';
      for (const limite of ['mínima', 'máxima']) assert.ok(filas.some(([titulo]) =>
        titulo === `Cuantía ${limite} · ${cara}, ${zona} · ${cita}`));
    }
    assert.deepEqual(filas.slice(-2).map(f => f[1]), ['0.48 %', '0.24 %']);
    const a = armadoSismico(c.entrada, c.resultado);
    for (const texto of [planoVigaHtml(a), planoVigaDxf(a)]) {
      assert.ok(texto.includes('c/11 cm · centro c/22 cm máximo'));
      assert.ok(texto.includes('1.º a 5 cm'));
    }
  }
  const bajo = calcular('sismica', { ...inicialV2.sismica, wu: 0, VuAnalisis: 0, ln: 15 });
  assert.equal(cuantias(sismica, bajo).length, 8);
});

test('La separación se edita en cm y llega en mm a flexión, flecha y plano', () => {
  for (const tipo of ['flexionT', 'flechaT']) {
    const formulario = camposEnCm(inicialV2[tipo], campos);
    assert.equal(formulario.separacionCapas, '2.5');
    const datos = camposEnCm({ ...formulario, n1: 4, n2: 2, separacionCapas: '3,5' }, campos, true);
    const c = calcularSeccion(tipo, datos);
    assert.equal(c.entrada.separacionCapas, 35);
    assert.equal(camposEnCm(c.entrada, campos).separacionCapas, '3.5');
    assert.equal(inicialV2[tipo].separacionCapas, 25);
    if (tipo === 'flexionT') {
      const plano = calcularPlano({ ...datos, Vu: 180, fyt: 420, ramas: 2 });
      assert.equal(plano.f.entrada.separacionCapas, 35);
      assert.equal(plano.armado.d.d1 - plano.armado.d.d2, 60);
    }
    assert.match(calcularSeccion(tipo, { ...datos, separacionCapas: 20 }).errores.join(), /2\.5 cm/);
  }
});

test('Los avisos indican la corrección una vez por zona y conservan las unidades del detalle', () => {
  const c = calcular('sismica', { ...inicialV2.sismica, diametroInf: 12, diametroSup: 12 });
  const avisos = c.avisos.filter(t => t.startsWith('Cuantía'));
  assert.equal(new Set(avisos).size, 4);
  assert.equal(avisos.length, 4);
  for (const aviso of avisos) {
    assert.match(aviso, /Aumente el acero/);
    assert.doesNotMatch(aviso, /mm²/);
  }
  const exceso = calcular('sismica', { ...inicialV2.sismica, VuAnalisis: 10000 });
  assert.match(exceso.avisos.join(), /1 cm/);
  assert.doesNotMatch(exceso.avisos.join(), /10 mm/);
  const piel = calcular('flexion', { ...inicial.flexion, h: 1000, Mu: 500 });
  const filas = flexion.filas(piel.resultado);
  assert.equal(filas.find(([k]) => k === 'Separación del acero de piel')[2], 'cm');
  assert.equal(filas.find(([k]) => k === 'Gancho estándar')[2], 'mm');
});
