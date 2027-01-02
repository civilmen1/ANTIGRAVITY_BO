const { grupo, dimension } = require('../../../frava-agua/src/draw/planosAgua');
const { elegirEscala } = require('../../../frava-canal/src/draw/laminaA3');
const { proyectarArmado, extruir } = require('../../../frava-canal/src/draw/vista3d');
const { num, enCm } = require('../../../frava-canal/src/draw/numero');
const { ejeBarra } = require('../calc/seccion');
const { despiece, acerosCsv } = require('./acerosColumna');
const { planoColumnaHtml, planoColumnaDxf } = require('./planosColumna');

function obraNudo({ entrada, resultado }) {
  return { tipo: 'nudo', datos: entrada, resultado, altura: resultado.Hj / 1000,
    separacionEstribos: resultado.sNudo };
}

// Eje X paralelo a h, Z desde la cara superior común. Extremos de vista parciales en mm.
function geometria(caso) {
  const { datos: d, resultado: r } = caso;
  const { b, h, hv, bv, ht, bt, excentricidad: e, armado } = d;
  const { recubrimiento: rec, estribo, barrasX, barrasY } = armado;
  const { piezas, grapas } = despiece(caso);
  const x = h / 2, y = b / 2, vuelo = 0.75 * Math.max(h, r.Hj, b);
  const pie = -r.Hj - vuelo * 0.7, cima = d.columnaSuperior ? vuelo * 0.7 : 0;
  const izq = -x - vuelo, der = d.nVigas === 2 ? x + vuelo : x;
  const cajas = [[-x, x, -y, y, pie, cima], [izq, -x, e - bv/2, e + bv/2, -hv, 0]];
  if (d.nVigas === 2) cajas.push([x, der, e - bv/2, e + bv/2, -hv, 0]);
  if (d.nTrans) cajas.push([-bt/2, bt/2, y, y + vuelo, -ht, 0]);
  if (d.nTrans === 2) cajas.push([-bt/2, bt/2, -y - vuelo, -y, -ht, 0]);
  const barras = [], perfil = [], margen = ejeBarra(armado);
  for (let i = 0; i < barrasY; i++) {
    const u = (x - margen) * (2 * i / (barrasY - 1) - 1);
    const n = i === 0 || i === barrasY - 1 ? barrasX : 2;
    for (let j = 0; j < n; j++) {
      const v = (y - margen) * (2 * j / (n - 1) - 1);
      barras.push([[u, v, pie], [u, v, cima - (d.columnaSuperior ? 0 : rec)]]);
      if (!j) perfil.push(barras.at(-1));
    }
  }
  for (const s of [r.superior, r.inferior]) {
    const arriba = s === r.superior, z = arriba ? s.d - hv : -s.d;
    const fin = d.nVigas === 2 ? der : x - rec - estribo - s.diametro / 2;
    for (let i = 0; i < s.n; i++) {
      const v = e + s.anchoUtil * (i / (s.n - 1) - 0.5);
      const barra = [[izq, v, z], [fin, v, z]];
      if (d.nVigas === 1) barra.push([fin, v, z + (arriba ? -1 : 1) * hv / 3]);
      barras.push(barra);
      if (!i) perfil.push(barra);
    }
  }
  const a = x - rec - estribo/2, c = y - rec - estribo/2;
  for (let i = 0; i < piezas; i++) {
    const z = -r.Hj / 2 + (i - (piezas - 1) / 2) * r.sNudo;
    barras.push([[-a,-c,z],[a,-c,z],[a,c,z],[-a,c,z],[-a,-c,z]]);
    perfil.push(barras.at(-1).slice(0, 2));
    for (const g of grapas) for (const trazo of g.trazos) barras.push(trazo.map(([u,v]) => [v*1000,u*1000,z]));
  }
  return { cajas, barras, perfil, izq, der, pie, cima, x };
}

function conjunto(caso, opciones) {
  const v = grupo([198, -60], .01, 'VISTA ISOMÉTRICA', 80);
  v.ancho = 100;
  v.texto(0, 29, 'Sin escala');
  const { cajas, barras } = geometria(caso);
  const caras = cajas.flatMap(([a,b,c,d,e,f], i) => extruir([[c,e],[d,e],[d,f],[c,f]], a, b,
    { relleno: i ? '#89B9B0' : '#94A5B7' }));
  proyectarArmado(v, caras, barras, opciones);
  v.texto(0, -38, 'Vigas del plano ' + caso.datos.nVigas + ' · Transversales ' + caso.datos.nTrans + ' · Columna ' + caso.datos.b + ' × ' + caso.datos.h + ' mm');
  return v;
}

