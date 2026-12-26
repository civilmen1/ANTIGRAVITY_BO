const test = require('node:test');
const assert = require('node:assert/strict');
const { revisar } = require('./desarrollo');
const { calcularCanal } = require('../src/calc/canal');
const { calcularResalto } = require('../src/calc/resalto');
const { metodoDirecto, metodoTramosFijos } = require('../src/calc/remanso');
const { calcularTransicion } = require('../src/calc/transiciones');
const { calcularInfiltracion, METODOS_INFILTRACION } = require('../src/calc/infiltracion');
const { calcularAlcantarilla } = require('../src/calc/alcantarilla');
const { calcularSifon } = require('../src/calc/sifon');
const { memoriaHtml } = require('../src/draw/memoria');
const { memoriaResaltoHtml } = require('../src/draw/memoriaResalto');
const { memoriaRemansoHtml } = require('../src/draw/perfilRemanso');
const { memoriaTransicionHtml } = require('../src/draw/memoriaTransicion');
const { memoriaInfiltracionHtml } = require('../src/draw/memoriaInfiltracion');
const { memoriaAlcantarillaHtml } = require('../src/draw/memoriaAlcantarilla');
const { memoriaSifonHtml } = require('../src/draw/memoriaSifon');

const base = {
  Q: 1,
  n: 0.025,
  S: 0.0005,
  b: 1,
  z: 1
};
for (const [seccion, dims, Q, y1] of [
         ['rectangular', { b: 2 }, 5, 0.4],
         ['trapezoidal', { b: 2, z: 0.625 }, 5, 0.4],
         ['triangular', { z: 1 }, 2, 0.5],
         ['circular', { D: 2 }, 1, 0.3],
         ['parabolica', { p: 1 }, 2, 0.4],
]) {
  test('Canal · ' + seccion, () => {
    for (const modo of ['fijo', 'eficiente']) {
      const r =
          calcularCanal({ ...base, seccion, modo, diametro: 2, p: 1, criterioBL: modo === 'fijo' ? 'practico' : 'usbr' });
      assert.ok(r.ok, r.errores?.join());
      revisar('canal-canal-0', memoriaHtml(r));
    }
  });
  test('Resalto en ambos sentidos · ' + seccion, () => {
    const e = { seccion, dims, Q };
    const r = calcularResalto({ ...e, y1 });
    for (const caso of [r, calcularResalto({ ...e, y2: r.y2 })]) {
      assert.ok(caso.ok, caso.errores.join());
      revisar('canal-resalto-0', memoriaResaltoHtml(caso));
    }
  });
}

test('Solera de mínima infiltración, geomembrana y parábola por espejo', () => {
  for (const datos
           of [{ revestimiento: 'tierra' }, { revestimiento: 'geomembrana', Q: 0.25 },
               { seccion: 'parabolica', modo: 'fijo', T: 3, H: 1 }]) {
    revisar('canal-canal-0', memoriaHtml(calcularCanal({ ...base, ...datos })));
  }
});

test('Remanso · pasos directos y fijos en ambos sentidos, sin normal en pendiente horizontal o adversa', () => {
  const e = { seccion: 'rectangular', dims: { b: 3 }, Q: 1, n: 0.025, S0: 0.0005, y1: 1, tramos: 12 };
  for (const r
           of [metodoDirecto({ ...e, y2: 1.1 }), metodoDirecto({ ...e, y2: 0.9 }),
               ...[1, -1].flatMap(dx => [0.0005, 0, -0.001].map(S0 => metodoTramosFijos({ ...e, dx, S0 })))]) {
    revisar('canal-remanso-0', memoriaRemansoHtml(r), { sinControles: true });
  }
});

test('Transición · expansión y contracción, con yc normal y dado', () => {
  const e = { ...base, Q: 5, bf: 3, nf: 0.015, bc: 5, Zc: 1.5, dh: 0.1 };
  for (const r
           of [calcularTransicion(e),
               calcularTransicion({ ...e, tipo: 'contraccion', dh: -0.1, yc: 1.02, canalTierra: true })]) {
    assert.ok(r.ok, r.errores.join());
    const pasos = revisar('canal-transiciones-0', memoriaTransicionHtml(r));
    assert.equal(pasos.filter(p => p[1].startsWith('Fr =')).length, r.secciones.length);
  }
});

test('Infiltración · cada método, criterio y revestimiento', () => {
  for (const metodo of Object.keys(METODOS_INFILTRACION))
    for (const criterioR of ['promedio', 'constante', 'final']) {
      const r = calcularInfiltracion({
        Q0: 2,
        b: 1,
        Z: 1.5,
        n: 0.025,
        S: 0.0008,
        L: 1,
        metodo,
        criterioR,
        ...(criterioR === 'final' ? { espesor: 0.1, kRevestimiento: 0.000002 } : {})
      });
      assert.ok(r.ok, r.errores.join());
      revisar('canal-infiltracion-0', memoriaInfiltracionHtml(r));
    }
});

