const { test } = require('node:test');
const assert = require('node:assert/strict');
const { G } = require('../src/calc/canal');
const { sugerirAnchoRapida, calcularRapida, calcularPoza, calcularEscalonada, calcularCaidaVertical } = require('../src/calc/rapidas');
const { memoriaRapidaHtml } = require('../src/draw/memoriaRapida');
const { calcularRapidaUI, INICIAL_RAPIDA_POR_TIPO } = require('../src/ui/herramientas');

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
    const r = pozaConFroude(F, { dn: 1, tipoPoza: 'USBR II' });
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
  const iii = pozaConFroude(3, { tipoPoza: 'USBR III' });
  assert.equal(iii.poza.tipo, 'USBR IV');
  assert.ok(iii.avisos.some((aviso) => aviso.includes('no es aplicable')));
  assert.ok(iii.avisos.some((aviso) => aviso.includes('F₁ ≤ 4.5')));
  const veloz = pozaConFroude(5);
  assert.ok(veloz.V1 > 15.2);
  assert.equal(veloz.pozaRecomendada, 'USBR II');
  assert.ok(!veloz.pozasAplicables.includes('USBR III'));
});

test('Caída vertical: ecuaciones de Rand, longitud de resalto y escalón final', () => {
  const r = calcularCaidaVertical(CAIDA);
  assert.ok(r.ok, r.errores.join('; '));
  const { dz, Q, b } = CAIDA;
  const D = (Q / b) ** 2 / (G * dz ** 3);
  const y1 = 0.54 * dz * D ** 0.425;
  const y2 = 1.66 * dz * D ** 0.27;
  cerca(r.D, D, 1e-12);
  cerca(r.D, (r.yc / dz) ** 3, 1e-12);
  cerca(r.y1, y1, 1e-12);
  cerca(r.y2, y2, 1e-12);
  cerca(r.yp, dz * D ** 0.22, 1e-12);
  cerca(r.Ld, 4.30 * dz * D ** 0.27, 1e-12);
  assert.equal(r.criterioResalto, 'sienchin');
  cerca(r.Lj, 5 * (y2 - y1), 1e-12);
  cerca(r.Lt, r.Ld + r.Lj, 1e-12);
  cerca(r.escalonFinal, y2 / 6, 1e-12);
  assert.ok(r.avisos.some((aviso) => aviso.includes('Ventilar la cámara de aire bajo la lámina')));
  assert.ok(r.avisos.some((aviso) => aviso.includes('marca el umbral final como opcional')));
});

test('Caída vertical: ejemplo de Villón y segundo ancho', () => {
  for (const [b, esperado] of [
    [0.5798, { yc: 0.4232, D: 0.14808, Ld: 2.054, y1: 0.1918, y2: 0.7929, yp: 0.5255, Lj: 3.0055, Lt: 5.0595 }],
    [1.2516, { D: 0.03177, Ld: 1.3556, y1: 0.0997, y2: 0.5233, yp: 0.3746, Lt: 3.4736 }],
  ]) {
    const r = calcularCaidaVertical({ Q: 0.5, dz: 0.8, b });
    assert.ok(r.ok, r.errores.join('; '));
    for (const [clave, valor] of Object.entries(esperado)) cerca(r[clave], valor, 1e-3);
  }
});

test('Caída vertical: criterio de resalto desde los datos de la herramienta y memoria', () => {
  const datos = INICIAL_RAPIDA_POR_TIPO.caida;
  const rocha = calcularRapidaUI({ ...datos, criterioResalto: 'rocha' });
  assert.ok(rocha.ok, rocha.errores.join('; '));
  assert.equal(rocha.criterioResalto, 'rocha');
  cerca(rocha.Lj, 6.9 * (rocha.y2 - rocha.y1), 1e-12);
  assert.equal(calcularCaidaVertical({ ...CAIDA, criterioResalto: 'xx' }).ok, false);
  const sienchin = calcularRapidaUI(datos);
  assert.equal(sienchin.criterioResalto, 'sienchin');
  for (const [r, ecuacion] of [[sienchin, '5·(y₂ − y₁) (Sieñchin)'], [rocha, '6.9·(y₂ − y₁) (Rocha)']]) {
    const html = memoriaRapidaHtml(r);
    for (const texto of ['(y꜀/dz)³', 'D^0.27', 'Tirante del colchón bajo la lámina yp', 'Lt = Ld + Lj', ecuacion]) {
      assert.ok(html.includes(texto), texto);
    }
    assert.ok(!html.includes('D^0.09'));
  }
});

