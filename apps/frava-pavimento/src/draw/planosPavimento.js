const { enCm, num: numeroVisible } = require('../../../frava-canal/src/draw/numero');
const { extruir, proyectarArmado } = require('../../../frava-canal/src/draw/vista3d');
const { componerLamina, elegirEscala, laminaA3Html } = require('../../../frava-canal/src/draw/laminaA3');
const { datosRevision } = require('../../../frava-canal/src/draw/controlDocumento');
const { dxfLaminaComun } = require('../../../frava-canal/src/draw/dxfLamina');
const { seccionRayada, grupo, dimension, render } = require('../../../frava-agua/src/draw/planosAgua');
const { espesoresPavimento, errorVia } = require('./civil3dPavimento');
const { version } = require('../../app.json').expo;

const PAVE = 'C-ROAD-PAVE', BASE = 'C-ROAD-BASE', SUBB = 'C-ROAD-SUBB', FINO = 'C-ANNO-DIMS';

const { RETIRO } = require('./planillaJuntas');
const JOIN = 'C-ROAD-JOIN', RBAR = 'C-ROAD-RBAR';
const metros = m => m.toFixed(2) + ' m';

function losa(v, x, y, largo, alto) {
  v.linea([[x, y], [x + largo, y], [x + largo, y + alto], [x, y + alto], [x, y]], PAVE);
}

function plantaJuntas({ carriles, anchoCarril, L, pasador, barra, escalaMinima }, compacta = false) {
  const escala = elegirEscala(compacta ? Math.max(3000 * L / 84, 1000 * carriles * anchoCarril / 38) : escalaMinima);
  const k = 1000 / escala;
  const v = grupo(compacta ? [200, 4] : [-6, 31], 1 / k, 'PLANTA', compacta ? 84 : 124);
  v.ancho = compacta ? 114 : 248;
  v.texto(0, compacta ? 31 : 53, 'Escala 1:' + escala);
  const largo = L * k, ancho = anchoCarril * k;
  const x0 = -1.5 * largo, y0 = -6 - carriles * ancho / 2;
  const arriba = y0 + carriles * ancho;
  losa(v, x0, y0, 3 * largo, carriles * ancho);
  for (const x of [x0 + largo, x0 + 2 * largo]) {
    v.linea([[x, y0], [x, arriba]], JOIN);
    if (!pasador) continue;
    const mitad = pasador.longitud * k / 2;
    for (let c = 0; c < carriles; c++) {
      for (let i = 0; i < pasador.cantidad; i++) {
        const y = y0 + c * ancho + (i + 0.5) * pasador.separacion * k;
        v.linea([[x - mitad, y], [x + mitad, y]], RBAR);
      }
    }
  }
  const inicio = barra ? (L - (barra.cantidad - 1) * barra.separacion) / 2 : 0;
  for (let c = 1; c < carriles; c++) {
    const y = y0 + c * ancho;
    v.linea([[x0, y], [-x0, y]], JOIN);
    if (!barra) continue;
    const mitad = barra.longitud * k / 2;
    for (let j = 0; j < 3; j++) {
      for (let i = 0; i < barra.cantidad; i++) {
        const x = x0 + j * largo + (inicio + i * barra.separacion) * k;
        v.linea([[x, y - mitad], [x, y + mitad]], RBAR);
      }
    }
  }
  dimension(v, [x0, arriba + 6], [x0 + largo, arriba + 6], metros(L));
  for (const x of [x0, x0 + largo]) v.linea([[x, arriba + 1], [x, arriba + 7]], FINO);
  dimension(v, [y0, -x0 + 6], [y0 + ancho, -x0 + 6], metros(anchoCarril), true, 4);
  for (const y of [y0, y0 + ancho]) v.linea([[-x0 + 1, y], [-x0 + 7, y]], FINO);
  if (carriles > 1 && barra) {
    const x = x0 + largo, fin = x + RETIRO * k;
    dimension(v, [x, y0 - 6], [fin, y0 - 6]);
    for (const a of [x, fin]) v.linea([[a, y0 - 1], [a, y0 - 7]], FINO);
    v.linea([[fin, y0 - 6], [fin + 6, y0 - 6]], FINO);
    v.texto(fin + 19, y0 - 7, metros(RETIRO) + ' mínimo');
  }
  return v;
}

