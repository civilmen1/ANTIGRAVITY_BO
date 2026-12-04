const plantilla = require('./plantillaLamina');
const { geometria, extension, escalaNormalizada } = require('./seccion');

const fmt = (valor, decimales = 2) => Number(valor).toFixed(decimales);
const alturaModelo = (mm, escala) => mm * escala / 1000;
const limpiar = (valor) => String(valor ?? '').replace(/[\u0000-\u001F\u007F-\u009F\u2028\u2029]/g, ' ').trim();
const grupo = (codigo, valor) => String(codigo).padStart(3) + '\n' + valor + '\n';

function textosPapel(r, datos, escala) {
  // Mismo orden y contenido que la lámina PDF de FRAVA.
  const { Q, S, n, z, espesor } = r.entrada;
  const filas = [
    fmt(Q, 3) + ' m³/s', fmt(S * 1000) + ' ‰', fmt(n, 3), fmt(z),
    fmt(r.b) + ' m', fmt(r.y, 3) + ' m', fmt(r.yc, 3) + ' m',
    fmt(r.BL) + ' m', fmt(r.H) + ' m', fmt(r.V) + ' m/s', fmt(r.Fr), r.regimen,
  ];
  const notas = [
    'Cotas y niveles en metros, salvo indicación.',
    'Revestimiento: ' + r.revestimiento.nombre.toLowerCase() + ', espesor ' + fmt(espesor * 100, 1) + ' cm.',
    'Juntas de contracción cada 3.00 m con sello elastomérico (ver detalle).',
    'Subrasante compactada al 95 % del Proctor modificado.',
    'Ajustar a topografía y estudio de suelos del tramo.',
    'Plano tipo referencial: requiere revisión y firma de ingeniero civil habilitado.',
  ];
  return {
    SUBTITULO: 'Canal trapezoidal · flujo uniforme · Manning · Esc. 1:' + escala,
    ...Object.fromEntries(filas.map((valor, i) => ['F' + i, valor])),
    ...Object.fromEntries(notas.map((nota, i) => ['N' + i, (i + 1) + '. ' + nota])),
    JUNTA: 'losa e = ' + fmt(espesor * 100, 1) + ' cm · junta c/3.00 m',
    PROYECTO: (limpiar(datos.proyecto) || 'CANAL DE RIEGO').toUpperCase().slice(0, 60).trimEnd(),
    CONTENIDO: 'SECCIÓN TÍPICA DE CANAL ' + r.revestimiento.nombre.toUpperCase(),
    ELABORADO: limpiar(datos.usuario).slice(0, 34).trimEnd(),
    ESCALA: '1:' + escala,
    LAMINA: 'CR-01',
    FECHA: limpiar(datos.fecha) || new Date().toLocaleDateString('es-BO'),
  };
}

