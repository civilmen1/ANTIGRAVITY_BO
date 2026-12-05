const { test } = require('node:test');
const assert = require('node:assert/strict');
const { G } = require('../src/calc/canal');
const { calcularRapida, calcularPoza, calcularEscalonada, calcularCaidaVertical } = require('../src/calc/rapidas');
const { memoriaRapidaHtml } = require('../src/draw/memoriaRapida');

const CARABUCO = { Q: 4.46, b: 2.5, n: 0.015, S0: 0.27, y0: 0.69, dx: 0.7164, longitud: 22 * 0.7164 };
const ANEXO_3 = { Q: 0.20583255, b: 0.6, h: 0.5, l: 0.6667 };
const CAIDA = { Q: 1, b: 1, dz: 2 };

function cerca(valor, esperado, tolerancia) {
  assert.ok(Math.abs(valor - esperado) <= tolerancia, `Obtenido ${valor}, esperado ${esperado} ± ${tolerancia}`);
}

test('Carabuco: tirantes, aire, muro y balance de energía de los 22 tramos', () => {
  const r = calcularRapida({ ...CARABUCO, cotaInicio: 300 });
  assert.ok(r.ok, r.errores.join('; '));
  assert.equal(r.perfil.length, 23);
  const [inicio, primera, segunda] = r.perfil;
  const ultima = r.perfil.at(-1);
  assert.equal(inicio.d, 0.69);
  cerca(primera.x, 0.72, 0.005);
  cerca(segunda.x, 1.43, 0.005);
  cerca(ultima.x, 15.76, 0.005);
  cerca(primera.d, 0.467, 0.005);
  cerca(segunda.d, 0.406, 0.005);
  cerca(ultima.d, 0.210, 0.005);
  cerca(ultima.muro, 0.996, 0.01);
  cerca(ultima['B%'], 26.8, 0.5);
  cerca(ultima.cota, 300 - r.caida, 1e-12);
  assert.ok(ultima.muroAire > ultima.muro);
  assert.equal(r.y1, ultima.d);
  assert.equal(r.F1, ultima.F);
  assert.equal(r.V1, ultima.V);
  for (let i = 1; i < r.perfil.length; i++) {
    const a = r.perfil[i - 1];
    const b = r.perfil[i];
    const dx = b.x - a.x;
    assert.ok(b.d < a.d);
    cerca(a.E + CARABUCO.S0 * dx, b.E + (a.Sf + b.Sf) / 2 * dx, 1e-10);
  }
});

test('Rápida lisa: inicio crítico, paso por defecto y último tramo parcial', () => {
  const entrada = { Q: 4.46, b: 2.5, n: 0.015, S0: 0.27, longitud: 15.8 };
  const r = calcularRapida(entrada);
  assert.ok(r.ok, r.errores.join('; '));
  assert.equal(r.perfil.length, 23);
  assert.equal(r.perfil[0].d, r.yc);
  const parcial = calcularRapida({ ...entrada, dx: 0.7164 });
  assert.ok(parcial.ok, parcial.errores.join('; '));
  assert.equal(parcial.perfil.at(-1).x, entrada.longitud);
  assert.ok(parcial.perfil.at(-1).x - parcial.perfil.at(-2).x < 0.7164);
});

test('Anexo 3: rápida escalonada dentro del 0.2 % y avisos de régimen y aireación', () => {
  const r = calcularEscalonada({ ...ANEXO_3, alturaTotal: 1 });
  assert.ok(r.ok, r.errores.join('; '));
  for (const [clave, esperado] of Object.entries({
    yc: 0.22892, dc_onset: 0.35413, Fstar: 0.55893, LI: 2.4654, di: 0.11671,
    do: 0.10243, y90: 0.22268, muro: 0.26721,
  })) {
    cerca(r[clave], esperado, esperado * 0.002);
  }
  cerca(r.Hres, r.do * Math.cos(r.theta) + r.V ** 2 / (2 * G), 1e-12);
  assert.ok(r.avisos.some((aviso) => aviso.includes('nappe')));
  assert.ok(r.avisos.includes('El flujo no llega a airearse'));
});

const pozaConFroude = (F, opciones) => calcularPoza({ Q: F * Math.sqrt(G), b: 1, y1: 1, ...opciones });

test('USBR II: lectura e interpolación, tirante requerido y extremos', () => {
  for (const [F, relacion] of [[8, 4.2], [9, 4.25], [14.5, 4.25]]) {
    const r = pozaConFroude(F, { dn: 1 });
    assert.ok(r.ok, r.errores.join('; '));
    assert.equal(r.pozaRecomendada, 'USBR II');
    cerca(r.poza.LB / r.y2, relacion, 1e-12);
    cerca(r.deltaZ, 1.05 * r.y2 - 1, 1e-12);
    assert.ok(r.avisos.some((aviso) => aviso.startsWith('Tirante aguas abajo insuficiente')));
    assert.equal(r.avisos.some((aviso) => aviso.includes('fuera de la tabla')), F > 14);
    assert.ok(r.coeficientes.some((c) => c.fuente.includes('leído de figura, verificar')));
  }
});

