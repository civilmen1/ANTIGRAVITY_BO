const { textoEscala, segmentosEscala } = require('./laminaA3');
const plantilla = require('./plantillaLamina');
const { anotarSeccion, escalaNormalizada, extension, geometria, notasLamina, filasLamina, contenidoLamina, nombreCanal, posicionNivelAgua } = require('./seccion');

const fmt = (x, d = 2) => Number(x).toFixed(d);
const alturaModelo = (mm, s) => mm * s / 1000;
const limpiar = (valor) => String(valor ?? '').replace(/[\x00-\x1f\x7f-\x9f\u2028\u2029]/g, ' ').trim();
const grupos = (...pares) => pares.map((valor, i) =>
  i % 2 === 0 ? String(valor).padStart(3) : String(valor)).join('\n') + '\n';
const xy = ([x, y], codigo = 10) => [codigo, x, codigo + 10, y];
const xyz = (p, codigo = 10) => [...xy(p, codigo), codigo + 20, 0];

function dibujoModelo(emitir, mm) {
  const linea = (capa, a, b) => emitir('LINE', capa, 100, 'AcDbLine', ...xyz(a), ...xyz(b, 11));
  const polilinea = (capa, puntos, cerrada = false, atributos = []) => emitir('LWPOLYLINE', capa,
    ...atributos, 100, 'AcDbPolyline', 90, puntos.length, 70, Number(cerrada), ...puntos.flatMap((p) => xy(p)));
  const hatch = (capa, puntos, color, hueco, colorRGB) => {
    const lazo = (vertices, externo) => [
      92, externo ? 3 : 2, 72, 0, 73, 1, 93, vertices.length, ...vertices.flatMap((p) => xy(p)), 97, 0,
    ];
    emitir('HATCH', capa, 62, color, ...(colorRGB == null ? [] : [420, colorRGB]), 100, 'AcDbHatch',
      ...xyz([0, 0]), 210, 0, 220, 0, 230, 1, 2, 'SOLID', 70, 1, 71, 0, 91, hueco ? 2 : 1,
      ...lazo(puntos, true), ...(hueco ? lazo(hueco, false) : []), 75, 0, 76, 1, 98, 0);
  };
  const texto = (capa, p, valor, h, alineacion = 1, giro = 0) => emitir('TEXT', capa,
    100, 'AcDbText', ...xyz(p), 40, mm(h), 1, valor, 50, giro, 7, 'FRAVA',
    72, alineacion, ...xyz(p, 11), 100, 'AcDbText');

  return { linea, polilinea, hatch, texto };
}

function entidadesModelo(r, s, ex, vp, emitir) {
  const g = geometria(r);
  const mm = (valor) => alturaModelo(valor, s);
  const derecha = ex.xmin + ex.w / 2 + mm(vp.w / 2);
  const { linea, polilinea, hatch, texto } = dibujoModelo(emitir, mm);
  const agua = 'C-CANL-AGUA';
  const cotas = 'C-ANNO-DIMS';
  const revestimiento = 'C-CANL-REVS';
  if (g.perfilMembrana.length) {
    polilinea(revestimiento, g.perfilMembrana, false, [62, g.material.aci, 420, 0, 370, 70]);
  } else if (g.e) {
    const anillo = g.circular ? g.exterior.slice(0, -1) : g.anillo;
    const hueco = g.circular ? g.interior.slice(0, -1) : undefined;
    hatch('C-CANL-HTCH', anillo, g.material.aci, hueco);
    const estilo = g.material.discontinuo ? [6, 'DASHED', 48, mm(0.5)] : [];
    polilinea(revestimiento, anillo, true, estilo);
    if (hueco) polilinea(revestimiento, hueco, true, estilo);
  } else {
    polilinea('C-TOPO-EXST', g.interior, g.circular);
  }
  hatch(agua, g.mojada, 151, undefined, 0xD8EAF6); // C.aguaClara (tema.js)
  linea(agua, ...g.agua);
  const na = mm(2.5);
  const nx = posicionNivelAgua(g, na, mm(2));
  polilinea(agua, [[nx - na / 2, g.y + na], [nx + na / 2, g.y + na], [nx, g.y]], true);
  texto(agua, [nx + na * 0.9, g.y + na * 0.2], 'N.A.', 2, 0);
  polilinea('C-TOPO-EXST', g.terrenoIzq);
  polilinea('C-TOPO-EXST', g.terrenoDer);

  // Las cotas se editan como líneas y texto. DIMENSION requeriría bloques anónimos.
  const cota = (a, b, off, valor, vertical, lado) => {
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
    const th = 3; // Altura base de la lámina PDF para los desplazamientos.
    if (lado === 'der') {
      // Si falta margen a la derecha, coloca el rótulo al otro lado de la línea de cota.
      const dx = mm(th * 0.7);
      const altura = 2.5;
      const anchoMax = mm(valor.length * altura);
      const aDerecha = x + dx + anchoMax <= derecha;
      texto(cotas, [x + (aDerecha ? dx : -dx), y - mm(th * 0.3)], valor, altura, aDerecha ? 0 : 2);
    } else if (lado === 'abajo') texto(cotas, [x, y - mm(th * 1.25)], valor, 2.5);
    else if (vertical) texto(cotas, [x - mm(th * 0.45), y], valor, 2.5, 1, 90);
    else texto(cotas, [x, y + mm(th * 0.45)], valor, 2.5);
  };
  anotarSeccion(g, mm(1), cota, (p, valor, { anchor, factor }) =>
    texto(cotas, p, valor, 3 * factor, anchor === 'end' ? 2 : 1));

  const x = ex.xmin + ex.w / 2 - mm(vp.w / 2 - 6);
  const y = Math.max(ex.ymin - mm(30), ex.ymin + ex.h / 2 - mm(vp.h / 2 - 6));
  dibujarBarra({ hatch, polilinea, texto }, [x, y], 1, mm(1));
}