function entidadesModelo(r, escala, ex, vp, primerHandle, propietario) {
  let handle = primerHandle;
  const partes = [];
  const p = (...pares) => {
    for (let i = 0; i < pares.length; i += 2) partes.push(grupo(pares[i], pares[i + 1]));
  };
  const entidad = (tipo, capa, subclase, color) => {
    p(0, tipo, 5, (handle++).toString(16).toUpperCase(), 330, propietario, 100, 'AcDbEntity', 8, capa);
    if (color !== undefined) p(62, color);
    p(100, subclase);
  };
  const linea = (capa, [x1, y1], [x2, y2]) => {
    entidad('LINE', capa, 'AcDbLine');
    p(10, x1, 20, y1, 30, 0, 11, x2, 21, y2, 31, 0);
  };
  const polilinea = (capa, puntos, cerrada = false) => {
    entidad('LWPOLYLINE', capa, 'AcDbPolyline');
    p(90, puntos.length, 70, Number(cerrada));
    for (const [x, y] of puntos) p(10, x, 20, y);
  };
  const trama = (capa, puntos, color) => {
    entidad('HATCH', capa, 'AcDbHatch', color);
    p(10, 0, 20, 0, 30, 0, 210, 0, 220, 0, 230, 1, 2, 'SOLID',
      70, 1, 71, 0, 91, 1, 92, 3, 72, 0, 73, 1, 93, puntos.length);
    for (const [x, y] of puntos) p(10, x, 20, y);
    p(97, 0, 75, 0, 76, 1, 98, 0);
  };
  const mm = (valor) => alturaModelo(valor, escala);
  const texto = (capa, [x, y], valor, alto, alineacion = 1, giro = 0) => {
    entidad('TEXT', capa, 'AcDbText');
    p(10, x, 20, y, 30, 0, 40, mm(alto), 1, valor, 50, giro, 7, 'FRAVA',
      72, alineacion, 11, x, 21, y, 31, 0, 100, 'AcDbText', 73, 0);
  };

  const g = geometria(r);
  const revestimiento = [...g.exterior, ...g.interior.slice().reverse()];
  const agua = 'C-CANL-AGUA';
  const cotas = 'C-ANNO-DIMS';
  const anotaciones = 'C-ANNO-TEXT';
  trama('C-CANL-HTCH', revestimiento, 9);
  trama(agua, [g.agua[0], g.interior[1], g.interior[2], g.agua[1]], 151);
  polilinea('C-CANL-REVS', revestimiento, true);
  polilinea('C-TOPO-EXST', g.terrenoIzq);
  polilinea('C-TOPO-EXST', g.terrenoDer);
  linea(agua, ...g.agua);
  const nx = g.xi(g.y) * 0.45;
  const simbolo = mm(2.5);
  polilinea(agua, [[nx - simbolo / 2, g.y + simbolo], [nx + simbolo / 2, g.y + simbolo], [nx, g.y]], true);
  if (g.agua[1][0] - nx < mm(8)) {
    texto(agua, [nx, g.y + simbolo + mm(1)], 'N.A.', 2);
  } else {
    texto(agua, [nx + simbolo * 0.9, g.y + simbolo * 0.2], 'N.A.', 2, 0);
  }

  // Cotas descompuestas en líneas y texto para evitar bloques anónimos DIMENSION.
  const cota = (a, b, offsetMm, rotulo, lado) => {
    const off = mm(offsetMm);
    const vertical = lado === 'izquierda' || lado === 'derecha';
    const desplazar = ([x, y]) => vertical ? [x + off, y] : [x, y + off];
    const A = desplazar(a);
    const B = desplazar(b);
    linea(cotas, a, A);
    linea(cotas, b, B);
    linea(cotas, A, B);
    const t = mm(1.5) / (2 * Math.SQRT2);
    for (const [x, y] of [A, B]) linea(cotas, [x - t, y - t], [x + t, y + t]);
    const x = (A[0] + B[0]) / 2;
    const y = (A[1] + B[1]) / 2;
    if (lado === 'derecha') texto(cotas, [x + mm(2.1), y - mm(0.9)], rotulo, 2.5, 0);
    else if (lado === 'izquierda') texto(cotas, [x - mm(1.35), y], rotulo, 2.5, 1, 90);
    else texto(cotas, [x, y + mm(lado === 'abajo' ? -3.75 : 1.35)], rotulo, 2.5);
  };
  cota([-g.b / 2, -g.e], [g.b / 2, -g.e], -6, 'b = ' + fmt(g.b), 'abajo');
  cota(g.interior[0], g.interior[3], 6, 'T = ' + fmt(g.b + 2 * g.z * g.H), 'arriba');
  cota([ex.xmin, 0], [ex.xmin, g.H], -6, 'H = ' + fmt(g.H), 'izquierda');
  cota([ex.xmax, 0], [ex.xmax, g.y], 8, 'y = ' + fmt(g.y), 'derecha');
  cota([ex.xmax, g.y], [ex.xmax, g.H], 8, 'BL = ' + fmt(g.H - g.y), 'derecha');
  texto(cotas, [-g.xi(g.H * 0.55) - mm(6), g.H * 0.55], g.z > 0 ? '1 : ' + fmt(g.z) : 'vertical', 2.55, 2);
  texto(cotas, [0, -g.e - mm(16)], 'revestimiento e = ' + fmt(g.e * 100, 1) + ' cm', 2.4);
  // En escalas reducidas, alinea los rótulos hacia afuera de las extensiones de T.
  const caminoCorto = g.camino < mm(44);
  const xCamino = g.xo(g.H) + (caminoCorto ? mm(1) : g.camino / 2);
  const xBanqueta = -g.xo(g.H) - g.banqueta / 2;
  const banquetaCorta = -g.xi(g.H) - xBanqueta < mm(7);
  texto(cotas, [xCamino, g.H + mm(2.5)], 'camino de servicio ' + fmt(g.camino, 1) + ' m · 2%', 2.25, caminoCorto ? 0 : 1);
  texto(cotas, [banquetaCorta ? -g.xi(g.H) - mm(1) : xBanqueta, g.H + mm(2.5)], 'banqueta', 2.25, banquetaCorta ? 2 : 1);

  const xBarra = ex.xmin + ex.w / 2 - mm(vp.w / 2 - 6);
  const yMin = ex.ymin + ex.h / 2 - mm(vp.h / 2);
  const yBarra = Math.max(ex.ymin - mm(30), yMin + mm(6));
  for (let tramo = 0; tramo < 4; tramo++) {
    const x = xBarra + tramo * 0.25;
    const yTop = yBarra + mm(1.6);
    const rect = [[x, yBarra], [x + 0.25, yBarra], [x + 0.25, yTop], [x, yTop]];
    if (tramo % 2 === 0) trama(anotaciones, rect);
    polilinea(anotaciones, rect, true);
  }
  texto(anotaciones, [xBarra, yBarra - mm(4)], '0', 2.2, 0);
  texto(anotaciones, [xBarra + 1, yBarra - mm(4)], '1 m', 2.2);
  return { entidades: partes.join(''), siguiente: handle.toString(16).toUpperCase() };
}

