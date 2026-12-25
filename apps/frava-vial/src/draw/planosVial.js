const { componerLamina, elegirEscala, laminaA3Html } = require('../../../frava-canal/src/draw/laminaA3');
const { datosRevision } = require('../../../frava-canal/src/draw/controlDocumento');
const { dxfLaminaComun } = require('../../../frava-canal/src/draw/dxfLamina');
const { proyectarArmado, extruir, cara: superficie } = require('../../../frava-canal/src/draw/vista3d');
const { grupo, dimension, render } = require('../../../frava-agua/src/draw/planosAgua');
const { calcularCajonEstructura, defecto, recubrimientos, nombres } = require('../calc/cajonEstructura');
const { calcularCajonHidraulica } = require('../calc/cajonHidraulica');
const { calcularCuneta } = require('../calc/cuneta');
const { version } = require('../../app.json').expo;

const CONC = 'S-CONC', BARRA = 'S-CONC-RBAR', ISO = 'C-ANNO-ISOM', TERRENO = 'C-TOPO-EXST';
const AGUA = 'C-CANL-AGUA', SOLERA = 'C-STRM-INVT', CUNETA = 'C-ROAD-DTCH', RELLENO = 'C-CANL-HTCH';
const gris = '#CED4D9';
const fijo = x => x.toFixed(2);
const metros = x => fijo(x) + ' m';
const estado = ok => ok ? 'Cumple' : 'No cumple';
const rect = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
const cerrar = puntos => [...puntos, puntos[0]];

function resultadoValido(calculo) {
  if (!calculo.ok) throw new Error(calculo.errores.join(' '));
  return calculo.resultado;
}

function modeloCajon(hid, est) {
  const h = hid.entrada, estructura = est.entrada;
  const d = { ...defecto, ...estructura, recubrimientos: { ...recubrimientos, ...estructura.recubrimientos } };
  if (d.luz !== h.B || d.altura !== h.D || d.celdas !== (h.nCeldas ?? 1)) {
    throw new Error('La luz, altura y cantidad de celdas deben coincidir con la hidráulica.');
  }
  return { tipo: 'cajon', hidraulica: h, estructura: d, agua: hid.resultado, resistencia: est.resultado };
}

function calcularPlanos({ tipo, datos, hidraulica, estructura }) {
  if (tipo === 'cuneta') return { tipo, datos, agua: resultadoValido(calcularCuneta(datos)) };
  if (tipo !== 'cajon') throw new Error('Indica cajón o cuneta.');
  return modeloCajon(
    { entrada: hidraulica, resultado: resultadoValido(calcularCajonHidraulica(hidraulica)) },
    { entrada: estructura, resultado: resultadoValido(calcularCajonEstructura(estructura)) },
  );
}

// Una misma colección de trazos en mm de papel alimenta ambos formatos.
// Agua aporta las cotas y el texto girado. Las capas viales tienen sus propios grosores.
function figuraVial(v, P) {
  const estilos = {
    [CONC]: ['#0E1B26', .70], [CUNETA]: ['#0E1B26', .70], [BARRA]: ['#B52323', .35],
    [SOLERA]: ['#0B6AA8', .35], [TERRENO]: ['#A8571B', .18], [ISO]: ['#263746', .13],
    [RELLENO]: [gris, .13], [AGUA]: ['#0B6AA8', .18],
  };
  return v.trazos.map(({ puntos, capa, relleno, contorno }) => {
    const [color, ancho] = contorno === '#B52323' ? [contorno, .35] : estilos[capa] ?? [contorno, .18];
    const pts = puntos.map(p => P(...p).join(',')).join(' ');
    return relleno ? `<polygon points="${pts}" fill="${relleno}"/>`
      : `<polyline points="${pts}" fill="none" stroke="${color}" stroke-width="${ancho}"/>`;
  }).join('') + render({ trazos: [], rotulos: v.rotulos }, P);
}

function piezasCajon(d, Bc) {
  const { altura: H, luz, celdas, espesorMuro: tw, espesorLosaInferior: tb, espesorLosaSuperior: ts } = d;
  const muros = Array.from({ length: celdas + 1 }, (_, i) => i * (luz + tw));
  return { muros, piezas: [rect(0, 0, Bc, tb), rect(0, H + tb, Bc, ts), ...muros.map(x => rect(x, tb, tw, H))] };
}