test('Memorias RAP: nueve secciones, esquema, trazabilidad y fuentes', () => {
  for (const [r, fuente] of [
    [calcularRapida(CARABUCO), /Carabuco/],
    [calcularEscalonada(ANEXO_3), /Chanson/],
    [calcularCaidaVertical(CAIDA), /French/],
  ]) {
    assert.ok(r.ok, r.errores.join('; '));
    const html = memoriaRapidaHtml(r, { proyecto: 'Proyecto <RAP>' });
    assert.deepEqual([...html.matchAll(/<h2>(\d)\./g)].map((m) => m[1]), [...'123456789']);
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
    assert.ok(r === caida ? r.avisos.includes(AVISO_MURO_POZA) :
      r.avisos.some((aviso) => aviso.startsWith('Bordo libre de poza según criterio de canal.')));
  }
  for (const r of [lisa, saf, escalonada, caida, usbrIV]) {
    assert.ok(r.muros.every(({ altura, tirante }) => Number.isFinite(altura) && altura > tirante));
  }
});

test('USBR III en Carabuco y bordo para vertederos de presas', () => {
  const r = calcularRapida({ ...CARABUCO, criterioBLPoza: 'presa' });
  const { y1, y2, F1, poza } = r;
  assert.equal(r.pozaRecomendada, 'USBR III');
  assert.equal(poza.tipo, 'USBR III');
  cerca(poza.amortiguadores.altura, y1 * (1.30 + 0.164 * (F1 - 4)), 1e-9);
  cerca(poza.umbral.altura, y1 * (1.25 + 0.056 * (F1 - 4)), 1e-9);
  cerca(poza.longitud, y2 * (2.32 + (F1 - 5) * 0.14), 1e-9);
  cerca(poza.amortiguadores.posicion, 0.8 * y2, 1e-9);
  assert.equal(poza.tiranteRequerido, y2);
  assert.equal(poza.umbral.talud, 2);
  assert.equal(poza.bloques.cantidad, Math.floor(CARABUCO.b / (2 * y1)));
  const muro = r.muros.at(-1);
  assert.equal(muro.BL, 1.5);
  assert.equal(muro.altura, y2 + 1.5);
  assert.match(muro.fuente, /§9-21\(e\)/);
  assert.equal(muro.estado, 'SELECCIONADO');
  for (const tipoPoza of ['USBR II', 'USBR IV', 'SAF']) {
    const caso = pozaConFroude(tipoPoza === 'USBR II' ? 5 : 3, { tipoPoza, criterioBLPoza: 'presa' });
    assert.equal(caso.poza.tipo, tipoPoza);
    assert.equal(caso.muros.at(-1).BL, tipoPoza === 'SAF' ? caso.y2 / 3 : 1.5);
  }
});

test('USBR III interpola y conserva los extremos de la figura 12', () => {
  for (const [F1, relacion] of [[8, 2.63], [11, 2.725], [20, 2.71]]) {
    const b = 2.5;
    const y1 = F1 === 20 ? 0.05 : 0.12;
    const r = calcularPoza({ y1, b, Q: F1 * b * y1 * Math.sqrt(G * y1) });
    assert.equal(r.poza.tipo, 'USBR III');
    cerca(r.poza.longitud / r.y2, relacion, 1e-9);
    assert.equal(r.poza.bloques.altura, 0.20);
    assert.equal(r.avisos.some((aviso) => aviso.includes('fuera de la tabla USBR III')), F1 === 20);
  }
});

test('USBR III advierte por caudal unitario alto y por Froude marginal', () => {
  const r = calcularPoza({ Q: 20, b: 1, y1: 1, tipoPoza: 'USBR III' });
  assert.ok(r.F1 > 4.5 && r.V1 > 15.2);
  assert.equal(r.poza.tipo, 'USBR II');
  assert.ok(r.avisos.some((aviso) => aviso.includes('q > 18.6') && aviso.includes('hacer modelo')));
  assert.ok(pozaConFroude(4.25).avisos.some((aviso) => aviso.includes('con incertidumbre')));
});

