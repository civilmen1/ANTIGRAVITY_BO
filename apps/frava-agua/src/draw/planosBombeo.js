const { elegirEscala } = require('../../../frava-canal/src/draw/laminaA3');
const { extruir, cara } = require('../../../frava-canal/src/draw/vista3d');
const { datosRevision, num: f } = require('../../../frava-canal/src/draw/controlDocumento');
const { grupo, dimension, dibujarIsometria, TEXTOS, laminaAguaHtml, dxfAgua } = require('./planosAgua');
const { circulo, unir } = require('./vista3dAgua');

const agua = 'C-CANL-AGUA', fino = 'C-ANNO-DIMS', metal = 'S-STEL-BRAC';
const metros = n => f(n) + ' m';
const filas = r => Array.from({ length: r.instaladas }, (_, j) => (j + .5) * r.entrada.ancho / r.instaladas);

// En cámaras altas se interrumpe solo la franja de almacenamiento por encima
// del eje y del nivel mínimo. Las cotas escritas conservan sus valores reales.
function almacenamientoVisible(r) {
  const { largo, ancho } = r.entrada;
  return Math.min(r.alturaUtil, Math.max(0, r.hs) + Math.max(largo, ancho));
}

function modeloBombeo(r) {
  const { largo: l, ancho: b, holgura, sumergencia, tipo, D, Ds } = r.entrada;
  const h = holgura + sumergencia, alto = h + almacenamientoVisible(r), horizontal = tipo === 'horizontal';
  const z = horizontal ? h + r.hs : alto + .3;
  const muro = { relleno: '#B4C4CA', opacidad: .45 };
  const caras = [
    ...extruir([[0, -.08], [b, -.08], [b, 0], [0, 0]], 0, l, muro),
    cara([[0, b, 0], [l, b, 0], [l, b, alto], [0, b, alto]], muro),
    cara([[0, 0, 0], [0, b, 0], [0, b, alto], [0, 0, alto]], muro),
    cara([[0, 0, h], [l, 0, h], [l, b, h], [0, b, h]], { relleno: '#66BDDF', opacidad: .48 }),
  ];
  function conducto(a, c, diam, color = '#3087B4') {
    const anillo = ([x, y, t]) => circulo(diam / 2, (u, v) => a[0] !== c[0] ? [x, y + u, t + v]
      : a[1] !== c[1] ? [x + u, y, t + v] : [x + u, y + v, t]);
    const material = { relleno: color };
    caras.push(...unir(anillo(a), anillo(c), material, 'Conducto'), cara(anillo(c), material));
  }
  const posiciones = filas(r);
  posiciones.forEach((y, j) => {
    const x = l / 2, color = j === r.instaladas - 1 ? '#DA833C' : '#146B60';
    conducto([x, y, holgura], [x, y, z], horizontal ? Ds : D);
    conducto([x, y, z], [l + 1.6, y, z], D);
    if (horizontal) conducto([l + .15, y, z], [l + .65, y, z], 2.4 * D, color);
    else conducto([x, y, holgura], [x, y, holgura + sumergencia * .7], 2 * D, color);
    for (const dx of [.9, 1.25]) conducto([l + dx, y, z], [l + dx + .12, y, z], 1.6 * D, '#526272');
  });
  conducto([l + 1.6, posiciones[0], z], [l + 1.6, posiciones.at(-1), z], D);
  conducto([l + 1.6, b / 2, z], [l + 2.4, b / 2, z], D);
  return caras;
}

function simbolo(v, x, y, radio = 3) {
  const borde = circulo(radio, (u, w) => [x + u, y + w]);
  v.linea(borde, metal, undefined, '#E4F4F2');
  v.linea([...borde, borde[0]], metal);
  v.linea([[x - radio / 2, y - radio / 2], [x + radio / 2, y], [x - radio / 2, y + radio / 2]], metal);
}

