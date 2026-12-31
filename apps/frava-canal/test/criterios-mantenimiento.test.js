const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularAforo } = require('../src/calc/aforos');
const { calcularCanal } = require('../src/calc/canal');
const { calcularInfiltracion } = require('../src/calc/infiltracion');
const { calcularTransicion } = require('../src/calc/transiciones');
const { calcularToma } = require('../src/calc/tomas');
const { optimizarDiseno } = require('../src/calc/optimizar');
const { memoriaTomaHtml } = require('../src/draw/memoriaToma');
const { INICIAL, entradaMotor } = require('../src/ui/formulario');
const { INICIAL_TOMA_POR_TIPO, entradaToma } = require('../src/ui/herramientas');
const { VARIABLES_DISENO } = require('../src/ui/variablesDiseno');

const canal = { Q: 0.02, S: 0.001, b: 0.30, z: 1, modo: 'fijo' };
const transicion = { Q: 0.01, bf: 0.30, bc: 0.5, Zc: 1.5, S: 0.0005, n: 0.025, dh: 0 };
const lateral = { tipo: 'lateral', Q: 2.8, H: 1, Z: 0.10, M: 2.037 };
const galeria = { tipo: 'galeria', K: 0.001, H: 4, h: 1, R: 50, Lgaleria: 20, Qdis: 0.005 };

function tieneAviso(r, patron) {
  assert.ok(r.ok ?? !r.errores?.length, r.errores?.join(' '));
  return r.avisos.some((aviso) => patron.test(aviso));
}

test('avisa por bases de menos de 0.30 m en canales, transiciones y tomas laterales', () => {
  for (const ancho of [0.20, 0.30]) {
    const angosto = ancho < 0.30;
    assert.equal(tieneAviso(calcularCanal({ ...canal, b: ancho }), /Ancho b .*muy angosto/), angosto);
    assert.equal(tieneAviso(calcularTransicion({ ...transicion, bf: ancho }), /Ancho bf .*muy angosto/), angosto);
    assert.equal(tieneAviso(calcularToma({ ...lateral, anchoCanal: ancho }), /Ancho del canal lateral .*muy angosto/), angosto);
  }
});

test('el ancho de mantenimiento no se aplica a vertederos ni a canales sin base', () => {
  assert.equal(tieneAviso(calcularAforo({ tipo: 'francis', L: 0.20, N: 0, h: 0.02 }), /muy angosto/), false);
  assert.equal(tieneAviso(calcularCanal({ ...canal, seccion: 'triangular', b: 0 }), /muy angosto/), false);
  assert.equal(tieneAviso(calcularCanal({ ...canal, seccion: 'circular', diametro: 0.20, Q: 0.003 }), /muy angosto/), false);
});

test('la optimización acota la propuesta de ancho de base', () => {
  const datos = { ...INICIAL, modo: 'fijo', b: '0.20', Q: '0.02' };
  const propuesta = optimizarDiseno({
    datos, variables: VARIABLES_DISENO.canal(datos), calcular: (d) => calcularCanal(entradaMotor(d)),
  });
  assert.ok(Number(propuesta.datos.b) >= 0.30);
});

test('espesores NRCS por sección y material, con cobertura HDPE', () => {
  const concreto = { ...canal, espesor: 0.075 };
  assert.equal(tieneAviso(calcularCanal({ ...concreto, seccion: 'rectangular' }), /mínimo 0\.089 m.*NRCS CPS 428/), true);
  assert.equal(tieneAviso(calcularCanal({ ...concreto, seccion: 'trapezoidal' }), /Espesor .* menor/), false);
  const hdpe = { ...canal, revestimiento: 'geomembrana' };
  assert.equal(tieneAviso(calcularCanal({ ...hdpe, espesor: 0.0005 }), /mínimo 0\.00076 m/), true);
  const defecto = calcularCanal(hdpe);
  assert.equal(tieneAviso(defecto, /Espesor .* menor/), false);
  assert.equal(tieneAviso(defecto, /Cubrir la geomembrana/), true);
});

