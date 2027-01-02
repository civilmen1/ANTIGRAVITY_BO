const test = require('node:test');
const assert = require('node:assert/strict');
const { calcular, inicial, baseMedianera: d } = require('../src/ui/datos');
const { OBRAS } = require('../src/ui/menu');
const { calcularMedianera, esfuerzosEnlace } = require('../src/calc/medianera');
const { disenoZapata, llevarDiseno, vacio } = require('../src/ui/datosCostos');
const { acerosZapataCsv, despieceZapata } = require('../src/draw/acerosZapata');
const { mapasZapata } = require('../src/draw/mapasZapata');
const { memoriaMedianeraHtml, resumenMedianera } = require('../src/draw/memoriaMedianera');
const { vistaZapata, datosPlanoZapata, planoZapataHtml, planoZapataDxf } = require('../src/draw/planosZapata');

const cerca = (x, y) => assert.ok(Math.abs(x - y) < 1e-8, x + ' ≠ ' + y);

test('Equilibrio vertical y cierre de momento en C2 para ambas combinaciones', () => {
  const r = calcularMedianera(d).resultado;
  cerca(r.R1 + r.R2, d.PD1 + d.PL1 + d.PD2 + d.PL2);
  cerca(r.R1 * (d.s - r.e), (d.PD1 + d.PL1) * d.s);
  for (const t of r.casos) {
    cerca(esfuerzosEnlace(t, d.s + d.a1).M, 0);
    cerca(esfuerzosEnlace(t, t.xm).V, 0);
    cerca(esfuerzosEnlace(t, d.B1).M, (t.R - t.P) * (d.s + d.a1 - d.B1));
  }
  assert.ok(r.viga.inferior.cumpleFisuracion);
  assert.equal(r.viga.inferior.barras, 4);
  assert.equal(r.viga.cortante.s, 250);
});

test('Rechaza excentricidad nula y contacto entre zapatas', () => {
  assert.match(calcularMedianera({...d, a1: d.B1 / 2}).errores[0], /aislada/);
  assert.match(calcularMedianera({...d, s: 2.7}).errores[0], /combinada/);
});

test('Comparación con dos columnas conserva el peso exacto de la planilla y el veredicto', () => {
  for (const qadm of [230, 150]) {
    const datos = {...d, qadm};
    const caso = calcular('medianera', datos);
    const a = disenoZapata({ origen: 'medianera', datos }).resultado;
    assert.deepEqual(a.condiciones, { columnas: 2, PD: 1300, PL: 700 });
    assert.equal(a.cumple, qadm === 230);
    cerca(a.partidas.find(p => p.clave === 'acero').cantidad, despieceZapata(caso).total);
    assert.equal(acerosZapataCsv(caso).trim().split('\n').length, 11);
  }
});

test('Ruta medianera desde menú y formulario hasta verificaciones, mapas y documentos', () => {
  assert.equal(OBRAS[OBRAS.findIndex(o => o.id === 'combinada') + 1].id, 'medianera');
  const caso = calcular('medianera', {...d, B1: '1,6', disipacion: 'DMO'});
  const { entrada, resultado: r } = caso;
  assert.ok(r.cumple);
  cerca(r.rigidez.minimo, 5 / 30);
  assert.ok(resumenMedianera(entrada, r).verificaciones.every(f => f[3] === 'Cumple'));
  const mapas = mapasZapata('medianera', caso);
  assert.equal(mapas.length, 2);
  for (const m of mapas) {
    assert.ok(m.limite && m.decimales === 2);
    const valor = m.valores[m.ys.indexOf(m.punto.y)][m.xs.indexOf(m.punto.x)];
    if (m.id === 'presion') cerca(valor, r.q1);
    else assert.ok(valor > 0 && valor <= 1);
  }
  for (const id of ['planta', 'perfil', '3d']) assert.match(vistaZapata(caso, id), /<svg/);
  for (const doc of [memoriaMedianeraHtml(entrada, r), planoZapataHtml(caso), planoZapataDxf(caso)]) {
    assert.match(doc, /lindero/i);
    assert.doesNotMatch(doc, /NaN|undefined|Infinity/);
  }
});

test('Desarrollo verificable con fisuración, cortante de cálculo y unión interior con gancho', () => {
  const { revisar } = require('../../frava-canal/test/desarrollo');
  for (const cambios of [{}, { fy: 500 }, { hv: .6, s: 8, disipacion: 'DMI' }, { B2: 1.9, h1: .4, diametro: 20 }]) {
    const { entrada, resultado } = calcular('medianera', { ...d, ...cambios });
    const pasos = revisar('zapata-medianera-0', memoriaMedianeraHtml(entrada, resultado));
    assert.equal(pasos.filter(([nombre]) => nombre === 'Cortante crítico').length, 2);
  }
});

test('La zapata interior no recibe el alivio y la viga mantiene el anclaje a fy completa', () => {
  const r = calcularMedianera({ ...d, PD2: 60, PL2: 40, B1: 2.2 }).resultado;
  assert.ok(!r.levantamiento.cumple && !r.cumple);
  cerca(r.entradaInterior.PD, 60 + r.Wv / 2 + r.sobre);
  cerca(r.viga.anclajeExterior.ldh, 282.24);
  assert.match(r.avisos.join(' '), /levantamiento/);
});

test('La comparación recibe ambas soluciones con las mismas cargas y sin precios', () => {
  const m = calcular('medianera', d);
  const c = calcular('combinada', { ...inicial.combinada, PL1: d.PL1, PL2: d.PL2 });
  const primera = llevarDiseno(vacio, 'combinada', c.entrada, c.resultado);
  const salida = llevarDiseno(primera, 'medianera', m.entrada, m.resultado);
  const [combinada, medianera] = salida.alternativas;
  assert.deepEqual(medianera.condiciones, combinada.condiciones);
  assert.equal(medianera.origen, 'medianera');
  assert.ok(medianera.partidas.every(p => p.precio == null));
  assert.equal(medianera.partidas[1].cantidad.toFixed(1), acerosZapataCsv(m).trim().split(',').at(-1));
});

test('La isométrica contiene todas las piezas y el acero queda dentro de cada proyección', () => {
  for (const datos of [d, { ...d, hv: .6, s: 8, disipacion: 'DMI' }]) {
    const caso = calcular('medianera', datos);
    const [planta, perfil, iso, seccion] = datosPlanoZapata(caso).grupos;
    const acero = v => v.trazos.filter(t => t.capa === 'S-CONC-RBAR');
    const cantidad = despieceZapata(caso).filas.reduce((n, f) => n + f.cantidad, 0);
    assert.equal(acero(iso).length, cantidad);
    for (const vista of [planta, perfil, seccion]) {
      const cajas = vista.trazos.filter(t => t.capa === 'S-CONC');
      for (const { puntos } of acero(vista)) for (const [x, y] of puntos) {
        assert.ok(cajas.some(({ puntos: [[a,b], , [c,h]] }) => x >= a && x <= c && y >= b && y <= h));
      }
    }
  }
});
