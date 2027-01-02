const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularCanal, geom, tiranteNormal, tiranteCritico, bMaxEficiencia, pendienteAmm, pendienteDesdeMm } = require('../src/calc/canal');
const { propiedades } = require('../src/calc/secciones');
const casos = require('./casosDxf');

test('tirante normal satisface Manning (Q recalculado = Q dado)', () => {
  const d = { Q: 1.5, S: 0.0008, n: 0.014, z: 1, b: 1.0, modo: 'fijo' };
  const y = tiranteNormal(d);
  const { A, R } = geom(d.b, y, d.z);
  const Q = (A * Math.pow(R, 2 / 3) * Math.sqrt(d.S)) / d.n;
  assert.ok(Math.abs(Q - d.Q) < 1e-4, `Q=${Q}`);
});

test('caso rectangular conocido: b=3, n=0.013, S=0.0016, Q=10 -> yn ≈ 1.36 m', () => {
  // Rectangular: A·R^(2/3) = Q n / sqrt(S) = 3.25 ; resolviendo -> y ≈ 1.36 m
  const y = tiranteNormal({ Q: 10, S: 0.0016, n: 0.013, z: 0, b: 3, modo: 'fijo' });
  assert.ok(Math.abs(y - 1.36) < 0.01, `y=${y}`);
});

test('tirante crítico rectangular = (q²/g)^(1/3)', () => {
  const yc = tiranteCritico({ Q: 6, z: 0, b: 2 });
  assert.ok(Math.abs(yc - Math.cbrt(9 / 9.81)) < 1e-5);
});

test('máxima eficiencia: R = y/2', () => {
  const y = 0.8, z = 1;
  const b = bMaxEficiencia(y, z);
  assert.ok(Math.abs(geom(b, y, z).R - y / 2) < 1e-9);
});

test('calcularCanal devuelve geometría, bordo libre y verificaciones', () => {
  const r = calcularCanal({ Q: 0.5, S: 0.001, z: 1, b: 0.6, modo: 'fijo', revestimiento: 'concreto' });
  assert.equal(r.ok, true);
  assert.ok(r.H > r.y && r.BL >= 0.1);
  assert.ok(Math.abs(r.H * 20 - Math.round(r.H * 20)) < 1e-9, 'H redondeado a 5 cm');
  assert.equal(r.verificaciones.length, 3);
  assert.equal(r.regimen, 'Subcrítico');
});

test('modo eficiente redondea b y mantiene Q', () => {
  const r = calcularCanal({ Q: 2, S: 0.0005, z: 1.5, modo: 'eficiente', revestimiento: 'mamposteria' });
  const { A, R } = geom(r.b, r.y, 1.5);
  const Q = (A * Math.pow(R, 2 / 3) * Math.sqrt(0.0005)) / r.entrada.n;
  assert.ok(Math.abs(Q - 2) < 1e-3);
});

test('valida entradas', () => {
  const r = calcularCanal({ Q: 0, S: 0.001, z: 1, b: 1 });
  assert.equal(r.ok, false);
  assert.ok(r.errores.length >= 1);
});

test('criterio práctico de bordo libre da BL menor o igual que USBR en canal pequeño', () => {
  const base = { Q: 0.8, S: 0.001, z: 1, b: 0.6, modo: 'fijo' };
  const u = calcularCanal(base);
  const p = calcularCanal({ ...base, criterioBL: 'practico' });
  assert.ok(p.H <= u.H);
  assert.ok(p.BL >= 0.15);
});

test('canal en tierra ignora el espesor y calcula la excavación sin sobreancho', () => {
  const r = calcularCanal({ Q: 0.5, S: 0.001, z: 1, b: 0.6, modo: 'fijo', revestimiento: 'tierra', espesor: 0.075 });
  assert.equal(r.ok, true);
  assert.equal(r.entrada.espesor, 0);
  assert.equal(r.concretoPorM, 0);
  assert.equal(r.concretoTotal, 0);
  assert.equal(r.excavacionPorM, r.H * (r.b + r.entrada.z * r.H));
  assert.equal(r.excavacionTotal, r.excavacionPorM * r.entrada.longitud);
});

