const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularAforo, resolverCarga, resolverAbertura, resolverLongitud, disenarParshall, perfilCreager } = require('../src/calc/aforos');
const { memoriaAforoHtml } = require('../src/draw/memoriaAforo');

function cerca(valor, esperado, tolerancia) {
  assert.ok(Math.abs(valor - esperado) <= tolerancia, `${valor} debe aproximarse a ${esperado}`);
}

const datosCompuerta = { tipo: 'compuerta', a: 0.30, y1: 1.20, b: 1, Cc: 0.61 };

test('Francis aplica la longitud efectiva de la cresta', () => {
  const entrada = { tipo: 'francis', L: 1, h: 0.20 };
  const libre = calcularAforo(entrada);
  assert.equal(libre.ok, true);
  cerca(libre.Q, 0.16457, 1e-4);
  const contraido = calcularAforo({ ...entrada, N: 2 });
  assert.equal(contraido.ok, true);
  cerca(contraido.Le, 0.96, 1e-12);
  cerca(contraido.Q, 0.96 * libre.Q, 1e-12);
  assert.equal(contraido.coeficientes[0].estado, 'VERIFICADO');
});

test('Compuerta calcula velocidad, descarga y tirante contraído', () => {
  const Cv = 0.960 + 0.0979 * (0.30 / 1.20);
  const Cd = 0.61 * Cv / Math.sqrt(1 + (0.61 * 0.30) / 1.20);
  const Q = Cd * 1.0 * 0.30 * Math.sqrt(2 * 9.81 * 1.20);
  const resultado = calcularAforo(datosCompuerta);
  assert.equal(resultado.ok, true);
  cerca(resultado.Cv, Cv, 1e-3);
  cerca(resultado.Cd, Cd, 1e-3);
  cerca(resultado.Q, Q, 1e-3);
  cerca(resultado.y2, 0.61 * 0.30, 1e-12);
});

test('Orificios circular y rectangular usan su área y permiten editar Cd', () => {
  const h = 0.4;
  for (const [dimensiones, area] of [
    [{ forma: 'circular', diametro: 0.2 }, Math.PI * 0.1 ** 2],
    [{ forma: 'rectangular', ancho: 0.5, alto: 0.2, Cd: 0.65 }, 0.1],
  ]) {
    const r = calcularAforo({ tipo: 'orificio', h, ...dimensiones });
    assert.equal(r.ok, true);
    cerca(r.A, area, 1e-12);
    cerca(r.Q, (dimensiones.Cd ?? 0.61) * area * Math.sqrt(2 * 9.81 * h), 1e-12);
  }
});

test('Parshall convierte a SI y aumenta el caudal con la carga y la garganta', () => {
  const entrada = { tipo: 'parshall', W: 0.3048, Ha: 0.30 };
  const Q = 4 * (0.30 / 0.3048) ** 1.522 * 0.0283168;
  const resultado = calcularAforo(entrada);
  assert.equal(resultado.ok, true);
  cerca(resultado.Q, Q, 1e-10);
  assert.ok(calcularAforo({ ...entrada, Ha: 0.35 }).Q > resultado.Q);
  assert.ok(calcularAforo({ ...entrada, W: 0.6096 }).Q > resultado.Q);
});

test('Parshall acepta las gargantas especificadas y avisa al superar su límite', () => {
  for (const [pies, limite] of [
    [0.25, 0.5], [0.5, 0.6], [0.75, 0.6], [1, 0.7], [1.5, 0.7],
    [2, 0.7], [3, 0.7], [4, 0.7], [5, 0.7], [6, 0.7], [7, 0.7], [8, 0.7],
  ]) {
    const entrada = { tipo: 'parshall', W: pies * 0.3048, Ha: 0.30 };
    const libre = calcularAforo({ ...entrada, Hb: limite * 0.30 });
    assert.equal(libre.ok, true);
    const avisos = pies === 0.25 ? ['E = 12 a 18 pulg. según USBR; se adopta 18'] : [];
    assert.deepEqual(libre.avisos, avisos);
    const sumergido = calcularAforo({ ...entrada, Hb: (limite + 0.01) * 0.30 });
    assert.equal(sumergido.ok, true);
    assert.equal(sumergido.Q, libre.Q);
    assert.deepEqual(sumergido.avisos, [...avisos, 'Flujo sumergido: el caudal libre sobrestima; corregir según USBR']);
  }
});

