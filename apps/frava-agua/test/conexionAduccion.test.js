const test = require('node:test');
const assert = require('node:assert/strict');
const { apertura, publicable, VACIOS, esEjemplo } = require('../src/ui/ejemplos');
const { conectarTanque, conectarCamara } = require('../src/ui/conexionAduccion');
const { calcularAduccion, CITAS } = require('../src/calc/aduccion');
const { leerTablaPuntos, aPerfil } = require('../src/calc/tablaPuntos');
const { memoriaTanqueHtml } = require('../src/draw/memoriaTanque');
const { memoriaRompePresionHtml } = require('../src/draw/memoriaRompePresion');
const { modeloPlant3d } = require('../src/draw/exportaciones');

const ejemplo = apertura('aduccion');
const tabla = leerTablaPuntos(ejemplo.filas);
const modificada = calcularAduccion({ perfil: aPerfil(tabla), Q: 6 });
const perfil = [[0, 1200], [1000, 1020]];
const aduccion = calcularAduccion({ perfil, Q: 5, Qmaxd: 4, D: 0.1, D2: 0.12, L1: 600 });

test('solo se publica una aducción válida con cambios', () => {
  const datos = { ...ejemplo, Q: '6' };
  assert.ok(modificada.ok);
  assert.equal(publicable(structuredClone(ejemplo), modificada, 'aduccion'), null);
  assert.equal(publicable(VACIOS.aduccion, modificada, 'aduccion'), null);
  assert.equal(publicable(datos, { ok: false }, 'aduccion'), null);
  assert.equal(publicable(datos, modificada, 'aduccion'), modificada);
});

test('tanque usa el último tramo, Qmáx.d y el nivel de llegada para cada H', () => {
  assert.ok(aduccion.ok);
  for (const H of [2.5, 3.2]) {
    const r = conectarTanque({ H }, null, aduccion);
    assert.ok(r.ok);
    assert.equal(r.entrada.Dentrada, 0.12);
    assert.equal(r.entrada.Qmaxd, 4);
    assert.equal(r.entrada.cotaFondo + r.H, 1020);
  }
  const poblacion = { Qmaxd: 3 };
  const r = conectarTanque({}, poblacion, aduccion);
  assert.equal(r.entrada.Qmaxd, 3);
  assert.ok(!r.deAduccion.includes('Qmaxd'));
  const manual = { Qmaxd: 2, Dentrada: 0.08, cotaFondo: 1000 };
  const escrito = conectarTanque(manual, poblacion, aduccion);
  for (const [k, v] of Object.entries(manual)) assert.equal(escrito.entrada[k], v);
  assert.deepEqual(escrito.deAduccion, []);
  const red = calcularAduccion({ perfil, Q: 5, D: 0.1, destino: 'red' });
  assert.ok(red.ok);
  assert.deepEqual(conectarTanque({}, null, red), conectarTanque({}, null));
});

test('avisos por nivel y caudal solo al superar las tolerancias, también en memoria', () => {
  const calcular = (cotaFondo, Q) => conectarTanque({ cotaFondo, Qmaxd: 5 }, null,
    calcularAduccion({ perfil, Q, D: 0.1 }));
  for (const r of [calcular(1017.51, 4.975), calcular(1017, 6)]) assert.deepEqual(r.avisos, []);
  const r = calcular(1017.52, 4.974);
  assert.equal(r.avisos.length, 2);
  for (const cita of [CITAS.piezo, CITAS.caudal]) {
    const aviso = r.avisos.find(a => a.includes(cita));
    assert.ok(aviso && memoriaTanqueHtml(r).includes(aviso));
  }
  assert.doesNotMatch(memoriaTanqueHtml(r), /Zllegada/);
});

test('cada cámara usa los puntos antes y después del salto y respeta los datos escritos', () => {
  assert.equal(aduccion.camaras.length, 2);
  for (const camara of [0, 1, 2]) {
    const r = conectarCamara({ camara }, aduccion);
    const indice = camara === 1 ? 1 : 0;
    const puntos = aduccion.puntos.filter(p => p.x === aduccion.camaras[indice].x);
    assert.ok(r.ok);
    assert.equal(r.entrada.camara, indice);
    assert.equal(r.entrada.Q, 5);
    assert.equal(r.entrada.Dentrada, puntos[0].D);
    assert.equal(r.entrada.Dsalida, puntos.at(-1).D);
    assert.equal(r.desnivel, puntos[0].piezo - puntos.at(-1).piezo);
  }
  const manual = { Q: 2, Dentrada: 0.05, Dsalida: 0.06, desnivel: 0 };
  const r = conectarCamara(manual, aduccion);
  for (const [k, v] of Object.entries(manual)) assert.equal(r.entrada[k], v);
  assert.deepEqual(r.deAduccion, []);
  const corta = calcularAduccion({ perfil: [[0, 1200], [100, 1190]], Q: 5, D: 0.1 });
  const sin = conectarCamara({ camara: 1 }, corta);
  assert.ok(corta.ok && sin.ok);
  assert.equal(sin.entrada.camara, 0);
  assert.ok(sin.avisos.includes('La aducción calculada no requiere cámaras rompe presión'));
});

test('memorias identifican cada dato recibido y el cálculo del fondo solo si se dedujo', () => {
  const tanque = memoriaTanqueHtml(conectarTanque({}, null, aduccion));
  assert.equal(tanque.match(/Aducción calculada · NB/g).length, 3);
  assert.match(tanque, /Cota del fondo[\s\S]*Zf = Zllegada − H[\s\S]*1020 − 2.5/);
  const camara = memoriaRompePresionHtml(conectarCamara({}, aduccion));
  assert.equal(camara.match(/Aducción calculada · /g).length, 4);
  assert.doesNotMatch(memoriaTanqueHtml(conectarTanque({ Qmaxd: 5 })), /Aducción calculada|Zllegada/);
  assert.doesNotMatch(memoriaRompePresionHtml(conectarCamara({ Q: 5 })), /Aducción calculada/);
});

test('P&ID incluye cota y capacidad del tanque calculado con campos sugeridos', () => {
  assert.ok(esEjemplo('tanque', apertura('tanque')));
  assert.ok(!esEjemplo('tanque', VACIOS.tanque));
  const r = conectarTanque({}, null, modificada);
  const modelo = modeloPlant3d({ aduccion: { r: modificada, tabla }, tanque: { r } });
  const { fila } = modelo.equipos.find(e => e.tag === 'TK-01');
  assert.equal(fila[3], modificada.entrada.llegada - r.H);
  assert.equal(fila[6], r.volumen);
});
