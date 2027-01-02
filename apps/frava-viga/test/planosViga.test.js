const test = require('node:test');
const assert = require('node:assert/strict');
const { calcular, inicial } = require('../src/ui/datos');
const { armadoViga, acerosVigaCsv } = require('../src/draw/acerosViga');
const { datosPlanoViga, planoVigaHtml, planoVigaDxf } = require('../src/draw/planosViga');

function ejemplo(luz = 6, f = {}, c = {}) {
  return armadoViga(luz, calcular('flexion', { ...inicial.flexion, ...f }),
    calcular('cortante', { ...inicial.cortante, ...c }));
}

test('La planilla suma los pesos antes de redondear y omite los estribos innecesarios', () => {
  assert.equal(acerosVigaCsv(ejemplo()), [
    'Posicion,Diametro_mm,Cantidad,Longitud_m,Peso_kg',
    'Inferior,16,5,6.00,47.4', 'Estribo,10,28,1.28,22.1', 'Total,,,,69.4', '',
  ].join('\n'));
  const sin = ejemplo(3, { Mu: 40, diametro: 12 }, { Vu: 25, diametro: 12 });
  assert.doesNotMatch(acerosVigaCsv(sin), /Estribo/);
  assert.match(planoVigaHtml(sin), /Sin estribos por cálculo/);
});

test('Los estribos quedan centrados a la separación del motor incluso en luces múltiplos de s', () => {
  for (const luz of [6, 6.6]) {
    const armado = ejemplo(luz);
    const [, v] = datosPlanoViga(armado).grupos;
    const xs = v.trazos.filter(t => t.capa === 'S-CONC-RBAR' && t.puntos[0][0] === t.puntos[1][0])
      .map(t => t.puntos[0][0] * v.factor);
    assert.equal(xs.length, luz === 6 ? 28 : 31);
    assert.equal(xs[0], -xs.at(-1));
    assert.ok(Math.abs(xs[1] - xs[0] - .22) < 1e-9);
  }
});

test('El PDF y el DXF contienen el armado adoptado y los datos de diseño', () => {
  const a = ejemplo(5, { barras: 4 });
  const html = planoVigaHtml(a), dxf = planoVigaDxf(a);
  assert.equal(html.match(/<circle /g).length, 4);
  assert.equal(dxf.match(/\nCIRCLE\n/g).length, 4);
  for (const texto of [html, dxf]) {
    for (const dato of ['4 Ø16', 'φMn', 'φVn', 'Indicadas', 'ACI 318-08, según NSR-10 Título C',
      'El acero superior y los portaestribos no se calculan.', 'FRAVA Viga v']) assert.ok(texto.includes(dato), dato);
    assert.doesNotMatch(texto, /undefined|NaN|preliminar/i);
  }
});

test('Rechaza luz inválida, errores de ambos motores, secciones distintas y flexión sin armado', () => {
  assert.throws(() => ejemplo(0), /luz/);
  assert.throws(() => ejemplo(6, { Mu: -1 }), /Mu/);
  assert.throws(() => ejemplo(6, {}, { Vu: -1 }), /Vu/);
  assert.throws(() => ejemplo(6, {}, { h: 600 }), /misma sección/);
  assert.throws(() => ejemplo(6, { Mu: 900 }), /sin armado|no tiene armado/);
});

test('La T usa el centroide en cortante y conserva el perímetro real y las columnas de barras', () => {
  const { inicialV2, calcularSeccion } = require('../src/ui/datos');
  const { cortanteAlma } = require('../src/draw/acerosViga');
  const f = calcularSeccion('flexionT', { ...inicialV2.flexionT, n1: 4, n2: 2, separacionCapas: 35 });
  const c = calcular('cortante', cortanteAlma(f, { Vu: 380, fyt: 350, ramas: 4 }));
  const a = armadoViga(8, f, c);
  assert.equal(a.c.d, f.resultado.d);
  assert.equal(c.entrada.h, 580);
  assert.match(acerosVigaCsv(a), /Inferior,25,6,8.00,.*\nEstribo,10,\d+,1.48,/);
  const [v] = datosPlanoViga(a).grupos;
  const barras = v.trazos.filter(t => t.puntos.length === 1).map(t => t.puntos[0]);
  assert.deepEqual(barras.slice(4).map(p => p[0]), [barras[0][0], barras[3][0]]);
  assert.ok(Math.abs((barras[4][1] - barras[0][1]) * v.factor - .06) < 1e-9);
  for (const texto of [planoVigaHtml(a), planoVigaDxf(a)]) {
    assert.match(texto, /Ancho de ala efectivo según C.8.12/);
    assert.match(texto, /4 \+ 2 en dos capas/);
    assert.doesNotMatch(texto, /undefined|NaN/);
  }
  assert.doesNotMatch(planoVigaHtml(ejemplo()), /Ancho de ala efectivo/);
});

test('Las dos salidas comparten la planilla y la jaula calculada', () => {
  for (const a of [ejemplo(), ejemplo(3, { Mu: 40, diametro: 12 }, { Vu: 25, diametro: 12 })]) {
    const html = planoVigaHtml(a, { proyecto: 'Vigas' }), dxf = planoVigaDxf(a, { proyecto: 'Vigas' });
    const iso = html.match(/<g data-vista="VISTA ISOMÉTRICA">([\s\S]*?)<\/g>/)[1];
    assert.equal(iso.match(/stroke="#B52323"/g).length, a.n1 + a.n2 + a.cantidad);
    assert.deepEqual([...new Set([...html.matchAll(/font-size="([\d.]+)"/g)].map(m => +m[1]))].sort(), [2.5, 3.5, 5, 7]);
    for (const salida of [html, dxf]) {
      assert.ok(salida.includes('SIN NOMBRE DE PROYECTO'));
      assert.ok(salida.includes('PLANILLA DE ACEROS'));
      for (const fila of acerosVigaCsv(a).trim().split('\n').slice(1)) {
        for (const valor of fila.split(',').filter(Boolean)) assert.ok(salida.includes(valor), valor);
      }
    }
  }
});

test('La salida para PDF y SVG incluye la nota de anclaje, gancho y empalme', () => {
  const meta = { fecha: '04/12/2026' };
  const html = planoVigaHtml(ejemplo(), meta);
  assert.ok(html.includes('Estribos Ø10 c/22 cm'));
  assert.equal(require('node:crypto').createHash('sha256').update(html).digest('hex'),
    'e0881c49d40f4b361c06ee00b93c01db67a7d2449e1d8fc1cad55d2012367a3b');
});