const VILLON = {
  Q: 0.35, canal: { b: 0.75, z: 1, n: 0.025, S: 0.0005 },
  n: 0.015, S0: 2 / 106, longitud: 106, dx: 106 / 22,
  cotaInicio: 15.40, cotaFinRapida: 13.40, cotaCanalAbajo: 12.90,
};

test('Rápida de Villón: ancho por energía mínima, colchón y trayectoria de la p. 63', () => {
  const r = calcularRapida(VILLON);
  assert.ok(r.ok, r.errores.join('; '));
  const { canalNormal, transiciones, colchon } = r;
  const anchos = sugerirAnchoRapida({ Q: VILLON.Q, En: canalNormal.En });
  for (const [datos, esperados] of [
    [canalNormal, { yn: 0.6029, vn: 0.4290, En: 0.6123, Tn: 1.9559 }],
    [anchos, { bEmin: 0.4284, bDadenkov: 0.5027, bEmpirica: 1.0622 }],
    [r, { yc: 0.4082, y1: 0.1665, y2: 0.8246, F1: 3.84 }],
    [r.perfil.at(-1), { d: 0.3441, V: 2.374 }],
    [colchon, { elevColchon: 12.638, h: 0.262, longitud: 3.291, longitudTrayectoria: 1.379 }],
  ]) {
    for (const [clave, valor] of Object.entries(esperados)) cerca(datos[clave], valor, valor * 0.002);
  }
  assert.equal(r.entrada.b, anchos.bEmin);
  assert.ok(r.avisos.some((aviso) => aviso.includes('ancho b por energía mínima')));
  assert.ok(anchos.coeficientes.every(({ estado }) => estado === 'SELECCIONADO'));
  cerca(transiciones.entrada.L, 1.844, 1.844 * 0.002);
  assert.deepEqual(transiciones.entrada, transiciones.salida);
  assert.equal(r.poza.tipo, 'USBR IV');
  cerca(r.deltaZ, 0.304, 0.001);
  assert.equal(colchon.criterioColchon, 'sienchin');
  assert.equal(colchon.tablaCurvas.length, 21);
  assert.equal(colchon.tablaCurvas[0].y1, 0.01);
  assert.equal(colchon.tablaCurvas.at(-1).y1, r.perfil.at(-1).d);
  assert.deepEqual(colchon.trayectoria.slice(0, -1).map(({ x }) => x), [0, 0.25, 0.5, 0.75, 1, 1.25]);
  cerca(colchon.trayectoria[2].cota, 13.2938, 0.001);
  cerca(colchon.trayectoria[4].cota, 12.9942, 0.001);
  assert.equal(colchon.trayectoria.at(-1).cota, colchon.elevColchon);
  const html = memoriaRapidaHtml(r);
  for (const titulo of ['Colchón según Villón (curvas I y II)', 'Curvas de energía', 'Trayectoria parabólica',
    'Transiciones rectas', 'Longitud de Sieñchin', 'Longitud USBR / SAF', 'ΔZ por criterio de tirantes', '√y', '∛d']) {
    assert.ok(html.includes(titulo), titulo);
  }
  assert.doesNotMatch(html, /undefined|NaN|null/);
});

test('Rápida de Villón: ancho Dadenkov, criterio USBR y respaldo sin intersección', () => {
  const datos = { ...VILLON, b: 0.5027 };
  const r = calcularRapida({ ...datos, criterioColchon: 'usbr' });
  assert.ok(r.ok, r.errores.join('; '));
  assert.equal(r.entrada.b, datos.b);
  for (const [clave, valor] of Object.entries({
    y1: 0.1492, y2: 0.7428, elevColchon: 12.725, longitudSienchin: 2.968,
  })) cerca(r.colchon[clave], valor, valor * 0.002);
  assert.equal(r.colchon.longitud, r.poza.LB);
  const respaldo = calcularRapida({ ...datos, cotaCanalAbajo: 20 });
  assert.ok(respaldo.ok, respaldo.errores.join('; '));
  assert.ok(respaldo.avisos.some((aviso) => aviso.includes('Las curvas I y II no se cortan')));
  assert.equal(respaldo.colchon, null);
  assert.equal(respaldo.y1, respaldo.perfil.at(-1).d);
});