test('canal de concreto conserva los cómputos del caso de referencia', () => {
  const r = calcularCanal({ Q: 0.5, S: 0.001, z: 1, b: 0.6, modo: 'fijo', revestimiento: 'concreto' });
  assert.equal(r.entrada.espesor, 0.075);
  assert.ok(Math.abs(r.concretoPorM - 0.25713203435596427) < 1e-9);
  assert.ok(Math.abs(r.concretoTotal - 25.713203435596427) < 1e-9);
  assert.ok(Math.abs(r.excavacionPorM - 1.961875) < 1e-9);
  assert.ok(Math.abs(r.excavacionTotal - 196.1875) < 1e-9);
});

const diseno = { Q: 0.5, S: 0.001, z: 1, seccion: 'trapezoidal' };

test('modo automático elige el criterio según el revestimiento', () => {
  const concreto = calcularCanal(diseno);
  const tierra = calcularCanal({ ...diseno, revestimiento: 'tierra' });
  assert.equal(concreto.entrada.modo, 'eficiente');
  assert.equal(concreto.criterio, 'Máxima eficiencia hidráulica');
  assert.equal(tierra.entrada.modo, 'infiltracion');
  assert.equal(tierra.criterio, 'Mínima infiltración');
  assert.ok(tierra.b > concreto.b);

  const eficiente = calcularCanal({ ...diseno, revestimiento: 'tierra', modo: 'eficiente' });
  assert.ok(tierra.b > eficiente.b);
  assert.equal(tierra.suelo, 'franco_firme');
  assert.equal(tierra.entrada.n, 0.020);
});

for (const seccion of ['trapezoidal', 'rectangular', 'triangular', 'circular']) {
  test(`Manning y tirante crítico cierran para la sección ${seccion}`, () => {
    const r = calcularCanal({ Q: diseno.Q, S: diseno.S, seccion, z: seccion === 'trapezoidal' ? 1 : undefined });
    assert.equal(r.ok, true);
    const Q = r.A * r.R ** (2 / 3) * Math.sqrt(diseno.S) / r.entrada.n;
    assert.ok(Math.abs(Q / diseno.Q - 1) < 1e-4);
    assert.equal(r.Dh, r.A / r.T);

    const critico = propiedades(seccion,
      { b: r.b, z: r.entrada.z, D: r.diametro }, r.yc);
    assert.ok(Math.abs(diseno.Q ** 2 * critico.T / (9.81 * critico.A ** 3) - 1) < 1e-4);
  });
}

test('rechaza secciones desconocidas o incompatibles e indica las posibles', () => {
  for (const [seccion, revestimiento] of [['rectangular', 'tierra'], ['circular', 'geomembrana'], ['otra', 'concreto']]) {
    const r = calcularCanal({ ...diseno, seccion, revestimiento });
    assert.equal(r.ok, false);
    assert.match(r.errores.join(' '), /Secciones posibles: trapezoidal/);
  }
});

test('circular fijo rechaza diámetro insuficiente y advierte llenado superior a 0.75', () => {
  const entrada = { ...diseno, seccion: 'circular', modo: 'fijo' };
  const insuficiente = calcularCanal({ ...entrada, diametro: 0.25 });
  assert.equal(insuficiente.ok, false);
  assert.match(insuficiente.errores.join(' '), /diámetro no admite el caudal/);

  const diametro = 0.9;
  const { A, R } = propiedades('circular', { D: diametro }, 0.82 * diametro);
  const Q = A * R ** (2 / 3) * Math.sqrt(entrada.S) / 0.014;
  const r = calcularCanal({ ...entrada, Q, diametro });
  assert.equal(r.ok, true);
  assert.equal(r.b, 0);
  assert.equal(r.H, r.diametro);
  assert.equal(r.BL, r.diametro - r.y);
  assert.equal(r.verificaciones.find((v) => v.id === 'llenado').ok, false);
  assert.equal(r.cantidadRevestimientoPorM, 0.075 * (Math.PI * r.diametro));
  assert.equal(r.excavacionPorM, (r.diametro + 2 * 0.075) * (r.diametro + 0.075));
});

