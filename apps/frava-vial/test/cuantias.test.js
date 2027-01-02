const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularCajonEstructura, nombres } = require('../src/calc/cajonEstructura');
const { revisarCuantias } = require('../src/draw/cuantiasCajon');
const { memoriaEstructuraHtml } = require('../src/draw/memoriaEstructura');
const { calcularPlanos } = require('../src/draw/planosVial');
const { DG14, inicialEstructura, formularioEstructura } = require('../src/ui/datos');

const base = { luz: 2, altura: 2, espesorLosaSuperior: 0.25, espesorLosaInferior: 0.25,
  espesorMuro: 0.25, relleno: 0.3, qadm: 150 };

test('Cada cara armada del cajón doble verifica flexión, temperatura y máxima', () => {
  const d = { ...base, celdas: 2 };
  const r = revisarCuantias(d, calcularCajonEstructura(d).resultado);
  assert.equal(r.cuantias.length, 24);
  for (const nombre of Object.values(nombres)) for (const cara of ['interior', 'exterior']) {
    const filas = r.cuantias.filter(f => f[0].includes(nombre.toLowerCase() + ', ' + cara));
    assert.equal(filas.length, 3);
    for (const [i, cita] of ['5.7.3.3.2', '5.10.8', '5.5.4.2.1-2'].entries()) {
      assert.ok(filas[i][0].includes(cita));
      assert.equal(filas[i][3], 'Cumple');
      assert.equal(filas[i][5], 'detalle');
    }
  }
});

test('Máxima para φ = 0.90 y cara sin momento en resultados, memoria y plano', () => {
  const d = { ...base, luz: 3, relleno: 3, espesorLosaSuperior: 0.20, fc: 21 };
  const { resultado: r } = calcularCajonEstructura(d);
  const revisado = revisarCuantias(d, { ...r, cumple: true, avisos: [] });
  assert.equal(revisado.cumple, false);
  assert.match(revisado.avisos[0], /Aumente el espesor o f’c/);
  assert.deepEqual(revisado.cuantias.find(f => f[3] === 'No cumple').slice(1, 3), ['1.42 %', '≤ 1.35 % (φ = 0.90)']);
  assert.equal(r.elementos.muroExterior.MuPos, 0);
  assert.equal(revisado.cuantias.filter(f => f[0].includes('muro exterior, interior')).length, 2);
  const html = memoriaEstructuraHtml(d, r);
  assert.match(html, /Aumente el espesor o f’c/);
  assert.doesNotMatch(html, /Cumple todas/);
  const modelo = calcularPlanos({ tipo: 'cajon', hidraulica: { ...DG14, B: 3, D: 2 }, estructura: d });
  assert.equal(modelo.resistencia.cumple, false);
  assert.deepEqual(modelo.resistencia.cuantias, revisado.cuantias);
  const pantalla = formularioEstructura({ ...inicialEstructura, ...d, gammaSuelo: 18.83, phiSuelo: 30 });
  assert.deepEqual(pantalla.resultado.cuantias, revisado.cuantias);
  assert.equal(pantalla.resultado.cumple, false);
});