test('Alcantarilla · altura dada y USBR', () => {
  for (const extra of [{ H: 1 }, { cobertura: 1, transicion: 'concreto' }]) {
    const r = calcularAlcantarilla({ ...base, Q: 0.5, b: 0.8, zCanal: 1, cotaA: 105.5, anchoCamino: 6, ...extra });
    assert.ok(r.ok, r.errores.join());
    revisar('canal-alcantarilla-0', memoriaAlcantarillaHtml(r));
  }
});

test('Sifón · serie comercial, diámetro dado, recubrimientos y rejilla', () => {
  for (const extra
           of [{}, { D: 0.8128, An: 2, Ag: 3, cotaTerreno: 81, cotaCauce: 80 }, { fondoBarril: 75, cotaTerreno: 81 }]) {
    const r = calcularSifon({ ...base, Z: 1, Z6: 81.3, Z5: 80.8, Z2: 80.1, Z1: 80.6, L: 80, ...extra });
    assert.ok(r.ok, r.errores.join());
    revisar('canal-sifon-0', memoriaSifonHtml(r));
  }
});

test('Casos de referencia de Canal y extremos de la tabla USBR', () => {
  const { todos } = require('./casosDxf');
  const { circulares } = require('../../../web/desarrollo');
  for (const datos of [...Object.values(todos), { ...base, Q: 100, b: 20, modo: 'fijo' }]) {
    const html = memoriaHtml(calcularCanal(datos));
    assert.deepEqual(circulares(revisar('canal-canal-0', html)), []);
    assert.match(html, /3\. Desarrollo numérico[\s\S]*4\. Resultados/);
  }
});

test('Remanso en las otras geometrías y con pasos de signo opuesto', () => {
  for (const [seccion, dims] of [['trapezoidal', { b: 2, z: 1 }], ['circular', { D: 3 }], ['triangular', { z: 1 }]]) {
    for (const dx of [-1, 1]) {
      const r = metodoTramosFijos({ seccion, dims, Q: 1, n: 0.015, S0: 0.001, y1: 1.5, dx, tramos: 3 });
      revisar('canal-remanso-0', memoriaRemansoHtml(r), { sinControles: true });
    }
  }
});

const {calcularToma} = require('../src/calc/tomas');
const {calcularTomaCanal, REFERENCIA_TOMA_CANAL} = require('../src/calc/tomaCanal');
const {calcularPuenteCanal} = require('../src/calc/puenteCanal');
const {calcularDesarenador} = require('../src/calc/desarenador');
const {calcularRapida, calcularCaidaVertical, calcularEscalonada} = require('../src/calc/rapidas');
const {calcularAforo, disenarParshall, resolverCarga, resolverLongitud, resolverAbertura} = require('../src/calc/aforos');
const {memoriaTomaHtml} = require('../src/draw/memoriaToma');
const {memoriaTomaCanalHtml} = require('../src/draw/memoriaTomaCanal');
const {memoriaDesarenadorHtml} = require('../src/draw/memoriaDesarenador');
const {memoriaPuenteCanalHtml} = require('../src/draw/memoriaPuenteCanal');
const {memoriaRapidaHtml} = require('../src/draw/memoriaRapida');
const {memoriaAforoHtml} = require('../src/draw/memoriaAforo');

function comprobarObra(id, memoria, r, minimo) {
  assert.ok(r.ok, r.errores.join());
  const html = memoria(r);
  const pasos = revisar('canal-' + id + '-0', html, {sinControles: true});
  assert.deepEqual(require('../../../web/desarrollo').circulares(pasos), []);
  assert.ok(pasos.length >= minimo, id + ' · ' + pasos.length);
  assert.doesNotMatch(html, /NaN|undefined|Infinity/);
  return html;
}

test('Toma lateral · ambas sumergencias y pérdidas generales', () => {
  for (const extra of [{}, {criterioSme: 'ec10_9', Ke: 0.23}]) {
    comprobarObra('tomaCanal', memoriaTomaCanalHtml, calcularTomaCanal({...REFERENCIA_TOMA_CANAL, ...extra}), 24);
  }
});

test('Puente · ancho dado, automático y bordo dado', () => {
  for (const extra of [{}, {b: 0.85, BL: 0.6}]) {
    const r = calcularPuenteCanal({Q: 0.8, Z: 1.5, S: 0.0005, L_conducto: 25, b_canal: 1, n: 0.025, ...extra});
    const html = comprobarObra('puenteCanal', memoriaPuenteCanalHtml, r, 22);
    for (const i of [1, 2, 3]) assert.ok(html.includes('Comprobación de y' + i));
  }
});