function seccionCajon({ estructura: d, hidraulica: h, resistencia: r }) {
  const { luz: S, altura: H, espesorMuro: tw, espesorLosaSuperior: ts, espesorLosaInferior: tb,
    celdas, relleno, recubrimientos: rec } = d;
  const { Bc } = r.cargas, Hc = H + ts + tb;
  const escala = elegirEscala(Math.max(25, 1000 * Bc / 132, 1000 * (Hc + relleno) / 120));
  const k = 1000 / escala;
  const v = grupo([-46, 0], 1 / k, 'CORTE TRANSVERSAL', 178);
  v.ancho = 166;
  const x0 = -Bc * k / 2, y0 = -(Hc + relleno) * k / 2;
  const p = ([x, y]) => [x0 + x * k, y0 + y * k];
  const { muros, piezas } = piezasCajon(d, Bc);
  const largo = Math.min(h.L, .65 * Hc);
  const barras = [];
  const posicion = id => 'P' + (Object.keys(r.elementos).indexOf(id) + 1);
  const armar = (id, cara, puntos) => {
    const barra = r.elementos[id].caras[cara].barra;
    if (!barra) return;
    v.linea(puntos.map(p), BARRA);
    const paso = barra.sep / 1000;
    for (let x = 0; x <= largo; x += paso) barras.push(puntos.map(([u, z]) => [x, u, z]));
  };
  for (const pieza of piezas) v.linea(pieza.map(p), RELLENO, undefined, gris);
  v.linea(cerrar(rect(0, 0, Bc, Hc)).map(p), CONC);
  for (const x of muros.slice(1)) v.linea(cerrar(rect(x - S, tb, S, H)).map(p), CONC);

  const tabla = grupo([199, -45], 1 / k, 'ARMADURA POR CARA', 94);
  tabla.ancho = 114;
  for (const y of [21, 11, 1, -9, -19]) tabla.linea([[-54, y], [54, y]], 'C-ANNO-DIMS');
  tabla.texto(-34, 25, 'Elemento');
  tabla.texto(1, 25, 'Interior');
  tabla.texto(28, 25, 'Exterior');
  const separacion = (grupo, cara, cub) => {
    const { barra } = r.elementos[grupo].caras[cara];
    return (cub + (barra?.diam ?? 0) / 2) / 1000;
  };
  Object.entries(r.elementos).forEach(([id, elemento], i) => {
    const y = 15 - i * 10;
    tabla.texto(-34, y, posicion(id) + ' · ' + nombres[id]);
    for (const cara of ['interior', 'exterior']) {
      const { cumple, barra } = elemento.caras[cara];
      tabla.texto(cara === 'interior' ? 1 : 28, y, cumple ? `Ø${barra.diam} c/${barra.sep / 10}` : 'No cumple');
    }
  });
  tabla.texto(0, -29, 'Diámetro en mm · Separación en cm');
  for (const cara of ['interior', 'exterior']) {
    const int = cara === 'interior';
    const superior = separacion('losaSuperior', cara, rec.losaSuperior);
    const inferior = separacion('losaInferior', cara, int ? rec.losaInferiorInterior : rec.losaInferiorExterior);
    const borde = rec.muros / 1000;
    for (const [id, y] of [['losaSuperior', int ? Hc - ts + superior : Hc - superior],
      ['losaInferior', int ? tb - inferior : inferior]]) {
      armar(id, cara, [[borde, y], [Bc - borde, y]]);
    }
    muros.forEach((x, i) => {
      const id = i === 0 || i === celdas ? 'muroExterior' : 'muroInterior';
      const offset = separacion(id, cara, rec.muros);
      const eje = x + ((i === celdas) === int ? offset : tw - offset);
      armar(id, cara, [[eje, rec.losaInferiorExterior / 1000], [eje, Hc - rec.losaSuperior / 1000]]);
    });
  }
  const rasante = Math.max(-x0 + 6, 60);
  v.linea([[-rasante, -y0], [rasante, -y0]], TERRENO);
  if (relleno > 0) {
    const nivel = y0 + Hc * k;
    dimension(v, [nivel, -rasante + 3], [-y0, -rasante + 3], metros(relleno), true, -4);
    v.linea([[-rasante, nivel], [x0, nivel]], TERRENO);
  }
  dimension(v, [x0, -77], [-x0, -77], 'Ancho total = ' + metros(Bc), false, -5);
  v.texto(0, -y0 + 5, 'Hf = ' + metros(relleno));
  dimension(v, [x0 + tw * k, y0 - 7], [x0 + (tw + S) * k, y0 - 7], fijo(S), false, -5);
  dimension(v, [x0, y0 - 7], [x0 + tw * k, y0 - 7], '');
  v.texto(x0 - 6, y0 - 12, fijo(tw));
  const [b, a, t] = [tb, tb + H, Hc].map(z => y0 + z * k);
  const xc = -x0 + 7;
  dimension(v, [b, xc], [a, xc], fijo(H), true, 4);
  dimension(v, [y0, xc], [b, xc], '', true);
  dimension(v, [a, xc], [t, xc], '', true);
  v.texto(xc + 4, y0 - 5, fijo(tb), 2.3, 90);
  v.texto(xc + 4, t + 5, fijo(ts), 2.3, 90);

  const centro = x0 + (tw + S / 2) * k;
  v.texto(centro, a - 5, posicion('losaSuperior'));
  v.texto(centro, b + 3, posicion('losaInferior'));
  v.texto(x0 + tw * k + 5, (a + b) / 2 - 1, posicion('muroExterior'));
  if (celdas > 1) v.texto(x0 + (tw + S) * k - 5, (a + b) / 2 - 1, posicion('muroInterior'));
  const iso = grupo([93, 0], 1 / k, 'VISTA ISOMÉTRICA', 178);
  iso.ancho = 102;
  iso.texto(0, 78, 'Sin escala');
  const caras = piezas.flatMap(pieza => extruir(pieza, 0, largo, { relleno: gris }));
  proyectarArmado(iso, caras, barras, { alto: 143, cima: 69 });
  // Una barra proyectada no es una barra a escala del corte en el modelo.
  for (const trazo of iso.trazos) trazo.capa = ISO;
  return { escala, grupos: [v, iso, tabla] };
}

