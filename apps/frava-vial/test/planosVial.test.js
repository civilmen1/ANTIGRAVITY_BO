const test = require('node:test');
const assert = require('node:assert/strict');
const { dxfLaminaComun } = require('../../frava-canal/src/draw/dxfLamina');
const { DG14, TESA, EJ53 } = require('../src/ui/datos');
const { calcularPlanos, datosPlanoVial, planoVialHtml, planoVialDxf } = require('../src/draw/planosVial');
const { landXmlVial, dxfCivilVial } = require('../src/draw/civil3dVial');

const entrada = { tipo: 'cajon', hidraulica: { ...DG14, nCeldas: 3, Q: 18 },
  estructura: { ...TESA, luz: DG14.B, altura: DG14.D, celdas: 3 } };
const modelo = calcularPlanos(entrada);

test('Corte y perfil A3 con isométrica confinada a su ventana', () => {
  for (const vista of ['seccion', 'perfil']) {
    const datos = datosPlanoVial(modelo, vista);
    const { dxf } = dxfLaminaComun(datos);
    assert.match(dxf, /CAJETIN_FRAVA/);
    assert.match(planoVialHtml(modelo, vista), /FRAVA Vial v/);
    const isos = datos.grupos.filter(v => v.trazos.some(t => t.capa === 'C-ANNO-ISOM'));
    assert.equal(isos.length, 1);
    for (const v of isos) {
      assert.ok(v.rotulos.some(t => t.valor === 'Sin escala'));
      for (const t of v.trazos) {
        assert.ok(['C-ANNO-ISOM', 'S-CONC-RBAR'].includes(t.capa));
        for (const [x, y] of t.puntos) {
          assert.ok(Math.abs(x - v.centro[0]) < v.ancho / 2 && Math.abs(y - v.centro[1]) < v.alto / 2);
        }
      }
    }
  }
});

test('Civil 3D conserva las tres celdas y el orden N E en los cuatro cuadrantes', () => {
  for (const azimut of [30, 120, 210, 300]) {
    const geo = { este: 400000, norte: 8000000, azimut };
    const xml = landXmlVial(modelo, geo);
    assert.equal(xml.match(/<RectPipe /g).length, 3);
    assert.equal(xml.match(/<Invert /g).length, 6);
    const [, salida] = [...xml.matchAll(/<Center>(.*?)<\/Center>/g)];
    const [n, e] = salida[1].split(' ').map(Number);
    const a = azimut * Math.PI / 180;
    assert.ok(Math.abs(e - geo.este - DG14.L * Math.sin(a)) < .001);
    assert.ok(Math.abs(n - geo.norte - DG14.L * Math.cos(a)) < .001);
    assert.equal(dxfCivilVial(modelo, geo).match(/AcDb3dPolyline\n/g).length, 3);
  }
});

test('Rechaza cálculos inválidos y geometrías incompatibles', () => {
  for (const cambio of [{ luz: 2 }, { altura: 2 }, { celdas: 2 }]) {
    assert.throws(() => calcularPlanos({ ...entrada, estructura: { ...entrada.estructura, ...cambio } }), /coincidir/);
  }
  assert.throws(() => calcularPlanos({ tipo: 'cuneta', datos: { ...EJ53, h: -1 } }));
});

test('La cuneta comparte tirante y escala entre HTML y DXF', () => {
  const caso = calcularPlanos({ tipo: 'cuneta', datos: EJ53 });
  const { escala } = datosPlanoVial(caso, 'seccion');
  for (const texto of [planoVialDxf(caso, 'seccion'), planoVialHtml(caso, 'seccion')]) {
    assert.ok(texto.includes('y = ' + caso.agua.y.toFixed(3) + ' m'));
    assert.ok(texto.includes('1:' + escala));
  }
});

test('Armadura de ambas caras con recubrimientos distintos y cierre nativo del hormigón', () => {
  const [v] = datosPlanoVial(modelo, 'seccion').grupos;
  const barras = v.trazos.filter(t => t.capa === 'S-CONC-RBAR');
  assert.equal(barras.length, 4 + 2 * (entrada.estructura.celdas + 1));
  const losas = barras.filter(t => t.puntos[0][1] === t.puntos[1][1]);
  const exterior = v.trazos.find(t => t.capa === 'S-CONC');
  const y0 = exterior.puntos[0][1];
  const inferior = modelo.resistencia.elementos.losaInferior.caras;
  const rec = modelo.estructura.recubrimientos;
  const alturas = losas.map(t => (t.puntos[0][1] - y0) * v.factor).sort((a, b) => a - b);
  assert.ok(Math.abs(alturas[0] - (rec.losaInferiorExterior + inferior.exterior.barra.diam / 2) / 1000) < 1e-9);
  assert.ok(Math.abs(alturas[1] - modelo.estructura.espesorLosaInferior
    + (rec.losaInferiorInterior + inferior.interior.barra.diam / 2) / 1000) < 1e-9);
  const dxf = planoVialDxf(modelo, 'seccion');
  assert.equal(dxf.match(/S-CONC\n100\nAcDbPolyline\n 90\n4\n 70\n1\n/g).length, 4);
});

test('La salida para PDF y SVG conserva el contenido anterior al cambio de color DXF', () => {
  const meta = { fecha: '04/12/2026' };
  const html = planoVialHtml(modelo, 'seccion', meta);
  assert.equal(require('node:crypto').createHash('sha256').update(html).digest('hex'),
    '0204f5cbc06f55a625b10c6a12f6596a0244abcb71f75754a8a741ab4b2e56b6');
});
