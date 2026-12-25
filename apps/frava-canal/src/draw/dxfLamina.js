const { textoEscala, lineasNotas, PASO_NOTAS, ALTURA_NOTAS, alturasFila, ORIGEN_VISTAS, cuadroRevisiones } = require('./laminaA3');
const plantilla = require('./plantillaLamina');
const limpiar = (valor) => String(valor ?? '').replace(/[\x00-\x1f\x7f-\x9f\u2028\u2029]/g, ' ').trim();
const grupos = (...pares) => pares.map((valor, i) =>
  i % 2 === 0 ? String(valor).padStart(3) : String(valor)).join('\n') + '\n';
const xy = ([x, y], codigo = 10) => [codigo, x, codigo + 10, y];
const xyz = (p, codigo = 10) => [...xy(p, codigo), codigo + 20, 0];

function dibujoDxf(emitir, mm, anchoTexto = 1) {
  const polilinea = (capa, puntos, cerrada = false, atributos = [], medida) => emitir('LWPOLYLINE', capa,
    ...atributos, 100, 'AcDbPolyline', 90, puntos.length, 70, Number(cerrada), ...puntos.flatMap((p) => xy(p)),
    ...(medida === undefined ? [] : [1001, 'FRAVA', 1000, 'b', 1040, medida]));
  const hatch = (capa, puntos, color, hueco, colorRGB) => {
    const lazo = (vertices, externo) => [
      92, externo ? 3 : 2, 72, 0, 73, 1, 93, vertices.length, ...vertices.flatMap((p) => xy(p)), 97, 0,
    ];
    emitir('HATCH', capa, 62, color, ...(colorRGB == null ? [] : [420, colorRGB]), 100, 'AcDbHatch',
      ...xyz([0, 0]), 210, 0, 220, 0, 230, 1, 2, 'SOLID', 70, 1, 71, 0, 91, hueco ? 2 : 1,
      ...lazo(puntos, true), ...(hueco ? lazo(hueco, false) : []), 75, 0, 76, 1, 98, 0);
  };
  const texto = (capa, p, valor, h, alineacion = 1, giro = 0, negrita = false) => emitir('TEXT', capa,
    100, 'AcDbText', ...xyz(p), 40, mm(h), ...(anchoTexto === 1 ? [] : [41, anchoTexto]), 1, valor, 50, giro, 7, negrita ? 'LiberationSans-Bold' : 'FRAVA',
    72, alineacion, ...xyz(p, 11), 100, 'AcDbText');

  return { polilinea, hatch, texto };
}

function dxfLamina(r, meta = {}) {
  return dxfLaminaComun(require('./planos').datosCanal(r, meta));
}