const datosCarga = [
  [{ tipo: 'orificio', forma: 'rectangular', ancho: 0.5, alto: 0.3 }, 0.40],
  [{ tipo: 'francis', L: 1, N: 2 }, 0.20],
  [{ tipo: 'thomson' }, 0.30],
  [{ tipo: 'parshall', W: 0.3048 }, 0.30],
];

for (const [datos, h] of datosCarga) {
  test(`La carga inversa reproduce el caudal de ${datos.tipo}`, () => {
    const directo = calcularAforo({ ...datos, h });
    assert.equal(directo.ok, true);
    const inverso = resolverCarga({ ...datos, Q: directo.Q });
    assert.equal(inverso.ok, true);
    cerca(inverso.h, h, 1e-6);
    const verificacion = calcularAforo({ ...datos, h: inverso.h });
    cerca(verificacion.Q, directo.Q, 1e-6);
  });
}

test('La abertura inversa reproduce el caudal de la compuerta', () => {
  const { a, ...datos } = datosCompuerta;
  const directo = calcularAforo(datosCompuerta);
  const inverso = resolverAbertura({ ...datos, Q: directo.Q });
  assert.equal(inverso.ok, true);
  cerca(inverso.a, a, 1e-6);
  cerca(calcularAforo({ ...datos, a: inverso.a }).Q, directo.Q, 1e-6);
});

test('Valida las condiciones de las ecuaciones y los caudales inversos alcanzables', () => {
  assert.equal(calcularAforo({ ...datosCompuerta, a: 1.20 }).ok, false);
  assert.equal(calcularAforo({ tipo: 'thomson', h: 0 }).ok, false);
  assert.equal(calcularAforo({ tipo: 'parshall', W: 0.2, Ha: 0.3 }).ok, false);
  const orificio = { tipo: 'orificio', diametro: 0.4 };
  assert.deepEqual(calcularAforo({ ...orificio, h: 0.19 }).errores,
    ['h debe ser mayor que la mitad de la altura del orificio']);
  assert.equal(resolverCarga({ ...orificio, Q: 0.001 }).ok, false);
  assert.equal(resolverCarga({ tipo: 'francis', L: 1, N: 2, Q: 100 }).ok, false);
  assert.equal(resolverAbertura({ ...datosCompuerta, Q: 100 }).ok, false);
});

test('La memoria genera HTML A4 y SVG para todas las estructuras', () => {
  const resultados = datosCarga.map(([datos, h]) => calcularAforo({ ...datos, h }));
  resultados.push(calcularAforo(datosCompuerta), calcularAforo({ tipo: 'orificio', diametro: 0.2, h: 0.3 }));
  for (const r of resultados) {
    assert.equal(r.ok, true);
    const html = memoriaAforoHtml(r, { proyecto: 'Riego <piloto>', fecha: '2026-12-04' });
    assert.doesNotMatch(html, /undefined|NaN|null/);
    assert.match(html, /size:A4/);
    assert.match(html, /<svg/);
    assert.match(html, /m³\/s/);
    assert.match(html, /Riego &lt;piloto&gt;/);
  }
  const sumergido = calcularAforo({ tipo: 'parshall', W: 0.3048, Ha: 0.3, Hb: 0.25 });
  assert.match(memoriaAforoHtml(sumergido), /Flujo sumergido/);
  const inverso = resolverAbertura({ ...datosCompuerta, Q: calcularAforo(datosCompuerta).Q });
  const htmlInverso = memoriaAforoHtml(inverso);
  assert.match(htmlInverso, /Caudal solicitado Q/);
  assert.match(htmlInverso, /Resultados<\/h2>\s*<table><tr><th scope="row">Abertura a/);
});

const datosCreager = { tipo: 'creager', L: 10, h: 1, Hd: 1, N: 0, Ka: 0.10, C: 2.18 };
const datosCrestaAncha = { tipo: 'crestaAncha', b: 2, Lc: 1, h: 0.30 };
const datosLateral = { tipo: 'lateral', B: 2, P: 0.5, Q1: 2, y1: 1, L: 1 };

