const test = require('node:test');
const assert = require('node:assert/strict');
const { revisar } = require('./desarrollo');
const { calcularCanal } = require('../src/calc/canal');
const { calcularResalto } = require('../src/calc/resalto');
const { metodoDirecto, metodoTramosFijos } = require('../src/calc/remanso');
const { calcularTransicion } = require('../src/calc/transiciones');
const { calcularInfiltracion, METODOS_INFILTRACION } = require('../src/calc/infiltracion');
const { calcularAlcantarilla } = require('../src/calc/alcantarilla');
const { calcularSifon } = require('../src/calc/sifon');
const { memoriaHtml } = require('../src/draw/memoria');
const { memoriaResaltoHtml } = require('../src/draw/memoriaResalto');
const { memoriaRemansoHtml } = require('../src/draw/perfilRemanso');
const { memoriaTransicionHtml } = require('../src/draw/memoriaTransicion');
const { memoriaInfiltracionHtml } = require('../src/draw/memoriaInfiltracion');
const { memoriaAlcantarillaHtml } = require('../src/draw/memoriaAlcantarilla');
const { memoriaSifonHtml } = require('../src/draw/memoriaSifon');

const base = {
  Q: 1,
  n: 0.025,
  S: 0.0005,
  b: 1,
  z: 1
};
for (const [seccion, dims, Q, y1] of [
         ['rectangular', { b: 2 }, 5, 0.4],
         ['trapezoidal', { b: 2, z: 0.625 }, 5, 0.4],
         ['triangular', { z: 1 }, 2, 0.5],
         ['circular', { D: 2 }, 1, 0.3],
         ['parabolica', { p: 1 }, 2, 0.4],
]) {
  test('Canal · ' + seccion, () => {
    for (const modo of ['fijo', 'eficiente']) {
      const r =
          calcularCanal({ ...base, seccion, modo, diametro: 2, p: 1, criterioBL: modo === 'fijo' ? 'practico' : 'usbr' });
      assert.ok(r.ok, r.errores?.join());
      revisar('canal-canal-0', memoriaHtml(r));
    }
  });
  test('Resalto en ambos sentidos · ' + seccion, () => {
    const e = { seccion, dims, Q };
    const r = calcularResalto({ ...e, y1 });
    for (const caso of [r, calcularResalto({ ...e, y2: r.y2 })]) {
      assert.ok(caso.ok, caso.errores.join());
      revisar('canal-resalto-0', memoriaResaltoHtml(caso));
    }
  });
}

test('Solera de mínima infiltración, geomembrana y parábola por espejo', () => {
  for (const datos
           of [{ revestimiento: 'tierra' }, { revestimiento: 'geomembrana', Q: 0.25 },
               { seccion: 'parabolica', modo: 'fijo', T: 3, H: 1 }]) {
    revisar('canal-canal-0', memoriaHtml(calcularCanal({ ...base, ...datos })));
  }
});

test('Remanso · pasos directos y fijos en ambos sentidos, sin normal en pendiente horizontal o adversa', () => {
  const e = { seccion: 'rectangular', dims: { b: 3 }, Q: 1, n: 0.025, S0: 0.0005, y1: 1, tramos: 12 };
  for (const r
           of [metodoDirecto({ ...e, y2: 1.1 }), metodoDirecto({ ...e, y2: 0.9 }),
               ...[1, -1].flatMap(dx => [0.0005, 0, -0.001].map(S0 => metodoTramosFijos({ ...e, dx, S0 })))]) {
    revisar('canal-remanso-0', memoriaRemansoHtml(r), { sinControles: true });
  }
});

test('Transición · expansión y contracción, con yc normal y dado', () => {
  const e = { ...base, Q: 5, bf: 3, nf: 0.015, bc: 5, Zc: 1.5, dh: 0.1 };
  for (const r
           of [calcularTransicion(e),
               calcularTransicion({ ...e, tipo: 'contraccion', dh: -0.1, yc: 1.02, canalTierra: true })]) {
    assert.ok(r.ok, r.errores.join());
    const pasos = revisar('canal-transiciones-0', memoriaTransicionHtml(r));
    assert.equal(pasos.filter(p => p[1].startsWith('Fr =')).length, r.secciones.length);
  }
});

test('Infiltración · cada método, criterio y revestimiento', () => {
  for (const metodo of Object.keys(METODOS_INFILTRACION))
    for (const criterioR of ['promedio', 'constante', 'final']) {
      const r = calcularInfiltracion({
        Q0: 2,
        b: 1,
        Z: 1.5,
        n: 0.025,
        S: 0.0008,
        L: 1,
        metodo,
        criterioR,
        ...(criterioR === 'final' ? { espesor: 0.1, kRevestimiento: 0.000002 } : {})
      });
      assert.ok(r.ok, r.errores.join());
      revisar('canal-infiltracion-0', memoriaInfiltracionHtml(r));
    }
});

test('Alcantarilla · altura dada y USBR', () => {
  for (const extra of [{ H: 1 }, { cobertura: 1, transicion: 'concreto' }]) {
    const r = calcularAlcantarilla({ ...base, Q: 0.5, b: 0.8, zCanal: 1, cotaA: 105.5, anchoCamino: 6, ...extra });
    assert.ok(r.ok, r.errores.join());
    revisar('canal-alcantarilla-0', memoriaAlcantarillaHtml(r));
  }
});

test('Sifón · serie comercial, diámetro dado, recubrimientos y rejilla', () => {
  for (const extra
           of [{}, { D: 0.8128, An: 2, Ag: 3, cotaTerreno: 81, cotaCauce: 80 }, { fondoBarril: 75, cotaTerreno: 81 }]) {
    const r = calcularSifon({ ...base, Z: 1, Z6: 81.3, Z5: 80.8, Z2: 80.1, Z1: 80.6, L: 80, ...extra });
    assert.ok(r.ok, r.errores.join());
    revisar('canal-sifon-0', memoriaSifonHtml(r));
  }
});

test('Casos de referencia de Canal y extremos de la tabla USBR', () => {
  const { todos } = require('./casosDxf');
  const { circulares } = require('../../../web/desarrollo');
  for (const datos of [...Object.values(todos), { ...base, Q: 100, b: 20, modo: 'fijo' }]) {
    const html = memoriaHtml(calcularCanal(datos));
    assert.deepEqual(circulares(revisar('canal-canal-0', html)), []);
    assert.match(html, /3\. Desarrollo numérico[\s\S]*4\. Resultados/);
  }
});

test('Remanso en las otras geometrías y con pasos de signo opuesto', () => {
  for (const [seccion, dims] of [['trapezoidal', { b: 2, z: 1 }], ['circular', { D: 3 }], ['triangular', { z: 1 }]]) {
    for (const dx of [-1, 1]) {
      const r = metodoTramosFijos({ seccion, dims, Q: 1, n: 0.015, S0: 0.001, y1: 1.5, dx, tramos: 3 });
      revisar('canal-remanso-0', memoriaRemansoHtml(r), { sinControles: true });
    }
  }
});
