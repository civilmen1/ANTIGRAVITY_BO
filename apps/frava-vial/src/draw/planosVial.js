const { enCm, num: numeroVisible } = require('../../../frava-canal/src/draw/numero');
const { componerLamina, elegirEscala, laminaA3Html } = require('../../../frava-canal/src/draw/laminaA3');
const { datosRevision } = require('../../../frava-canal/src/draw/controlDocumento');
const { dxfLaminaComun } = require('../../../frava-canal/src/draw/dxfLamina');
const { svgGrupo, proyectarArmado, extruir, cara: superficie } = require('../../../frava-canal/src/draw/vista3d');
const { grupo, dimension, render } = require('../../../frava-agua/src/draw/planosAgua');
const { revisarCuantias } = require('./cuantiasCajon');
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

function coinciden(h, d) {
  return d.luz === h.B && d.altura === h.D && (d.celdas ?? 1) === (h.nCeldas ?? 1);
}

function modeloCajon(hid, est) {
  const h = hid.entrada, estructura = est.entrada;
  const d = { ...defecto, ...estructura, recubrimientos: { ...recubrimientos, ...estructura.recubrimientos } };
  if (!coinciden(h, d)) {
    throw new Error('La luz, altura y cantidad de celdas deben coincidir con la hidráulica.');
  }
  return { tipo: 'cajon', hidraulica: h, estructura: d, agua: hid.resultado, resistencia: revisarCuantias(d, est.resultado) };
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
  return v.trazos.map(({ puntos, capa, relleno, contorno, trazo }) => {
    const [color, ancho] = contorno === '#B52323' ? [contorno, .35] : estilos[capa] ?? [contorno, .18];
    const pts = puntos.map(p => P(...p).join(',')).join(' ');
    return relleno ? `<polygon points="${pts}" fill="${relleno}"/>`
      : `<polyline points="${pts}" fill="none" stroke="${color}" stroke-width="${ancho}"${trazo ? ` stroke-dasharray="${trazo.join(' ')}"` : ''}/>`;
  }).join('') + render({ trazos: [], rotulos: v.rotulos }, P);
}

function piezasCajon(d, Bc) {
  const { altura: H, luz, celdas, espesorMuro: tw, espesorLosaInferior: tb, espesorLosaSuperior: ts } = d;
  const muros = Array.from({ length: celdas + 1 }, (_, i) => i * (luz + tw));
  return { muros, piezas: [rect(0, 0, Bc, tb), rect(0, H + tb, Bc, ts), ...muros.map(x => rect(x, tb, tw, H))] };
}

