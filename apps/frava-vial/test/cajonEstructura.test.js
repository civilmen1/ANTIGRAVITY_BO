const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularCajonEstructura, defecto, cargasCajon, casosMarco } = require('../src/calc/cajonEstructura');
const { TESA, inicialEstructura, formularioEstructura } = require('../src/ui/datos');

const base = { ...defecto, ...TESA, luz: 2, relleno: 1 };

test('momento de esquina con carga y reacción uniformes, solución cerrada', () => {
  const c = cargasCajon(base);
  const { piezas, fijos } = casosMarco(base, c);
  const sup = piezas.findIndex(p => p.grupo === 'losaSuperior');
  const esperado = c.EV * c.Lc ** 2 / 12 / (1 + c.Hc / c.Lc * (base.espesorLosaSuperior / base.espesorMuro) ** 3);
  assert.ok(Math.abs(Math.abs(fijos[1].efectos[sup].Mi) / esperado - 1) < 0.01);
});

test('límites de Fe, impacto y distribución transversal de las ruedas', () => {
  const carga = (relleno, compactado = true) => cargasCajon({ ...base, relleno, compactado });
  assert.equal(carga(10).Fe, 1.15);
  assert.equal(carga(10, false).Fe, 1.4);
  assert.equal(carga(2.44).IM, 0);
  assert.ok(carga(2.43).IM > 0);
  assert.equal(carga(0.6).Eperp, 2.438 + 0.12 * base.luz);
  assert.equal(carga(0.601).Eperp, 0.508 + 1.15 * 0.601);
  assert.equal(carga(2).Eperp, 1.8 + (0.508 + 1.15 * 2));
});

test('equilibrio vertical y de momentos por integración de cada caso fijo y móvil', () => {
  const d = { ...base, celdas: 3, relleno: 2.5 };
  const c = cargasCajon(d);
  const { piezas, fijos, moviles } = casosMarco(d, c);
  assert.ok(moviles.length > 120);
  for (const caso of [...fijos, ...moviles]) {
    let fuerza = 0, momento = 0;
    piezas.forEach(({ vertical, columna }, i) => {
      if (vertical) return;
      for (const [a, b, qa, qb] of caso.efectos[i].tramos) {
        const l = b - a, V = l * (qa + qb) / 2;
        fuerza += V;
        momento += V * (columna * c.Lc + a) + l ** 2 * (qa + 2 * qb) / 6;
      }
    });
    if (caso === fijos[0]) {
      const peso = (d.celdas + 1) * d.gammaConcreto * d.espesorMuro * d.altura;
      fuerza -= peso;
      momento -= peso * c.Ltot / 2;
    }
    assert.ok(Math.abs(fuerza) < 1e-8 && Math.abs(momento) < 1e-8);
  }
});

test('mayor momento exige barra mayor y una losa insuficiente genera aviso', () => {
  const d = { ...TESA, celdas: 3, luz: 3 };
  const r = calcularCajonEstructura(d).resultado;
  assert.ok(r.elementos.losaSuperior.caras.exterior.barra.diam > 10);
  const delgada = calcularCajonEstructura({ ...d, espesorLosaSuperior: 0.1 }).resultado;
  assert.equal(delgada.elementos.losaSuperior.caras.exterior.cumple, false);
  assert.ok(delgada.avisos.some(a => /Losa superior.*exterior.*espesor/.test(a)));
  assert.equal(delgada.cumple, false);
});

test('errores por campo y validación de opciones, límites y recubrimientos', () => {
  assert.equal(calcularCajonEstructura({}).errores.length, 6);
  const malas = { celdas: 1.5, k: 1, gammaE: 0.8, compactado: 1, rellenoGranular: 'sí', phiSuelo: 51,
    fc: 53, fy: 279, heq: -1, qadm: 0, recubrimientos: { muros: 24 } };
  const r = calcularCajonEstructura({ ...base, ...malas });
  assert.equal(r.ok, false);
  assert.equal(r.errores.length, Object.keys(malas).length);
});

test('formulario TESA, presión opcional, opciones y recubrimientos por cara', () => {
  const inicial = formularioEstructura(inicialEstructura);
  assert.equal(inicial.resultado.presionSuelo.cumple, null);
  assert.equal(inicial.resultado.cumple, true);
  const r = formularioEstructura({ ...inicialEstructura, qadm: '1', compactado: 'false',
    gammaE: '0.75', rellenoGranular: 'false', muros: '55' });
  assert.equal(r.entrada.recubrimientos.muros, 55);
  assert.equal(r.resultado.cargas.LLDF, 1);
  assert.equal(r.resultado.cargas.Fe, 1.25);
  assert.equal(r.resultado.presionSuelo.cumple, false);
  assert.equal(r.resultado.cumple, false);
});
