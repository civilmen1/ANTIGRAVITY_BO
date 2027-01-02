const test = require('node:test');
const assert = require('node:assert/strict');
const { casos, revisar } = require('../../frava-canal/test/desarrollo');
const { circulares } = require('../../../web/desarrollo');
const { calcularCajonEstructura, detalleEnvolvente } = require('../src/calc/cajonEstructura');
const { TESA } = require('../src/ui/datos');
const { casos: ejemplos } = require('../tools/memorias_vial');

const herramientas = {
  estructura: [calcularCajonEstructura, require('../src/draw/memoriaEstructura').memoriaEstructuraHtml],
  cajon: [require('../src/calc/cajonHidraulica').calcularCajonHidraulica, require('../src/draw/memoriaCajon').memoriaCajonHtml],
  cuneta: [require('../src/calc/cuneta').calcularCuneta, require('../src/draw/memoriaCuneta').memoriaCunetaHtml],
};
function verificar(id, tipo, d) {
  test(id, () => {
    const [calcular, memoria] = herramientas[tipo];
    const { ok, resultado, errores } = calcular(d);
    if (!ok) return assert.ok(errores.length);
    const pasos = revisar('vial-' + tipo + '-0', memoria(d, resultado), { sinControles: tipo === 'cajon' && d.HWadm == null });
    assert.deepEqual(circulares(pasos), []);
  });
}
for (const [id, d] of Object.entries(ejemplos)) verificar(id, id.split('-')[0], d);
for (const archivo of ['estructura', 'hidraulica', 'planos_vial']) {
  for (const c of casos('vial', archivo)) {
    verificar(archivo + ' · ' + c.id, c.tipo, c.datos ?? c.hidraulica);
    if (c.estructura) verificar('Marco · ' + c.id, 'estructura', c.estructura);
  }
}
for (const celdas of [1, 2, 3])
  test('Envolvente · ' + celdas, () => {
    const d = { ...TESA, celdas, luz: 3 };
    const { elementos, presionSuelo } = calcularCajonEstructura(d).resultado;
    const detalle = detalleEnvolvente(d);
    for (const [id, g] of Object.entries(elementos)) {
      for (const k of ['MuPos', 'MuNeg', 'Vu', 'MsPos', 'MsNeg']) {
        const t = detalle.elementos[id][k];
        assert.ok(t.x > 0);
        assert.deepEqual(Object.keys(t.casos), ['DC', 'EV', 'EH', 'LS', 'LL']);
        const suma = Object.values(t.casos).reduce((s, c) => s + c.esfuerzo * c.factor, 0);
        assert.ok(Math.abs(suma - t.suma) < 1e-9);
        assert.ok(Math.abs(Math.max(0, suma) - g[k]) < 1e-9);
      }
    }
    const { W, V, Mc } = detalle.presionSuelo;
    const B = celdas * (d.luz + d.espesorMuro) + d.espesorMuro;
    assert.equal((W + V) / B + (6 * Math.abs(Mc)) / B ** 2, presionSuelo.qmax);
  });