const paso = r => r.cumplePaso ? 'c/' + enCm(r.sNudo) + ' cm' : 'Sin paso admisible';
function alzado(caso) {
  const { datos: d, resultado: r } = caso;
  const { perfil, izq, der, pie, cima, x } = geometria(caso);
  const escala = elegirEscala(Math.max((der - izq) / 128, (cima - pie) / 112));
  const v = grupo([48, 0], escala / 1000, 'ALZADO DEL PÓRTICO', 182);
  v.ancho = 154;
  const X = u => (u - (izq + der) / 2) / escala, Z = z => (z - (cima + pie) / 2) / escala;
  v.texto(0, 79, 'Escala 1:' + escala + ' · ' + (d.nVigas === 2 ? 'Barras pasantes' : 'Ganchos de 90°'));
  const contorno = [[-x,pie],[x,pie]];
  if (der > x) contorno.push([x,-d.hv],[der,-d.hv],[der,0],[x,0]);
  if (d.columnaSuperior) contorno.push([x,cima],[-x,cima]);
  else if (der === x) contorno.push([x,0]);
  contorno.push([-x,0],[izq,0],[izq,-d.hv],[-x,-d.hv]);
  v.linea(contorno.map(([u,z]) => [X(u), Z(z)]), 'S-CONC');
  for (const barra of perfil) {
    v.linea(barra.map(([u,,z]) => [X(u), Z(z)]), 'S-CONC-RBAR');
    v.trazos.at(-1).contorno = barra[0][0] === izq ? '#005B91' : '#B52323';
  }
  dimension(v, [X(-x), Z(pie)-6], [X(x), Z(pie)-6], d.h + ' mm', false, -4);
  dimension(v, [Z(-r.Hj), X(der)+5], [Z(0), X(der)+5], 'Hj ' + r.Hj + ' mm', true, 4);
  v.texto(0, 68, 'Viga · ' + d.nSup + ' Ø' + d.dSup + ' arriba · ' + d.nInf + ' Ø' + d.dInf + ' abajo');
  v.texto(0, -75, 'Estribo Ø' + d.armado.estribo + ' ' + paso(r));
  v.texto(0, -82, 'Transversales: ' + d.nTrans + (d.nTrans ? ' de ' + d.bt + ' × ' + d.ht + ' mm' : ''));
  return v;
}

function plantaNudo(caso) {
  const { cajas } = geometria(caso);
  const ext = i => cajas.map(c => c[i]);
  const x0 = Math.min(...ext(0)), x1 = Math.max(...ext(1));
  const y0 = Math.min(...ext(2)), y1 = Math.max(...ext(3));
  const escala = elegirEscala(Math.max((x1-x0)/88, (y1-y0)/49));
  const v = grupo([-78, -55], escala/1000, 'PLANTA DEL NUDO', 72);
  v.ancho = 100;
  const X = x => (x - (x0+x1)/2)/escala, Y = y => (y - (y0+y1)/2)/escala - 5;
  v.texto(0, 25, 'Escala 1:' + escala + ' · Excentricidad ' + caso.datos.excentricidad + ' mm');
  for (const [a,b,c,d] of cajas) {
    v.linea([[X(a),Y(c)],[X(b),Y(c)],[X(b),Y(d)],[X(a),Y(d)]], 'S-CONC');
  }
  v.linea([[X(x0)-3,Y(caso.datos.excentricidad)],[X(x1)+3,Y(caso.datos.excentricidad)]], 'C-ANNO-DIMS', [2,1]);
  v.linea([[X(0),Y(y0)-3],[X(0),Y(y1)+3]], 'C-ANNO-DIMS', [2,1]);
  return v;
}

function laminaNudo(caso, corte) {
  const { datos: d, resultado: r } = caso;
  const par = (a,b) => num(a) + ' / ' + num(b);
  return { titulo: 'NUDO VIGA–COLUMNA', subtitulo: 'Armado del nudo y jerarquía de resistencias',
    grupos: [corte, alzado(caso), conjunto(caso), plantaNudo(caso)],
    filas: [['Disipación', r.z.des ? 'DES' : 'DMO'], ['Columna b × h', d.b + ' × ' + d.h + ' mm'],
      ['Vigas del plano', d.nVigas + ' de ' + d.bv + ' × ' + d.hv + ' mm'],
      ['Columna superior', d.columnaSuperior ? 'Sí' : 'No'], ['Excentricidad', d.excentricidad + ' mm'],
      ['ΣMnc / ΣMnb (kN·m)', par(r.SumaMnc,r.SumaMnb)], ['Relación' + (r.exigeFuerte ? '' : ' (ref.)'), num(r.relacion)],
      ['Vj / φVn' + (r.exigeCortante ? '' : ' (ref.)'), par(r.Vj,r.phiVn) + ' kN'],
      ['Estribos', paso(r)], ['Veredicto', r.cumple ? 'Cumple' : 'No cumple', true]],
    notas: ['Cotas en metros salvo indicación. Grosores de línea según serie ISO 128 (0.18 / 0.35 / 0.70 mm).',
      'NSR-10 Título C · Revisar cada plano del pórtico. Solo se cuantifica el refuerzo transversal del nudo.',
      'Tramos parciales. Los ganchos se muestran esquemáticamente. Consulte la memoria para el anclaje.'] };
}

const planoNudoHtml = (caso, meta) => planoColumnaHtml(obraNudo(caso), meta);
const planoNudoDxf = (caso, meta) => planoColumnaDxf(obraNudo(caso), meta);
const acerosNudoCsv = caso => caso.resultado.cumplePaso ? acerosCsv(obraNudo(caso)) : '';
module.exports = { plantaNudo, obraNudo, alzado, conjunto, laminaNudo, planoNudoHtml, planoNudoDxf, acerosNudoCsv };
