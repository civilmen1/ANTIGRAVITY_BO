const test = require('node:test');
const assert = require('node:assert/strict');
const { vaciarTramo, geometriaCamara, calcularCamarasPurga: calcular } = require('../src/calc/camarasPurga');
const { calcularAduccion } = require('../src/calc/aduccion');
const { memoriaAduccionHtml } = require('../src/draw/memoriaAduccion');
const { svgPerfilAduccion } = require('../src/draw/perfilAduccion');
const { dxfAduccion } = require('../src/draw/laminaAduccion');
const { aduccionEpanet } = require('../src/draw/exportaciones');
const { leerTablaPuntos } = require('../src/calc/tablaPuntos');
const { casosPurga, ESTE, NORTE } = require('../tools/casos_agua');
const { memoriaCamarasPurgaHtml: memoria, desarrolloPurga } = require('../src/draw/purga');
const { componerAgua, datosPlanoAgua, laminaAguaHtml, dxfAgua } = require('../src/draw/planosAgua');
const { vista3dAgua } = require('../src/draw/vista3dAgua');
const { revisar } = require('../../frava-canal/test/desarrollo');
const { circulares } = require('../../../web/desarrollo');

const cerca = (a,b,tol=.01) => assert.ok(Math.abs(a/b-1) < tol, a + ' frente a ' + b);
for (const [D,d,ramales,t,Q,v,inactivos] of [
  [.1524,.0762, [[[0,100],[300,118],[500,130]],[[0,100],[400,124]]],633.5955,.0438723,.8064,0],
  [.0762,.0762, [[[0,100],[250,112]],[[0,100],[350,109]]],279.5688,.0134333,1.1806,0],
  [.254,.1016, [[[0,50],[900,95]],[[0,50],[200,58]]],1080.8647,.101975,1.9069,1],
  [.1016,.1016, [[[0,20],[60,20],[300,35]],[[0,20],[200,30]]],213.1677,.032202,1.648,0],
]) test('Vaciado, balance y convergencia para D = ' + D, () => {
  const e = { D,d,ramales,C:140,Cd:.6,longitudDescarga:10,cotaSalida:ramales[0][0][1]-.5 };
  const r = vaciarTramo(e);
  cerca(r.tiempo,t);
  cerca(r.Qinicial,Q);
  cerca(r.vPrimerMinuto,v);
  assert.equal(r.sinDescarga,inactivos);
  cerca(r.tiempo,vaciarTramo({...e,pasos:4000}).tiempo,.005);
  assert.ok(r.tabla.length >= 6);
  cerca(r.inicial.h,r.inicial.hf + (4*r.Qinicial/(Math.PI*d*d*.6))**2/19.62,1e-7);
});

const lodos = casosPurga[0][2], aire = casosPurga[1][2];
test('Aumento comercial, diámetro manual y cortes proporcionales', () => {
  const e = {...lodos,L1:1500,L2:1500,dz2:30};
  const r = calcular(e);
  assert.equal(r.d,.1016);
  assert.match(r.avisos.join(),/D\/3.*tiempo/);
  const manual = calcular({...e,d:.0762});
  assert.equal(manual.d,.0762);
  assert.ok(manual.vaciado.tiempo>1800);
  assert.equal(manual.distanciasCorte, undefined);
  const largo = calcular({...e,L1:3000,L2:3000});
  assert.equal(largo.d,e.D);
  const [L1,L2] = largo.distanciasCorte;
  const dz1 = L1/100, dz2 = L2/100;
  cerca(calcular({...e,d:e.D,L1,L2,dz1,dz2}).vaciado.tiempo,1800,.001);
});
test('Diámetros a ambos lados del límite y crecimiento del recinto', () => {
  for (const [D,minimo,d] of [[.099,.05,.0508],[.1,.05,.0508],[.101,.075,.0762]]) {
    const r = calcular({...aire,D});
    assert.equal(r.minimo,minimo);
    assert.equal(r.d,d);
  }
  assert.equal(calcular({...lodos,D:.0762}).d,.0762);
  const g = geometriaCamara({tipo:'aire',De:.8,profundidadEje:1.2,alturaEquipo:2});
  cerca(g.B,1.4);
  cerca(g.ejePiso,.50);
  cerca(g.Hint,2.60);
  for (const [datos,V] of [[aire,1.704],[lodos,2.248]]) cerca(calcular(datos).hormigon,V,.0001);
});
test('Avisos a los dos lados de los límites', () => {
  for (const [base,k,a,b,patron] of [
    [lodos,'receptor',20,50,/receptor/], [aire,'presionNominal',30,35,/nominal/],
    [aire,'presionTrabajo',3.99,4,/columna/], [lodos,'dz1',250,30,/25°/],
    [aire,'alturaEquipo',1.2,.5,/eleva/], [lodos,'d',.05,.0762,/mínimo/],
    [lodos,'vMin',5,.6,/Velocidad mínima/],
  ]) {
    assert.match(calcular({...base,[k]:a}).avisos.join(),patron);
    assert.doesNotMatch(calcular({...base,[k]:b}).avisos.join(),patron);
  }
  assert.equal(calcular({...aire,nivelAgua:.75}).ventilacion,1.75);
});