test('Creager calcula caudal, longitud efectiva y perfil WES', () => {
  const r = calcularAforo(datosCreager);
  assert.equal(r.ok, true);
  cerca(r.Le, 9.8, 1e-12);
  cerca(r.Q, 21.364, 21.364e-9);
  assert.ok(r.avisos.includes('Velocidad de llegada despreciada (H = h)'));
  assert.equal(r.coeficientes[0].fuente, 'Valor introducido por el usuario');
  cerca(resolverCarga({ ...datosCreager, Q: r.Q }).h, 1, 1e-6);
  const perfil = perfilCreager(2);
  assert.equal(perfil.length, 17);
  assert.deepEqual(perfil[0], { x: 0, y: 0 });
  cerca(perfil.at(-1).x, 3.2, 1e-12);
  cerca(perfil.at(-1).y, 3.2 ** 1.85 / (2 * 2 ** 0.85), 1e-12);
  assert.deepEqual(r.perfil, perfilCreager(1));
  assert.equal(calcularAforo({ ...datosCreager, h: 50 }).ok, false);
});

test('Creager y cresta ancha incorporan la velocidad de llegada', () => {
  for (const [datos, ancho, clave] of [
    [datosCreager, datosCreager.L, 'He'],
    [datosCrestaAncha, datosCrestaAncha.b, 'H'],
  ]) {
    const P = 4;
    const r = calcularAforo({ ...datos, P });
    assert.equal(r.ok, true);
    assert.ok(r[clave] > r.h);
    cerca(r[clave], r.h + (r.Q / (ancho * (P + r.h))) ** 2 / (2 * 9.81), 1e-9);
    cerca(r.Cv, (r[clave] / r.h) ** 1.5, 1e-12);
    cerca(resolverCarga({ ...datos, P, Q: r.Q }).h, r.h, 1e-6);
    if (r.tipo === 'creager') cerca(r.Q, datos.C * r.Le * r.He ** 1.5, 1e-9);
    else cerca(r.Cd, 0.93 + 0.10 * r.H / datos.Lc, 1e-12);
  }
  assert.match(calcularAforo({ ...datosCreager, P: 2 }).avisos.join(' '), /P\/Hd < 3/);
  assert.match(calcularAforo({ ...datosCreager, Hd: 2 }).avisos.join(' '), /He ≠ Hd/);
  assert.match(calcularAforo({ ...datosCrestaAncha, P: 0, Cd: 10 }).errores.join(' '), /no converge/);
});

test('Cresta ancha calcula flujo crítico y advierte extrapolación y sumergencia', () => {
  const r = calcularAforo(datosCrestaAncha);
  assert.equal(r.ok, true);
  cerca(r.Cd, 0.96, 1e-12);
  cerca(r.Q, 0.537874, 1e-5);
  cerca(resolverCarga({ ...datosCrestaAncha, Q: r.Q }).h, 0.30, 1e-6);
  assert.match(calcularAforo({ ...datosCrestaAncha, h2: 0.25 }).avisos.join(' '), /Flujo sumergido/);
  assert.match(calcularAforo({ ...datosCrestaAncha, Lc: 5 }).avisos.join(' '), /Cd extrapolado/);
  const usuario = calcularAforo({ ...datosCrestaAncha, Lc: 5, Cd: 0.85 });
  assert.equal(usuario.Cd, 0.85);
  assert.doesNotMatch(usuario.avisos.join(' '), /Cd extrapolado/);
});

test('De Marchi reproduce la integración independiente y la ecuación cerrada', () => {
  const r = calcularAforo({ ...datosLateral, Cm: 0.6 });
  assert.equal(r.ok, true);
  cerca(r.Q, 0.65615, 1e-4);
  cerca(r.y2, 1.02925, 1e-4);
  const { E } = r;
  const { P, B } = datosLateral;
  const phi = (y) => ((2 * E - 3 * P) / (E - P)) * Math.sqrt((E - y) / (y - P))
    - 3 * Math.asin(Math.sqrt((E - y) / (E - P)));
  cerca((3 * B / (2 * r.Cm)) * (phi(r.y2) - phi(r.y1)), 1, 1e-9);

  const seleccionado = calcularAforo(datosLateral);
  cerca(seleccionado.Cm, 0.56481, 1e-4);
  cerca(seleccionado.Q, 0.61622, 1e-4);
  const inverso = resolverLongitud({ ...datosLateral, L: undefined, Cm: 0.6, Q: 0.65615 });
  assert.equal(inverso.ok, true);
  assert.equal(inverso.variableResuelta, 'L');
  assert.equal(inverso.Qobjetivo, 0.65615);
  cerca(inverso.L, 1, 1e-3);
  cerca(inverso.Q, 0.65615, 1e-9);
});