function seccionCajon({ estructura: d, hidraulica: h, resistencia: r }, opciones = {}) {
  const { luz: S, altura: H, espesorMuro: tw, espesorLosaSuperior: ts, espesorLosaInferior: tb,
    celdas, relleno, recubrimientos: rec } = d;
  const { Bc } = r.cargas, Hc = H + ts + tb;
  const escala = elegirEscala(Math.max(1000 * Bc / 140, 1000 * Hc / 118));
  const k = 1000 / escala;
  const v = grupo([-45, 0], 1 / k, 'CORTE TRANSVERSAL', 190);
  v.ancho = 178;
  const x0 = -Bc * k / 2, y0 = -Hc * k / 2 - 7;
  if (Hc * k < 68) v.texto(0, 57, celdas + ' celdas · Luz libre ' + metros(S) + ' × ' + metros(H));
  const p = ([x, y]) => [x0 + x * k, y0 + y * k];
  const { muros, piezas } = piezasCajon(d, Bc);
  const largo = Math.min(h.L, .30 * Hc);
  const barras = [];
  const posicion = id => 'P' + (Object.keys(r.elementos).indexOf(id) + 1);
  const anclajes = new Map();
  const armar = (id, cara, puntos) => {
    const barra = r.elementos[id].caras[cara].barra;
    if (!barra) return;
    if (opciones.vista !== '3d') {
      v.linea(puntos.map(p), BARRA);
      const clave = id + cara;
      if (!anclajes.has(clave)) anclajes.set(clave, puntos.map(p));
    }
    if (opciones.vista === 'perfil') return;
    const paso = barra.sep / 1000;
    const retiro = (rec.muros + barra.diam / 2) / 1000;
    const intervalos = Math.floor((largo - 2 * retiro) / paso);
    for (let i = 0; i <= intervalos; i++) {
      const x = retiro + i * paso;
      barras.push(puntos.map(([u, z]) => [x, u, z]));
    }
  };
  if (opciones.vista !== '3d') {
    for (const pieza of piezas) v.linea(pieza.map(p), RELLENO, undefined, gris);
    v.linea(cerrar(rect(0, 0, Bc, Hc)).map(p), CONC);
    for (const x of muros.slice(1)) v.linea(cerrar(rect(x - S, tb, S, H)).map(p), CONC);
  }
  const separacion = (grupo, cara, cub) => {
    const { barra } = r.elementos[grupo].caras[cara];
    return (cub + (barra?.diam ?? 0) / 2) / 1000;
  };
  for (const cara of ['interior', 'exterior']) {
    const int = cara === 'interior';
    const superior = separacion('losaSuperior', cara, rec.losaSuperior);
    const inferior = separacion('losaInferior', cara, int ? rec.losaInferiorInterior : rec.losaInferiorExterior);

    for (const [id, y] of [['losaSuperior', int ? Hc - ts + superior : Hc - superior],
      ['losaInferior', int ? tb - inferior : inferior]]) {
      const borde = int ? tw - separacion(id, cara, rec.muros) : separacion(id, cara, rec.muros);
      armar(id, cara, [[borde, y], [Bc - borde, y]]);
    }
    muros.forEach((x, i) => {
      const id = i === 0 || i === celdas ? 'muroExterior' : 'muroInterior';
      const offset = separacion(id, cara, rec.muros);
      const eje = x + ((i === celdas) === int ? offset : tw - offset);
      const pie = int ? tb - inferior : separacion(id, cara, rec.losaInferiorExterior);
      const cima = int ? Hc - ts + superior : Hc - separacion(id, cara, rec.losaSuperior);
      armar(id, cara, [[eje, pie], [eje, cima]]);
    });
  }
  let iso;
  if (opciones.vista !== 'perfil') {
    iso = grupo([87, 0], 1 / k, 'VISTA ISOMÉTRICA', 190);
    iso.ancho = 96;
    iso.texto(0, 78, 'Sin escala');
    iso.texto(0, -72, 'Longitud representada = ' + metros(largo));
    const caras = piezas.flatMap(pieza => extruir(pieza, 0, largo, { relleno: gris }));
    // Orientar la boca hacia el observador con el mismo giro para hormigón y acero.
    const orientar = ([x, y, z]) => [-y, x, z];
    for (const cara of caras) cara.puntos3d = cara.puntos3d.map(orientar);
    proyectarArmado(iso, caras, barras.map(barra => barra.map(orientar)), { alto: 143, cima: 69, ...opciones });
    // Una barra proyectada no es una barra a escala del corte en el modelo.
    for (const trazo of iso.trazos) trazo.capa = ISO;
    if (opciones.vista) return iso;
  }
  const elementos = Object.entries(r.elementos);
  const rasante = Math.max(-x0 + 6, 60);
  const nivel = y0 + Hc * k;
  const cima = nivel + Math.min(14, relleno * k);
  v.texto(0, 78, 'Escala 1:' + escala);
  if (relleno > 0) {
    v.linea([[-rasante, cima], [rasante, cima]], TERRENO);
    v.linea([[-rasante, nivel], [x0, nivel]], TERRENO);
    if (relleno * k > 14) {
      const y = nivel + 7;
      v.linea([[-rasante, y], [-4, y], [-2, y + 2], [2, y - 2], [4, y], [rasante, y]], TERRENO);
    }
    dimension(v, [nivel, -rasante + 2], [cima, -rasante + 2], '', true);
  }
  v.texto(-rasante + 15, cima + 4, 'Hf = ' + metros(relleno));
  const cotaAncho = Math.min(-60, y0 - 19);
  for (const x of [x0, -x0]) v.linea([[x, y0 - 15], [x, cotaAncho - 1]], 'C-ANNO-DIMS');
  dimension(v, [x0, cotaAncho], [-x0, cotaAncho], 'Ancho total = ' + metros(Bc), false, -5);
  dimension(v, [x0 + tw * k, y0 - 7], [x0 + (tw + S) * k, y0 - 7], fijo(S), false, -5);
  dimension(v, [x0, y0 - 7], [x0 + tw * k, y0 - 7], '');
  v.texto(x0 - 6, y0 - 12, fijo(tw));
  const [b, a, t] = [tb, tb + H, Hc].map(z => y0 + z * k);
  const xc = -x0 + 7;
  dimension(v, [b, xc], [a, xc], fijo(H), true, 4);
  dimension(v, [y0, xc], [b, xc], '', true);
  dimension(v, [a, xc], [t, xc], '', true);
  v.texto(xc + 4, y0 - 5, fijo(tb), 2.3, 90);
  v.texto(xc + 6, (a + t) / 2, fijo(ts), 2.3, 90);

  // El cuadro de armaduras ya identifica cada cara en la memoria.
  // Las llamadas de la lámina se cruzarían en las celdas más estrechas.
  if (opciones.vista && (S * k < 44 || H * k < 30)) return v;
  // Cada llamada termina en el eje real de la barra de esa cara.
  const centro = -x0 - (tw + S / 2) * k;
  const medio = (a + b) / 2;
  for (const [id] of elementos) {
    const losa = id.startsWith('losa');
    const signo = id === 'losaSuperior' || id === 'muroInterior' ? 1 : -1;
    for (const [i, cara] of ['interior', 'exterior'].entries()) {
      const barra = anclajes.get(id + cara);
      if (!barra) continue;
      const delta = i ? 1 : -1;
      const estrecha = losa && S * k < 44;
      const x = losa ? centro + delta * (estrecha ? 6.5 : 11) : barra[0][0] + (i ? -11 : 11);
      const y = losa ? (signo > 0 ? a : b) - signo * (estrecha ? 4 : 8) : medio + delta * 4;
      const punta = losa ? [x + delta * 4, barra[0][1]] : [barra[0][0], y + delta * 2];
      v.linea([punta, losa ? [x, y + signo * 3] : [x + delta * 7, y]], 'C-ANNO-DIMS');
      v.texto(x - 3.5, y - 1, posicion(id));
      v.texto(x + 3.5, y - 1, i ? 'ext.' : 'int.');
      const acero = r.elementos[id].caras[cara].barra;
      const altura = estrecha ? -signo * (4 + 4 * i) : (losa ? -signo : delta) * 5;
      v.texto(estrecha ? centro + delta * 2 : x, y - 1 + altura, `Ø${acero.diam} c/${enCm(acero.sep, 1)} cm`);
    }
  }
  if (opciones.vista === 'perfil') return v;
  const tabla = grupo([199, -45], 1 / k, 'ARMADURA POR CARA', 94);
  tabla.ancho = 114;
  for (let i = 0; i <= elementos.length; i++) {
    const y = 21 - 10 * i;
    tabla.linea([[-54, y], [54, y]], 'C-ANNO-DIMS');
  }
  tabla.texto(-34, 25, 'Elemento');
  tabla.texto(1, 25, 'Interior');
  tabla.texto(36, 25, 'Exterior');
  elementos.forEach(([id, elemento], i) => {
    const y = 15 - i * 10;
    tabla.texto(-34, y, posicion(id) + ' · ' + nombres[id]);
    for (const cara of ['interior', 'exterior']) {
      const { cumple, barra } = elemento.caras[cara];
      tabla.texto(cara === 'interior' ? 1 : 36, y, cumple ? `Ø${barra.diam} c/${enCm(barra.sep, 1)} cm` : 'No cumple');
    }
  });
  const pieTabla = 15 - elementos.length * 10;
  tabla.texto(0, pieTabla, 'Ø en mm y separación en cm');
  return { escala, grupos: [v, iso, tabla] };
}