function tramo(v, ancho, largo, pendiente, caras, muros = []) {
  const planta = grupo([-54, -43], v.factor, 'PLANTA DEL TRAMO', 90);
  planta.ancho = 154;
  planta.texto(0, 35, 'Sin escala');
  const y = Math.max(10, Math.min(22, largo ? 68 * ancho / largo : 20));
  planta.linea(cerrar(rect(-68, -y, 136, 2 * y)), CONC);
  for (const u of muros) planta.linea([[-68, y * (2 * u / ancho - 1)], [68, y * (2 * u / ancho - 1)]], 'C-ANNO-DIMS');
  planta.linea([[-25, 0], [25, 0], [20, 2], [25, 0], [20, -2]], SOLERA);
  planta.texto(0, y + 4, 'Flujo · S = ' + fijo(pendiente * 100) + ' %');
  if (largo) dimension(planta, [-68, -y - 7], [68, -y - 7], metros(largo), false, -5);
  const iso = grupo([135, -43], v.factor, 'VISTA ISOMÉTRICA', 90);
  iso.ancho = 218;
  iso.texto(0, 35, 'Sin escala');
  proyectarArmado(iso, caras, [], { alto: 78, cima: 34 });
  return [v, planta, iso];
}

function perfilCajon({ resistencia, hidraulica: { L, S, D, cotaEntrada }, estructura: d, agua: { HW } }) {
  const techo = D + d.espesorLosaSuperior, rasante = techo + d.relleno;
  const alto = Math.max(rasante, HW) + d.espesorLosaInferior + S * L;
  const escala = elegirEscala(Math.max(100, 1000 * L / 196, 1000 * alto / 46));
  const k = 1000 / escala;
  const v = grupo([0, 44], 1 / k, 'PERFIL LONGITUDINAL POR EL EJE', 100);
  v.ancho = 258;
  const x = L * k / 2, base = alto * k / 2 - Math.max(rasante, HW) * k;
  const nivel = z => [[-x, base + z * k], [x, base + (z - L * S) * k]];
  for (const [a, b] of [[-d.espesorLosaInferior, 0], [D, techo]]) {
    const losa = [...nivel(a), ...nivel(b).reverse()];
    v.linea(losa, RELLENO, undefined, gris);
    v.linea(cerrar(losa), CONC);
  }
  for (const [i, [px, py]] of nivel(techo).entries()) {
    const borde = px + (i ? -1 : 1) * Math.min(x, d.espesorMuro * k);
    v.linea([[px, py], [px, py + d.relleno * k], [borde, py + d.relleno * k], [borde, py]], CONC);
  }
  v.linea(nivel(rasante), TERRENO);
  v.linea(nivel(0), SOLERA);
  v.linea([[-x - 26, base + HW * k], [-x, base + HW * k]], AGUA);
  v.texto(-x - 13, base + HW * k + 4, 'HW = ' + metros(HW));
  const pie = -alto * k / 2;
  v.texto(-Math.max(x, 24), pie - 7, 'Entrada ' + metros(cotaEntrada));
  v.texto(Math.max(x, 24), pie - 7, 'Salida ' + metros(cotaEntrada - S * L));
  dimension(v, [-x, pie - 17], [x, pie - 17], 'L = ' + metros(L), false, -5);
  v.texto(0, base + (rasante - S * L / 2) * k + 5, 'Rasante · Hf = ' + metros(d.relleno));
  v.texto(0, pie - 7, 'Solera · S = ' + fijo(S * 100) + ' %');
  const { Bc } = resistencia.cargas;
  const { muros, piezas } = piezasCajon(d, Bc);
  const caras = piezas.flatMap(pieza => extruir(pieza, 0, L, { relleno: gris }));
  for (const cara of caras) cara.puntos3d = cara.puntos3d.map(([x, y, z]) => [x, y, z - x * S]);
  return { escala, grupos: tramo(v, Bc, L, S, caras, muros.flatMap(x => [x, x + d.espesorMuro])) };
}