const perfil = [[0,150],[300,110],[600,130],[1000,100],[1500,95]];
const linea = (destino, puntos=perfil) => calcularAduccion({perfil:puntos,destino,Q:6,D:.1524});
test('Punto alto omitido, ventosa, prioridad manual y perfil monótono', () => {
  const omitida = calcular({aduccion:linea('tanque')});
  assert.doesNotMatch(omitida.avisos.join(),/sin ventosa/);
  assert.equal(omitida.camaras[1].agregada, true);
  assert.equal(omitida.entrada.ramales[1].at(-1)[0],300);
  const aduccion = linea('red');
  const primera = calcular({aduccion,camara:8});
  assert.equal(primera.entrada.camara,0);
  assert.doesNotMatch(primera.avisos.join(),/sin ventosa/);
  const va = calcular({aduccion,camara:1,D:.1});
  assert.equal(va.entrada.D,.1);
  assert.ok(!va.deAduccion.includes('D'));
  cerca(va.Qentrada,primera.vaciado.Qinicial);
  cerca(va.Qsalida,primera.vaciado.volumen/3600);
  assert.match(memoria(va),/Aducción calculada[\s\S]*VP-01[\s\S]*VA-01/);
  const sin = calcular({aduccion:linea('tanque',[[0,150],[1000,100]])});
  assert.match(sin.avisos.join(),/no tiene puntos altos ni bajos/);
  assert.deepEqual(sin.errores,[]);
});
test('Datos inválidos', () => {
  for (const error of [{D:0},{L1:-1},{dz1:-3},{Cd:2},{material:'otro'},{eLosa:NaN},{d:-1},{ramales:[]},{tipo:'otro'}])
    assert.equal(calcular({...lodos,...error}).ok,false);
  assert.throws(()=>vaciarTramo({ramales:[]}),RangeError);
});
for (const [nombre,motor,e] of casosPurga) test(nombre + ' · desarrollo, vistas y rótulos', () => {
  const r = motor(e), html = memoria(r);
  const pasos = revisar(r.vaciado ? 'agua-camarasPurga-0' : 'aire',html);
  assert.deepEqual(circulares(pasos),[]);
  assert.ok(pasos.length >= (r.vaciado ? 14 : 9));
  assert.match(vista3dAgua(r),/<polygon/);
  for (const plano of [laminaAguaHtml(r),dxfAgua(r)]) {
    for (const texto of ['PLANTA','CORTE A-A','ISOMÉTRICA','ACCESORIOS','CANTIDADES']) assert.ok(plano.includes(texto),texto);
    assert.doesNotMatch(plano,/NaN|undefined/);
  }
  const cajas = [];
  for (const g of componerAgua(datosPlanoAgua(r)).grupos) for (const t of g.rotulos) {
    const [x,y] = t.p, w = .28*t.h*t.valor.length, h = t.h/2;
    const [dx,dy] = t.giro ? [h,w] : [w,h];
    assert.ok(x-dx>=-139 && x+dx<=261 && y-dy>=-154 && y+dy<=123,t.valor);
    for (const c of cajas) assert.ok(Math.abs(c.x-x)>=c.dx+dx || Math.abs(c.y-y)>=c.dy+dy,t.valor+' / '+c.valor);
    cajas.push({x,y,dx,dy,valor:t.valor});
  }
});