function plantaTramo(v, ancho, largo, pendiente, muros) {
  const planta = grupo([-47, -51], v.factor, 'PLANTA DEL TRAMO', 90);
  planta.ancho = 154;
  const aEscala = muros.length > 0;
  const x = aEscala ? largo / (2 * v.factor) : 68;
  const y = aEscala ? ancho / (2 * v.factor) : 22;
  if (aEscala) planta.ancho = Math.max(154, 2 * x + 8);
  planta.texto(0, 35, aEscala ? 'Escala 1:' + v.factor * 1000 : 'Sin escala');
  planta.linea(cerrar(rect(-x, -y, 2 * x, 2 * y)), CONC);
  for (const u of muros) planta.linea([[-x, y * (2 * u / ancho - 1)], [x, y * (2 * u / ancho - 1)]], 'C-ANNO-DIMS');
  if (pendiente != null) {
    planta.linea([[-25, 0], [25, 0], [20, 2], [25, 0], [20, -2]], SOLERA);
    planta.texto(0, Math.max(12, y + 4), 'Flujo · S = ' + fijo(pendiente * 100) + ' %');
  } else planta.texto(0, y + 5, 'Franja estructural');
  if (largo) dimension(planta, [-x, -y - 7], [x, -y - 7], metros(largo), false, -5);
  return planta;
}