test('De Marchi valida el régimen, la cresta y el caudal disponible', () => {
  assert.match(calcularAforo({ ...datosLateral, y1: 0.5 }).errores[0], /y1 debe ser mayor/);
  assert.match(calcularAforo({ ...datosLateral, Q1: 8 }).errores[0], /Régimen supercrítico/);
  assert.match(calcularAforo({ ...datosLateral, L: 3, Cm: 0.6 }).errores[0], /vierte todo el caudal/);
  assert.equal(resolverLongitud({ ...datosLateral, Q: 2 }).ok, false);
  assert.match(resolverCarga(datosLateral).errores[0], /Tipo de aforo incompatible/);
});

test('Las memorias nuevas presentan las nueve secciones y sus fuentes', () => {
  for (const [datos, nombre, fuente] of [
    [datosCreager, /Vertedero de cimacio Creager \(perfil WES\)/, /Design of Small Dams/],
    [datosCrestaAncha, /Vertedero de cresta ancha/, /Bos/],
    [datosLateral, /Vertedero lateral \(De Marchi\)/, /Subramanya/],
  ]) {
    const r = calcularAforo(datos);
    assert.equal(r.ok, true);
    const html = memoriaAforoHtml(r);
    assert.match(html, nombre);
    assert.match(html, fuente);
    assert.match(html, /Trazabilidad/);
    assert.match(html, /viewBox="0 0 320 130"/);
    assert.doesNotMatch(html, /undefined|NaN|null|vista isométrica/);
    assert.deepEqual([...html.matchAll(/<h2>(\d)\./g)].map((m) => m[1]), ['1', '2', '3', '4', '5', '6', '7', '8', '9']);
    if (r.tipo === 'creager') {
      const tabla = html.match(/<caption>Perfil WES aguas abajo<\/caption>[\s\S]*?<tbody>([\s\S]*?)<\/tbody>/);
      assert.equal([...tabla[1].matchAll(/<tr>/g)].length, 5);
    }
  }
});

test('los aforos dimensionan el muro aguas arriba cuando se conoce el tirante', () => {
  const vertederos = [{ tipo: 'francis', L: 1, h: 0.2 }, { tipo: 'thomson', h: 0.3 },
    datosCreager, datosCrestaAncha];
  for (const entrada of vertederos) {
    const sinP = calcularAforo(entrada);
    assert.deepEqual(sinP.muros, []);
    assert.ok(sinP.avisos.includes('Sin P no se calcula el muro aguas arriba'));
  }
  const P = 1;
  for (const entrada of [...vertederos.map((e) => ({ ...e, P })), datosCompuerta, datosLateral]) {
    const r = calcularAforo(entrada);
    assert.ok(r.ok, r.errores.join(' '));
    const [{ altura, tirante }] = r.muros;
    assert.equal(tirante, entrada.y1 ?? P + (r.He ?? r.h));
    assert.ok(Number.isFinite(altura) && altura > tirante);
    assert.ok(Math.abs(altura * 20 - Math.round(altura * 20)) < 1e-9);
  }
  assert.deepEqual(calcularAforo({ tipo: 'orificio', forma: 'circular', diametro: 0.1, h: 0.3 }).muros, []);
});

