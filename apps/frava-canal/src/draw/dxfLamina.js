const { textoEscala, segmentosEscala, lineasNotas, EXTENSION_INFERIOR, PASO_NOTAS, ALTURA_NOTAS, alturasFila } = require('./laminaA3');
const EXTENSION_SUPERIOR = 16;
const plantilla = require('./plantillaLamina');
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
  const texto = (capa, p, valor, h, alineacion = 1, giro = 0, negrita = false) => emitir('TEXT', capa,
    100, 'AcDbText', ...xyz(p), 40, mm(h), 1, valor, 50, giro, 7, negrita ? 'LiberationSans-Bold' : 'FRAVA',
    72, alineacion, ...xyz(p, 11), 100, 'AcDbText');

  return { linea, polilinea, hatch, texto };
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
  return dxfLaminaComun(require('./planos').datosCanal(r, meta));
}

function dxfLaminaComun({ titulo, subtitulo, filas, notas, cajetin, extension: ex, escala,
  entidades, conJunta = false, junta = '', laminaCompleta = false }) {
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

  let handle = parseInt(handseed, 16);
  const hex = (n) => n.toString(16).toUpperCase();
  let base = plantilla.dxf;
  const altoVentana = vp.h + (laminaCompleta ? EXTENSION_INFERIOR + EXTENSION_SUPERIOR : 0);
  const centroVentana = (EXTENSION_SUPERIOR - EXTENSION_INFERIOR) / 2;
  if (laminaCompleta) {
    const capa = grupos(0, 'LAYER', 5, hex(handle++), 330, '1', 100, 'AcDbSymbolTableRecord',
      100, 'AcDbLayerTableRecord', 2, 'C-ANNO-ISOM', 70, 0, 62, 7, 6, 'CONTINUOUS');
    base = base.replace(grupos(0, 'TABLE', 2, 'LAYER', 5, '1', 330, '0', 100, 'AcDbSymbolTable', 70, 11),
      grupos(0, 'TABLE', 2, 'LAYER', 5, '1', 330, '0', 100, 'AcDbSymbolTable', 70, 12) + capa);
    base = base.replace(/^  0\nVIEWPORT\n[\s\S]*?(?=^  0\n)/gm, (registro) =>
      registro.includes(grupos(68, 2)) ? registro
        .replace(grupos(20, '172.0'), grupos(20, 172 + centroVentana))
        .replace(grupos(41, vp.h.toFixed(1)), grupos(41, altoVentana)) : registro);
    const lineas = lineasNotas(notas);
    base = base.replace(/^  0\nTEXT\n[\s\S]*?(?=^  0\n)/gm, (registro) => {
      const marcaNota = registro.match(/__N(\d+)__/);
      if (marcaNota) {
        if (marcaNota[1] !== '0') return '';
        return lineas.map((valor, i) => {
          const y = 40 - PASO_NOTAS * i;
          return registro.replace(grupos(20, '40.0'), grupos(20, y)).replace(grupos(21, '40.0'), grupos(21, y))
            .replace(grupos(40, '2.5'), grupos(40, ALTURA_NOTAS)).replace(/  5\n[^\n]+\n/, grupos(5, hex(handle++)))
            .replace('__N0__', () => limpiar(valor));
        }).join('');
      }
      const campo = registro.match(/__([LF])(\d+)__/);
      if (!campo) return registro;
      const [, columna, indice] = campo;
      const fila = filas[indice];
      if (!fila) return registro;
      const [, , destacado] = fila;
      if (destacado) registro = registro.replace(grupos(7, 'FRAVA'), grupos(7, 'LiberationSans-Bold'));
      const alto = alturasFila(fila)[columna === 'L' ? 0 : 1];
      return registro.replace(grupos(40, 2.6), grupos(40, alto));
    });
    base = base.replace(/^  0\nLINE\n[\s\S]*?(?=^  0\n)/gm, (registro) => {
      const separador = registro.match(/ 10\n280\.0\n 20\n([\d.]+)\n 30\n0\.0\n 11\n396\.0\n 21\n\1\n/);
      if (!separador) return registro;
      const fila = filas[Math.round((249.2 - Number(separador[1])) / 6.2)];
      return fila?.[2] ? registro.replace(grupos(100, 'AcDbLine'), grupos(370, 40, 100, 'AcDbLine')) : fila ? registro : '';
    });
  }
  if (!conJunta) {
    // Omite las entidades de la junta, incluso si se abre el plano con todas las capas visibles.
    const marcaCapa = '\n' + grupos(8, capaJunta);
    base = base.split(/(?=^  0\n)/m).filter((registro) => !registro.includes(marcaCapa)).join('');
  }
  let dxf = base.replace(centinelas.vh, alturaModelo(altoVentana, s))
    .replace(centinelas.vcx, ex.xmin + ex.w / 2)
    .replace(centinelas.vcy, laminaCompleta ? alturaModelo(centroVentana, s) : ex.ymin + ex.h / 2)
    .replace(centinelas.alturaEscala, typeof escala === 'object' ? Math.min(2.6, 50 / valores.ESCALA.length) : 4.0)
    .replace(/__([^\r\n]+?)__/g, (token, clave) => {
      if (!Object.hasOwn(valores, clave)) throw new Error(`Marca sin resolver en la lámina DXF: ${token}`);
      return limpiar(valores[clave]);
    });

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
