const assert = require('node:assert/strict');
const test = require('node:test');
const { calcularAduccion, leerPerfil } = require('../src/calc/aduccion');
const { memoriaAduccionHtml } = require('../src/draw/memoriaAduccion');
const { svgPerfilAduccion, svgPresionesAduccion } = require('../src/draw/perfilAduccion');
const { variablesAduccion } = require('../src/ui/variablesDiseno');

const cerca = (valor, esperado) => assert.ok(Math.abs(valor - esperado) <= 1e-4 * Math.abs(esperado), `${valor} ≠ ${esperado}`);
const base = { perfil: [[0, 100], [500, 88], [1000, 80]], Q: 5, D: 0.1 };

test('lee perfiles de Excel con separadores mixtos y coma decimal', () => {
  assert.deepEqual(leerPerfil('0;3000\n100,5 2990,2'), [[0, 3000], [100.5, 2990.2]]);
  assert.deepEqual(leerPerfil('0\t3000\r\n\r\n200 ; 2990'), [[0, 3000], [200, 2990]]);
  assert.equal(calcularAduccion({ ...base, perfil: leerPerfil('0;100\n100;') }).ok, false);
  assert.equal(calcularAduccion({ ...base, perfil: leerPerfil('0;100\n0;90') }).ok, false);
});

test('interpola cuatro cámaras y reinicia ambas líneas', () => {
  const r = calcularAduccion({ perfil: [[0, 3000], [2000, 2700]], Q: 3, D: 0.1, clase: '9' });
  assert.ok(r.ok, r.errores.join('\n'));
  assert.equal(r.camaras.length, 4);
  // La tubería arranca 0,60 + 0,10 = 0,70 m bajo el nivel inicial.
  // Primera cámara: (72 − 0,70)/0,15 = 475,333 m; luego 72/0,15 = 480 m entre cámaras.
  r.camaras.forEach(({ x, cota }, i) => {
    cerca(x, 475.333333 + 480 * i);
    cerca(cota, 3000 - 72 * (i + 1));
    const [aguasArriba, aguasAbajo] = r.puntos.filter((p) => p.x === x);
    cerca(aguasArriba.pEst, 72);
    assert.equal(aguasAbajo.pEst, 0);
    assert.equal(aguasAbajo.pDin, 0);
  });
  assert.match(r.avisos.join(' '), /estudio detallado/i);
});

test('detecta ventosas y purgas en los extremos locales', () => {
  const r = calcularAduccion({ ...base, perfil: [[0, 100], [100, 90], [200, 93], [300, 85], [400, 80]] });
  assert.ok(r.ok);
  assert.deepEqual(r.valvulasAire.map(({ x, D }) => [x, D]), [[200, 0.05]]);
  assert.deepEqual(r.purgas.map(({ x, D }) => [x, D]), [[100, 0.1]]);
  const profundo = calcularAduccion({ ...base, inicial: 115, presionTrabajo: 100,
    perfil: [[0, 100], [100, 90], [200, 93], [300, 85], [400, 80]] });
  assert.deepEqual(profundo.valvulasAire, []);
});

test('selecciona el menor diámetro viable y ofrece una combinación de carga exacta', () => {
  const r = calcularAduccion({ perfil: [[0, 100], [250, 95], [500, 94]], Q: 5 });
  assert.ok(r.ok, r.errores.join('\n'));
  assert.equal(r.D, 0.1016);
  const [a, b] = r.combinacion.tramos;
  assert.equal(a.hasta, b.desde);
  assert.deepEqual([a.D, b.D], [0.1016, 0.0762]);
  cerca(a.hf + b.hf, r.entrada.H);
  assert.match(r.combinacion.cita, /criterio de la app/);
});

test('informa errores y usa el caudal de Población apropiado para el destino', () => {
  assert.match(calcularAduccion({ ...base, llegada: 100 }).errores.join(' '), /carga disponible/);
  const pequeno = calcularAduccion({ ...base, D: 0.02 });
  assert.equal(pequeno.ok, false);
  assert.match(pequeno.avisos.join(' '), /Presión dinámica ≥ 2/);
  assert.match(calcularAduccion({ ...base, Q: 1000, D: undefined }).errores.join(' '), /Más cercano/);
  const poblacion = { Qmaxd: 4, Qmaxh: 6 };
  assert.equal(calcularAduccion({ ...base, Q: undefined, poblacion }).entrada.Q, 4);
  assert.equal(calcularAduccion({ ...base, Q: undefined, poblacion, destino: 'red' }).entrada.Q, 6);
});