test('Parshall usa las dimensiones USBR en SI y verifica la altura útil', () => {
  const r = calcularAforo({ tipo: 'parshall', W: 0.3048, Ha: 0.30 });
  for (const [letra, pulgadas] of Object.entries({ A: 54, B: 52.875, D: 33.25, E: 36, N: 9 })) {
    assert.ok(Math.abs(r.dimensiones[letra] - pulgadas * 0.0254) < 1e-9, letra);
  }
  assert.equal(r.muros[0].altura, r.dimensiones.E);
  assert.equal(r.muros[0].estado, 'VERIFICADO');
  assert.match(r.muros[0].fuente, /Fig\. 8-9/);
  const chica = calcularAforo({ tipo: 'parshall', W: 0.0762, Ha: 0.30 });
  assert.equal(chica.dimensiones.M, null);
  assert.ok(chica.avisos.includes('E = 12 a 18 pulg. según USBR; se adopta 18'));
  const alta = calcularAforo({ tipo: 'parshall', W: 0.1524, Ha: 0.55 });
  assert.ok(alta.avisos.includes('La carga Ha supera la altura útil de pared: elegir una garganta mayor'));
});

const canalIca = { Q: 0.7892874328707523, b: 0.92, z: 1.5, S: 0.0005, n: 0.013, H: 1.20 };

test('Diseño Parshall de Ica elige 2 pies y calcula remanso, cotas y regla', () => {
  const r = disenarParshall(canalIca);
  assert.equal(r.ok, true);
  assert.equal(r.candidatas.length, 12);
  const menor = r.candidatas.find(({ W }) => W === 1.5 * 0.3048);
  assert.equal(menor.descartada, true);
  assert.match(menor.motivo, /Q fuera del rango.*USBR Fig. 8-9/);
  const { W, Ha, Hb, St, X, y_arriba, p, BL } = r.recomendada;
  assert.equal(W, 0.6096);
  assert.equal(St, 0.70);
  cerca(r.yn, 0.55, 0.005);
  cerca(Ha, 0.682072, 1e-5);
  cerca(Hb, 0.70 * Ha, 1e-12);
  cerca(X, r.yn - Hb, 1e-12);
  cerca(y_arriba, X + Ha, 1e-12);
  cerca(p, y_arriba - r.yn, 1e-12);
  cerca(BL, canalIca.H - y_arriba, 1e-12);
  assert.match(r.avisos.join(' '), /por debajo del criterio USBR/);
  assert.equal(r.cotas.E1, 100);
  cerca(r.cotas.E2, 100 + X, 1e-12);
  cerca(r.cotas.nivelAgua, r.cotas.E2 + Ha, 1e-12);
  assert.equal(r.regla.length, 11);
  cerca(r.regla[0].Q, 0.42 * 0.0283168, 1e-12);
  assert.deepEqual(r.regla.at(-1), { Q: canalIca.Q, Ha });
  assert.ok(r.regla.slice(1).every((fila, i) => fila.Q > r.regla[i].Q && fila.Ha > r.regla[i].Ha));
  assert.match(memoriaAforoHtml(r), /Gargantas candidatas[\s\S]+Regla Ha–Q/);
});

test('Diseño Parshall aplica St y cotas del usuario y conserva los avisos por garganta', () => {
  const r = disenarParshall({ ...canalIca, St: 0.66, Qmin: 0.05, E1: 120 });
  cerca(r.recomendada.X, 0.10, 0.005);
  assert.equal(r.regla[0].Q, 0.05);
  assert.equal(r.cotas.E1, 120);
  assert.match(disenarParshall({ ...canalIca, St: 0.8 }).avisos.join(' '), /St mayor que el límite USBR/);
  const ancho = disenarParshall({ ...canalIca, b: 3 });
  assert.equal(ancho.recomendada.W, 0.6096);
  assert.match(ancho.avisos.join(' '), /W fuera de b\/3 a 2b\/3.*no verificado/);
  assert.equal(ancho.recomendada.X, 0);
  assert.ok(ancho.avisos.includes('La cresta puede ir a nivel del fondo'));
});

test('Diseño Parshall conserva las causas de descarte cuando ninguna garganta sirve', () => {
  const r = disenarParshall({ ...canalIca, H: 0.1 });
  assert.equal(r.ok, false);
  assert.ok(r.candidatas.every(({ descartada, motivo }) => descartada && motivo));
  assert.deepEqual(r.regla, []);
  assert.equal(disenarParshall({ ...canalIca, Qmin: 2 }).ok, false);
  assert.equal(disenarParshall({ ...canalIca, Qmin: 0.01 }).ok, false);
});

const datosVillon = { tipo: 'lateralVillon', b: 2, z: 1, n: 0.015, S: 0.001, a: 0.85, L: 6, y1: 1.05 };