function tramo(v, ancho, largo, pendiente, caras, muros = [], opciones = {}) {
  const aEscala = muros.length > 0;
  const planta = opciones.vista === '3d' ? null : plantaTramo(v, ancho, largo, pendiente, muros);
  if (opciones.vista === 'planta') return [v, planta];
  const iso = grupo([aEscala ? 135 : 87, -51], v.factor, 'VISTA ISOMÉTRICA', 90);
  iso.ancho = aEscala ? 218 : 112;
  iso.texto(0, 35, 'Sin escala');
  proyectarArmado(iso, caras, [], { alto: 78, cima: 34, ...opciones });
  return [v, planta, iso];
}

function perfilCajon({ resistencia, hidraulica: { L, S, D, cotaEntrada }, estructura: d, agua: { HW, ySalida } }, opciones = {}) {
  const techo = D + d.espesorLosaSuperior, rasante = techo + d.relleno;
  const alto = Math.max(rasante, HW) + d.espesorLosaInferior + S * L;
  const escala = elegirEscala(Math.max(100, 1000 * L / 160, 1000 * resistencia.cargas.Bc / 42, 1000 * alto / 46));
  const k = 1000 / escala;
  const v = grupo([0, 44], 1 / k, 'PERFIL LONGITUDINAL POR EL EJE', 100);
  v.ancho = 258;
  v.texto(0, 39, 'Escala 1:' + escala);
  if (!opciones.vista || opciones.vista === 'perfil') {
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
    if (opciones.vista) {
      const salida = base + (ySalida - S * L) * k;
      v.linea([[x, salida], [x + 26, salida]], AGUA);
      v.texto(x + 15, salida + 4, 'ys = ' + numeroVisible(ySalida) + ' m');
      return v;
    }
  }
  const { Bc } = resistencia.cargas;
  const { muros, piezas } = piezasCajon(d, Bc);
  const bordes = muros.flatMap(x => [x, x + d.espesorMuro]);
  if (opciones.vista === 'planta') return plantaTramo(v, Bc, L, S, bordes);
  // Sin espesores, cada pieza se reduce a una superficie del vano libre.
  const caras = piezas.flatMap(pieza => {
    if (d.espesorMuro) return extruir(pieza, 0, L, { relleno: gris });
    const [a, , b] = pieza;
    return [superficie([[0, ...a], [0, ...b], [L, ...b], [L, ...a]], { relleno: gris })];
  });
  if (opciones.vista && d.relleno > 0) {
    const espesor = Math.min(L / 2, d.espesorMuro);
    const cabeza = rect(0, techo + d.espesorLosaInferior, Bc, d.relleno);
    for (const inicio of [0, L - espesor]) caras.push(...extruir(cabeza, inicio, inicio + espesor, { relleno: gris }));
  }
  // Acortar solo el eje longitudinal de la vista esquemática para distinguir las bocas.
  const factor = opciones.vista ? Math.min(1, 3 * Math.max(Bc, D) / L) : 1;
  for (const cara of caras) cara.puntos3d = cara.puntos3d.map(([x, y, z]) => [x * factor, y, z - x * S]);
  const grupos = tramo(v, Bc, L, S, caras, bordes, opciones);
  if (factor < 1) grupos[2].rotulos[1].valor = 'Longitud comprimida · L = ' + metros(L);
  return opciones.vista ? grupos[2] : { escala, grupos };
}