test('Desarenador · longitudes, Owens opcional, velocidad dada y caída tabulada', () => {
  const datos = {Q: 1, d: 0.5, h: 1.5, C: 2, rhoS: 2.43, llegada: {b: 1.1, z: 0.5, n: 0.025, S: 0.002}};
  for (const extra
           of [{}, {metodo: 'simple'}, {metodo: 'K', v: 0.3}, {metodo: 'levin', d: 1},
               {metodo: 'eghiazaroff', grano: 'redondeada'}]) {
    comprobarObra('desarenador', memoriaDesarenadorHtml, calcularDesarenador({...datos, ...extra}), 26);
  }
  comprobarObra('desarenador', memoriaDesarenadorHtml, calcularDesarenador(datos, {caida: 'arkhangelski'}), 26);
});

const toma = {
  tipo: 'lateral',
  Q: 2.8,
  H: 1,
  Z: 0.105,
  M: 2.037,
  K: 0.85,
  Vr: 0.218,
  Vc: 1
};
const azud = {
  L: 40,
  P: 3,
  Qcrecida: 400,
  dn: 2.5
};
for (const datos
         of [{...toma, azud, anchoCanal: 1.3}, {...toma, Z: 0.7},
             {tipo: 'tirolesa', a: 0.02, t: 0.0254, b: 5, L: 0.30, Qmax: 0.15, Brio: 5, Qdis: 0.20}]) {
  test('Toma · ' + datos.tipo + ' ' + (datos.Z ?? ''), () => {
    comprobarObra(datos.azud ? 'tomas' : 'toma', memoriaTomaHtml, calcularToma(datos), datos.azud ? 16 : 6);
  });
}
const acuifero = {
  H: 8,
  h: 6,
  i: 0.106,
  s: 2,
  S: 0.3,
  tEquilibrio: 86400
};
const superior = {
  H: 15,
  s: 2,
  r: 0.10,
  i: 0.112
};
const lecho = {
  H: 25,
  r: 0.10,
  z: 2,
  a: 0.2
};
for (const [caso, datos] of [
         ['maximo', acuifero],
         ['dosCaras', acuifero],
         ['unaCara', acuifero],
         ['ribera', {...acuifero, D: 25, S: undefined}],
         ['superior', superior],
         ['hooghoudt', {...superior, Dd: 10, Lgaleria: 50}],
         ['superiorRibera', {...superior, D: 20}],
         ['lecho', lecho],
         ['lecho', {...lecho, b: 4}],
         ['moodyRibbens', {...lecho, S: 0.3}],
         ['dosCaras', {H: 4, h: 1, R: 50, NEestiaje: 1, Qdis: 0.012}],
]) {
  test('Galería · ' + caso + ' ' + (datos.b ?? datos.R ?? ''), () => {
    const r = calcularToma({tipo: 'galeria', caso, K: 0.0005, Lgaleria: 100, ...datos});
    comprobarObra('galeria', memoriaTomaHtml, r, 8);
  });
}

const carabuco = {
  Q: 4.46,
  b: 2.5,
  n: 0.015,
  S0: 0.27,
  y0: 0.69,
  dx: 0.7164,
  longitud: 22 * 0.7164
};
const villon = {
  Q: 0.35,
  canal: {b: 0.75, z: 1, n: 0.025, S: 0.0005},
  n: 0.015,
  S0: 2 / 106,
  longitud: 106,
  dx: 106 / 22,
  cotaInicio: 15.40,
  cotaFinRapida: 13.40,
  cotaCanalAbajo: 12.90
};
for (const tipoPoza of ['USBR II', 'USBR III', 'SAF', 'USBR IV']) {
  test('Rápida · ' + tipoPoza, () => {
    const r = calcularRapida(tipoPoza === 'USBR IV' ? villon : {...carabuco, tipoPoza, dn: 1});
    assert.equal(r.poza.tipo, tipoPoza);
    comprobarObra('rapidas', memoriaRapidaHtml, r, 24);
  });
}
test('Rápida trapezoidal, escalonada y caídas con y sin obstáculos', () => {
  comprobarObra('rapidas', memoriaRapidaHtml, calcularRapida({...villon, b: 0.5, z: 1}), 24);
  comprobarObra(
      'escalonada', memoriaRapidaHtml, calcularEscalonada({Q: 0.20583255, b: 0.6, h: 0.5, l: 0.6667, alturaTotal: 1}), 12);
  for (const extra of [{}, {criterioResalto: 'rocha', obstaculos: true, canal: villon.canal}]) {
    comprobarObra('caida', memoriaRapidaHtml, calcularCaidaVertical({Q: 1, b: 1, dz: 2, ...extra}), 10);
  }
});

