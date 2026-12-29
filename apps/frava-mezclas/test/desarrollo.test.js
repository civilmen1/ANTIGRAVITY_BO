const test = require('node:test');
const assert = require('node:assert/strict');
const { revisar } = require('../../frava-canal/test/desarrollo');
const { circulares } = require('../../../web/desarrollo');
const { ejemplo, calcularObra } = require('../src/ui/datos');
const { documentoMezclas } = require('../src/draw/documentoMezclas');

for (const [nombre, cambios] of Object.entries({
  normal: {}, rodada: { formaGrava: 'rodada', ajusteGrava: -5, reduccionAgua: 10 },
  aire: { aireIncorporado: 'moderada', regla: 'apnb', formaGrava: 'rodada', exposicion: { F: 'F2', C: 'C2' } },
  peso: { metodoArena: 'peso', regla: 'cbh', cementoMinimo: 430, volumen: 5, desperdicio: 3 },
  registro: { desviacion: 3, ensayos: 22, dimensionMinima: 150, separacionLibre: 40 },
  ensayo: { fc: 40, desviacion: 2, ensayo: { agua: 195, aire: 2, ac: 0.43, volumenGrava: 0.6 } },
})) {
  for (const tipo of ['diseno','catalogo']) test(tipo + ' · ' + nombre, () => {
    const { casos, ok, errores } = calcularObra(tipo, { ...ejemplo, ...cambios });
    assert.ok(ok, errores.join());
    const html = documentoMezclas(casos);
    const pasos = revisar('mezclas-' + tipo + '-0', html);
    assert.deepEqual(circulares(pasos), []);
    assert.equal(pasos.filter(p => p[1].startsWith('G = ')).length, 1);
    assert.equal(pasos.filter(p => p[1].startsWith('Wa = ')).length,
      casos.filter(c => c.resultado.dosificaciones[c.entrada.regla]).length);
  });
}

test('La salida para PDF y SVG conserva el contenido aprobado en la tarea 180', () => {
  const meta = { fecha: '04/12/2026' };
  // La tarea 184 solo corrigió la página de C.4.4.1.
  const html = documentoMezclas(calcularObra('diseno', ejemplo).casos, meta)
    .replace('C.4.3.1, PDF pp. 72–75 y C.4.4.1, PDF p. 77', 'C.4.3.1 y C.4.4.1, PDF pp. 72–75');
  assert.equal(require('node:crypto').createHash('sha256').update(html).digest('hex'),
    '55cc2db9ebcd3fd786ce7ea86452e483eb4d7d55d29731ab7f45243e6ce3fb3f');
});