function seccionCuneta({ datos: { z1, z2, h, SL, longitud }, agua: { y, T, Tmax } }, opciones = {}) {
  const escala = elegirEscala(1000 * Math.max(Math.max(T, Tmax) / 232, Math.max(y, h) / 40));
  const k = 1000 / escala;
  const v = grupo([0, 44], 1 / k, 'SECCIÓN TRANSVERSAL DE CUNETA', 100);
  v.ancho = 258;
  v.texto(0, 39, 'Escala 1:' + escala);
  if (!opciones.vista || opciones.vista === 'perfil') {
    const alto = Math.max(y, h) * k, x = (z1 - z2) * alto / 2;
    const lados = z => [[x - z1 * z * k, z * k - alto / 2], [x + z2 * z * k, z * k - alto / 2]];
    const [izq, der] = lados(h);
    v.linea([izq, [x, -alto / 2], der], CUNETA);
    const [a, b] = lados(y);
    v.linea([a, [x, -alto / 2], b], AGUA, undefined, '#86C9EF');
    v.linea([a, b], AGUA);
    for (const extremo of [a, b]) v.linea([extremo, [extremo[0], alto / 2 + 11]], 'C-ANNO-DIMS');
    dimension(v, [a[0], alto / 2 + 10], [b[0], alto / 2 + 10], 'T = ' + metros(T));
    const ejeAgua = (a[0] + b[0]) / 2;
    v.linea([[ejeAgua, a[1]], [ejeAgua, -alto / 2 - 9]], 'C-ANNO-DIMS');
    v.texto(ejeAgua, -alto / 2 - 13, `y = ${numeroVisible(y)} m`);
    v.texto((izq[0] + x) / 2 - 6, -alto / 2 - 6, 'z1 = ' + z1);
    v.texto((der[0] + x) / 2 + 6, -alto / 2 - 6, 'z2 = ' + z2);
    if (h > y) v.texto((b[0] + der[0]) / 2, alto / 2 + 6, 'Borde libre = ' + numeroVisible(h - y) + ' m');
    dimension(v, [izq[0], -alto / 2 - 21], [der[0], -alto / 2 - 21], 'Ancho superior = ' + metros(Tmax), false, -5);
    if (opciones.vista) return v;
  }
  const largo = Math.min(longitud || Infinity, 1.5 * Tmax);
  const cara = (u, z, w, t, relleno) => superficie([[0, u, z], [0, w, t], [largo, w, t - SL * largo], [largo, u, z - SL * largo]], { relleno });
  const caras = opciones.vista === 'planta' ? [] : [
    cara(-z1 * h, h, 0, 0, gris), cara(0, 0, z2 * h, h, gris), cara(-z1 * y, y, z2 * y, y, '#86C9EF'),
  ];
  const grupos = tramo(v, Tmax, longitud, SL, caras, [], opciones);
  if (opciones.vista === '3d') return grupos[2];
  const planta = grupos[1];
  const eje = 22 * (z1 - z2) / (z1 + z2);
  const banda = Math.min(1, y / h);
  const izqAgua = eje - banda * (22 + eje), derAgua = eje + banda * (22 - eje);
  planta.linea(rect(-68, izqAgua, 136, derAgua - izqAgua), AGUA, undefined, '#86C9EF');
  planta.trazos.unshift(planta.trazos.pop());
  planta.linea([[-68, eje], [68, eje]], 'C-ANNO-DIMS', [5, 1, 1, 1]);
  planta.trazos.at(-1).linetype = 'CENTER';
  planta.texto(-46, eje > 0 ? eje - 5 : eje + 3, 'Eje del fondo');

  if (opciones.vista) return planta;
  const detalle = grupo([198, -10], v.factor, 'DETALLE DE LA ZONA MOJADA', 88);
  detalle.ancho = 114;
  detalle.texto(0, 33, 'Sin escala · Tirante ampliado');
  const fondo = 40 * (z1 - z2) / (z1 + z2);
  const mojado = [[-40, 8], [fondo, -18], [40, 8]];
  detalle.linea(mojado, AGUA, undefined, '#86C9EF');
  detalle.linea(mojado, CUNETA);
  detalle.linea([[-40, 8], [40, 8]], AGUA);
  dimension(detalle, [-40, 16], [40, 16], 'T = ' + metros(T));
  dimension(detalle, [-18, 46], [8, 46], 'y = ' + numeroVisible(y) + ' m', true, 5);
  detalle.linea([[fondo, -18], [47, -18]], 'C-ANNO-DIMS');
  detalle.linea([[40, 8], [47, 8]], 'C-ANNO-DIMS');
  for (const [lado, talud] of [[-1, z1], [1, z2]]) {
    const u = (lado * 40 + fondo) / 2;
    detalle.linea([[u, -5], [lado * 35, -23]], 'C-ANNO-DIMS');
    detalle.texto(lado * 35, -28, (lado < 0 ? 'z1' : 'z2') + ' = ' + talud + ' (H/V)');
  }
  return { escala, grupos: [...grupos, detalle] };
}