test('La rompe-presión corta el ramal y la ventosa admite el pico de las dos purgas', () => {
  const aduccion = linea('red', [[0,210],[600,125],[900,130],[1200,110]]);
  const vp = calcular({ aduccion });
  cerca(vp.entrada.ramales[0].at(-1)[0], 600 - aduccion.camaras[0].x, 1e-9);
  assert.doesNotMatch(vp.avisos.join(), /sin ventosa/);
  const dos = linea('red', [[0,150],[300,110],[600,130],[1000,100],[1500,115]]);
  const va = calcular({ aduccion: dos, camara: 1 });
  assert.deepEqual(va.camaras.map(a => a.etiqueta), ['VP-01', 'VA-01', 'VP-02']);
  const purgas = [0, 2].map(camara => calcular({ aduccion: dos, camara }).vaciado);
  cerca(va.Qentrada, Math.max(...purgas.map(v => v.Qinicial)), 1e-8);
  cerca(va.Qsalida, (purgas[0].volumen + purgas[1].volumen) / 3600, 1e-8);
  assert.deepEqual(circulares(revisar('aire', memoria(va))), []);
});

test('Un solo ramal, velocidad insuficiente y diámetro manual superior', () => {
  const e = { ...lodos, L2: undefined, dz2: undefined, vMin: 9 };
  const r = calcular(e);
  assert.equal(r.d, e.D);
  assert.equal(r.vaciado.inicial.q.length, 1);
  assert.match(r.avisos.join(), /D\/3.*velocidad/);
  assert.ok(r.vaciado.tiempo <= 1800);
  assert.match(r.avisos.join(), /No cumple · Velocidad mínima/);
  assert.equal(r.distanciasCorte, undefined);
  assert.doesNotMatch(r.avisos.join(), /Válvulas de corte/);
  const manual = calcular({ ...e, d: .1016, vMin: .6 });
  assert.equal(manual.d, .1016);
  assert.doesNotMatch(manual.avisos.join(), /por \./);
  assert.deepEqual(circulares(revisar('agua-camarasPurga-0', memoria(manual))), []);
});

test('Holgura mínima según el tipo, sin excepción para DE 160', () => {
  for (const De of [.1016,.16,.40]) for (const [tipo,holgura] of [['aire',.10],['lodos',.15]]) {
    const g = geometriaCamara({ tipo, De, profundidadEje: 1, ejePiso: .01 });
    assert.equal(g.ejePiso, De/2 + holgura);
    assert.equal(g.holgura, holgura);
  }
});

for (const [nombre,motor,datos] of casosPurga) {
  test(nombre+' · procedencia de dimensiones en la memoria', () => {
    const r = motor({...datos, De:undefined}), html = memoria(r);
    assert.ok(html.includes(r.etiqueta+' · Purga de '+r.tipo));
    assert.match(html,/Por confirmar con el catálogo/);
    assert.match(html,/Igual al diámetro interior/);
    if (r.tipo === 'aire') assert.match(html,/Confirma con el catálogo que la válvula de cierre y la ventosa caben/);
    const completo = memoria(motor({...datos,alturaEquipo:.5}));
    assert.doesNotMatch(completo,/Igual al diámetro interior|Por confirmar con el catálogo/);
  });
  for (const D of [.0762,.1524,.254]) test(nombre+' · A3 y DXF para D = '+D, () => {
    const r = motor({...datos,D,De:undefined}), e = r.entrada;
    const plano = componerAgua(datosPlanoAgua(r));
    const [planta,,corte,tabla] = plano.grupos;
    assert.ok([20,25].includes(plano.escala));
    const dxf = dxfAgua(r), svg = laminaAguaHtml(r);
    for (const salida of [svg,dxf]) {
      assert.equal(salida.split('CUADRO DE CANTIDADES').length,2);
      assert.doesNotMatch(salida,/CUADRO DE DATOS HIDRÁULICOS/);
      assert.equal(salida.split('Esc. 1:'+plano.escala).length,3);
    }
    const textos = dxf.split('  0\nTEXT\n').slice(1).map(s => s.split('\n  1\n')[1]?.split('\n')[0]);
    for (const capa of ['C-CANL-HTCH','C-CANL-JNTA']) {
      assert.ok(dxf.split('  0\nHATCH\n').slice(1).some(s => s.split('\n  8\n')[1]?.split('\n')[0] === capa));
      assert.ok(corte.trazos.some(t => t.capa === capa && !t.relleno));
    }
    const cajas = [];
    for (const v of plano.grupos) {
      for (const {p:[x,y],valor,h,giro} of v.rotulos) {
        const w = .30*h*valor.length, [dx,dy] = giro ? [h/2,w] : [w,h/2];
        assert.ok(x-dx>=-139 && x+dx<=261 && y-dy>=-103 && y+dy<=101,valor);
        assert.ok(Math.abs(x-v.centro[0])+dx<=v.ancho/2 && Math.abs(y-v.centro[1])+dy<=v.alto/2,valor);
        for (const c of cajas) assert.ok(Math.abs(c.x-x)>=c.dx+dx || Math.abs(c.y-y)>=c.dy+dy,valor+' / '+c.valor);
        cajas.push({x,y,dx,dy,valor});
        assert.ok(textos.includes(valor),valor);
      }
    }
    const contiene = (v,t) => assert.ok(v.rotulos.some(a => a.valor === t),t);
    contiene(tabla,'N.º');
    contiene(tabla,(1000*Math.max(.075,r.d)).toFixed(1)+' mm');
    const numeros = tabla.rotulos.filter(t => /^\d+$/.test(t.valor));
    assert.ok(numeros.length >= (r.vaciado ? 8 : 6));
    for (const {valor} of numeros) {
      assert.ok(textos.filter(t => t === valor).length >= 3);
      for (const v of [planta,corte]) {
        const [x,y] = v.rotulos.find(t => t.valor === valor).p;
        assert.ok(v.trazos.some(t => t.puntos.length >= 24 &&
          t.puntos.every(([a,b]) => Math.abs(Math.hypot(a-x,b-y-.9)-3)<1e-6)));
      }
    }
    for (const [nombre,n] of [['Interior ',r.B],['Exterior ',r.exterior],['',e.eMuro],['Boca ',.60]])
      contiene(planta,nombre+n.toFixed(2)+' m');
    for (const [nombre,n] of [['Interior',r.Hint],['Terreno',r.terreno],['Eje',r.piso+r.ejePiso],
      ['Piso',r.piso],['Losa',e.eLosa],['Tapa',e.eTapa],['H. pobre',e.ePobre],['Eje sobre piso',r.ejePiso],
      ['Recubrimiento',e.recubrimiento],['Ventilación',r.ventilacion],
      ...(r.vaciado ? [['Boca de salida',e.cotaSalida],['Descarga',e.longitudDescarga]] : [])])
      contiene(corte,nombre+' '+(n && Math.abs(n) < .1 ? n.toPrecision(2) : n.toFixed(2))+' m');
  });
}

