const test = require('node:test');
const assert = require('node:assert/strict');
const { inicial } = require('../src/ui/datos');
const { calcular } = require('../tools/memorias_muro');
const { planoMuroDxf, planoMuroHtml } = require('../src/draw/planosMuro');
const { calcularCirculo } = require('../src/calc/talud');
const { memoriaGavionHtml } = require('../src/draw/memoriaGavion');

test('El contorno del voladizo sigue la pantalla hasta la puntera y conserva el área de hormigón', () => {
  const d = inicial.voladizo;
  const salida = calcular('voladizo', d);
  const dxf = planoMuroDxf('voladizo', salida);
  const contornos = [...dxf.matchAll(/  8\nS-CONC\n100\nAcDbPolyline\n 90\n8\n 70\n1\n((?: 10\n[^\n]+\n 20\n[^\n]+\n){8})/g)];
  assert.equal(contornos.length, 1);
  const puntos = [...contornos[0][1].matchAll(/ 10\n(.+)\n 20\n(.+)\n/g)]
    .map(([, x, y]) => [x, y].map(v => +Number(v).toFixed(9)));
  assert.deepEqual(puntos, [[0, 0], [3.8, 0], [3.8, .5], [1.25, .5], [1.25, 5], [1, 5], [.8, .5], [0, .5]]);
  const area = puntos.reduce((s, [x, y], i) => {
    const [u, v] = puntos[(i + 1) % puntos.length];
    return s + (x * v - y * u) / 2;
  }, 0);
  assert.ok(Math.abs(area - salida.resultado.Wmuro / d.gammaHormigon) < 1e-9);
});

test('La lámina A3 y el DXF reflejan la misma verificación y el sismo cuando corresponde', () => {
  const { OBRAS } = require('../src/ui/menu');
  const obras = OBRAS.filter(o => o.entregables.includes('Plano'));
  assert.deepEqual(obras.map(o => o.id), ['voladizo', 'armado', 'gravedad', 'gavion', 'talud']);
  for (const { id: tipo } of obras) {
    const d = inicial[tipo];
    const salida = calcular(tipo, d), r = salida.resultado;
    for (const generar of [planoMuroHtml, planoMuroDxf]) {
      const plano = generar(tipo, salida);
      for (const texto of ['FRAVA Muro v', 'Indicadas', 'VISTA ISOMÉTRICA', 'ISO 128', 'SECCIÓN']) {
        assert.ok(plano.includes(texto), texto);
      }
      assert.equal(plano.includes('No cumple'), !r.cumple);
      if (r.sismo) {
        for (const valor of [r.sismo.FSv.toFixed(2), r.sismo.FSd.toFixed(2), r.sismo.sigmaMax.toFixed(1)]) {
          assert.ok(plano.includes(valor));
        }
      }
      for (const j of r.juntas ?? []) assert.ok(plano.includes('Junta bajo hilada ' + j.hilada));
    }
  }
});

test('El círculo indicado conserva centro y radio en un ARC nativo', () => {
  const entrada = { ...inicial.talud, xc: 0, yc: 16, R: 17 };
  const salida = calcularCirculo(entrada);
  const dxf = planoMuroDxf('circulo', { entrada, ...salida });
  assert.match(dxf, /ARC\n[^]*C-TOPO-SLIP\n100\nAcDbCircle\n 10\n0\n 20\n16\n 30\n0\n 40\n17\n100\nAcDbArc/);
  assert.ok(dxf.includes('FS = ' + salida.resultado.FS.toFixed(3)));
});

test('La memoria redondea la fricción sin modificar la entrada', () => {
  const { entrada, resultado } = calcular('gavion', inicial.gavion);
  const html = memoriaGavionHtml(entrada, resultado);
  assert.ok(html.includes('0.5095'));
  assert.ok(!html.includes(String(inicial.gavion.mu)));
  assert.equal(entrada.mu, inicial.gavion.mu);
});

test('Un cálculo inválido no permite generar planos', () => {
  const salida = calcular('voladizo', { ...inicial.voladizo, B: 0 });
  for (const generar of [planoMuroHtml, planoMuroDxf]) assert.throws(() => generar('voladizo', salida), /Corrige/);
});

test('Los diagramas usan las presiones estáticas y la tabla no lleva escala', () => {
  for (const tipo of ['voladizo', 'gravedad']) {
    const caso = calcular(tipo, { ...inicial[tipo], q: 0 });
    const html = planoMuroHtml(tipo, caso);
    const diagrama = html.match(/<g data-vista="PRESIONES ESTÁTICAS">([\s\S]*?)<\/g>/)[1];
    for (const clave of ['sigmaMin', 'sigmaMax']) {
      assert.ok(diagrama.includes(caso.resultado.estatico[clave].toFixed(2)));
    }
    assert.doesNotMatch(html, /data-vista="ESTABILIDAD EXTERIOR"|Relleno · q =/);
    assert.match(html, /stroke="#B9AC94" stroke-width="0.13"/);
  }
});

test('La salida para PDF y SVG conserva el contenido anterior al cambio de color DXF', () => {
  const meta = { fecha: '04/12/2026' };
  const html = planoMuroHtml('voladizo', calcular('voladizo', inicial.voladizo), meta);
  assert.equal(require('node:crypto').createHash('sha256').update(html).digest('hex'),
    '3bd6ddddf1b3c7ef700bd2474f395ddd7fb3ec3eaa8b7c2031a1bdb0ce6fda99');
});