function detalleJunta(x, h, titulo, nombre, { longitud, diametro, separacion }, compacta = false) {
  const escala = elegirEscala(Math.max(h * 1000 / 28, (longitud ?? 0) * 1000 / 88));
  const k = 1000 / escala;
  const v = grupo([x, compacta ? -69 : -63], 1 / k, titulo, 60);
  v.texto(0, 20, 'Escala 1:' + escala + ' · h = ' + metros(h));
  const mitad = (longitud ?? 0) * k / 2, alto = h * k;
  const y = -1 - alto / 2;
  losa(v, -50, y, 100, alto);
  v.linea([[0, y], [0, y + alto]], JOIN);
  if (longitud) v.linea([[-mitad, -1], [mitad, -1]], RBAR);
  dimension(v, [y, 54], [y + alto, 54], metros(h), true, 4);
  if (longitud) v.texto(0, -21, nombre + ' Ø' + diametro.toFixed(1) + ' mm c/' + enCm(separacion * 1000, 1) + ' cm, L = ' + metros(longitud));
  return v;
}

function seccion(via, capas, espesor) {
  const ancho = via.carriles * via.anchoCarril;
  const total = ancho + 2 * via.berma;
  const pendiente = via.bombeo / 100;
  const alto = espesor + total * pendiente / 2;
  const escala = elegirEscala(Math.max(50, total * 1000 / 236, alto * 1000 / 28));
  const k = 1000 / escala;
  const v = grupo([0, 58], 1 / k, 'SECCIÓN TÍPICA', 68);
  v.ancho = 258;
  v.texto(0, 24, 'Escala 1:' + escala);
  const x = ancho * k / 2, extremo = total * k / 2;
  const cima = alto * k / 2 - 10;
  const nivel = (a, z) => cima - a * pendiente - z * k;
  const perfil = z => [[-x, nivel(x, z)], [0, nivel(0, z)], [x, nivel(x, z)]];
  dimension(v, [-x, 14], [x, 14], 'Calzada · ' + ancho.toFixed(2), false, 3);
  for (const lado of [-1, 1]) {
    v.linea([[lado * x, nivel(x, 0) + 1], [lado * x, 15]], FINO);
    v.texto(lado * x / 2, cima + 4, via.bombeo.toFixed(1) + ' %');
    if (via.berma) {
      v.linea([[lado * x, nivel(x, 0)], [lado * extremo, nivel(extremo, 0)]], 'C-TOPO-EXST');
      v.texto(lado * (x + extremo) / 2, nivel(extremo, 0) - 5, 'Berma ' + via.berma.toFixed(2) + ' m');
    }
  }
  v.linea([[0, 10], [0, nivel(0, espesor) - 4]], FINO, [4, 1, 1, 1]);
  v.trazos.at(-1).linetype = 'CENTER';
  let z = 0;
  for (const { cm, capa } of capas) {
    const superior = perfil(z);
    z += cm / 100;
    v.linea([...superior, ...perfil(z).reverse(), superior[0]], capa);
  }
  return v;
}

function detalleCapas(capas, espesor, resultado) {
  const v = grupo([-34, -35], .01, 'DETALLE DE CAPAS', 110);
  v.ancho = 192;
  v.texto(0, 45, 'Escala 1:10');
  // A 1:10, un centímetro de espesor ocupa un milímetro en el papel.
  let y = espesor * 50 - 5, anterior = Infinity;
  for (const { capa, cm, nombre, color } of capas) {
    const inferior = y - cm;
    const rect = [[-80, inferior], [12, inferior], [12, y], [-80, y]];
    seccionRayada(v, rect, capa, color, capa === PAVE ? 3 : capa === BASE ? 5 : 7);
    dimension(v, [inferior, -86], [y, -86], cm.toFixed(1), true, -3);
    const centro = y - cm / 2;
    const etiqueta = Math.min(centro, anterior - 8);
    v.linea([[12, centro], [21, etiqueta], [27, etiqueta]], FINO);
    v.texto(59, etiqueta - 1, nombre + ' · e = ' + cm.toFixed(1) + ' cm', 2.6);
    anterior = etiqueta;
    y = inferior;
  }
  v.texto(-35, y - 6, 'Subrasante');
  v.texto(59, 34, resultado, 3.2);
  return v;
}

