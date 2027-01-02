const test = require('node:test');
const assert = require('node:assert/strict');
const { inicial, calcular } = require('../src/ui/datos');
const { calcularJuntasPlano } = require('../src/draw/planillaJuntas');
const { planoJuntasHtml, planoJuntasDxf } = require('../src/draw/planoJuntas');
const { planoPavimentoHtml, planoPavimentoDxf } = require('../src/draw/planosPavimento');

const via = { carriles: 1, anchoCarril: 3.6, berma: 0, bombeo: 2 };

test('El paquete identifica las capas y no dibuja bermas ausentes', () => {
  for (const tipo of ['flexible', 'rigido']) {
    const caso = { tipo, via, ...calcular(tipo, inicial[tipo]) };
    for (const generar of [planoPavimentoHtml, planoPavimentoDxf]) {
      const plano = generar(caso);
      assert.match(plano, /VISTA ISOMÉTRICA/);
      assert.match(plano, /Subrasante/);
      assert.match(plano, tipo === 'flexible' ? /Carpeta asfáltica/ : /Losa de concreto/);
      assert.doesNotMatch(plano, /Berma/);
    }
  }
});

test('La isométrica de un carril conserva los pasadores sin introducir amarres', () => {
  const { resultado } = calcularJuntasPlano({ via, L: 4.5, pasadores: inicial.pasadores, amarre: inicial.amarre });
  for (const generar of [planoJuntasHtml, planoJuntasDxf]) {
    const plano = generar(resultado);
    assert.match(plano, /VISTA ISOMÉTRICA/);
    assert.match(plano, /Pasadores lisos/);
    assert.doesNotMatch(plano, /JUNTA LONGITUDINAL|Barras de amarre corrugadas/);
  }
});

test('La sección rígida dibuja las juntas únicamente con modulación definida', () => {
  const caso = { tipo: 'rigido', via, ...calcular('rigido', inicial.rigido) };
  for (const generar of [planoPavimentoHtml, planoPavimentoDxf]) {
    const sinJuntas = generar(caso);
    assert.match(sinJuntas, /Modulación de juntas: ver lámina de juntas/);
    assert.doesNotMatch(sinJuntas, /JUNTA TRANSVERSAL/);
    const modulado = generar({ ...caso, juntas: { L: 4.5 } });
    assert.match(modulado, /JUNTA TRANSVERSAL/);
    assert.match(modulado, /4.50 m/);
    assert.doesNotMatch(modulado, /Modulación de juntas|Pasadores lisos|amarre/i);
  }
});
