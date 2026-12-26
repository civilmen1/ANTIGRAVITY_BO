const test = require('node:test');
const assert = require('node:assert/strict');
const { metodoDirecto } = require('../src/calc/remanso');
const { calcularAforo, disenarParshall, resolverAbertura } = require('../src/calc/aforos');
const {
  INICIAL_TOMA_POR_TIPO, INICIAL_RAPIDA_POR_TIPO,
  entradaToma, entradaRapida, calcularTomaUI, calcularRapidaUI, TIPOS_POZA, CRITERIOS_BL_POZA,
  INICIAL_RESALTO, INICIAL_REMANSO, INICIAL_AFORO, INICIAL_POR_TIPO, GARGANTAS, TIPOS_AFORO,
  entradaResalto, entradaRemanso, entradaAforo,
  calcularResaltoUI, calcularRemansoUI, calcularAforoUI,
  camposResalto, camposRemanso, camposAforo, camposRapida,
} = require('../src/ui/herramientas');
const { calcularCanal } = require('../src/calc/canal');
const { INICIAL, entradaMotor } = require('../src/ui/formulario');
const { nombreDxf } = require('../src/ui/nombres');
const planos = require('../src/draw/planos');
const vistas = require('../src/draw/vista3d');
const { memoriaTomaHtml } = require('../src/draw/memoriaToma');
const { memoriaRapidaHtml } = require('../src/draw/memoriaRapida');

test('los valores iniciales producen un resultado válido en las tres herramientas', () => {
  assert.equal(calcularResaltoUI(INICIAL_RESALTO).ok, true);
  assert.equal(calcularRemansoUI(INICIAL_REMANSO).ok, true);
  assert.equal(calcularAforoUI(INICIAL_AFORO).ok, true);
});

test('resalto pasa solo las dimensiones activas y el tirante conocido', () => {
  const datos = { ...INICIAL_RESALTO, seccion: 'trapezoidal', y1: '0,40' };
  assert.deepEqual(entradaResalto(datos), {
    seccion: 'trapezoidal', dims: { b: 2, z: 1.5 }, Q: 5, y1: 0.4,
  });
  assert.deepEqual(entradaResalto({ ...datos, seccion: 'circular', conocido: 'y2' }), {
    seccion: 'circular', dims: { D: 3 }, Q: 5, y2: 1.6,
  });
});

test('remanso normaliza las unidades y selecciona el método por tramos fijos', () => {
  for (const [S0, unidadPendiente] of [['0.001', 'm/m'], ['0,1', '%'], ['1', '‰']]) {
    assert.equal(entradaRemanso({ ...INICIAL_REMANSO, S0, unidadPendiente }).S0, 0.001);
  }
  const datos = { ...INICIAL_REMANSO, metodo: 'tramosFijos', dx: '-25,5' };
  const r = calcularRemansoUI(datos);
  assert.equal(r.metodo, 'tramosFijos');
  assert.equal(r.filas[1].x, -25.5);
  assert.equal(Object.hasOwn(entradaRemanso(datos), 'y2'), false);
});

test('remanso devuelve el mensaje del motor al intentar cruzar yn', () => {
  const datos = { ...INICIAL_REMANSO, y2: '0.5' };
  assert.throws(() => metodoDirecto(entradaRemanso(datos)), (error) => {
    assert.match(error.message, /tirante normal yn/);
    assert.deepEqual(calcularRemansoUI(datos), { ok: false, errores: [error.message] });
    return error instanceof RangeError;
  });
});

test('Parshall convierte las gargantas admitidas y omite Hb cuando está en blanco', () => {
  const datos = { ...INICIAL_AFORO, tipo: 'parshall' };
  assert.deepEqual(entradaAforo({ ...datos, W: "1'" }), { tipo: 'parshall', W: 0.3048, Ha: 0.2 });
  for (const W of GARGANTAS) assert.equal(calcularAforoUI({ ...datos, W }).ok, true, W);
});