function dxfLamina(r, meta = {}) {
  const { vp, msp, handseed, centinelas } = plantilla.meta;
  const escala = escalaNormalizada(r, vp.w - 30, vp.h - 45);
  const ex = extension(r);
  const ventana = { vh: alturaModelo(vp.h, escala), vcx: ex.xmin + ex.w / 2, vcy: ex.ymin + ex.h / 2 };
  const valores = textosPapel(r, meta, escala);
  let dxf = plantilla.dxf.replace(/^__(.+)__$/gm, (token, nombre) => {
    if (!Object.hasOwn(valores, nombre)) throw new Error('Token DXF sin valor: ' + token);
    return valores[nombre];
  });
  for (const [clave, centinela] of Object.entries(centinelas)) {
    dxf = dxf.replace('\n' + centinela + '\n', '\n' + ventana[clave] + '\n');
  }

  const modelo = entidadesModelo(r, escala, ex, vp, parseInt(handseed, 16), msp);
  const inicio = dxf.indexOf(grupo(0, 'SECTION') + grupo(2, 'ENTITIES'));
  const fin = dxf.indexOf(grupo(0, 'ENDSEC'), inicio);
  if (inicio < 0 || fin < 0) throw new Error('La plantilla DXF no tiene una sección ENTITIES válida');
  dxf = dxf.slice(0, fin) + modelo.entidades + dxf.slice(fin);
  const seed = grupo(9, '$HANDSEED');
  dxf = dxf.replace(seed + grupo(5, handseed), seed + grupo(5, modelo.siguiente));
  return { escala, dxf };
}

module.exports = { dxfLamina };