function datosPlanoVial(caso, vista, meta = {}) {
  const { agua, estructura: d, resistencia: r } = caso;
  const cuneta = caso.tipo === 'cuneta', perfil = vista === 'perfil';
  const { escala, grupos } = cuneta ? seccionCuneta(caso) : perfil ? perfilCajon(caso) : seccionCajon(caso);
  const titulo = cuneta ? 'CUNETA EN V' : 'ALCANTARILLA CAJÓN';
  const subtitulo = perfil ? 'Perfil longitudinal' : 'Sección transversal';
  const filas = [['Q de diseño', numeroVisible(agua.Qd) + ' m³/s', true]];
  if (cuneta) {
    filas.push(['Tirante y', numeroVisible(agua.y) + ' m'], ['Ancho T', metros(agua.T)],
      ['Profundidad h', metros(caso.datos.h)], ['Taludes H/V', `${caso.datos.z1} / ${caso.datos.z2}`],
      ['Velocidad', fijo(agua.V) + ' m/s'], ['Capacidad', estado(agua.cumple)]);
  } else {
    const rec = d.recubrimientos;
    filas.push(['Control de ' + agua.control, 'HW = ' + metros(agua.HW)], ['Velocidad de salida', fijo(agua.vSalida) + ' m/s'],
      ['Celdas', String(d.celdas)], ["f'c / fy", `${d.fc} / ${d.fy} MPa`],
      ['Rec. losa superior / muros', `${rec.losaSuperior} / ${rec.muros} mm`],
      ['Rec. losa inferior int. / ext.', `${rec.losaInferiorInterior} / ${rec.losaInferiorExterior} mm`],
      ['Fe', numeroVisible(r.cargas.Fe)], ['Corte', estado(Object.values(r.elementos).every(e => e.cumpleCorte))],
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

// Sin pareja compatible se muestran solo las dimensiones conocidas.
function vistaVial(tipo, caso, vista, camara, otro, imprimir = false) {
  if (!caso?.ok) return null;
  const { entrada: d, resultado: r } = caso;
  const opciones = { ...camara, vista };
  let v;
  if (tipo === 'cuneta') {
    v = seccionCuneta({ datos: d, agua: r }, opciones);
  } else {
    const hid = tipo === 'cajon' ? caso : otro;
    const est = tipo === 'estructura' ? caso : otro;
    const compatible = hid?.ok && est?.ok && coinciden(hid.entrada, est.entrada);
    if (tipo === 'estructura' && vista === 'planta' && !compatible) {
      const { Bc } = r.cargas;
      const { muros } = piezasCajon({ ...defecto, ...d }, Bc);
      v = plantaTramo({ factor: Math.max(Bc / 42, 1 / 140) }, Bc, 1, null,
        muros.flatMap(x => [x, x + d.espesorMuro]));
    } else if (tipo === 'estructura' && vista !== 'planta') {
      v = seccionCajon(modeloCajon(compatible ? hid : { entrada: {
        B: d.luz, D: d.altura, nCeldas: d.celdas, L: 1,
      } }, est), opciones);
    } else {
      const modelo = compatible ? modeloCajon(hid, est) : {
        hidraulica: d, agua: r, resistencia: { cargas: { Bc: d.B * (d.nCeldas ?? 1) } },
        estructura: { luz: d.B, altura: d.D, celdas: d.nCeldas ?? 1, espesorMuro: 0,
          espesorLosaSuperior: 0, espesorLosaInferior: 0, relleno: 0 },
      };
      v = perfilCajon(modelo, opciones);
      if (!compatible) v.rotulos = v.rotulos.filter(t => !t.valor.startsWith('Rasante'));
    }
  }
  // La escala de papel de la lámina no corresponde a la vista redimensionada.
  v.rotulos = v.rotulos.filter(t => !t.valor.startsWith('Escala 1:'));
  // El armado se rotula en la lámina y en la planilla; en la vista previa taparía el corte.
  if (tipo === 'estructura' && vista === 'perfil') {
    v.rotulos = v.rotulos.filter(t => !/^(Ø|P\d+$|int\.|ext\.)/.test(t.valor));
  }
  if (imprimir) for (const t of v.rotulos) t.h = Math.max(t.h, v.ancho * 1.85 / 180);
  return svgGrupo(v, figuraVial);
}

module.exports = { vistaVial, modeloCajon, calcularPlanos, datosPlanoVial, planoVialHtml, planoVialDxf };