test('Villón reproduce las referencias derivadas del ejemplo de la p. 95', () => {
  for (const [cambios, Q1, Q0, y0, Qv] of [
    [{}, 5.03688, 5.79228, 0.970167, 0.755400],
    [{ dL: 0.5 }, 5.03688, 5.81531, 0.969782, 0.778428],
    [{ taludCresta: 1 }, 5.03688, 5.84708, 0.960777, 0.810197],
    [{ coeficienteM: 'bazin' }, 5.03688, 5.78177, 0.971859, 0.744892],
    [{ coeficienteM: 'bazin', taludCresta: 1 }, 5.03688, 5.83742, 0.962509, 0.800533],
    [{ z: 0 }, 2.83412, 3.57847, 0.969139, 0.744346],
  ]) {
    const r = calcularAforo({ ...datosVillon, ...cambios });
    assert.equal(r.ok, true);
    for (const [clave, esperado] of Object.entries({ Q1, Q0, y0, Qv })) {
      cerca(r[clave], esperado, esperado * 1e-4);
    }
    assert.equal(r.perfilDesde, 'aguas abajo');
    assert.equal(r.k, cambios.taludCresta ? 1.12 : 1);
    assert.deepEqual(r.perfil.map(({ x }) => x), Array.from({ length: 13 }, (_, i) => i / 2));
  }

  const r = calcularAforo({ ...datosVillon, z: 0 });
  const equivalente = calcularAforo({
    tipo: 'lateral', B: 2, P: 0.85, L: 6, Q1: 3.57847, y1: 0.969139,
    Cm: 1.5 * (0.434 + 0.21 * 0.15 ** 2),
  });
  cerca(equivalente.Q, r.Qv, r.Qv * 0.005);
  assert.ok(calcularAforo({ ...equivalente.entrada, tipo: 'lateral', Cm: undefined })
    .avisos.some((aviso) => aviso.includes('Equivalencia: m = (2/3)·Cm')));
  assert.equal(equivalente.avisos.length, 0);
});

test('Villón resuelve longitud, interpola k y valida el régimen en ambas secciones', () => {
  const entrada = { ...datosVillon, taludCresta: 0.5, coeficienteM: 0.44, dL: 0.03 };
  const directo = calcularAforo(entrada);
  cerca(directo.k, 1.07, 1e-12);
  cerca(directo.m, 0.44, 1e-12);
  const inverso = resolverLongitud({ ...entrada, L: undefined, Qv: directo.Qv });
  assert.equal(inverso.ok, true);
  cerca(inverso.L, 6, 1e-12);
  cerca(inverso.Qv, directo.Qv, 1e-6);
  assert.equal(resolverLongitud({ ...entrada, Qv: 10 }).ok, false);
  assert.equal(calcularAforo({ ...entrada, taludCresta: 4.1 }).ok, false);
  assert.deepEqual(resolverLongitud({ ...entrada, Q1: 20, Qv: 0.5 }).errores,
    ['Régimen supercrítico: elige regimen = supercrítico']);
  for (const cambio of [{ Q1: 20 }, { Q1: 5, dL: 6, coeficienteM: 2 }]) {
    assert.deepEqual(calcularAforo({ ...datosVillon, ...cambio }).errores,
      ['Régimen supercrítico: elige regimen = supercrítico']);
  }
});

test('Villón aplica los valores seleccionados y documenta ambos pasos de cálculo', () => {
  const sinVertido = calcularAforo({ ...datosVillon, a: undefined, y1: undefined, Q1: 5 });
  assert.equal(sinVertido.ok, true);
  assert.equal(sinVertido.entrada.a, sinVertido.yn);
  assert.equal(sinVertido.entrada.y1, sinVertido.yn);
  assert.equal(sinVertido.Qv, 0);
  assert.ok(sinVertido.avisos.some((aviso) => aviso.includes('deja de verter')));
  const r = calcularAforo(datosVillon);
  cerca(r.comparacion.Qv, 0.778428, 1e-6);
  assert.ok(r.avisos.some((aviso) => aviso.includes('tirante normal')));
  const html = memoriaAforoHtml(r);
  for (const texto of ['Procedimiento II', '(5.8,', '(5.9,', 'tabla 5.1', 'dL = 0.5 m',
    'Perfil cada 0.5 m', 'Rehbock', 'p. 86', 'p. 90', 'Qpasa = 1.2–1.3']) {
    assert.ok(html.includes(texto), texto);
  }
});