function planoBombeo(r, meta = {}, vista) {
  const d = r.entrada, horizontal = d.tipo === 'horizontal';
  const nivelSuperior = d.cotaMinima + almacenamientoVisible(r);
  const acortada = almacenamientoVisible(r) < r.alturaUtil;
  const cima = Math.max(nivelSuperior, horizontal ? d.cotaBomba : nivelSuperior);
  const base = Math.min(r.cotaFondo, horizontal ? d.cotaBomba : r.cotaFondo);
  const escala = elegirEscala(1000 * Math.max(d.largo / 54, d.ancho / 60, (cima - base) / (horizontal ? 52 : 43)));
  const k = 1000 / escala, l = d.largo * k, b = d.ancho * k;
  const planta = grupo([-70, 43], 1 / k, 'PLANTA · 1:' + escala, 102);
  const corte = grupo([-4, -51], 1 / k, 'CORTE A-A · 1:' + escala, 98);
  corte.ancho = 256;
  const iso = grupo([65, 43], 1 / k, '3D sin escala', 102);
  const x = -45 + l / 2, fin = -45 + l;
  planta.linea([[-45, -b/2], [fin, -b/2], [fin, b/2], [-45, b/2], [-45, -b/2]]);
  dimension(planta, [-45, -b/2-6], [fin, -b/2-6], metros(d.largo), false, -5);
  dimension(planta, [-b/2, -51], [b/2, -51], metros(d.ancho), true, -4);
  const ys = filas(r).map(y => b/2 - y*k);
  ys.forEach((y, j) => {
    planta.linea([[x, y], [34, y]], agua);
    simbolo(planta, horizontal ? 19 : x, y, Math.min(3, b / (r.instaladas * 3)));
    const fila = (r.instaladas - 1 - 2*j) * 5;
    planta.linea([[34, y], [40, fila]], fino);
    planta.texto(50, fila - 1, j === r.instaladas - 1 ? 'Reserva' : 'B' + (j + 1));
  });
  planta.linea([[34, ys[0]], [34, ys.at(-1)]], metal);
  planta.linea([[34, ys.at(-1)], [34, -36], [55, -36]], metal);
  planta.texto(44, -42, 'Impulsión');
  planta.texto(-49, ys[0], 'A');
  planta.texto(24, ys[0]+5, 'A');
  if (vista === 'planta') return planta;

  const Y = cota => (cota - (cima + base)/2) * k - 3;
  const fondo = Y(r.cotaFondo), minimo = Y(d.cotaMinima), maximo = Y(nivelSuperior);
  const boca = fondo + d.holgura * k, eje = horizontal ? Y(d.cotaBomba) : maximo + 5;
  const toma = -68 + l/2, pared = -68 + l;
  // En pantalla y en la memoria los textos se agrandan: se separan las piezas para que no se pisen.
  const [retencion, compuerta, cola, xNivel] = vista ? [44, 92, 42, -124] : [24, 50, 0, -106];
  corte.linea([[-68, maximo+2], [-68, fondo], [pared, fondo], [pared, maximo+2]]);
  corte.linea([[-68, minimo], [pared, minimo]], agua);
  if (d.almacena) corte.linea([[-68, maximo], [pared, maximo]], agua, [3, 1]);
  if (acortada) {
    const y = (maximo + Math.max(minimo, horizontal ? eje : minimo)) / 2;
    for (const x of [-68, pared, ...(!horizontal ? [toma] : [])]) {
      corte.linea([[x-2,y-2],[x+2,y-2],[x+2,y+2],[x-2,y+2]], fino, undefined, '#FFFFFF');
      corte.linea([[x,y-2],[x-1.5,y-1],[x+1.5,y+1],[x,y+2]], fino);
    }
    corte.texto(-55, 34, 'Altura útil acortada · ' + metros(r.alturaUtil));
  }
  const niveles = [[maximo, 'Máx. ' + metros(r.cotaMaxima)], [minimo, 'Mín. ' + metros(d.cotaMinima)],
    [boca, 'Boca ' + metros(r.cotaFondo + d.holgura)], [fondo, 'Fondo ' + metros(r.cotaFondo)]];
  niveles.forEach(([y, nombre], j) => {
    const fila = vista ? 22 - 17*j : 16 - 13*j;
    corte.linea([[-68, y], [-75, y], [-85, fila], [-90, fila]], fino);
    corte.texto(xNivel, fila - 1, nombre);
  });
  corte.linea([[toma, boca], [toma, eje], [70+cola, eje], [76+cola, eje+6], [82+cola, eje+6]], metal);
  corte.linea([[86, eje+6], [91, eje+11], [116, eje+11]].map(([u, w]) => [u+cola, w]), metal);
  corte.linea([[81+cola, eje+3], [83+cola, eje+9]], fino);
  corte.linea([[85+cola, eje+3], [87+cola, eje+9]], fino);
  simbolo(corte, horizontal ? 0 : toma, horizontal ? eje : (minimo + boca)/2,
    horizontal ? 3.5 : Math.min(3, (minimo - boca) * .4, l/3));
  corte.texto(0, 34, horizontal ? 'Bomba · eje ' + metros(d.cotaBomba) : 'Bomba sumergible');
  corte.linea(horizontal ? [[0, 31], [0, eje+4]] : [[0,31], [toma+4, (minimo+boca)/2]], fino);
  for (const [u, nombre] of [[retencion, 'Retención'], [compuerta, 'Compuerta']]) {
    corte.linea([[u-3,eje-3],[u+3,eje+3],[u+3,eje-3],[u-3,eje+3],[u-3,eje-3]], metal);
    if (u === retencion) corte.linea([[u+4,eje-3],[u+4,eje+3]], metal);
    else corte.linea([[u,eje],[u,eje+5],[u-2,eje+5],[u+2,eje+5]], metal);
    const abajo = vista && u === retencion;
    corte.linea(abajo ? [[u,eje-5],[u,eje-9]] : [[u,eje+6],[u,31]], fino);
    corte.texto(u,abajo ? eje-14 : 34,nombre);
  }
  corte.texto(103 + cola, vista ? eje - 14 : 39, 'Llegada ' + metros(d.cotaLlegada));
  corte.texto(-43,-41,'Sumergencia ' + metros(d.sumergencia) + ' · Holgura ' + f(d.holgura*100) + ' cm');
  corte.texto(19,-41,horizontal ? 'Succión Ø ' + f(d.Ds*1000) + ' mm' : 'Succión integrada');
  corte.texto(83,-41,'Impulsión Ø ' + f(d.D*1000) + ' mm · L ' + metros(d.L));
  if (vista) return corte;
  dibujarIsometria(iso, modeloBombeo(r));
  iso.texto(0, -48, r.instaladas + ' unidades instaladas en paralelo · Una de reserva' + (acortada ? ' · Cámara acortada' : ''));
  const detalle = grupo([198, -38], 1/k, 'DETALLE DE ADMISIÓN · SIN ESCALA', 122);
  detalle.linea([[-31, 34], [-31, -36], [23, -36], [23, 34]]);
  detalle.linea([[-31, 18], [23, 18]], agua);
  detalle.texto(-20, 21, 'Nivel mínimo');
  detalle.linea([[-7, -17], [-7, 36], [17, 36]], metal);
  detalle.linea([[-1, -17], [-1, 30], [17, 30]], metal);
  if (horizontal) {
    detalle.linea([[-7,-17],[-12,-22],[4,-22],[-1,-17]], metal);
    detalle.texto(-4, -28, 'Boca de succión');
  } else {
    simbolo(detalle, -4, -10, 7);
    detalle.linea([[-7,-17],[-7,-22],[-1,-22],[-1,-17]], metal);
    detalle.texto(-4,-28,'Bomba sumergible');
  }
  for (const y of [18, -22, -36]) detalle.linea([[5,y],[35,y]], fino);
  dimension(detalle, [-22,32], [18,32], 'S = ' + metros(d.sumergencia), true, 5);
  dimension(detalle, [-36,32], [-22,32], '', true);
  detalle.texto(45,-30,f(d.holgura*100)+' cm');
  detalle.texto(0,-48, horizontal ? 'CNPS disponible ' + metros(r.cnps) + ' · Requerida ' + metros(d.cnpsRequerida)
    : 'Confirmar la instalación con el fabricante');
  detalle.texto(0,-55,'Fondo ' + metros(r.cotaFondo) + ' · Nivel mínimo ' + metros(d.cotaMinima));
  const { titulo, codigo } = TEXTOS.bombeo;
  return { titulo: titulo.toUpperCase(), subtitulo: 'Bomba ' + d.tipo + ' · Cotas en m', escala, distribucionPropia: true,
    grupos: [planta, corte, iso, detalle],
    filas: [['Caudal de bombeo', f(r.Qb) + ' L/s', true], ['Altura total', metros(r.Hb), true],
      ['Unidades en marcha / instaladas', r.enMarcha + ' / ' + r.instaladas], ['Por unidad', f(r.potenciaUnidad.kW) + ' kW'],
      ['Velocidad de impulsión', f(r.v) + ' m/s'], ['Presión en régimen', metros(r.regimen)],
      ['Ariete mín. / máx.', f(r.Hmin) + ' / ' + metros(r.Hmax)], ['Protección requerida', r.necesitaProteccion ? 'Sí' : 'No'],
      ['Volumen útil', f(r.volumen) + ' m³'], ['Verificación', r.cumple ? 'Cumple' : 'No cumple']],
    notas: ['NB 689:2004, cap. 7. Una unidad de reserva idéntica a las activas.',
      'Equipos y accesorios esquemáticos. Impulsión acortada. Diseño estructural no incluido.',
      'Grosores de línea según serie ISO 128 (0.18 / 0.35 / 0.70 mm).'],
    cajetin: { proyecto: meta.proyecto || 'Sistema de agua potable', elaborado: meta.usuario, contenido: titulo, lamina: codigo,
      ...datosRevision({ ...meta, hoja: 1, hojas: 1 }) } };
}

module.exports = { planoBombeo, modeloBombeo, laminaBombeoHtml: laminaAguaHtml, dxfBombeo: dxfAgua };