test('geomembrana computa área con anclajes y excavación sin espesor de lámina', () => {
  const r = calcularCanal({ ...diseno, revestimiento: 'geomembrana' });
  assert.equal(r.unidadRevestimiento, 'm²');
  assert.equal(r.entrada.espesor, 0.0015);
  assert.equal(r.concretoTotal, 0);
  assert.equal(r.cantidadRevestimientoPorM, r.b + 2 * r.H * Math.sqrt(2) + 1);
  assert.equal(r.cantidadRevestimiento, r.cantidadRevestimientoPorM * r.entrada.longitud);
  assert.equal(r.excavacionPorM, r.H * (r.b + r.H));
});

test('talud de tierra bajo el mínimo recomendado genera una advertencia', () => {
  const r = calcularCanal({ ...diseno, revestimiento: 'tierra', suelo: 'arena_fina', n: 0.03 });
  assert.equal(r.ok, true);
  assert.equal(r.entrada.n, 0.03);
  assert.equal(r.revestimiento.vMax, 0.457);
  assert.deepEqual(r.verificaciones.find((v) => v.id === 'talud'), {
    id: 'talud', ok: false, valor: 1, texto: 'Talud z ≥ 3 para Arena fina no coloidal (Villón: arena fina y limo (no plástico))',
  });
});

test('conversión de pendiente entre porcentaje, por mil y m/m', () => {
  assert.equal(pendienteAmm(0.5, '%'), 0.005);
  assert.equal(pendienteDesdeMm(0.005, '%'), 0.5);
  assert.equal(pendienteAmm(5, '‰'), 0.005);
  assert.equal(pendienteDesdeMm(0.005, '‰'), 5);
  assert.equal(pendienteDesdeMm(pendienteAmm(0.005, 'm/m'), 'm/m'), 0.005);
});

// Valores capturados del motor anterior con las entradas originales de DXF.
const referenciaDxf = {
  A: {
    y: 0.5374543557133524, b: 0.45, H: 1.05, V: 0.9421312027692166, Fr: 0.5098817858390131,
    BL: 0.5125456442866476, concretoTotal: 25.64886360737625, excavacionTotal: 194.0625,
  },
  B: {
    y: 1.708225678655412, b: 3, H: 2.75, V: 0.9123465785091565, Fr: 0.2758964669197224,
    BL: 1.041774321344588, concretoTotal: 0, excavacionTotal: 2337.5,
  },
  C: {
    y: 0.18781998293101787, b: 0.2, H: 0.5, V: 0.6864327957947419, Fr: 0.6161025418273854,
    BL: 0.31218001706898213, concretoTotal: 12.106601717798213, excavacionTotal: 53.187499999999986,
  },
};

for (const [caso, entrada] of Object.entries(casos)) {
  test(`regresión exacta del caso DXF ${caso}`, () => {
    const { y, b, H, V, Fr, BL, concretoTotal, excavacionTotal } = calcularCanal(entrada);
    assert.deepEqual({ y, b, H, V, Fr, BL, concretoTotal, excavacionTotal }, referenciaDxf[caso]);
  });
}

test('mampostería aplica la variante de Manning y respeta un n explícito', () => {
  const entrada = { ...diseno, revestimiento: 'mamposteria', modo: 'fijo', b: 0.6 };
  const chow = calcularCanal({ ...entrada, varianteN: 'chow' });
  const horton = calcularCanal({ ...entrada, varianteN: 'horton' });
  assert.equal(chow.ok, true);
  assert.equal(horton.ok, true);
  assert.equal(chow.revestimiento.n, 0.025);
  assert.equal(horton.revestimiento.n, 0.020);
  assert.equal(horton.entrada.n, 0.020);
  assert.ok(horton.y < chow.y);
  assert.match(chow.revestimiento.fuente, /^Chow/);
  assert.match(horton.revestimiento.fuente, /^Horton/);
  assert.deepEqual(calcularCanal(entrada), chow);
  assert.deepEqual(calcularCanal({ ...entrada, varianteN: 'desconocida' }), chow);
  assert.equal(calcularCanal({ ...entrada, varianteN: 'horton', n: 0.03 }).entrada.n, 0.03);
});