test('el modo inverso de Francis obtiene la carga', () => {
  const r = calcularAforoUI({ ...INICIAL_AFORO, modo: 'inverso', Q: '0,16457' });
  assert.equal(r.ok, true);
  assert.equal(r.variableResuelta, 'h');
  assert.ok(Math.abs(r.h - 0.2) < 1e-3);
});

test('los valores iniciales de Creager, cresta ancha y lateral dan un aforo válido', () => {
  for (const tipo of ['creager', 'crestaAncha', 'lateral']) {
    const r = calcularAforoUI(INICIAL_POR_TIPO[tipo]);
    assert.equal(r.ok, true, tipo);
    assert.equal(r.tipo, tipo);
  }
});

test('Creager omite Hd en blanco y admite coma decimal', () => {
  const datos = INICIAL_POR_TIPO.creager;
  assert.equal(Object.hasOwn(entradaAforo(datos), 'Hd'), false);
  assert.equal(entradaAforo({ ...datos, Hd: '1,5' }).Hd, 1.5);
});

test('el modo inverso de Creager y cresta ancha obtiene la carga', () => {
  for (const tipo of ['creager', 'crestaAncha']) {
    const datos = INICIAL_POR_TIPO[tipo];
    const { Q } = calcularAforoUI(datos);
    const r = calcularAforoUI({ ...datos, modo: 'inverso', Q: String(Q) });
    assert.equal(r.ok, true, tipo);
    assert.equal(r.variableResuelta, 'h');
    assert.ok(Math.abs(r.h - Number(datos.h)) < 1e-9);
  }
});

test('cresta ancha omite h2 y Cd vacíos y avisa si hay sumergencia', () => {
  const datos = INICIAL_POR_TIPO.crestaAncha;
  const entrada = entradaAforo(datos);
  assert.equal(Object.hasOwn(entrada, 'h2'), false);
  assert.equal(Object.hasOwn(entrada, 'Cd'), false);
  const r = calcularAforoUI({ ...datos, h: '0.30', h2: '0.25' });
  assert.equal(r.ok, true);
  assert.ok(r.avisos.some((aviso) => /sumergido/i.test(aviso)));
});

test('el modo inverso del vertedero lateral obtiene la longitud', () => {
  const datos = { ...INICIAL_POR_TIPO.lateral, modo: 'L', Q: '0.65615', Cm: '0.6' };
  assert.deepEqual(camposAforo(datos), ['B', 'P', 'Q1', 'y1', 'Cm', 'Q']);
  const r = calcularAforoUI(datos);
  assert.equal(r.ok, true);
  assert.equal(r.variableResuelta, 'L');
  assert.ok(Math.abs(r.L - 1) < 1e-3);
});

test('lateral requiere la altura del paramento P', () => {
  const datos = { ...INICIAL_POR_TIPO.lateral, P: '' };
  assert.equal(entradaAforo(datos).P, NaN);
  assert.equal(calcularAforoUI(datos).ok, false);
});

test('el orificio conserva su Cd explícito de 0.61', () => {
  const datos = { ...INICIAL_AFORO, tipo: 'orificio' };
  assert.equal(entradaAforo(datos).Cd, 0.61);
  const r = calcularAforoUI(datos);
  assert.equal(r.ok, true);
  assert.equal(r.Cd, 0.61);
});

test('el modo inverso de compuerta obtiene la abertura', () => {
  const datos = { ...INICIAL_AFORO, tipo: 'compuerta' };
  const directo = calcularAforo(entradaAforo(datos));
  const inverso = { ...datos, modo: 'inverso', Q: String(directo.Q) };
  const r = calcularAforoUI(inverso);
  assert.equal(r.ok, true);
  assert.equal(r.variableResuelta, 'a');
  assert.deepEqual(r, resolverAbertura(entradaAforo(inverso)));
  assert.ok(Math.abs(r.a - 0.2) < 1e-9);
});

