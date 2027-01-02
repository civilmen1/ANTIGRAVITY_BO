const test = require('node:test');
const assert = require('node:assert/strict');
const { casos, revisar } = require('../../frava-canal/test/desarrollo');
const { calcular, memorias, casos: ejemplos } = require('../tools/memorias_muro');
const { inicial } = require('../src/ui/datos');
const { calcularCirculo, detalleDovelas } = require('../src/calc/talud');

for (const { id, tipo, datos } of [...casos('muro'), ...casos('muro', 'muro_v2'),
  ...Object.entries(ejemplos).map(([id, datos]) => ({ id, tipo: id.split('-')[0], datos }))]) {
  // Empuje aislado no tiene memoria. Los círculos dados sí permiten comprobar la tabla de Talud.
  if (tipo === 'empuje') continue;
  if (tipo === 'circulo') {
    test('Círculo · ' + id, () => {
      const { xc, yc, R, ...d } = datos;
      const { resultado, errores } = calcularCirculo(datos);
      if (!resultado) return assert.ok(errores.length);
      const entrada = { ...inicial.talud, ...d, fsMinimo: d.kh ? 1.1 : 1.5, profundidadMax: d.profundidadMax ?? d.H };
      revisar('muro-talud-0', memorias.talud(entrada, { ...resultado, xc, yc, R }));
    });
    continue;
  }
  test('Desarrollo · ' + id, () => {
    const d = { ...inicial[tipo], ...(tipo === 'armado' && { kh: 0 }), ...datos };
    if (d.hiladas) d.hiladas = d.hiladas.map(h => ({ desfase: 0, ...h }));
    const { ok, entrada, resultado } = calcular(tipo, d);
    if (tipo === 'armado') {
      const invalido = /^arm-(mal-|(?:07|09|12|15|16|23|25|26|27|35|41|42|51|61|65)$)/.test(id);
      assert.equal(ok, !invalido);
      if (invalido) return;
    } else if (!ok) return assert.match(id, /mal|gra-08|gav-(03|10|19)/);
    revisar('muro-' + tipo + '-0', memorias[tipo](entrada, resultado));
  });
}

for (const kh of [0, 0.1]) for (const ru of [0, 0.2]) test(`Dovelas · kh=${kh}, ru=${ru}`, () => {
  const { entrada, resultado } = calcular('talud', { ...inicial.talud, kh, ru });
  const { dovelas } = detalleDovelas(entrada, resultado);
  assert.equal(dovelas.length, entrada.dovelas);
  const suma = k => dovelas.reduce((s, a) => s + a[k], 0);
  assert.equal(suma('resistente') / suma('motor'), resultado.FS);
});

test('La tabla impresa reproduce el equilibrio de Bishop y la cabecera de las diez columnas', () => {
  for (const kh of [0, 0.1]) {
    const { entrada, resultado } = calcular('talud', { ...inicial.talud, kh, ru: 0.2, dovelas: 200 });
    const html = memorias.talud(entrada, resultado);
    const tabla = html.split('<table class="dovelas">')[1].split('</table>')[0];
    assert.equal(tabla.split('</thead>')[0].match(/<th /g).length, 10);
    const filas = Array.from(tabla.matchAll(/<tr><td>(\d+)<\/td>(.*?)<\/tr>/g), m =>
      Array.from(m[2].matchAll(/<td[^>]*>([^<]*)<\/td>/g), c => Number(c[1].replace('−', '-'))));
    assert.equal(filas.length, 200);
    const suma = i => filas.reduce((s, fila) => s + fila.at(i), 0);
    assert.ok(Math.abs(suma(-1) / suma(-2) - resultado.FS) < 1e-6);
  }
});

test('La verificación de flexión usa el acero provisto de cada elemento', () => {
  const { momentoNominal } = require('../../frava-viga/src/calc/flexion');
  const { entrada, resultado } = calcular('armado', inicial.armado);
  const html = memorias.armado(entrada, resultado);
  const pasos = revisar('muro-armado-0', html);
  for (const e of [resultado.pantalla, resultado.puntera, resultado.talonZapata]) {
    const { phiMn, et } = momentoNominal({ ...entrada, b: 1000, d: e.d }, e.AsProvisto);
    assert.ok(html.includes(`φMn = ${phiMn.toFixed(2)} kN·m/m, εt = ${et.toFixed(2 - Math.ceil(Math.log10(et)))}`));
    assert.ok(html.includes(`φMn ≥ Mu = ${e.Mu.toFixed(2)}`));
    assert.ok(pasos.some(p => p[0] === 'Momento resistente' && +p[3] === +phiMn.toPrecision(5)));
  }
});
