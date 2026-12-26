const test = require('node:test');
const assert = require('node:assert/strict');
const { G, tiranteNormal, tiranteCritico } = require('../src/calc/canal');
const { clasificarPerfil, metodoDirecto, metodoTramosFijos } = require('../src/calc/remanso');
const { svgPerfil, memoriaRemansoHtml } = require('../src/draw/perfilRemanso');

const base = { seccion: 'rectangular', dims: { b: 3 }, Q: 1, n: 0.025, S0: 0.0005 };
const normal = (e) => tiranteNormal({ ...e, ...e.dims, diametro: e.dims.D, S: e.S0 });
const critico = (e) => tiranteCritico({ ...e, ...e.dims, diametro: e.dims.D });

test('clasifica los doce perfiles de flujo gradualmente variado', () => {
  for (const [tipo, S0, yn, yc, casos] of [
    ['M', 0.001, 2, 1, [[3, 1], [1.5, 2], [0.5, 3]]],
    ['S', 0.001, 1, 2, [[3, 1], [1.5, 2], [0.5, 3]]],
    ['C', 0.001, 1.0005, 1, [[1.5, 1], [0.5, 3]]],
    ['H', 0, null, 1, [[1.5, 2], [0.5, 3]]],
    ['A', -0.001, null, 1, [[1.5, 2], [0.5, 3]]],
  ]) {
    for (const [y, zona] of casos) {
      assert.deepEqual(clasificarPerfil({ S0, yn, yc, y }), { tipo, zona });
    }
  }
});

test('paso estándar reproduce el tirante del método directo y conserva energía', () => {
  const yn = normal(base);
  const yc = critico(base);
  for (const [y1, y2] of [[1.5 * yn, 1.2 * yn], [0.9 * yn, 0.7 * yn], [0.5 * yc, 0.7 * yc]]) {
    const tramos = 20;
    const directo = metodoDirecto({ ...base, y1, y2, tramos });
    const dx = directo.filas.at(-1).x / tramos;
    const fijo = metodoTramosFijos({ ...base, y1, dx, tramos });
    assert.equal(fijo.aviso, null);
    assert.equal(fijo.filas.length, tramos + 1);
    assert.ok(Math.abs(fijo.filas.at(-1).y - y2) < 0.001);
    assert.equal(fijo.L, Math.abs(dx * tramos));
    for (let i = 1; i < fijo.filas.length; i++) {
      const a = fijo.filas[i - 1];
      const b = fijo.filas[i];
      const residuo = b.E - a.E + dx * ((a.Sf + b.Sf) / 2 - base.S0);
      assert.ok(Math.abs(residuo) < 1e-6, `Tramo ${i}: residuo ${residuo} m`);
      assert.equal(b.dx, dx);
      assert.equal(b.x, i * dx);
      assert.equal(Math.sign(b.y - yc), Math.sign(y1 - yc));
    }
  }
});

test('Bresse verifica la fórmula con Chézy y acota el directo con Manning (10 %)', () => {
  const e = { ...base, dims: { b: 200 }, Q: 100 };
  const yn = normal(e);
  const q = e.Q / e.dims.b;
  const yc = Math.cbrt(q ** 2 / G);
  const y1 = 1.5 * yn;
  const y2 = 1.05 * yn;
  const ym = (y1 + y2) / 2;
  // Chow (1959), cap. 10, método de Bresse. Chézy constante al tirante medio, con R ≈ y.
  const C = ym ** (1 / 6) / e.n;
  const ynChezy = Math.cbrt(q ** 2 / (C ** 2 * e.S0));
  const u1 = y1 / ynChezy;
  const u2 = y2 / ynChezy;
  const eta = (yc / ynChezy) ** 3;
  // La integral de 1/(u³ − 1) se obtiene por fracciones parciales.
  const bresse = (u) => Math.log(u - 1) / 3 - Math.log(u * u + u + 1) / 6
    - Math.atan((2 * u + 1) / Math.sqrt(3)) / Math.sqrt(3);
  const Lb = ynChezy / e.S0 * (u1 - u2 + (1 - eta) * (bresse(u1) - bresse(u2)));
  const { L } = metodoDirecto({ ...e, y1, y2, tramos: 200 });

  // Simpson compuesto de dx/dy = (dE/dy)/(S0 − Sf) para ambas leyes de fricción.
  function simpson(pendienteFriccion) {
    const integrando = (y) => (1 - q ** 2 / (G * y ** 3)) / (e.S0 - pendienteFriccion(y));
    const subintervalos = 20000;
    const h = (y1 - y2) / subintervalos;
    let suma = integrando(y2) + integrando(y1);
    for (let i = 1; i < subintervalos; i++) {
      suma += (i % 2 === 0 ? 2 : 4) * integrando(y2 + i * h);
    }
    return h * suma / 3;
  }

  const LsimpsonChezy = simpson((y) => q ** 2 / (C ** 2 * y ** 3));
  const errorChezy = Math.abs(Lb - LsimpsonChezy) / LsimpsonChezy;
  assert.ok(errorChezy < 0.001, `Bresse: ${Lb.toFixed(2)} m. Simpson con Chézy: ${LsimpsonChezy.toFixed(2)} m. Diferencia: ${(100 * errorChezy).toFixed(4)} %.`);

  const { b } = e.dims;
  const Lsimpson = simpson((y) => {
    const A = b * y;
    const R = A / (b + 2 * y);
    return (e.Q * e.n / A) ** 2 / R ** (4 / 3);
  });
  const errorSimpson = Math.abs(L - Lsimpson) / Lsimpson;
  const detalleSimpson = `Simpson con Manning: ${Lsimpson.toFixed(2)} m. Diferencia: ${(100 * errorSimpson).toFixed(4)} %.`;
  assert.ok(errorSimpson < 0.001, `Directo: ${L.toFixed(2)} m. ${detalleSimpson}`);

  // Verificación de orden de magnitud entre Chézy y Manning, con C calibrado en ym.
  // Bresse da 1274 m y el directo 1371.6 m, una diferencia del 7.7 % respecto al directo.
  const error = Math.abs(L - Lb) / L;
  assert.ok(error < 0.10, `Directo: ${L.toFixed(2)} m. Bresse: ${Lb.toFixed(2)} m. Diferencia: ${(100 * error).toFixed(2)} %. ${detalleSimpson}`);
});