test('los campos visibles corresponden a la sección, método y estructura', () => {
  for (const seccion of ['rectangular', 'trapezoidal', 'triangular', 'circular', 'parabolica']) {
    const resalto = camposResalto({ ...INICIAL_RESALTO, seccion });
    const remanso = camposRemanso({ ...INICIAL_REMANSO, seccion });
    assert.equal(resalto.includes('p'), seccion === 'parabolica');
    assert.equal(resalto.includes('D'), seccion === 'circular');
    assert.equal(remanso.includes('D'), seccion === 'circular');
    assert.equal(remanso.includes('p'), false);
  }
  assert.deepEqual(camposAforo({ ...INICIAL_AFORO, tipo: 'orificio', forma: 'rectangular' }),
    ['forma', 'ancho', 'alto', 'Cd', 'h']);
  assert.deepEqual(camposAforo({ ...INICIAL_AFORO, tipo: 'parshall', modo: 'inverso' }), ['W', 'Hb', 'Q']);
});

test('el nombre DXF incluye módulo, lámina y fecha local', () => {
  assert.equal(nombreDxf('resalto', 'RH-01', new Date(2026, 11, 4)), 'resalto_RH-01_2026-12-04.dxf');
});

const herramientas = [
  ['Resalto', calcularResaltoUI(INICIAL_RESALTO)],
  ['Remanso', calcularRemansoUI(INICIAL_REMANSO)],
  ['Aforo', calcularAforoUI(INICIAL_AFORO)],
];

for (const [modulo, resultado] of herramientas) {
  test(`${modulo} genera un plano HTML y DXF con los datos iniciales`, () => {
    const { html } = planos[`lamina${modulo}Html`](resultado);
    const dxf = planos[`dxf${modulo}`](resultado);
    assert.match(html, /<html\b/);
    assert.match(dxf, /^  0\nSECTION\n  2\nHEADER\n  9\n\$ACADVER\n  1\nAC1024\n/);
    assert.doesNotMatch(html, /undefined|NaN/);
    assert.doesNotMatch(dxf, /undefined|NaN/);
  });
}

for (const [modulo, resultado] of [['Canal', calcularCanal(entradaMotor(INICIAL))], ...herramientas]) {
  test(`${modulo} genera una vista 3D con los datos iniciales`, () => {
    assert.equal(resultado.ok, true);
    const svg = vistas[`vista3d${modulo}`](resultado);
    assert.match(svg, /^<svg\b[\s\S]*<\/svg>$/);
    assert.doesNotMatch(svg, /undefined|NaN/);
  });
}

test('la toma lateral convierte la coma decimal y omite los opcionales vacíos', () => {
  const datos = INICIAL_TOMA_POR_TIPO.lateral;
  assert.deepEqual(entradaToma({
    ...datos, Q: '2,8', K: '', Vr: '', Vc: ' ', anchoCanal: '', dn: '',
  }), { tipo: 'lateral', Q: 2.8, H: 1, Z: 0.1, M: 2.037, azud: { L: 40, P: 3, Qcrecida: 400 } });
  assert.equal(Object.hasOwn(entradaToma({ ...datos, L: ' ' }), 'azud'), false);
  assert.equal(Object.hasOwn(entradaToma({ ...INICIAL_TOMA_POR_TIPO.tirolesa, mu: '' }), 'mu'), false);
});

test('la rápida omite los opcionales vacíos y conserva la poza seleccionada', () => {
  const datos = INICIAL_RAPIDA_POR_TIPO.rapida;
  assert.deepEqual(entradaRapida({ ...datos, y0: '', dx: ' ', dn: '' }), {
    Q: 4.46, b: 2.5, n: 0.015, S0: 0.27, longitud: 15.7608, criterioBLPoza: 'canal',
  });
  assert.equal(Object.hasOwn(entradaRapida(INICIAL_RAPIDA_POR_TIPO.escalonada), 'alturaTotal'), false);
  const r = calcularRapidaUI({ ...datos, tipoPoza: 'SAF', dn: '1,5' });
  assert.ok(r.ok, r.errores.join(' '));
  assert.equal(r.entrada.dn, 1.5);
  assert.equal(r.poza.tipo, 'SAF');
});

