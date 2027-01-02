const test = require('node:test');
const assert = require('node:assert/strict');
const { apertura, VACIOS, DATOS, estadoEjemplo, publicable } = require('../src/ui/ejemplos');
const { calcularFormulario, valoresNumericos } = require('../src/ui/datosPoblacion');
const { leerTablaPuntos, EXTRAS, aRed, aPerfil, aSanitario, aPluvial } = require('../src/calc/tablaPuntos');

const motores = {
  bombeo: d => require('../src/ui/datosBombeo').formularioBombeo(d),
  poblacion: calcularFormulario,
  captacion: d => require('../src/calc/captacion').calcularVertiente(d),
  tanque: d => require('../src/calc/tanque').calcularTanque({ ...d, incendio: d.incendio === 'si' }),
  rompePresion: d => require('../src/calc/rompePresion').calcularRompePresion(d),
  camarasPurga: d => require('../src/ui/conexionAduccion').conectarPurgas(d),
  sumidero: d => require('../src/calc/sumideros').calcularSumidero(d),
  aduccion: (d, tabla) => require('../src/calc/aduccion').calcularAduccion({ ...d, perfil: aPerfil(tabla) }),
  red: (d, tabla) => require('../src/calc/red').calcularRed({ ...d, ...aRed(tabla) }),
  sanitario: (d, tabla) => require('../src/calc/sanitario').calcularSanitario({ ...d, ...aSanitario(tabla) }),
  pluvial: (d, tabla) => require('../src/calc/pluvial').calcularPluvial({ ...d, ...aPluvial(tabla),
    escurrimiento: { metodo: d.metodo, L: d.L, S: d.S } }),
};

for (const [tipo, calcular] of Object.entries(motores)) {
  test(tipo + ' abre con un ejemplo calculable', t => {
    const d = apertura(tipo);
    const vacio = tipo === 'poblacion' ? { ...VACIOS.poblacion, zona: 'altiplano' } : VACIOS[tipo];
    const inicial = estadoEjemplo(tipo, d, vacio, true);
    assert.equal(inicial.modificado, false);
    assert.deepEqual(inicial.siguiente, vacio);
    const limpio = estadoEjemplo(tipo, vacio, vacio, false);
    assert.equal(limpio.quedan, false);
    assert.equal(limpio.modificado, false);
    assert.deepEqual(limpio.siguiente, d);
    const numeros = Object.keys(d).filter(k => typeof d[k] === 'string' && Number.isFinite(Number(d[k])));
    const tabla = d.filas && leerTablaPuntos(d.filas, { extras: EXTRAS[tipo] });
    const r = calcular({ ...d, ...valoresNumericos(d, numeros) }, tabla);
    assert.ok(r.ok, JSON.stringify(r.errores));
    if (r.avisos?.length) t.diagnostic(r.avisos.join(' · '));
    if (tipo !== 'poblacion') assert.deepEqual(apertura(tipo, { Qmaxh: 25 }), VACIOS[tipo]);
  });
}

test('Población retira los caudales al vaciar o volver al ejemplo', () => {
  const d = apertura('poblacion');
  const publicar = datos => publicable(datos, calcularFormulario(datos));
  assert.equal(publicar(d), null);
  assert.ok(publicar({ ...d, Po: '5100' }).Qmaxh > 0);
  assert.equal(publicar(VACIOS.poblacion), null);
  assert.equal(publicar(apertura('poblacion')), null);
});

for (const [tipo, calcular] of Object.entries(motores)) {
  test(tipo + ' vacía todos los campos sin cambiar el cálculo', () => {
    const vacio = { ...VACIOS[tipo] };
    if (tipo === 'poblacion') vacio.zona = 'valles';
    const limpio = estadoEjemplo(tipo, apertura(tipo), vacio, true).siguiente;
    for (const k of Object.keys(DATOS[tipo])) assert.notEqual(VACIOS[tipo][k], undefined, k);
    if (tipo === 'poblacion') assert.equal(limpio.zona, 'valles');
    const anterior = { ...vacio };
    const faltaban = tipo === 'captacion' ? ['Qdis','QminFuente','QmaxFuente']
      : tipo === 'camarasPurga' ? Object.keys(DATOS[tipo]) : [];
    for (const k of faltaban) {
      assert.equal(limpio[k], '');
      delete anterior[k];
    }
    const numeros = Object.keys(limpio).filter(k => typeof limpio[k] === 'string' && Number.isFinite(Number(limpio[k])));
    const tabla = limpio.filas && leerTablaPuntos(limpio.filas, { extras: EXTRAS[tipo] });
    const resultado = d => calcular({ ...d, ...valoresNumericos(d, numeros) }, tabla);
    assert.deepEqual(resultado(limpio), resultado(anterior));
  });
}