test('Selección de poza según aplicabilidad, preferencia y límites', () => {
  const iv = pozaConFroude(3);
  assert.deepEqual(iv.pozasAplicables, ['USBR IV', 'SAF']);
  assert.equal(iv.pozaRecomendada, 'USBR IV');
  cerca(iv.poza.LB, 6.9 * (iv.y2 - iv.y1), 1e-12);
  assert.equal(iv.poza.bloques.cantidad, 3);
  const saf = pozaConFroude(5, { tipoPoza: 'SAF' });
  assert.equal(saf.pozaRecomendada, 'USBR II');
  assert.equal(saf.poza.tipo, 'SAF');
  cerca(saf.poza.LB, 4.5 * saf.y2 / 5 ** 0.76, 1e-12);
  cerca(saf.poza.dentellones.posicion, saf.poza.LB / 3, 1e-12);
  cerca(saf.poza.tiranteRequerido, (1.10 - 25 / 120) * saf.y2, 1e-12);
  assert.equal(pozaConFroude(8, { caida: 62 }).pozaRecomendada, 'SAF');
  assert.equal(pozaConFroude(16).pozaRecomendada, 'SAF');
  const ondular = pozaConFroude(1.5);
  assert.equal(ondular.pozaRecomendada, 'sin poza (resalto ondular)');
  assert.equal(ondular.poza, null);
  assert.ok(ondular.y2 > ondular.y1);
  assert.ok(pozaConFroude(5, { tipoPoza: 'USBR III' }).avisos
    .includes('USBR III no implementado: falta la fuente (EM-25)'));
});

test('Caída vertical: ecuaciones de Rand, longitud de resalto y escalón final', () => {
  const r = calcularCaidaVertical(CAIDA);
  assert.ok(r.ok, r.errores.join('; '));
  const D = (1 / G) ** (1 / 3) / 2;
  const y1 = 2 * 0.54 * D ** 1.275;
  const y2 = 2 * 1.66 * D ** 0.81;
  cerca(r.D, D, 1e-12);
  cerca(r.y1, y1, 1e-12);
  cerca(r.y2, y2, 1e-12);
  cerca(r.Ld, 2 * 4.30 * D ** 0.09, 1e-12);
  cerca(r.Lj, 6.9 * (y2 - y1), 1e-12);
  cerca(r.escalonFinal, y2 / 6, 1e-12);
});

test('Memorias RAP: ocho secciones, esquema, trazabilidad y fuentes', () => {
  for (const [r, fuente] of [
    [calcularRapida(CARABUCO), /Carabuco/],
    [calcularEscalonada(ANEXO_3), /Chanson/],
    [calcularCaidaVertical(CAIDA), /French/],
  ]) {
    assert.ok(r.ok, r.errores.join('; '));
    const html = memoriaRapidaHtml(r, { proyecto: 'Proyecto <RAP>' });
    assert.deepEqual([...html.matchAll(/<h2>(\d)\./g)].map((m) => m[1]), [...'12345678']);
    assert.match(html, /FC-RAP-[0-9A-F]{6}/);
    assert.match(html, /Trazabilidad/);
    assert.match(html, fuente);
    assert.match(html, /viewBox="0 0 320 130"/);
    assert.match(html, /Proyecto &lt;RAP&gt;/);
    assert.doesNotMatch(html, /undefined|NaN|null/);
    if (r.tipo === 'rapida') {
      assert.match(html, /Rocha/);
      assert.match(html, /French/);
      assert.match(html, /Poza al pie/);
      const cuerpo = html.match(/<table class="perfil">[\s\S]*?<tbody>([\s\S]*?)<\/tbody>/)[1];
      assert.deepEqual([...cuerpo.matchAll(/<tr><td class="n">([^<]+)/g)].map((m) => m[1]),
        [0, 5, 10, 15, 20, 22].map((i) => r.perfil[i].x.toFixed(3)));
    }
  }
});

test('Los motores informan errores de entrada y de ausencia de raíz', () => {
  assert.equal(calcularRapida({ ...CARABUCO, dx: 0 }).ok, false);
  assert.equal(calcularRapida({ ...CARABUCO, S0: 0.0001, y0: 0.4 }).ok, false);
  assert.equal(calcularEscalonada({ ...ANEXO_3, ce: 1 }).ok, false);
  assert.equal(calcularCaidaVertical({ ...CAIDA, dz: 0 }).ok, false);
});

test('las rápidas y la caída entregan alturas de muro según la fuente de cada obra', () => {
  const { bordoLibreUSBR, AVISO_MURO_POZA } = require('../src/calc/canal');
  const lisa = calcularRapida(CARABUCO);
  const pie = lisa.muros.find(({ nombre }) => nombre === 'Muro de la rápida (pie)');
  cerca(pie.altura, 0.997, 0.01);
  const saf = calcularRapida({ ...CARABUCO, tipoPoza: 'SAF' });
  assert.equal(saf.muros.at(-1).altura, saf.poza.tiranteRequerido + saf.y2 / 3);
  assert.ok(!saf.avisos.includes(AVISO_MURO_POZA));
  const escalonada = calcularEscalonada(ANEXO_3);
  assert.equal(escalonada.muros[0].altura, escalonada.muro);
  const caida = calcularCaidaVertical(CAIDA);
  const { BL } = bordoLibreUSBR(CAIDA.Q, caida.y2);
  assert.equal(caida.muros.at(-1).altura, Math.ceil((caida.y2 + BL) / 0.05) * 0.05);
  const usbrIV = pozaConFroude(3);
  for (const r of [caida, lisa, usbrIV]) {
    const { altura, fuente } = r.muros.at(-1);
    assert.match(fuente, /Linings for Irrigation Canals/);
    assert.ok(Math.abs(altura * 20 - Math.round(altura * 20)) < 1e-9);
    assert.ok(r.avisos.includes(AVISO_MURO_POZA));
  }
  for (const r of [lisa, saf, escalonada, caida, usbrIV]) {
    assert.ok(r.muros.every(({ altura, tirante }) => Number.isFinite(altura) && altura > tirante));
  }
});