const casosObra = [
  ['Toma', INICIAL_TOMA_POR_TIPO.lateral, calcularTomaUI, memoriaTomaHtml, 'b', 2.8124, 1e-3],
  ['Toma', INICIAL_TOMA_POR_TIPO.tirolesa, calcularTomaUI, memoriaTomaHtml, 'Qcap', 0.12782, 1e-4],
  ['Toma', INICIAL_TOMA_POR_TIPO.galeria, calcularTomaUI, memoriaTomaHtml, 'Q', 0.006, 1e-12],
  ['Rapida', INICIAL_RAPIDA_POR_TIPO.rapida, calcularRapidaUI, memoriaRapidaHtml, 'y1', 0.210, 0.005],
  ['Rapida', INICIAL_RAPIDA_POR_TIPO.escalonada, calcularRapidaUI, memoriaRapidaHtml, 'y90', 0.22268, 0.22268 * 0.002],
  ['Rapida', INICIAL_RAPIDA_POR_TIPO.caida, calcularRapidaUI, memoriaRapidaHtml, 'y1', 0.1691, 0.00005],
];

for (const [modulo, datos, calcular, memoria, clave, referencia, tolerancia] of casosObra) {
  test(`${datos.tipo}: el caso inicial reproduce la referencia de ${clave}`, () => {
    const r = calcular(datos);
    assert.ok(r.ok, r.errores.join(' '));
    assert.equal(r.tipo, datos.tipo);
    assert.ok(Math.abs(r[clave] - referencia) <= tolerancia, `${r[clave]} fuera de ${referencia} ± ${tolerancia}`);
  });

  test(`${datos.tipo}: el caso inicial genera plano, DXF, vista 3D y memoria`, () => {
    const r = calcular(datos);
    assert.ok(r.ok, r.errores.join(' '));
    const { html } = planos[`lamina${modulo}Html`](r);
    const dxf = planos[`dxf${modulo}`](r);
    const svg = vistas[`vista3d${modulo}`](r);
    const memoriaHtml = memoria(r, { proyecto: 'Obra de prueba' });
    assert.match(html, /<html\b/);
    assert.match(dxf, /^  0\nSECTION\n  2\nHEADER\n  9\n\$ACADVER\n  1\nAC1024\n/);
    assert.match(svg, /^<svg\b[\s\S]*<\/svg>$/);
    assert.match(memoriaHtml, /<svg\b[\s\S]*?<\/svg>/);
    for (const contenido of [html, dxf, svg, memoriaHtml]) {
      assert.doesNotMatch(contenido, /undefined|NaN|null/);
    }
  });
}

test('la rápida admite USBR III y el criterio de bordo de presas', () => {
  assert.ok(TIPOS_POZA.some(([valor, texto]) => valor === 'USBR III' && texto === valor));
  assert.deepEqual(CRITERIOS_BL_POZA.map(([valor]) => valor), ['canal', 'presa']);
  assert.ok(camposRapida(INICIAL_RAPIDA_POR_TIPO.rapida).includes('criterioBLPoza'));
  assert.ok(!camposRapida(INICIAL_RAPIDA_POR_TIPO.caida).includes('criterioBLPoza'));
  assert.equal(entradaRapida(INICIAL_RAPIDA_POR_TIPO.rapida).criterioBLPoza, 'canal');
  const r = calcularRapidaUI({ ...INICIAL_RAPIDA_POR_TIPO.rapida, tipoPoza: 'USBR III', criterioBLPoza: 'presa' });
  assert.equal(r.poza.tipo, 'USBR III');
  assert.equal(r.muros.at(-1).BL, 1.5);
  const html = memoriaRapidaHtml(r);
  assert.match(html, /alternativa conservadora/);
  assert.match(html, /Amortiguadores · Corona/);
  assert.match(html, /leído de figura, verificar/);
});