test('Caída vertical con obstáculos: dimensiones USBR y tirante mínimo de Villón', () => {
  const datos = { Q: 0.5, b: 0.5798, dz: 0.8, obstaculos: true };
  const aviso = 'tirante aguas abajo insuficiente para caída con obstáculos';
  const r = calcularCaidaVertical({ ...datos, tiranteAbajo: 0.8 });
  assert.ok(r.ok, r.errores.join('; '));
  assert.ok(r.avisos.includes(aviso));
  assert.ok(r.avisos.some((texto) => texto.includes('Rand como aproximación')));
  for (const [clave, esperado] of Object.entries({
    Lmin: 3.1333, Lob: 2.3926, y2min: 0.9099, altura: 0.3386,
    ancho: 0.1693, espaciamiento: 0.1693, umbralFinal: 0.1693,
  })) {
    cerca(r.obstaculos[clave], esperado, esperado * 1e-3);
  }
  assert.ok(!calcularCaidaVertical({ ...datos, tiranteAbajo: r.obstaculos.y2min }).avisos.includes(aviso));
  assert.equal(calcularCaidaVertical({ ...datos, obstaculos: false }).obstaculos, undefined);
  assert.equal(calcularCaidaVertical({ ...datos, tiranteAbajo: -1 }).ok, false);
});

test('Caída vertical: sugerencias de ancho y transiciones del canal', () => {
  const { Q, canal } = VILLON;
  const b = 0.5798;
  const r = calcularCaidaVertical({ Q, b, dz: 0.8, canal });
  const rapida = calcularRapida({ ...VILLON, b });
  assert.ok(r.ok, r.errores.join('; '));
  assert.deepEqual(r.canalNormal, rapida.canalNormal);
  assert.deepEqual(r.transiciones, rapida.transiciones);
  assert.equal(r.anchos.bEmin, sugerirAnchoRapida({ Q, En: r.canalNormal.En }).bEmin);
  assert.equal(calcularCaidaVertical({ Q, dz: 0.8, canal }).entrada.b, r.anchos.bEmin);
  const anchos = calcularCaidaVertical({ Q: 0.5, b, dz: 0.8 }).anchos;
  assert.equal(anchos.bEmin, null);
  cerca(anchos.bDadenkov, 0.5798, 0.5798 * 1e-3);
  cerca(anchos.bEmpirica, 1.2516, 1.2516 * 1e-3);
});

test('la rápida rectangular conserva el resultado con z explícito igual a cero', () => {
  assert.deepEqual(calcularRapida({ ...VILLON, z: 0 }), calcularRapida(VILLON));
});

test('perfil trapezoidal por paso estándar y colchón rectangular de Villón', () => {
  for (const [b, z, yc, d, V, T] of [
    [0.5, 1, 0.299465, 0.206222, 2.403216, 0.912443],
    [0.4, 0.5, 0.364360, 0.264104, 2.490796, 0.664104],
  ]) {
    const r = calcularRapida({ ...VILLON, b, z });
    assert.ok(r.ok, r.errores.join(', '));
    assert.equal(r.perfil.length, 23);
    const fin = r.perfil.at(-1);
    for (const [valor, esperado] of [[r.yc, yc], [fin.d, d], [fin.V, V], [fin.T, T]]) {
      cerca(valor, esperado, esperado * 1e-4);
    }
    assert.ok(r.colchon.y1 < fin.d);
    assert.ok(r.colchon.elevColchon < VILLON.cotaCanalAbajo);
    cerca(r.colchon.EGL0, VILLON.cotaFinRapida + fin.E, 1e-12);
    cerca(r.V1, VILLON.Q / (b * r.colchon.y1), 1e-12);
    const memoria = memoriaRapidaHtml(r);
    for (const texto of ['Rápida lisa trapezoidal', 'Q²·T/(g·A³) = 1', 'sección rectangular de ancho b',
      'Aireación de Douma deducida para sección rectangular; verificar',
      'Transición del trapecio de la rápida a la poza rectangular no dimensionada']) {
      assert.ok(memoria.includes(texto), texto);
    }
  }
  for (const z of [-1, NaN, Infinity]) assert.equal(calcularRapida({ ...VILLON, z }).ok, false);
});