for (const destino of ['tanque', 'red']) test('Cámaras y vaciado hacia ' + destino, () => {
  const perfil = [[0,200],[300,170],[600,140],[900,160],[1500,120],[2100,150],[2600,110],[3000,125],[3600,95]];
  const aduccion = calcularAduccion({ perfil, destino, Q: 6, presionTrabajo: 150 });
  const tabla = leerTablaPuntos(perfil.map(([x, z], i) =>
    [String(i + 1), NORTE, ESTE + x, z, '', i ? String(i) : '']));
  const salidas = () => [memoriaAduccionHtml(aduccion), svgPerfilAduccion(aduccion),
    dxfAduccion(aduccion), aduccionEpanet(aduccion, tabla)];
  const antes = salidas();
  const original = structuredClone(aduccion);
  const r = calcular({ aduccion, camara: 1 });
  assert.deepEqual(aduccion, original);
  assert.deepEqual(salidas(), antes);
  assert.deepEqual(r.camaras.map(c => c.x), [600,900,1500,2100,2600,3000]);
  assert.deepEqual(r.camaras.map(c => c.etiqueta), ['VP-01','VA-01','VP-02','VA-02','VP-03','VA-03']);
  assert.deepEqual(r.camaras.filter(c => c.tipo === 'lodos').map(c => (c.tiempo / 60).toFixed(2)),
    ['4.95','7.01','6.07']);
  for (const c of r.camaras) {
    const adicional = destino === 'tanque' && c.tipo === 'aire';
    assert.equal(!!c.agregada, adicional);
    assert.equal(c.avisos.some(a => a.includes('La aducción puede omitir esta ventosa')), adicional);
    assert.doesNotMatch(c.avisos.join(), /Falta entrada de aire/);
  }
  const html = memoria(r);
  assert.match(html, /Origen/);
  assert.equal(html.split('Entrada de aire al vaciar').length - 1, destino === 'tanque' ? 3 : 0);
});

test('Una sola entrada de aire al inicio de la meseta y ninguna sin purgas', () => {
  const aduccion = linea('tanque', [[0,150],[300,110],[600,130],[700,130],[1000,100],[1500,115]]);
  const va = calcular({ aduccion, camara: 1 });
  assert.deepEqual(va.camaras.map(c => c.x), [300,600,1000]);
  assert.equal(va.agregada, true);
  assert.equal(va.vecinas.length, 2);
  const sin = calcularAduccion({ perfil: [[0,150],[300,160],[900,100]], destino: 'tanque',
    inicial: 180, presionTrabajo: 150, Q: 6, D: .1524 });
  assert.equal(sin.ok, true);
  assert.deepEqual(calcular({ aduccion: sin }).camaras.filter(c => c.agregada), []);
});