test('El formulario Parshall envía los datos SI del modo diseño al motor', () => {
  const d = { ...INICIAL_AFORO, tipo: 'parshall', modo: 'diseno', Q: '0,7892874328707523',
    b: '0,92', Qmin: '', St: '0,66', E1: '' };
  const entrada = { tipo: 'parshall', Q: 0.7892874328707523, b: 0.92, z: 1.5,
    S: 0.0005, n: 0.013, H: 1.20, St: 0.66 };
  assert.deepEqual(camposAforo(d), ['Q', 'Qmin', 'b', 'z', 'S', 'n', 'H', 'St', 'E1']);
  assert.deepEqual(entradaAforo(d), entrada);
  assert.deepEqual(calcularAforoUI(d), disenarParshall(entrada));
  assert.equal(calcularAforoUI(d).recomendada.W, 0.6096);
});

test('Rápida lisa: permite omitir b y convierte los datos del canal y del colchón', () => {
  const datos = {
    ...INICIAL_RAPIDA_POR_TIPO.rapida, Q: '0,35', b: '', S0: String(2 / 106),
    y0: '', dx: '', longitud: '106', bCanal: '0,75', zCanal: '1', nCanal: '0,025', SCanal: '0,0005',
    cotaInicio: '15,40', cotaFinRapida: '13,40', cotaCanalAbajo: '12,90', criterioColchon: 'usbr',
    criterioResalto: 'rocha',
  };
  const entrada = entradaRapida(datos);
  assert.deepEqual(entrada.canal, { b: 0.75, z: 1, n: 0.025, S: 0.0005 });
  assert.ok(!Object.hasOwn(entrada, 'b'));
  assert.ok(!Object.hasOwn(entrada, 'criterioResalto'));
  assert.ok(!camposRapida(datos).includes('criterioResalto'));
  assert.equal(entrada.cotaInicio, 15.4);
  assert.equal(entrada.cotaFinRapida, 13.4);
  assert.equal(entrada.cotaCanalAbajo, 12.9);
  const r = calcularRapidaUI(datos);
  assert.ok(r.ok, r.errores.join('; '));
  assert.equal(r.colchon.criterioColchon, 'usbr');
  assert.equal(calcularRapidaUI({ ...datos, zCanal: '' }).ok, false);
  assert.equal(entradaRapida({ ...datos, zCanal: '0' }).canal.z, 0);
  assert.ok(!camposRapida(INICIAL_RAPIDA_POR_TIPO.caida).includes('cotaFinRapida'));
});

test('Villón convierte entradas, omite opcionales en blanco y resuelve ambos modos', () => {
  assert.ok(TIPOS_AFORO.some(([tipo]) => tipo === 'lateralVillon'));
  const d = INICIAL_POR_TIPO.lateralVillon;
  const directo = calcularAforoUI(d);
  assert.ok(directo.ok);
  assert.ok(Math.abs(directo.Qv - 0.7554) <= 1e-4, directo.Qv);
  assert.deepEqual(entradaAforo({ ...d, Q1: ' ', taludCresta: '  ' }), {
    tipo: 'lateralVillon', regimen: 'subcritico', b: 2, z: 1, n: 0.015, S: 0.001, a: 0.85, y1: 1.05,
    coeficienteM: 'teorica', L: 6,
  });
  const usuario = { ...d, coeficienteM: 'usuario', mUsuario: '0,44' };
  assert.equal(entradaAforo(usuario).coeficienteM, 0.44);
  assert.ok(camposAforo(usuario).includes('mUsuario'));
  assert.ok(!camposAforo(d).includes('mUsuario'));
  assert.ok(calcularAforoUI({ ...d, coeficienteM: 'bazin' }).ok);
  const inverso = calcularAforoUI({ ...d, modo: 'L' });
  assert.equal(inverso.ok, true);
  assert.equal(inverso.L, 6);
});