function dibujarBarra({ hatch, polilinea, texto }, [x, y], largo, unidadMm) {
  const capa = 'C-ANNO-TEXT';
  for (const { puntos, relleno } of segmentosEscala(x, y, largo, 1.6 * unidadMm)) {
    if (relleno) hatch(capa, puntos, 7);
    polilinea(capa, puntos, true);
  }
  texto(capa, [x, y - 3.4 * unidadMm], '0', 2.2, 0);
  texto(capa, [x + largo, y - 3.4 * unidadMm], `${largo} m`, 2.2);
}

function dxfLamina(r, meta = {}) {
  const { vp } = plantilla.meta;
  const escala = escalaNormalizada(r, vp.w - 30, vp.h - 45);
  const ex = extension(r);
  return dxfLaminaComun({
    titulo: 'SECCIÓN TÍPICA',
    subtitulo: `Canal ${nombreCanal(r.seccion)} · flujo uniforme · Manning · Esc. 1:${escala}`,
    filas: filasLamina(r), notas: notasLamina(r), extension: ex, escala,
    cajetin: { proyecto: meta.proyecto, contenido: contenidoLamina(r), elaborado: meta.usuario,
      lamina: 'CR-01', fecha: meta.fecha },
    conJunta: r.entrada.revestimiento === 'concreto',
    junta: `losa e = ${fmt(r.entrada.espesor * 100, 1)} cm · junta c/3.00 m`,
    entidades: (emitir) => entidadesModelo(r, escala, ex, vp, emitir),
  });
}

function dxfLaminaComun({ titulo, subtitulo, filas, notas, cajetin, extension: ex, escala,
  entidades, conJunta = false, junta = '' }) {
  const { vp, msp, handseed, centinelas, capaJunta } = plantilla.meta;
  const s = escala === 'S/E' ? 1000 : escala.escalaH ?? escala;
  const valores = {
    TITULO: titulo, SUBTITULO: subtitulo, JUNTA: junta,
    PROYECTO: (limpiar(cajetin.proyecto) || 'CANAL DE RIEGO').toUpperCase().slice(0, 60),
    CONTENIDO: cajetin.contenido, ELABORADO: limpiar(cajetin.elaborado).slice(0, 34),
    ESCALA: textoEscala(escala), LAMINA: cajetin.lamina,
    FECHA: limpiar(cajetin.fecha) || new Date().toLocaleDateString('es-BO'),
  };
  for (let i = 0; i < 14; i++) {
    [valores[`L${i}`], valores[`F${i}`]] = filas[i] ?? ['', ''];
  }
  for (let i = 0; i < 6; i++) valores[`N${i}`] = notas[i] ? `${i + 1}. ${notas[i]}` : '';

  let base = plantilla.dxf;
  if (!conJunta) {
    // Omite las entidades de la junta, incluso si se abre el plano con todas las capas visibles.
    const marcaCapa = '\n' + grupos(8, capaJunta);
    base = base.split(/(?=^  0\n)/m).filter((registro) => !registro.includes(marcaCapa)).join('');
  }
  let dxf = base.replace(centinelas.vh, alturaModelo(vp.h, s))
    .replace(centinelas.vcx, ex.xmin + ex.w / 2)
    .replace(centinelas.vcy, ex.ymin + ex.h / 2)
    .replace(centinelas.alturaEscala, typeof escala === 'object' ? Math.min(2.6, 50 / valores.ESCALA.length) : 4.0)
    .replace(/__([^\r\n]+?)__/g, (token, clave) => {
      if (!Object.hasOwn(valores, clave)) throw new Error(`Marca sin resolver en la lámina DXF: ${token}`);
      return limpiar(valores[clave]);
    });

  let handle = parseInt(handseed, 16);
  const hex = (n) => n.toString(16).toUpperCase();
  const registros = [];
  entidades((tipo, capa, ...datos) => registros.push(
    grupos(0, tipo, 5, hex(handle++), 330, msp, 100, 'AcDbEntity', 8, capa, ...datos)));
  const inicio = dxf.indexOf(grupos(0, 'SECTION', 2, 'ENTITIES'));
  const fin = dxf.indexOf(grupos(0, 'ENDSEC'), inicio);
  dxf = (dxf.slice(0, fin) + registros.join('') + dxf.slice(fin))
    .replace(grupos(9, '$HANDSEED', 5, handseed), grupos(9, '$HANDSEED', 5, hex(handle)));
  return { escala, dxf };
}

module.exports = { dxfLamina, dxfLaminaComun, dibujoModelo, dibujarBarra };
