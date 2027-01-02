const test = require('node:test');
const assert = require('node:assert/strict');
const { calcular, inicial } = require('../src/ui/datos');
const { planoZapataHtml, planoZapataDxf } = require('../src/draw/planosZapata');

test('Cada planilla de zapata distingue la longitud recta del detalle de los extremos', () => {
  const aviso = 'Las barras dobladas incluyen su gancho. Pasadores con traslapo.';
  for (const tipo of ['verificar', 'combinada', 'cabezal']) {
    const caso = calcular(tipo, inicial[tipo]);
    for (const generar of [planoZapataHtml, planoZapataDxf]) {
      const plano = generar(caso);
      assert.match(plano, /PLANILLA DE ACEROS/);
      assert.equal(plano.split(aviso).length, 2);
      assert.match(plano, /VISTA ISOMÉTRICA/);
      assert.match(plano, /SIN NOMBRE DE PROYECTO/);
      assert.match(generar(caso, { proyecto: 'Puente central' }), /PUENTE CENTRAL/);
    }
  }
});