test('Optimizar diseño propone el espesor mínimo aplicable al revestimiento de infiltración', () => {
  const base = { Q0: '0.2', b: '1', n: '0.025', S: '0.001', L: '0', revestido: 'si', kRevestimiento: '2e-6' };
  const calcular = ({ revestido, revestimiento, ...d }) => {
    const entrada = Object.fromEntries(Object.entries(d).map(([campo, valor]) => [campo, Number(valor)]));
    if (revestido === 'no') {
      delete entrada.espesor;
      delete entrada.kRevestimiento;
    }
    return calcularInfiltracion({ ...entrada, revestimiento });
  };
  for (const { Z, espesor, revestimiento, minimo } of [
    { Z: '0', espesor: '0.075', revestimiento: 'concreto', minimo: 0.089 },
    { Z: '1.5', espesor: '0.045', revestimiento: 'concreto', minimo: 0.051 },
    { Z: '0', espesor: '0.075', revestimiento: 'mamposteria', minimo: 0.05 },
  ]) {
    const datos = { ...base, Z, espesor, revestimiento };
    const variables = VARIABLES_DISENO.infiltracion(datos);
    assert.equal(variables.find(({ campo }) => campo === 'espesor').min, minimo);
    const aviso = /Espesor .* menor/;
    assert.equal(tieneAviso(calcular(datos), aviso), revestimiento === 'concreto');
    const propuesta = optimizarDiseno({ datos, calcular, variables });
    assert.equal(propuesta.datos.revestido, 'si');
    assert.equal(Number(propuesta.datos.espesor), revestimiento === 'concreto' ? minimo : Number(espesor));
    assert.equal(tieneAviso(calcular(propuesta.datos), aviso), false);
  }
});

test('cada toma admite fcc vacío y distingue cero de un dato ausente', () => {
  for (const datos of Object.values(INICIAL_TOMA_POR_TIPO)) {
    assert.match(calcularToma(entradaToma(datos)).cambioClimatico.resultado, /Cambio climático: no se consideró/);
    const entrada = entradaToma({ ...datos, fcc: '0' });
    assert.equal(entrada.fcc, 0);
    assert.match(calcularToma(entrada).cambioClimatico.resultado, /Con reducción de 0 %/);
    assert.equal(calcularToma({ ...entrada, fcc: 81 }).ok, false);
    assert.equal(VARIABLES_DISENO.tomas(datos).some(({ campo }) => campo === 'fcc'), false);
  }
});

test('tirolesa con fcc conserva el caudal de diseño y documenta la verificación', () => {
  const datos = { ...INICIAL_TOMA_POR_TIPO.tirolesa, fcc: '30', L: '50' };
  const r = calcularToma(entradaToma(datos));
  assert.ok(r.ok, r.errores.join(' '));
  assert.match(r.cambioClimatico.resultado, /Con reducción de 30 %.*0\.14 m³\/s/);
  assert.ok(Math.abs(r.cambioClimatico.caudal - 0.14) < 1e-12);
  assert.equal(r.cambioClimatico.cumple, false);
  assert.equal(r.entrada.Qdis, 0.20);
  const memoria = memoriaTomaHtml(r);
  assert.match(memoria, /Consideración de cambio climático/);
  assert.match(memoria, /IPCC AR6 WGI/);
  assert.match(memoria, /Con reducción de 30 %/);
});

test('la galería verifica con carga reducida en la longitud original', () => {
  const r = calcularToma({ ...galeria, fcc: 30 });
  assert.ok(r.ok, r.errores.join(' '));
  assert.match(r.cambioClimatico.resultado, /Con reducción de 30 %.*2\.10 m/);
  const Hreducida = 3.1;
  const qReducido = galeria.K * (Hreducida ** 2 - galeria.h ** 2) / galeria.R;
  assert.ok(Math.abs(r.cambioClimatico.caudal - qReducido * galeria.Lgaleria) < 1e-12);
  assert.equal(r.cambioClimatico.cumple, false);
  const sinCarga = calcularToma({ ...galeria, caso: 'maximo', i: 0.01, fcc: 30 });
  assert.match(sinCarga.cambioClimatico.resultado, /no dispone de la carga H − h/);
});