test('el talud de Villón advierte en franco limoso y admite z = 1 en franco firme', () => {
  const entrada = { ...diseno, revestimiento: 'tierra' };
  const limoso = calcularCanal({ ...entrada, suelo: 'franco_limoso', z: 1.5 });
  const firme = calcularCanal({ ...entrada, suelo: 'franco_firme', z: 1 });
  assert.equal(limoso.ok, true);
  assert.equal(firme.ok, true);
  const aviso = limoso.verificaciones.find((v) => v.id === 'talud');
  assert.equal(aviso.ok, false);
  assert.match(aviso.texto, /z ≥ 3.*Franco limoso.*Villón: arena fina y limo/);
  assert.ok(!firme.verificaciones.some((v) => v.id === 'talud'));
});

test('parábola eficiente conserva Manning antes y después de redondear p', () => {
  const entrada = casos.todos.I;
  const r = calcularCanal(entrada);
  assert.equal(r.ok, true);
  const { Q, S, n } = r.entrada;
  const yDiseno = tiranteNormal({ ...entrada, n, modo: 'eficiente' });
  const { A, R } = propiedades('parabolica', { p: yDiseno }, yDiseno);
  assert.ok(Math.abs(A * R ** (2 / 3) * Math.sqrt(S) / n - Q) < 1e-4);
  assert.equal(r.p, Math.ceil(yDiseno / 0.05) * 0.05);
  assert.ok(Math.abs(r.A * r.R ** (2 / 3) * Math.sqrt(S) / n - Q) < 1e-4);
  assert.equal(r.Tcorona, 2 * Math.sqrt(2 * r.p * r.H));

  const critica = propiedades('parabolica', { p: r.p }, r.yc);
  assert.ok(Math.abs(Q ** 2 * critica.T / (9.81 * critica.A ** 3) - 1) < 1e-9);
});

test('parábola fija requiere p positivo y admite solo los revestimientos compatibles', () => {
  const entrada = { ...casos.todos.I, modo: 'fijo', p: 0.55 };
  const r = calcularCanal(entrada);
  assert.equal(r.ok, true);
  assert.equal(r.p, entrada.p);
  assert.equal(calcularCanal({ ...entrada, revestimiento: 'geomembrana' }).ok, true);
  assert.equal(calcularCanal({ ...entrada, revestimiento: 'tierra' }).ok, false);
  for (const p of [undefined, 0, -1, Infinity]) {
    assert.equal(calcularCanal({ ...entrada, p }).ok, false);
  }
});

test('alturaMuro reproduce el bordo USBR del canal para Q = 5 y y = 1.2', () => {
  const { alturaMuro } = require('../src/calc/canal');
  const y = 1.2;
  const Q = 5;
  const b = 3;
  const n = 0.013;
  const { A, R } = geom(b, y, 0);
  const S = (Q * n / (A * R ** (2 / 3))) ** 2;
  const canal = calcularCanal({ Q, S, n, b, z: 0, seccion: 'rectangular', modo: 'fijo' });
  const muro = alturaMuro(Q, y);
  assert.ok(canal.ok);
  assert.ok(Math.abs(canal.y - y) < 1e-6);
  assert.equal(muro.altura, canal.H);
  assert.ok(Number.isFinite(muro.altura) && muro.altura > y);
  assert.ok(Math.abs(muro.altura * 20 - Math.round(muro.altura * 20)) < 1e-9);
});