function seccionCuneta({ datos: { z1, z2, h, SL, longitud }, agua: { y, T, Tmax } }) {
  const escala = elegirEscala(1000 * Math.max(Math.max(T, Tmax) / 232, Math.max(y, h) / 40));
  const k = 1000 / escala;
  const v = grupo([0, 44], 1 / k, 'SECCIÓN TRANSVERSAL DE CUNETA', 100);
  v.ancho = 258;
  const alto = Math.max(y, h) * k, x = (z1 - z2) * alto / 2;
  const lados = z => [[x - z1 * z * k, z * k - alto / 2], [x + z2 * z * k, z * k - alto / 2]];
  const [izq, der] = lados(h);
  v.linea([izq, [x, -alto / 2], der], CUNETA);
  const [a, b] = lados(y);
  v.linea([a, b], AGUA);
  for (const extremo of [a, b]) v.linea([extremo, [extremo[0], alto / 2 + 11]], 'C-ANNO-DIMS');
  dimension(v, [a[0], alto / 2 + 10], [b[0], alto / 2 + 10], 'T = ' + metros(T));
  const ejeAgua = (a[0] + b[0]) / 2;
  v.linea([[ejeAgua, a[1]], [ejeAgua, -alto / 2 - 9]], 'C-ANNO-DIMS');
  v.texto(ejeAgua, -alto / 2 - 13, `y = ${y.toFixed(3)} m`);
  v.texto((izq[0] + x) / 2 - 6, -alto / 2 - 6, 'z1 = ' + z1);
  v.texto((der[0] + x) / 2 + 6, -alto / 2 - 6, 'z2 = ' + z2);
  if (h > y) v.texto((b[0] + der[0]) / 2, alto / 2 + 6, 'Borde libre = ' + (h - y).toFixed(3) + ' m');
  dimension(v, [izq[0], -alto / 2 - 21], [der[0], -alto / 2 - 21], 'Ancho superior = ' + metros(Tmax), false, -5);
  const largo = Math.min(longitud || Infinity, 1.5 * Tmax);
  const cara = (u, z, w, t, relleno) => superficie([[0, u, z], [0, w, t], [largo, w, t - SL * largo], [largo, u, z - SL * largo]], { relleno });
  const caras = [cara(-z1*h,h,0,0,gris),cara(0,0,z2*h,h,gris),cara(-z1*y,y,z2 * y,y,'#86C9EF')];
  return { escala, grupos: tramo(v, Tmax, longitud, SL, caras) };
}