function paquete(capas, espesor, compacto, camara) {
  const v = grupo(compacto ? [99, -37] : [157, -37], .01, 'VISTA ISOMÉTRICA', 114);
  v.ancho = compacto ? 74 : 176;
  v.texto(0, 46, 'Sin escala');
  let z = espesor;
  const caras = capas.flatMap(({ cm, color }, i) => {
    const cima = z;
    z -= cm / 100;
    const ancho = espesor * (1.6 + i * .55);
    return extruir([[0,z],[ancho,z],[ancho,cima],[0,cima]], 0, ancho * 1.25, { relleno: color });
  });
  return proyectarArmado(v, caras, [], camara);
}

function figuraPavimento(v, P) {
  const vial = v.trazos.filter(t => t.capa !== FINO);
  return vial.map(({ puntos, capa, relleno, contorno }) => {
    const pts = puntos.map(p => P(...p).join(',')).join(' ');
    const grosor = capa === 'C-ANNO-ISOM' ? .13 : capa === PAVE ? .70 : capa === 'C-TOPO-EXST' ? .18 : .35;
    return relleno ? `<polygon points="${pts}" fill="${relleno}"/>`
      : `<polyline points="${pts}" fill="none" stroke="${contorno ?? '#0E1B26'}" stroke-width="${grosor}"/>`;
  }).join('') + render({ ...v, trazos: v.trazos.filter(t => t.capa === FINO) }, P);
}

function capasPlano(caso) {
  const flexible = ['flexible', 'mecanicista'].includes(caso.tipo);
  const espesores = caso.tipo === 'pca'
    ? [caso.resultado.h / 10, 0, (caso.entrada.subbase?.espesor ?? 0) / 10]
    : espesoresPavimento(caso);
  const cemento = caso.tipo === 'pca' && caso.entrada.subbase?.tipo === 'cemento';
  const tratamiento = caso.entrada.base?.tratamiento;
  const tratada = caso.entrada.subbase?.tipo === 'tratada';
  const especial = flexible && tratamiento && tratamiento !== 'granular';
  const capas = [
    { capa: PAVE, nombre: flexible ? 'Carpeta asfáltica' : 'Losa de concreto', color: flexible ? '#87939D' : '#CED4D9' },
    { capa: BASE, nombre: especial ? 'Base tratada con ' + tratamiento : 'Base granular',
      color: especial ? (tratamiento === 'cemento' ? '#91B6BA' : '#646E85') : '#CDB38E' },
    { capa: SUBB, nombre: cemento ? 'Subbase tratada con cemento' : tratada ? 'Subbase tratada' : 'Subbase granular',
      color: tratada ? '#91B6BA' : '#E6DACA' },
  ].map((c, i) => ({ ...c, cm: espesores[i] })).filter(c => c.cm > 0);
  const espesor = espesores.reduce((a, b) => a + b, 0) / 100;
  return { flexible, espesores, capas, espesor };
}