test('tierra aplica los límites de French en el orden de la tabla, tirante, abrasión y sinuosidad', () => {
  const entrada = { ...diseno, revestimiento: 'tierra', suelo: 'franco_arenoso' };
  for (const [ajustes, esperado] of [
    [{}, 0.533],
    [{ aguaConLimos: true }, 0.762],
    [{ aguaConLimos: true, sinuoso: true }, 0.5715],
    [{ abrasivo: true }, 0.533 - 0.15],
  ]) {
    const r = calcularCanal({ ...entrada, ...ajustes });
    assert.ok(r.ok && r.y <= 0.91);
    assert.ok(Math.abs(r.revestimiento.vMax - esperado) < 1e-9);
  }

  const profundo = calcularCanal({ ...entrada, Q: 12 });
  assert.ok(profundo.ok && profundo.y > 0.91);
  assert.ok(Math.abs(profundo.revestimiento.vMax - (0.533 + 0.15)) < 1e-9);
  const combinado = calcularCanal({ ...entrada, Q: 12, aguaConLimos: true, abrasivo: true, sinuoso: true });
  assert.ok(Math.abs(combinado.revestimiento.vMax - (0.762 + 0.15 - 0.15) * 0.75) < 1e-9);
  assert.match(combinado.verificaciones.find((v) => v.id === 'vmax').texto,
    /0\.57 m\/s.*franco arenoso.*agua con limos.*tirante.*abrasivo.*sinuoso/);
});

test('concreto usa vMin de French y el aviso de vegetación aplica solo en tierra', () => {
  const entrada = { ...diseno, Q: 0.1, S: 0.0001 };
  const tierra = calcularCanal({ ...entrada, revestimiento: 'tierra' });
  const concreto = calcularCanal({ ...entrada, aguaConLimos: true, sinuoso: true, abrasivo: true });
  const aviso = 'V < 0.76 m/s: puede crecer vegetación (French, cap. 7)';
  assert.ok(tierra.V < 0.76 && concreto.V < 0.76);
  assert.ok(tierra.avisos.includes(aviso));
  assert.ok(!concreto.avisos.includes(aviso));
  assert.equal(concreto.revestimiento.vMax, 3);
  assert.equal(concreto.revestimiento.vMin, 0.61);
  assert.match(concreto.verificaciones.find((v) => v.id === 'vmin').texto, /≥ 0\.61 m\/s.*French/);
});

test('parábola fija obtiene p por espejo y comprueba la altura disponible', () => {
  const entrada = { ...casos.todos.I, modo: 'fijo' };
  const espejo = calcularCanal({ ...entrada, T: 1.2, H: 0.6 });
  const directo = calcularCanal({ ...entrada, p: 0.3 });
  assert.ok(espejo.ok);
  assert.ok(Math.abs(espejo.p - 0.3) < 1e-12);
  assert.ok(Math.abs(espejo.y - directo.y) < 1e-12);
  assert.equal(espejo.Tdiseno, 1.2);
  assert.equal(espejo.Hdiseno, 0.6);
  assert.deepEqual(espejo.verificaciones.find((v) => v.id === 'espejo'),
    { id: 'espejo', texto: 'Tirante + bordo libre ≤ H de la canaleta', ok: false });
  const suficiente = calcularCanal({ ...entrada, T: Math.sqrt(8 * 0.3 * 3), H: 3 });
  assert.ok(suficiente.ok);
  assert.ok(!suficiente.verificaciones.some((v) => v.id === 'espejo'));

  const sinAltura = calcularCanal({ ...entrada, T: 1.2 });
  assert.equal(sinAltura.ok, false);
  assert.match(sinAltura.errores.join(' '), /altura H debe ser mayor que cero/);
  const conAmbos = calcularCanal({ ...entrada, p: 0.3, T: 1.2, H: 0.6 });
  assert.equal(conAmbos.y, directo.y);
  assert.ok(conAmbos.avisos.includes('Se usó p; T y H se ignoraron'));
  assert.ok(!conAmbos.verificaciones.some((v) => v.id === 'espejo'));
});