test('Villón supercrítico lee Q0 y y0 desde el formulario', () => {
  const d = {
    ...INICIAL_POR_TIPO.lateralVillon, regimen: 'supercritico', z: '0', n: '0,014',
    S: '0,02', Q0: '3', y0: ' ', a: '0,216075', Qv: '0,435164',
  };
  const campos = camposAforo(d);
  for (const campo of ['regimen', 'Q0', 'y0']) assert.ok(campos.includes(campo));
  for (const campo of ['Q1', 'y1']) assert.ok(!campos.includes(campo));
  assert.deepEqual(entradaAforo({ ...d, Q1: '10' }), {
    tipo: 'lateralVillon', regimen: 'supercritico', b: 2, z: 0, n: 0.014, S: 0.02,
    Q0: 3, a: 0.216075, coeficienteM: 'teorica', L: 6,
  });
  assert.equal(entradaAforo({ ...d, y0: '0,36' }).y0, 0.36);
  assert.equal(calcularAforoUI({ ...d, Q0: '' }).ok, false);
  assert.equal(calcularAforoUI(d).ok, true);
  const inverso = calcularAforoUI({ ...d, modo: 'L' });
  assert.equal(inverso.ok, true);
  assert.ok(Math.abs(inverso.L - 6) < 6e-4);
});

test('Caída vertical: datos opcionales del canal, obstáculos y memoria', () => {
  const datos = {
    ...INICIAL_RAPIDA_POR_TIPO.caida, Q: '0,5', b: '0,5798', dz: '0,8',
    bCanal: '0,75', zCanal: '0', nCanal: '0,025', SCanal: '0,001',
    obstaculos: 'sí', tiranteAbajo: '0,8',
  };
  const entrada = entradaRapida(datos);
  assert.deepEqual(entrada.canal, { b: 0.75, z: 0, n: 0.025, S: 0.001 });
  assert.equal(entrada.obstaculos, true);
  assert.equal(entrada.tiranteAbajo, 0.8);
  assert.ok(camposRapida(datos).includes('bCanal'));
  assert.ok(!camposRapida(datos).includes('criterioResalto'));
  const r = calcularRapidaUI(datos);
  assert.ok(r.ok, r.errores.join('; '));
  const html = memoriaRapidaHtml(r);
  for (const texto of ['Caída con obstáculos', 'Transiciones rectas', 'Ventilar la cámara de aire',
    'tirante aguas abajo insuficiente', 'opcional según Villón, fig. 4.2']) {
    assert.ok(html.includes(texto), texto);
  }
  assert.equal(entradaRapida({ ...datos, obstaculos: 'no', tiranteAbajo: '' }).obstaculos, false);
  assert.equal(entradaRapida({ ...datos, tiranteAbajo: '' }).tiranteAbajo, undefined);
});

test('la entrada de rápida lisa acepta un talud opcional con coma decimal', () => {
  const datos = { ...INICIAL_RAPIDA_POR_TIPO.rapida, Q: '0,35', b: '0,5', z: '1,0',
    S0: String(2 / 106), longitud: '106', y0: '', dx: '' };
  assert.equal(entradaRapida(datos).z, 1);
  const r = calcularRapidaUI(datos);
  assert.ok(r.ok);
  assert.ok(r.perfil.at(-1).T > 0.5);
  assert.equal(Object.hasOwn(entradaRapida({ ...datos, z: ' ' }), 'z'), false);
  assert.equal(Object.hasOwn(entradaRapida({ ...datos, tipo: 'escalonada' }), 'z'), false);
});