test('Las ventosas de ambos orígenes se numeran por progresiva', () => {
  const perfil = [[0,200],[600,140],[900,160],[1500,120],[2100,195],[2600,110],[3000,125],[3600,95]];
  const aduccion = calcularAduccion({ perfil, destino: 'tanque', Q: 6, D: .1524, presionTrabajo: 150 });
  const va = calcular({ aduccion }).camaras.filter(c => c.tipo === 'aire');
  assert.deepEqual(va.map(c => [c.etiqueta, c.x, !!c.agregada]),
    [['VA-01',900,true], ['VA-02',2100,false], ['VA-03',3000,true]]);
});

test('La vista acorta la ventilación sin perder la medida ni añadir llamadas', () => {
  const { vistaOrtogonalAgua } = require('../src/draw/planosAgua');
  const { formatoBO } = require('../src/draw/perfilAduccion');
  for (const datos of [aire,lodos]) {
    const r = calcular({ ...datos, nivelAgua: 4 });
    const planta = vistaOrtogonalAgua(r,'planta'), corte = vistaOrtogonalAgua(r,'corte');
    assert.doesNotMatch(planta+corte, /Esc\. 1:|>\d+<\/text>/);
    assert.ok(planta.includes('Muro '+formatoBO(r.entrada.eMuro)+' m'));
    assert.ok(corte.includes('Ventilación '+formatoBO(r.ventilacion)+' m'));
    assert.equal(corte.includes('Descarga '), datos === lodos);
  }
});

test('Vaciado conserva la malla al aumentar D y el tiempo de diseño', () => {
  const { mapasAgua, casoAgua } = require('../src/draw/mapasAgua');
  const r = calcular(lodos);
  const [mapa] = mapasAgua('camarasPurga', casoAgua(r));
  assert.ok(mapa.valores.flat().every(Number.isFinite));
  assert.equal(mapa.valores[mapa.ys.indexOf(mapa.punto.y)][mapa.xs.indexOf(mapa.punto.x)], r.vaciado.tiempo/60);
});

test('El desagüe conserva 100 mm y admite reducción por encima del límite', () => {
  const datos = { ...lodos, L1: 200, L2: 200, dz1: 20, dz2: 20 };
  const r = calcular({ ...datos, D: .1 });
  assert.equal(r.d, .1);
  assert.match(memoria(r), /100 mm es criterio del proyectista/);
  assert.equal(calcular({ ...datos, D: .1016 }).d, .0762);
  assert.match(calcular({ ...datos, D: .1, d: .0762 }).avisos.join(), /Diámetro mínimo/);
});

test('El recubrimiento reducido requiere justificación sin impedir el cálculo', () => {
  for (const datos of [aire, lodos]) {
    const r = calcular({ ...datos, recubrimiento: .2 });
    assert.ok(r.ok);
    assert.match(r.avisos.join(), /Justificar.*proteger.*6\.5\.1, p\. 49/);
    assert.doesNotMatch(calcular({ ...datos, recubrimiento: .6 }).avisos.join(), /6\.5\.1/);
  }
});

test('Empuje de cada corte según su desnivel y paso lateral por encima de 20 kN', () => {
  const ramales = [[[0,100],[100,102],[9000,130]], [[0,100],[9000,145]]];
  for (const presionEstatica of [90, 25]) {
    const r = calcular({ tipo: 'lodos', D: .3, ramales, presionEstatica });
    const [a,b] = r.distanciasCorte;
    assert.ok(a > 100);
    const dz = [2 + 28 * (a - 100) / 8900, 45 * b / 9000];
    dz.forEach((z,i) => cerca(r.empujeCorte[i], 9.81 * (presionEstatica - z) * Math.PI * .3 ** 2 / 4, 1e-9));
    assert.equal(r.avisos.some(a => a.includes('5.2.2 (14) b)')), presionEstatica === 90);
    assert.match(r.notas.join(), /ascendentes.*descendente.*5\.2\.2 \(14\) a\)/);
    const html = desarrolloPurga(r);
    assert.match(html, /F = 9\.81·\(presionEstatica − dz\)·π·D²\/4/);
    assert.ok(html.includes('class="sustitucion">9.81·(' + presionEstatica + ' − '));
    assert.match(html, /Empuje de corte del ramal 2[\s\S]*kN/);
  }
});