function datosPlanoVial(caso, vista, meta = {}) {
  const { agua, estructura: d, resistencia: r } = caso;
  const cuneta = caso.tipo === 'cuneta', perfil = vista === 'perfil';
  const { escala, grupos } = cuneta ? seccionCuneta(caso) : perfil ? perfilCajon(caso) : seccionCajon(caso);
  const titulo = cuneta ? 'CUNETA EN V' : 'ALCANTARILLA CAJÓN';
  const subtitulo = perfil ? 'Perfil longitudinal' : 'Sección transversal';
  const filas = [['Q de diseño', agua.Qd.toFixed(3) + ' m³/s', true]];
  if (cuneta) {
    filas.push(['Tirante y', agua.y.toFixed(3) + ' m'], ['Ancho T', metros(agua.T)],
      ['Profundidad h', metros(caso.datos.h)], ['Taludes H/V', `${caso.datos.z1} / ${caso.datos.z2}`],
      ['Velocidad', fijo(agua.V) + ' m/s'], ['Capacidad', estado(agua.cumple)]);
  } else {
    const rec = d.recubrimientos;
    filas.push(['HW', metros(agua.HW)], ['Control', agua.control], ['Velocidad de salida', fijo(agua.vSalida) + ' m/s'],
      ['Celdas', String(d.celdas)], ["f'c / fy", `${d.fc} / ${d.fy} MPa`],
      ['Rec. losa superior / muros', `${rec.losaSuperior} / ${rec.muros} mm`],
      ['Rec. losa inferior int. / ext.', `${rec.losaInferiorInterior} / ${rec.losaInferiorExterior} mm`],
      ['Fe', r.cargas.Fe.toFixed(3)], ['Corte', estado(Object.values(r.elementos).every(e => e.cumpleCorte))],
      ['qmax / qadm', `${fijo(r.presionSuelo.qmax)} / ${d.qadm ?? '—'} kPa`],
      ['Estructura', estado(r.cumple)], ['Hidráulica', estado(agua.cumple)]);
  }
  return componerLamina({
    titulo, subtitulo, escala, grupos, filas,
    notas: ['Cotas en metros. Grosores de línea según serie ISO 128 (0.18 / 0.35 / 0.70 mm).',
      ...(!cuneta && d.qadm == null ? ['Sin qadm indicada, la capacidad del suelo queda sin verificar.'] : [])],
    cajetin: { proyecto: meta.proyecto || 'Drenaje vial', contenido: subtitulo, elaborado: meta.usuario,
      fecha: meta.fecha, lamina: cuneta ? 'CU-01' : perfil ? 'AC-02' : 'AC-01',
      ...datosRevision({ ...meta, version, hoja: perfil ? 2 : 1, hojas: cuneta ? 1 : 2 }) },
  }, figuraVial);
}

const marca = texto => texto.replaceAll('FRAVA Canal v', 'FRAVA Vial v');
const planoVialHtml = (...args) => marca(laminaA3Html(datosPlanoVial(...args)).html);
function planoVialDxf(...args) {
  const datos = datosPlanoVial(...args);
  // El escritor común emite polilíneas abiertas. En los rectángulos de
  // hormigón, sustituir el vértice repetido por el cierre nativo de AutoCAD.
  return marca(dxfLaminaComun(datos).dxf).replace(
    /(  8\nS-CONC\n100\nAcDbPolyline\n) 90\n5\n 70\n0\n(( 10\n[^\n]+\n 20\n[^\n]+\n)(?: 10\n[^\n]+\n 20\n[^\n]+\n){3})\3/g,
    (_, capa, vertices) => capa + ' 90\n4\n 70\n1\n' + vertices);
}
module.exports = { modeloCajon, calcularPlanos, datosPlanoVial, planoVialHtml, planoVialDxf };