function datosPlanoPavimento(caso, meta = {}) {
  const { via, entrada: d, resultado: r } = caso;
  const error = errorVia(via);
  if (error) throw new Error(error);
  const { flexible, espesores, capas, espesor } = capasPlano(caso);
  const mecanicista = caso.tipo === 'mecanicista';
  const valor = mecanicista ? '' : flexible ? 'SN = ' + r.SNtotal.toFixed(2) : 'k = ' + r.k.toFixed(1) + ' MPa/m';
  const juntas = caso.juntas ?? d.juntas;
  const modulada = !flexible && Number.isFinite(juntas?.L) && juntas.L > 0;
  const grupos = [seccion(via, capas, espesor), mecanicista ? detalleMecanicista(d,r,capas,espesor) : detalleCapas(capas, espesor, valor), paquete(capas, espesor, modulada)];
  if (modulada) {
    const planta = plantaJuntas({ ...juntas, ...via }, true);
    const h = espesores[0] / 100;
    if (via.carriles > 1 && juntas.barra) {
      const { diametro, separacion, longitud } = juntas.barra;
      grupos[2].texto(0, -50, 'Amarre Ø' + diametro.toFixed(1) + ' mm c/' + enCm(separacion * 1000, 1) + ' cm, L = ' + metros(longitud));
    }
    const detalle = detalleJunta(196, h, 'JUNTA TRANSVERSAL', 'Pasadores lisos', juntas.pasador ?? {}, true);
    for (const vista of [planta, detalle]) {
      for (const t of vista.trazos) {
        if (t.capa === JOIN) { t.capa = FINO; t.contorno = '#50626D'; }
        if (t.capa === RBAR) { t.capa = 'S-CONC-RBAR'; t.contorno = '#B52323'; }
      }
      grupos.push(vista);
    }
  }
  const filas = mecanicista ? [
    ['Verificación',r.cumple ? 'Cumple' : 'No cumple',true],
    ['Tránsito ajustado',numeroVisible(r.N)+' ejes'],
    ['Eje',numeroVisible(r.eje)+' kN'],
    ...['carpeta','base','subrasante'].filter(k => r[k]).flatMap(k => [
      [(k === 'subrasante' ? 'εz' : 'εt')+' '+k+' · '+r[k].punto,numeroVisible(r[k].epsilon)+' με'],
      ['Daño de '+k,numeroVisible(r[k].dano,2,r[k].dano > 1 ? 1 : undefined)]]),
    ['σz subrasante',numeroVisible(r.subrasante.sz)+' kPa'],
    ['Deflexión máxima',numeroVisible(r.deflexion.maxima)+' mm'],
  ] : [
    ['Tránsito W18', String(d.W18), true], ['Confiabilidad R', d.R + ' %'], ['Desviación So', String(d.So)],
    ['ΔPSI', ((d.pi ?? (flexible ? 4.2 : 4.5)) - d.pt).toFixed(2)],
    ...(flexible ? [['Mr de subrasante', r.Mr.toFixed(2) + ' MPa'],
      ...r.capas.map(({ a, m }, i) => [`a${i + 1} / m${i + 1}`, numeroVisible(a) + ' / ' + m.toFixed(2)])]
      : [['Reacción k', r.k.toFixed(1) + ' MPa/m'], ['Transferencia J', String(d.J)], ['Drenaje Cd', String(d.Cd ?? 1)]]),
    ['Carriles', String(via.carriles)], ['Ancho por carril', via.anchoCarril.toFixed(2) + ' m'],
  ];
  const subtitulo = 'Sección típica y detalle de capas';
  return componerLamina({
    titulo: mecanicista ? 'FLEXIBLE MECANICISTA' : flexible ? 'PAVIMENTO FLEXIBLE' : 'PAVIMENTO RÍGIDO', subtitulo, escala: 'S/E', grupos, filas,
    notas: [...(!flexible && !modulada ? ['Modulación de juntas: ver lámina de juntas'] : []),
      'Cotas en metros. Grosores de línea según serie ISO 128 (0.18 / 0.35 / 0.70 mm).'],
    cajetin: { proyecto: meta.proyecto || 'Pavimentos', contenido: subtitulo, elaborado: meta.usuario,
      fecha: meta.fecha, lamina: mecanicista ? 'PM-01' : flexible ? 'PF-01' : 'PR-01', ...datosRevision({ ...meta, version }) },
  }, figuraPavimento);
}

// La plantilla de Canal solo ofrece una escala única, H/V o S/E.
function personalizar(texto) {
  return texto.replace('FRAVA Canal v', 'FRAVA Pavimento v')
    .replace('CUADRO DE DATOS HIDRÁULICOS', 'CUADRO DE DATOS DE DISEÑO')
    .replace('>S/E<', '>Indicadas<').replace('\nS/E\n', '\nIndicadas\n');
}

function planoPavimentoHtml(...args) {
  return personalizar(laminaA3Html(datosPlanoPavimento(...args)).html);
}

function planoPavimentoDxf(...args) {
  return dxfPavimento(datosPlanoPavimento(...args));
}

function dxfPavimento(datos) {
  // Como en Vial, convertir el vértice repetido en cierre nativo de LWPOLYLINE.
  return personalizar(dxfLaminaComun(datos).dxf).replace(
    /(  8\nC-ROAD-(?:PAVE|BASE|SUBB)\n100\nAcDbPolyline\n) 90\n(5|7)\n 70\n0\n(( 10\n[^\n]+\n 20\n[^\n]+\n)(?: 10\n[^\n]+\n 20\n[^\n]+\n){3,5})\4/g,
    (_, capa, n, vertices) => capa + ' 90\n' + (n - 1) + '\n 70\n1\n' + vertices);
}