function dxfLaminaComun({ vinietas = false, alturaFila = 2.5, complemento, titulo, subtitulo, filas, notas, cajetin, escala, grupos: vistas }) {
  const { vp, hoja, margen, msp, psp, handseed, centinelas } = plantilla.meta;
  const valores = {
    TITULO: titulo, SUBTITULO: subtitulo,
    PROYECTO: (limpiar(cajetin.proyecto) || 'CANAL DE RIEGO').toUpperCase().slice(0, 60),
    CONTENIDO: cajetin.contenido, ELABORADO: limpiar(cajetin.elaborado).slice(0, 34),
    ESCALA: textoEscala(escala), LAMINA: cajetin.lamina,
    HOJA: `HOJA ${cajetin.hoja} DE ${cajetin.hojas}`,
    REV: cajetin.revision, VERSION: `FRAVA Canal v${cajetin.version}`,
    FECHA: limpiar(cajetin.fecha) || new Date().toLocaleDateString('es-BO'),
  };
  for (let i = 0; i < 14; i++) {
    [valores[`L${i}`], valores[`F${i}`]] = filas[i] ?? ['', ''];
  }

  let handle = parseInt(handseed, 16);
  const hex = (n) => n.toString(16).toUpperCase();
  let base = plantilla.dxf;
  const registros = [];
  let posicion = 0;
  const [origenX, origenY] = ORIGEN_VISTAS;
  const papelX = (x) => x - margen;
  const papelY = (y) => hoja[1] - margen - y;
  const puntoPapel = ([x, y]) => [papelX(x), papelY(y)];
  const emitirPapel = (tipo, capa, ...datos) => registros.push(
    grupos(0, tipo, 5, hex(handle++), 330, psp, 100, 'AcDbEntity', 67, 1, 8, capa, ...datos));
  const papel = dibujoDxf(emitirPapel, (mm) => mm, complemento ? .75 : 1);
  if (complemento) {
    for (const pts of complemento.lineas) papel.polilinea('C-ANNO-DIMS', pts.map(puntoPapel));
    for (const { p, valor, h, alineacion } of complemento.textos) {
      papel.texto('C-ANNO-TEXT', puntoPapel(p), valor, h, alineacion);
    }
  }
  const cuadro = cuadroRevisiones(cajetin.revisiones, hoja[0] - margen - 180, hoja[1] - margen - 34, complemento);
  for (const puntos of cuadro.lineas) papel.polilinea('C-ANNO-TTLB', puntos.map(puntoPapel));
  for (const { p, valor } of cuadro.textos) papel.texto('C-ANNO-TEXT', puntoPapel(p), limpiar(valor), complemento ? 2.5 : 2, 0);
  // Las anotaciones de la tabla acompañan al dibujo en el modelo, sin
  // crear una ventana ni asignar una escala a la propia tabla.
  for (const tabla of vistas.filter(v => v.tabla)) {
    const iso = vistas.find(v => v.rotulos[0].valor === 'VISTA ISOMÉTRICA');
    const limites = (j, campo) => {
      const min = Math.min(...[iso, tabla].map(v => v.centro[j] - v[campo] / 2));
      const max = Math.max(...[iso, tabla].map(v => v.centro[j] + v[campo] / 2));
      return [(min + max) / 2, max - min];
    };
    const [x, ancho] = limites(0, 'ancho'), [y, alto] = limites(1, 'alto');
    const conjunto = { ...iso, centro: [x, y], ancho, alto,
      trazos: [...iso.trazos, ...tabla.trazos], rotulos: [...iso.rotulos, ...tabla.rotulos] };
    vistas = vistas.filter(v => v !== tabla).map(v => v === iso ? conjunto : v);
  }
  const nuevaVista = /^  0\nVIEWPORT\n[\s\S]*?(?=^  0\n)/gm;
  base = base.replace(nuevaVista, (registro) => {
    if (!registro.includes(centinelas.vh)) return registro;
    return vistas.map(({ centro: [x, y], ancho, alto, factor, trazos, rotulos }, i) => {
      const anchoModelo = ancho * factor;
      const centroModelo = posicion + anchoModelo / 2;
      const modelo = ([px, py]) => [centroModelo + (px - x) * factor, (py - y) * factor];
      posicion += anchoModelo * 1.2;
      const emitir = (tipo, capa, ...datos) => registros.push(
        grupos(0, tipo, 5, hex(handle++), 330, msp, 100, 'AcDbEntity', 8, capa, ...datos));
      const { hatch, polilinea, texto } = dibujoDxf(emitir, (mm) => mm * factor, complemento ? .75 : 1);
      for (const { puntos, capa, trazo, relleno, color, contorno, hueco, linetype, medida } of trazos) {
        if (relleno) {
          const material = capa === 'C-CANL-REVS' || capa === 'C-CANL-JNTA';
          const capaRelleno = material && capa !== 'C-CANL-JNTA' ? 'C-CANL-HTCH' : capa;
          const fill = color ?? (material ? '#CED4D9' : '#D8EAF6');
          hatch(capaRelleno, puntos.map(modelo), 151, hueco?.map(modelo), parseInt(fill.slice(1), 16));
          continue;
        }
        polilinea(capa, puntos.map(modelo), false, [
          ...(trazo ? [6, linetype ?? 'DASHED'] : []),
          ...(contorno ? [420, parseInt(contorno.slice(1), 16)] : []),
        ], medida);
      }
      for (const { p, valor, h, capa, alineacion, giro, negrita } of rotulos) {
        texto(capa, modelo(p), limpiar(valor), h, alineacion, giro, negrita);
      }
      return registro.replace(/  5\n[^\n]+\n/, grupos(5, hex(handle++)))
        .replace(grupos(10, papelX(vp.cx).toFixed(1)), grupos(10, papelX(origenX + x)))
        .replace(grupos(20, papelY(vp.cy).toFixed(1)), grupos(20, papelY(origenY - y)))
        .replace(grupos(40, vp.w.toFixed(1)), grupos(40, ancho))
        .replace(grupos(41, vp.h.toFixed(1)), grupos(41, alto))
        .replace(grupos(68, 2), grupos(68, i + 2))
        .replace(grupos(69, 3), grupos(69, i + 2))
        .replace(centinelas.vh, alto * factor)
        .replace(centinelas.vcx, centroModelo)
        .replace(centinelas.vcy, 0);
    }).join('');
  });
  const lineas = lineasNotas(notas, complemento ? 2.5 : ALTURA_NOTAS, vinietas);
  base = base.replace(/^  0\nTEXT\n[\s\S]*?(?=^  0\n)/gm, (registro) => {
    if (registro.includes('__N0__')) {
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
    return fila ? registro : '';
  });
  if (complemento) {
    base = base.replace(/^  0\n(?:TEXT|ATTRIB|ATTDEF)\n[\s\S]*?(?=^  0\n)/gm, registro => {
      const campo = registro.match(/  1\n([^\n]*)/)?.[1];
      const altura = /^__[LF]\d+__$/.test(campo) ? alturaFila : campo === 'FRAVA' ? 7 : campo === '__TITULO__' ? 5
        : campo === 'NOTAS' || campo?.startsWith('CUADRO DE') ? 3.5 : 2.5;
      return registro.replace(/ 40\n[^\n]+\n/, grupos(40, altura));
    });
  }
  let dxf = base.replace(centinelas.alturaEscala, typeof escala === 'object'
    ? Math.max(2, Math.min(2.6, 50 / valores.ESCALA.length)) : 4.0)
    .replace(/__([^\r\n]+?)__/g, (token, clave) => {
      if (!Object.hasOwn(valores, clave)) throw new Error(`Marca sin resolver en la lámina DXF: ${token}`);
      return limpiar(valores[clave]);
    });

  const inicio = dxf.indexOf(grupos(0, 'SECTION', 2, 'ENTITIES'));
  const fin = dxf.indexOf(grupos(0, 'ENDSEC'), inicio);
  dxf = (dxf.slice(0, fin) + registros.join('') + dxf.slice(fin))
    .replace(grupos(9, '$HANDSEED', 5, handseed), grupos(9, '$HANDSEED', 5, hex(handle)));
  return { escala, dxf };
}

module.exports = { dxfLamina, dxfLaminaComun };
