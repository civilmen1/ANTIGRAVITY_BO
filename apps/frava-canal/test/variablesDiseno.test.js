const test = require('node:test');
const assert = require('node:assert/strict');
const { OBRAS } = require('../src/ui/menu');
const { VARIABLES_DISENO } = require('../src/ui/variablesDiseno');
const { optimizarDiseno } = require('../src/calc/optimizar');
const { INICIAL, entradaMotor } = require('../src/ui/formulario');
const {
  INICIAL_RESALTO, INICIAL_REMANSO, INICIAL_AFORO, INICIAL_POR_TIPO, INICIAL_TOMA_POR_TIPO,
  INICIAL_RAPIDA_POR_TIPO, calcularResaltoUI, calcularRemansoUI, calcularAforoUI,
  calcularTomaUI, calcularRapidaUI,
} = require('../src/ui/herramientas');
const { calcularCanal } = require('../src/calc/canal');
const { calcularInfiltracion } = require('../src/calc/infiltracion');
const { calcularTransicion } = require('../src/calc/transiciones');
const { calcularDesarenador } = require('../src/calc/desarenador');
const { calcularPuenteCanal } = require('../src/calc/puenteCanal');
const { calcularSifon } = require('../src/calc/sifon');
const { calcularAlcantarilla } = require('../src/calc/alcantarilla');
const { calcularTomaCanal, REFERENCIA_TOMA_CANAL } = require('../src/calc/tomaCanal');

const textos = (datos) => Object.fromEntries(Object.entries(datos).map(([k, v]) => [k, String(v)]));
const numeros = (datos) => Object.fromEntries(Object.entries(datos).filter(([, v]) => v !== '')
  .map(([k, v]) => [k, Number.isNaN(Number(v)) ? v : Number(v)]));

const canal = (d) => {
  const r = calcularCanal(entradaMotor(d));
  return { ...r, avisos: [...(r.avisos ?? []), ...(r.verificaciones ?? []).filter((v) => !v.ok).map((v) => v.texto)] };
};

const CASOS = {
  // Canal fijo: ancho insuficiente para flujo estable.
  canal: [{ ...INICIAL, modo: 'fijo', b: '0.15', z: '0' }, canal],
  // Remanso circular: los tirantes del formulario deben caber bajo 0.938 D.
  remanso: [{ ...INICIAL_REMANSO, Q: '1', seccion: 'circular', D: '1.2192', y1: '1.15', y2: '1.12' }, calcularRemansoUI],
  // Bagatzi: revestimiento elegido con espesor nulo.
  infiltracion: [textos({ Q0: 2, b: 1, Z: 1.5, n: 0.025, S: 0.0008, L: 9,
    revestido: 'si', espesor: 0, kRevestimiento: 0.000002 }), (d) => {
    const { espesor, kRevestimiento, revestido, ...tramo } = numeros(d);
    return calcularInfiltracion({ ...tramo, ...(revestido === 'si' && { espesor, kRevestimiento }) });
  }],
  // Tirolesa de referencia con longitud de rejilla insuficiente.
  tomas: [{ ...INICIAL_TOMA_POR_TIPO.tirolesa, L: '0.25' }, calcularTomaUI],
  // Rápida lisa de referencia con una poza incompatible con Froude.
  rapidas: [{ ...INICIAL_RAPIDA_POR_TIPO.rapida, tipoPoza: 'USBR IV' }, calcularRapidaUI],
  // Resalto rectangular de referencia con ancho que produce régimen oscilante.
  resalto: [{ ...INICIAL_RESALTO, b: '1.6' }, calcularResaltoUI],
  // Orificio rectangular de referencia con un ancho inválido.
  caudales: [{ ...INICIAL_AFORO, tipo: 'orificio', forma: 'rectangular', ancho: '0' }, calcularAforoUI],
  // Expansión de Villón, p. 28, con ancho insuficiente para la solución subcrítica.
  transiciones: [textos({ Q: 5, bf: 2.8, nf: 0.015, bc: 5, Zc: 1.5, S: 0.0005, n: 0.025, dh: 0.1, K: 0.2 }),
    (d) => calcularTransicion(numeros(d))],
  // Desarenador de Villón §6.6 con pendiente longitudinal bajo 2 %.
  desarenador: [textos({ Q: 1, d: 0.5, h: 1.5, C: 2, rhoS: 2.43, S: 0.019, taludFondo: 6 }),
    (d) => calcularDesarenador({ ...numeros(d), llegada: { b: 1.1, z: 0.5, n: 0.025, S: 0.002 } })],
  // Puente canal de Villón con ancho inferior al crítico.
  puenteCanal: [textos({ Q: 0.8, Z: 1.5, S: 0.0005, L_conducto: 25, b_canal: 1, n: 0.025,
    n_conducto: 0.014, b: 0.7, BL: '', tipoPerdida: 'recto' }), (d) => calcularPuenteCanal(numeros(d))],
  // Sifón de Villón, p. 153, con barril comercial menor que el de referencia.
  sifon: [textos({ Q: 1, b: 1, Z: 1, n: 0.025, S: 0.0005, Z6: 81.30, Z5: 80.80, Z2: 80.10,
    Z1: 80.60, L: 80, D: 0.762, Ke: 0.5 }), (d) => calcularSifon(numeros(d))],
  // Alcantarilla de Villón, p. 167, con entrada de mayores pérdidas.
  alcantarilla: [textos({ Q: 0.5, b: 0.8, zCanal: 1, n: 0.025, S: 0.0005, cotaA: 105.5,
    H: 1, transicion: 'tierra', nTubo: 0.014, So: 0.005, Ke: 0.85, anchoCamino: 6,
    zCamino: 1.5, cobertura: 0.60, longitudTubo: 1 }), (d) => calcularAlcantarilla(numeros(d))],
  // Toma de Villón, p. 181, con lateral más angosto y más tirante.
  tomaCanal: [{ 'lateral.b': '0.10' }, (d) => calcularTomaCanal({
    ...REFERENCIA_TOMA_CANAL, lateral: { ...REFERENCIA_TOMA_CANAL.lateral, b: Number(d['lateral.b']) },
  })],
};

