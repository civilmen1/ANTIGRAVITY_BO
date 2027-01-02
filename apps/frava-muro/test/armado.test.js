const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularArmado } = require('../src/calc/armado');
const { calcularVoladizo } = require('../src/calc/voladizo');

const base = { H: 5, B: 3.8, puntera: 0.8, espesorCorona: 0.25, espesorBase: 0.45,
  espesorZapata: 0.5, gamma: 18, phi: 30, q: 10, mu: 0.55, qadm: 196 };

test('Armado por metro con los materiales y diámetros por omisión', () => {
  const { resultado: r, avisos, notas } = calcularArmado(base);
  assert.equal(r.cumple, true);
  assert.deepEqual(avisos, []);
  assert.equal(notas.length, 5);
  assert.match(notas[0], /ACI 318-08, según el texto de NSR-10 Título C/);
  assert.equal(r.pantalla.d, 392);
  assert.ok(Math.abs(r.pantalla.Mu - 199.8) < 1e-9);
  assert.ok(Math.abs(r.pantalla.Vu - 121.2) < 1e-9);
  assert.equal(r.horizontal.capas, 2);
  assert.equal(r.temperatura.As, 900);
  const { Wmuro, Wrelleno } = calcularVoladizo(base).resultado;
  assert.equal(r.mayorado.Nu, 1.2 * (Wmuro + Wrelleno));
  for (const e of [r.pantalla, r.horizontal, r.puntera, r.talonZapata, r.temperatura]) {
    assert.equal(e.separacion % 10, 0);
    assert.ok(e.AsProvisto * (e.capas ?? 1) >= e.As);
  }
});

test('La envolvente incluye sismo y distingue el peso de q en el talón', () => {
  const r = calcularArmado({ ...base, kh: 0.1 }).resultado;
  const est = calcularArmado(base).resultado;
  assert.equal(r.combinaciones.length, 6);
  assert.deepEqual(r.combinaciones.slice(0, 3), est.combinaciones);
  assert.ok(r.pantalla.Mu > est.pantalla.Mu);
  assert.equal(r.pantalla.combinacionM, '1.2D + 1.6H + 1.0L + 1.0E');
  assert.equal(r.combinaciones[4].wq, base.q);
  assert.equal(r.temperatura.capas, 2);
  assert.equal(r.pantalla.sFisuracion, 255);
  assert.equal(r.frente.As, 270);
  assert.equal(calcularArmado({ ...base, q: 0 }).resultado.combinaciones.length, 2);
});

test('El mínimo de junta gobierna con demanda pequeña y se controla la fisuración', () => {
  const { pantalla } = calcularArmado({ ...base, H: 3, q: 0 }).resultado;
  assert.equal(pantalla.As, 270);
  assert.equal(pantalla.separacion, 250);
  assert.match(calcularArmado({ ...base, recubrimientoPantalla: 150 }).errores[0], /fisuración/);
});

test('Pantalla con baja demanda aplica la salvedad de C.10.5.3', () => {
  const { pantalla } = calcularArmado({ ...base, H: 3.5, q: 0 }).resultado;
  assert.equal(pantalla.As, 4 * pantalla.AsRequerido / 3);
  assert.ok(pantalla.As < pantalla.AsMinimo);
});

test('Contacto parcial y puntera más corta que el canto útil', () => {
  const { mayorado, puntera, talonZapata } = calcularArmado({ ...base, B: 2.6, puntera: 0.3 }).resultado;
  assert.equal(mayorado.quTalon, 0);
  assert.equal(puntera.Vu, 0);
  assert.equal(talonZapata.cara, 'superior');
  const longitud = 3 * (1.3 - mayorado.eu);
  assert.ok(Math.abs(mayorado.quPuntera * longitud / 2 - mayorado.Nu) < 1e-9);
});

test('Talón con tracción inferior conserva la magnitud del momento', () => {
  const { talonZapata } = calcularArmado({ ...base, H: 1, B: 3, puntera: 0.5, q: 0 }).resultado;
  assert.equal(talonZapata.cara, 'inferior');
  assert.ok(talonZapata.Mu > 0);
});

test('El límite de ductilidad permite informar el acero calculado', () => {
  const { resultado, avisos } = calcularArmado({ ...base, espesorBase: 0.25 });
  assert.equal(resultado.horizontal.capas, 1);
  assert.equal(resultado.pantalla.cumpleFlexion, false);
  assert.ok(resultado.pantalla.As > 0);
  assert.equal(avisos.length, 2);
  assert.match(avisos[0], /Pantalla.*flexión/);
  assert.match(avisos[1], /Pantalla.*cortante/);
});

test('Sección sin solución de flexión y refuerzos sin separación viable', () => {
  const { ok, resultado, avisos } = calcularArmado({ ...base, H: 7.5, B: 5.2, puntera: 1.2, espesorBase: 0.3, espesorZapata: 0.7,
    diametroHorizontal: 1, diametroTemperatura: 1 });
  assert.equal(ok, true);
  assert.equal(resultado.cumple, false);
  for (const k of ['AsRequerido', 'As', 'separacion', 'AsProvisto']) assert.equal(resultado.pantalla[k], null);
  assert.equal(avisos.length, 8);
  assert.ok(avisos.some(a => /horizontal.*separación/.test(a)));
  assert.ok(avisos.some(a => /Temperatura.*separación/.test(a)));
});

test('Se rechazan materiales, geometría y recubrimientos inválidos', () => {
  for (const cambio of [{ fc: 16 }, { fy: 551 }, { diametroZapata: 0 }, { recubrimientoZapata: 500 },
    { B: 1 }, { B: 1.6, puntera: 0.2 }, { mu: 0 }]) {
    const r = calcularArmado({ ...base, ...cambio });
    assert.equal(r.ok, false);
    assert.equal(r.resultado, null);
    assert.ok(r.errores.length);
  }
});

test('Se identifica la combinación mayorada que saca la resultante de la base', () => {
  const r = calcularArmado({ ...base, B: 2.6, puntera: 0.3, kh: 0.3 });
  assert.equal(r.ok, false);
  assert.match(r.errores[0], /D \+ 1.6H \+ 1.0L \+ 1.0E/);
});

test('La pata cambia de sentido y el anclaje interior sigue siendo obligatorio', () => {
  const r = calcularArmado({ ...base, H: 2.5, B: 1.8, puntera: 0, espesorBase: 0.25, espesorZapata: 0.35 }).resultado;
  assert.equal(r.pantalla.anclaje.sentido, 'talon');
  assert.equal(r.frente, null);
  assert.equal(r.puntera.anclaje.tipo, 'sin acero');
  assert.equal(r.talonZapata.anclajeInterior.cumple, false);
  assert.equal(r.cumple, false);
});

test('La junta usa solo el acero de la cara del relleno', () => {
  const r = calcularArmado({ ...base, H: 1.5, B: 3, puntera: 0.6, espesorBase: 0.6,
    espesorCorona: 0.6, espesorZapata: 0.4, q: 150, fc: 25, diametroPantalla: 12 }).resultado;
  assert.ok(Math.abs(r.junta.phiVn - 85.50158566) < 1e-6);
  assert.equal(r.junta.cumple, false);
  assert.equal(r.cumple, false);
  assert.ok(r.avisos.some(a => a.includes('C.11.6')));
});