module.exports = { capasPlano, paquete, seccion, losa, plantaJuntas, detalleJunta, JOIN, RBAR, personalizar, figuraPavimento, dxfPavimento, PAVE, FINO, datosPlanoPavimento, planoPavimentoHtml, planoPavimentoDxf };

// Planta de las huellas y corte por sus centros, a la misma escala.
function detalleMecanicista(d, r, capas, espesor) {
  const escala = elegirEscala(Math.max(10, (espesor * 1000 + 20 * d.carga.a) / 72,
    (10 * d.carga.D + 60 * d.carga.a) / 100));
  const k = 10 / escala, a = k * d.carga.a, D = k * d.carga.D;
  const v = grupo([-34, -35], escala / 1000, 'HUELLAS Y CONTROL DE CAPAS', 110);
  v.ancho = 192;
  const C = -23, B = C - D / 2, A = B - 3 * a - 8, y = 31 - a;
  const centros = { A, B, C };
  v.texto(47, 38, 'Escala 1:'+escala);
  v.texto(47, 31, 'q = '+numeroVisible(d.carga.q) + ' kPa');
  v.texto(47, 24, 'a = '+numeroVisible(d.carga.a) + ' cm');
  v.texto(47, 17, 'A · rueda aislada');
  for (const x of [A, B, C + D / 2]) {
    v.linea(Array.from({ length: 49 }, (_, i) => [x + a * Math.cos(i * Math.PI / 24), y + a * Math.sin(i * Math.PI / 24)]), BASE);
  }
  dimension(v, [B, 38], [C + D / 2, 38], 'D = '+numeroVisible(d.carga.D) + ' cm');
  for (const x of [B, C + D / 2]) v.linea([[x, y], [x, 39]], FINO);
  v.linea([[A, y], [A + a, y]], FINO);
  for (const [p, x] of Object.entries(centros)) v.texto(x, y - 3, p);
  let nivel = y - a - 6;
  const superior = nivel;
  let anterior = 15;
  capas.forEach(({ nombre, capa, cm, color }, i) => {
    const inferior = nivel - cm * k, medio = (nivel + inferior) / 2;
    const E = [d.carpeta, d.base, d.subbase][i].E;
    // Reservar el centro del corte para las marcas y sus rótulos.
    const rect = [[-85, inferior], [9, inferior], [9, nivel], [-85, nivel]];
    v.linea(rect, capa, undefined, color);
    v.linea([...rect, rect[0]], capa);
    const etiqueta = Math.min(medio, anterior - 10);
    v.linea([[9, medio], [17, etiqueta], [21, etiqueta]], FINO);
    v.texto(47, etiqueta + 1, nombre + ' · '+numeroVisible(cm) + ' cm');
    v.texto(47, etiqueta - 3, 'E = '+numeroVisible(E) + ' MPa');
    anterior = etiqueta;
    nivel = inferior;
  });
  v.texto(47, Math.min(nivel - 5, anterior - 10), 'Subrasante · '+numeroVisible(d.subrasante.E) + ' MPa');
  for (const x of Object.values(centros)) {
    v.linea([[x, superior + 3], [x, nivel - 2]], FINO, [4, 1, 1, 1]);
    v.trazos.at(-1).linetype = 'CENTER';
  }
  function marcar(p, z, texto, h = Infinity) {
    const x = centros[p], b = superior - z * k;
    // En capas delgadas el rótulo baja para no cruzar el borde superior.
    const alto = h * k < 7 ? -4.6 : 2.6;
    v.linea([[x - 2, b], [x, b + 2], [x + 2, b], [x, b - 2], [x - 2, b]], FINO);
    v.texto(x + 8, b + alto, texto + ' '+p);
  }
  marcar(r.carpeta.punto, d.carpeta.h, 'εt', d.carpeta.h);
  if (r.base) marcar(r.base.punto, d.carpeta.h + d.base.h, 'εt');
  marcar(r.subrasante.punto, espesor * 100, 'εz');
  v.texto(0, -49, 'εt · tracción en el fondo de la capa ligada     /     εz · compresión en la subrasante');
  return v;
}