test('las cuatro secciones calculan M1 y M2 con ambos métodos y filas finitas', () => {
  for (const [seccion, dims] of [
    ['trapezoidal', { b: 3, z: 1 }], ['rectangular', { b: 3 }],
    ['triangular', { z: 2 }], ['circular', { D: 3 }],
  ]) {
    const e = { ...base, seccion, dims };
    const yn = normal(e);
    const yc = critico(e);
    for (const [zona, y1, y2] of [
      [1, 1.5 * yn, 1.2 * yn],
      [2, yc + (yn - yc) * 0.3, yc + (yn - yc) * 0.65],
    ]) {
      const directo = metodoDirecto({ ...e, y1, y2 });
      const tramos = 20;
      const fijo = metodoTramosFijos({ ...e, y1, dx: directo.filas.at(-1).x / tramos, tramos });
      for (const r of [directo, fijo]) {
        assert.deepEqual(r.perfil, { tipo: 'M', zona }, seccion);
        assert.equal(r.filas.length, tramos + 1, seccion);
        assert.ok(r.filas.every(({ muro, ...numericos }) =>
          Object.values(numericos).every(Number.isFinite) && Number.isFinite(muro.altura)), seccion);
      }
    }
  }
});

test('valida los datos y detiene el paso fijo al alcanzar el límite crítico', () => {
  const yn = normal(base);
  const yc = critico(base);
  const y1 = 0.9 * yn;
  const datos = { ...base, y1, y2: 0.75 * yn };
  assert.throws(() => metodoDirecto({ ...datos, Q: 0 }), /caudal/);
  assert.throws(() => metodoDirecto({ ...datos, n: -1 }), /rugosidad/);
  assert.throws(() => metodoDirecto({ ...datos, y2: NaN }), /tirante final/);
  assert.throws(() => metodoDirecto({ ...datos, y1: yn }), /distinto/);
  assert.throws(() => metodoDirecto({ ...datos, y2: 1.1 * yn }), /asintótica/);
  assert.throws(() => metodoDirecto({ ...datos, y2: 0.9 * yc }), /crítico/);
  assert.throws(() => metodoDirecto({
    ...datos, seccion: 'circular', dims: { D: 3 }, y2: 0.938 * 3,
  }), /0\.938/);
  const r = metodoTramosFijos({ ...base, y1, dx: 20, tramos: 50 });
  assert.match(r.aviso, /crítico/);
  assert.ok(r.filas.length > 1 && r.filas.length < 51);
  assert.ok(r.filas.every((f) => f.y > r.yc));
});

test('el SVG y la memoria incluyen el perfil, las referencias y la tabla completa', () => {
  const yn = normal(base);
  const directa = metodoDirecto({ ...base, y1: 1.5 * yn, y2: 1.2 * yn });
  const horizontal = metodoTramosFijos({ ...base, S0: 0, y1: 1, dx: -10, tramos: 2 });
  for (const r of [directa, horizontal]) {
    const svg = svgPerfil(r, { ancho: 480, alto: 200 });
    const html = memoriaRemansoHtml(r, { proyecto: 'A < B' });
    assert.match(svg, /viewBox="0 0 480 200"/);
    assert.match(svg, /Esc\. V = .* × H/);
    assert.match(svg, /stroke-dasharray="1 4"/);
    assert.equal(svg.includes('stroke-dasharray="7 4"'), r.yn !== null);
    assert.match(html, /size:A4/);
    assert.ok(html.includes(svgPerfil(r)));
    assert.match(html, /A &lt; B/);
    assert.equal(html.match(/<th scope="row">\d+<\/th>/g).length, r.filas.length);
    assert.doesNotMatch(svg + html, /undefined|NaN|null/);
  }
});

test('ambos métodos de remanso entregan el muro de cada fila y localizan el máximo', () => {
  const { alturaMuro } = require('../src/calc/canal');
  const yn = normal(base);
  const entrada = { ...base, y1: 1.5 * yn, tramos: 20 };
  const directo = metodoDirecto({ ...entrada, y2: 1.2 * yn });
  const fijo = metodoTramosFijos({ ...entrada, dx: directo.filas.at(-1).x / entrada.tramos });
  for (const r of [directo, fijo]) {
    for (const { y, muro } of r.filas) {
      assert.deepEqual(muro, alturaMuro(base.Q, y));
      assert.ok(Number.isFinite(muro.altura) && muro.altura > y);
      assert.ok(Math.abs(muro.altura * 20 - Math.round(muro.altura * 20)) < 1e-9);
    }
    const [maximo] = r.muros;
    assert.equal(maximo.altura, Math.max(...r.filas.map(({ muro }) => muro.altura)));
    assert.equal(r.filas.find(({ x }) => x === maximo.x).muro.altura, maximo.altura);
  }
});