const datosSupercriticos = {
  tipo: 'lateralVillon', regimen: 'supercritico', b: 2, z: 0, n: 0.014, S: 0.02,
  Q0: 3, a: 0.216075, L: 6,
};

test('Villón supercrítico reproduce las referencias rectangulares y trapezoidales', () => {
  for (const [z, a, referencia] of [
    [0, 0.216075, { y0: 0.360126, F0: 2.2160, Q1: 2.564836, y1: 0.297534, Qv: 0.435164 }],
    [1, 0.191245, { y0: 0.318742, F0: 2.4482, Q1: 2.595814, y1: 0.274020, Qv: 0.404186 }],
  ]) {
    const r = calcularAforo({ ...datosSupercriticos, z, a });
    assert.equal(r.ok, true);
    for (const [clave, esperado] of Object.entries(referencia)) cerca(r[clave], esperado, esperado * 1e-4);
    assert.equal(r.yn, r.y0);
    cerca(r.entrada.a, 0.6 * r.yn, a * 1e-4);
    assert.equal(r.k, 1);
    assert.equal(r.perfilDesde, 'aguas arriba');
    assert.deepEqual(r.perfil.map(({ x }) => x), Array.from({ length: 13 }, (_, i) => i / 2));
    assert.deepEqual(r.perfil[0], { x: 0, y: r.y0, Q: r.Q0 });
    assert.deepEqual(r.perfil.at(-1), { x: 6, y: r.y1, Q: r.Q1 });
    assert.ok(r.perfil.slice(1).every((p, i) => p.y < r.perfil[i].y && p.Q < r.perfil[i].Q));
  }
  const r = calcularAforo(datosSupercriticos);
  cerca(r.comparacionPhi.phi0, 0.699201, 0.699201e-4);
  cerca(r.comparacionPhi.m, 0.458691, 0.458691e-4);
  cerca(r.comparacionPhi.Qv, 0.466009, 0.466009e-4);
  cerca(r.comparacionPhi.diferenciaPorcentual, 7.1, 0.05);
  cerca(calcularAforo({ ...datosSupercriticos, dL: 0.001 }).Qv, 0.434990, 0.434990e-4);
  const html = memoriaAforoHtml(r);
  for (const texto of ['Régimen supercrítico', 'Perfil cada 0.5 m desde el extremo aguas arriba',
    'Procedimiento I con φ₀', 'lámina lineal', 'Diferencia respecto a la integración']) assert.ok(html.includes(texto), texto);
});

test('Villón supercrítico valida el control, detecta el cambio de régimen y resuelve L', () => {
  assert.match(calcularAforo({ ...datosSupercriticos, Q0: undefined }).errores[0], /Q0 aguas arriba es obligatorio/);
  assert.match(calcularAforo({ ...datosSupercriticos, y0: 1 }).errores[0], /control aguas arriba debe ser supercrítico/);
  assert.deepEqual(calcularAforo({
    ...datosSupercriticos, b: 0, z: 1, y0: 0.3, a: 0, dL: 1, coeficienteM: 3,
  }).errores, ['El flujo pasa a subcrítico dentro del vertedero (resalto); fuera de alcance']);
  const inverso = resolverLongitud({ ...datosSupercriticos, Qv: 0.435164 });
  assert.equal(inverso.ok, true);
  cerca(inverso.L, 6, 6e-4);
  cerca(inverso.Qv, 0.435164, 1e-6);
  const parcial = calcularAforo({ ...datosSupercriticos, L: 0.105 });
  assert.deepEqual(parcial.perfil.at(-1), { x: 0.105, y: parcial.y1, Q: parcial.Q1 });
  const seco = calcularAforo({ ...datosSupercriticos, a: undefined });
  assert.equal(seco.entrada.a, seco.yn);
  assert.equal(seco.Qv, 0);
  assert.ok(seco.avisos.some((aviso) => aviso.includes('deja de verter')));
  assert.deepEqual(seco.perfil.at(-1), { x: 6, y: seco.y0, Q: seco.Q0 });
});