const vertedero = {
  tipo: 'lateral',
  B: 2,
  P: 0.5,
  Q1: 2,
  y1: 1,
  L: 1
};
const lateralVillon = {
  tipo: 'lateralVillon',
  b: 2,
  z: 1,
  n: 0.015,
  S: 0.001,
  a: 0.85,
  L: 6,
  y1: 1.05
};
const compuerta = {
  tipo: 'compuerta',
  a: 0.3,
  y1: 1.2,
  b: 1
};
for (const datos
         of [{tipo: 'orificio', diametro: 0.4, h: 0.5},
             {tipo: 'orificio', forma: 'rectangular', ancho: 1, alto: 0.2, h: 0.5},
             compuerta,
             {tipo: 'francis', L: 1, h: 0.2, N: 2},
             {tipo: 'thomson', h: 0.2},
             ...[0.25, 0.5, 0.75, 1, 2].map(w => ({tipo: 'parshall', W: w * 0.3048, Ha: 0.3, Hb: 0.25})),
             {tipo: 'creager', L: 20, P: 4, h: 1, N: 2},
             {tipo: 'creager', L: 20, h: 1},
             {tipo: 'crestaAncha', b: 2, Lc: 2, P: 1, h: 0.3, h2: 0.1},
             {tipo: 'crestaAncha', b: 2, Lc: 2, h: 0.3, Cd: 0.95},
             vertedero,
             {...vertedero, Cm: 0.5},
             lateralVillon,
             {...lateralVillon, coeficienteM: 'bazin'},
             {...lateralVillon, coeficienteM: 0.4},
             {tipo: 'lateralVillon', regimen: 'supercritico', b: 2, z: 0, n: 0.014, S: 0.02, Q0: 3, a: 0.216075, L: 6},
]) {
  test('Aforo · ' + JSON.stringify(datos), () => {
    const html = comprobarObra('caudales', memoriaAforoHtml, calcularAforo(datos), 2);
    if (datos.tipo === 'parshall') assert.match(html, /corrección USBR/);
  });
}
test('Aforos inversos y diseño de Parshall', () => {
  for (const r
           of [resolverCarga({tipo: 'francis', Q: 0.5, L: 1}), resolverAbertura({...compuerta, Q: 0.5}),
               resolverLongitud({...vertedero, Q: 0.2}),
               disenarParshall({Q: 0.7892874328707523, b: 0.92, z: 1.5, S: 0.0005, n: 0.013, H: 1.2})]) {
    comprobarObra('caudales', memoriaAforoHtml, r, 2);
  }
});

test('Remates de la revisión 161 · unidades y precisión de las tablas', () => {
  const r = calcularInfiltracion({Q0: 2, b: 1, Z: 1.5, n: 0.025, S: 0.0008, L: 9});
  const html = memoriaInfiltracionHtml(r);
  assert.match(html, /Kostiakov<\/td><td class="n">0\.000545</);
  assert.match(html, /r aplicado<\/th><td>0\.00523</);
  assert.ok(html.includes('Eficiencia</th><td>' + (100 * r.eficiencia).toFixed(2) + '</td>'));
  const remanso =
      metodoTramosFijos({seccion: 'rectangular', dims: {b: 3}, Q: 1, n: 0.025, S0: 0.0005, y1: 1, tramos: 2, dx: 1});
  const tabla = memoriaRemansoHtml(remanso).split('<table class="tramos">')[1];
  assert.match(tabla, /Sf<br>\(‰\)/);
  assert.doesNotMatch(tabla, /Sf<br>\(m\/m\)/);
  const alc = calcularAlcantarilla({...base, Q: 0.5, b: 0.8, zCanal: 1, cotaA: 105.5, anchoCamino: 6, H: 1});
  for (const [lado, t] of Object.entries(alc.taludTransicion)) {
    assert.ok(memoriaAlcantarillaHtml(alc).includes('Talud de ' + lado + '</th><td>' + t.toFixed(2) + '</td>'));
  }
});

test('Rápida · sin poza y tres intervalos del tirante SAF', () => {
  for (const [S0, longitud] of [[0.01, 1], [0.06, 10], [0.27, 10], [0.9, 10]]) {
    const r = calcularRapida({Q: 1, b: 2, n: 0.012, S0, longitud, tipoPoza: 'SAF'});
    assert.equal(r.poza?.tipo, longitud === 1 ? undefined : 'SAF');
    comprobarObra('rapidas', memoriaRapidaHtml, r, 24);
  }
});

test('Parshall libre sin Hb y Villón sin vertido', () => {
  const libre = calcularAforo({tipo: 'parshall', W: 0.3048, Ha: 0.3});
  assert.doesNotMatch(comprobarObra('caudales', memoriaAforoHtml, libre, 2), /Flujo sumergido/);
  const seco = calcularAforo({...lateralVillon, a: 1.1});
  assert.equal(seco.Qv, 0);
  comprobarObra('caudales', memoriaAforoHtml, seco, 2);
});