test('la memoria cita la norma, muestra estiaje e indica si no hay observaciones', () => {
  const r = calcularAduccion({ ...base, estiaje: 5, E: 3e8, e: 0.005 });
  assert.ok(r.ok);
  const html = memoriaAduccionHtml(r);
  assert.match(html, /NB 689/);
  assert.match(html, /Reglamento/);
  assert.match(html, /0\.28 en el Reglamento, p\. 148; 0\.2785 constante SI/);
  assert.match(html, /Celeridad equivalente/);
  assert.match(html, /Cambio climático/);
  assert.doesNotMatch(html, /preliminar/i);
  assert.match(html, /Sin observaciones\./);
  assert.match(memoriaAduccionHtml(calcularAduccion({ ...base, estiaje: 4 })), /<h2>\d+\. Observaciones<\/h2>/);
  assert.match(svgPerfilAduccion(r), /Piezométrica/);
  assert.match(svgPresionesAduccion(r), /Mínima dinámica: 2 m.c.a./);
});

test('el optimizador solo puede mover clase y diámetros impuestos', () => {
  assert.deepEqual(variablesAduccion({}).map(({ campo }) => campo), ['presionTrabajo']);
  assert.deepEqual(variablesAduccion({ Dmm: '100', D2mm: '76.2' }).map(({ campo }) => campo),
    ['presionTrabajo', 'Dmm', 'D2mm']);
});

test('la memoria limita la precisión visible y muestra trazabilidad del método usado', () => {
  const r = calcularAduccion({
    perfil: [[0, 3000], [600, 2940], [700, 2945], [1600, 2850], [1700, 2853], [4000, 2670]],
    Q: 4.5, D: 0.0762,
  });
  assert.ok(r.ok);
  const html = memoriaAduccionHtml(r);
  const contenido = html.replace(/<[^>]+>/g, ' ');
  assert.doesNotMatch(contenido, /\d+[,.]\d{6,}/);
  assert.match(html, /Celeridad no calculada: falta el espesor de la tubería e/);
  assert.match(html, /Pérdida por Hazen-Williams<\/th><td class="n">[\d.,]+<\/td><td>m<\/td>/);
  assert.doesNotMatch(html, /Pérdida por Darcy-Weisbach/);
  assert.match(html, /Exageración vertical ≈ \d+\.\d×/);
  assert.match(svgPresionesAduccion(r), /CRP-4/);
  assert.match(svgPresionesAduccion(r), /1\+000/);

  const dw = memoriaAduccionHtml(calcularAduccion({ ...base, metodo: 'dw' }));
  assert.match(dw, /Pérdida por Darcy-Weisbach<\/th><td class="n">[\d.,]+<\/td><td>m<\/td>/);
  assert.doesNotMatch(dw, /Pérdida por Hazen-Williams/);
});

test('Prioriza tres quiebres sin instalar ventosas y muestra pendientes con signo', () => {
  const perfil = [[0,100],[100,99],[200,97],[300,90],[400,81],[500,69]];
  const r = calcularAduccion({ ...base, perfil, Q: 1 });
  assert.ok(r.ok, r.errores.join());
  assert.deepEqual(r.quiebres.map(p => p.x), [200,400,300]);
  assert.deepEqual(r.quiebres[0], { x: 200, cota: r.puntos[2].tubo, antes: -2, despues: -7 });
  assert.equal(r.valvulasAire.length, 0);
  const avisos = r.avisos.filter(a => a.includes('2.4.5.3 (1)'));
  assert.equal(avisos.length, 1);
  assert.match(avisos[0], /200.*400.*300/);
  assert.match(memoriaAduccionHtml(r), /Cambios de pendiente a revisar[\s\S]*Antes \(%\)[\s\S]*Después \(%\)/);
  assert.deepEqual(calcularAduccion(base).quiebres, []);
  assert.doesNotMatch(calcularAduccion(base).avisos.join(), /2\.4\.5\.3/);
});

test('Detecta la subida que se suaviza y excluye ambos extremos de una meseta alta', () => {
  const perfil = [[0,100],[100,80],[200,86],[300,88],[400,88],[500,60]];
  const r = calcularAduccion({ ...base, perfil, destino: 'red' });
  assert.deepEqual(r.valvulasAire.map(p => p.x), [300]);
  assert.deepEqual(r.quiebres.map(p => [p.x,p.antes,p.despues]), [[200,6,2]]);
  assert.equal(r.purgas[0].D, .1);
  assert.match(memoriaAduccionHtml(r), /100 mm es criterio del proyectista/);
});