test('las 13 pantallas del menú tienen variables de diseño', () => {
  assert.deepEqual(Object.keys(VARIABLES_DISENO).sort(), OBRAS.map(({ id }) => id).sort());
  assert.equal(OBRAS.length, 13);
  for (const [id, [d]] of Object.entries(CASOS)) assert.ok(VARIABLES_DISENO[id](d).length > 0, id);
});

test('los selectores de tipo y modo conservan los datos impuestos', () => {
  const variantes = {
    ...Object.fromEntries(Object.entries(CASOS).map(([id, [d]]) => [id, [d]])),
    canal: [INICIAL, { ...INICIAL, modo: 'fijo', revestimiento: 'tierra', suelo: 'arena_fina' }],
    tomas: [...Object.values(INICIAL_TOMA_POR_TIPO), { tipo: 'galeria', caso: 'hooghoudt' }],
    rapidas: Object.values(INICIAL_RAPIDA_POR_TIPO),
    caudales: ['orificio', 'compuerta', 'francis', 'thomson', 'parshall', ...Object.keys(INICIAL_POR_TIPO)]
      .flatMap((tipo) => ['Q', 'h', 'L', 'diseno'].map((modo) => ({
        ...(INICIAL_POR_TIPO[tipo] ?? INICIAL_AFORO), tipo, modo,
      }))),
  };
  const fijos = /^(?:Q\w*|n|nCanal|S0|SCanal|Sc|cota\w*|fondo\w*|Z[1256]|L_conducto|Lgaleria|anchoCamino|rhoS|suelo|D85acuifero)$/;
  for (const [id, estados] of Object.entries(variantes)) {
    for (const d of estados) {
      for (const { campo } of VARIABLES_DISENO[id](d)) {
        assert.doesNotMatch(campo, fijos, id);
        if (campo === 'L') assert.ok(id === 'caudales' || (id === 'tomas' && d.tipo === 'tirolesa'));
        if (campo === 'S') assert.equal(id, 'desarenador');
      }
    }
  }
  assert.equal(VARIABLES_DISENO.canal(variantes.canal[1]).find((v) => v.campo === 'z').min, 3);
});

const observaciones = (r) => (r.errores?.length || (r.ok === false ? 1 : 0)) * 1000 + (r.avisos?.length ?? 0);
for (const [id, [datos, calcular]] of Object.entries(CASOS)) {
  test(`${id} mejora un caso hidráulico de referencia`, () => {
    const antes = calcular(datos);
    const variables = VARIABLES_DISENO[id](datos);
    const r = optimizarDiseno({ datos, calcular, variables });
    const despues = calcular(r.datos);
    assert.ok(observaciones(antes) > 0, 'El caso debe partir con observaciones');
    assert.ok(r.mejoro && observaciones(despues) < observaciones(antes), JSON.stringify(r));
    assert.ok(r.cambios.every(({ campo }) => variables.some((v) => v.campo === campo)));
  });
}

test('Bagatzi conserva el revestimiento y propone el espesor comercial mínimo', () => {
  const [datos, calcular] = CASOS.infiltracion;
  const r = optimizarDiseno({ datos, calcular, variables: VARIABLES_DISENO.infiltracion(datos) });
  assert.equal(r.datos.revestido, 'si');
  assert.deepEqual(r.cambios, [{ campo: 'espesor', antes: '0', despues: '0.05' }]);
  assert.deepEqual(r.despues.errores, []);
  assert.equal(r.informativos.length, 1);
});

test('si la propuesta quita el revestimiento, conserva el espesor oculto', () => {
  const [datos, calcular] = CASOS.infiltracion;
  const entrada = { ...datos, kRevestimiento: '-1' };
  const r = optimizarDiseno({
    datos: entrada, calcular, variables: VARIABLES_DISENO.infiltracion(entrada),
  });
  assert.equal(r.datos.espesor, entrada.espesor);
  assert.deepEqual(r.cambios, [{ campo: 'revestido', antes: 'si', despues: 'no' }]);
  assert.deepEqual(r.despues.errores, []);
});
