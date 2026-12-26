const test = require('node:test');
const assert = require('node:assert/strict');
const { vaciarTramo, geometriaCamara, calcularCamarasPurga: calcular } = require('../src/calc/camarasPurga');
const { calcularAduccion } = require('../src/calc/aduccion');
const { casosPurga } = require('../tools/casos_agua');
const { memoriaCamarasPurgaHtml: memoria } = require('../src/draw/purga');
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
  cerca(g.ejePiso,.55);
  cerca(g.Hint,2.65);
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
  assert.match(omitida.avisos.join(),/sin ventosa/);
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
  assert.deepEqual(r.distanciasCorte, [e.L1]);
  const manual = calcular({ ...e, d: .1016, vMin: .6 });
  assert.equal(manual.d, .1016);
  assert.doesNotMatch(manual.avisos.join(), /por \./);
  assert.deepEqual(circulares(revisar('agua-camarasPurga-0', memoria(manual))), []);
});
