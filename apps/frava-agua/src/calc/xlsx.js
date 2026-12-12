const { unzipSync, zipSync, strFromU8, strToU8 } = require('fflate');

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const HOJA = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PAQUETE = 'http://schemas.openxmlformats.org/package/2006';
const MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
const INVALIDO = 'El archivo no es un libro de Excel (.xlsx). Si es .xls, guárdalo como .xlsx o CSV.';

const entidades = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decodificar = (xml) => xml.replace(/&(amp|lt|gt|quot|apos|#\d+|#x[\da-fA-F]+);/g,
  (_, entidad) => {
    if (entidad[0] !== '#') return entidades[entidad];
    return String.fromCodePoint(entidad[1] === 'x' ? parseInt(entidad.slice(2), 16) : Number(entidad.slice(1)));
  });
const escapar = (valor) => String(valor).replace(/[&<>"']/g,
  (caracter) => '&' + Object.keys(entidades).find((nombre) => entidades[nombre] === caracter) + ';');

function etiquetas(xml, nombre) {
  const prefijo = '(?:[\\w.-]+:)?';
  const patron = new RegExp(
    `<${prefijo}${nombre}(?=[\\s/>])([^>]*?)(?:\\s*/>|>([\\s\\S]*?)</${prefijo}${nombre}\\s*>)`, 'g',
  );
  return [...xml.matchAll(patron)].map(([, atributos, cuerpo]) => ({
    atributos: Object.fromEntries([...atributos.matchAll(/([^\s=]+)\s*=\s*(["'])(.*?)\2/g)]
      .map(([, clave, , valor]) => [clave, decodificar(valor)])),
    cuerpo: cuerpo ?? '',
  }));
}

const textoRico = (xml) => etiquetas(xml.replace(/<(?:[\w.-]+:)?rPh\b[^>]*>[\s\S]*?<\/(?:[\w.-]+:)?rPh>/g, ''), 't')
  .map(({ cuerpo }) => decodificar(cuerpo)).join('');

function letraColumna(indice) {
  let letra = '';
  for (let n = indice + 1; n > 0; n = Math.floor((n - 1) / 26)) {
    letra = String.fromCharCode(65 + (n - 1) % 26) + letra;
  }
  return letra;
}

function indiceColumna(letras) {
  return [...letras.toUpperCase()].reduce((n, letra) => n * 26 + letra.charCodeAt(0) - 64, 0) - 1;
}

function numeroDecimal(valor) {
  const n = Number(valor);
  if (!Number.isFinite(n)) return '';
  const [mantisa, exponente = '0'] = Math.abs(n).toString().split('e');
  const [entero, fraccion = ''] = mantisa.split('.');
  const digitos = entero + fraccion;
  const separacion = entero.length + Number(exponente);
  const signo = n < 0 ? '-' : '';
  if (separacion >= digitos.length) return signo + digitos.padEnd(separacion, '0');
  const parteEntera = separacion > 0 ? digitos.slice(0, separacion) : '0';
  const decimales = '0'.repeat(Math.max(0, -separacion)) + digitos.slice(Math.max(0, separacion));
  if (decimales.length <= 10) return signo + parteEntera + '.' + decimales;

  // Redondea solo cuando la representación decimal tiene más de diez posiciones.
  const redondeado = n.toFixed(10).replace(/0+$/, '').replace(/\.$/, '');
  return redondeado === '-0' ? '0' : redondeado;
}

function rutaRelacion(destino) {
  const partes = [];
  for (const parte of (destino.startsWith('/') ? destino : 'xl/' + destino).split('/')) {
    if (parte === '..') partes.pop();
    else if (parte && parte !== '.') partes.push(parte);
  }
  return partes.join('/');
}

function leerXlsx(bytes, nombreHoja = 'PUNTOS') {
  try {
    const libroRuta = 'xl/workbook.xml';
    const relacionesRuta = 'xl/_rels/workbook.xml.rels';
    const archivosLibro = unzipSync(bytes, { filter: ({ name }) => name === libroRuta || name === relacionesRuta });
    const libro = etiquetas(strFromU8(archivosLibro[libroRuta]), 'workbook')[0];
    const hojas = etiquetas(libro.cuerpo, 'sheet').map(({ atributos }) => atributos);
    const hoja = hojas.find(({ name }) => name.toUpperCase() === nombreHoja.toUpperCase()) ?? hojas[0];
    const relaciones = etiquetas(strFromU8(archivosLibro[relacionesRuta]), 'Relationship').map(({ atributos }) => atributos);
    const idRelacion = Object.keys(hoja).find((nombre) => nombre.endsWith(':id'));
    const relacion = relaciones.find(({ Id, Type }) => Id === hoja[idRelacion] && Type.endsWith('/worksheet'));
    const ruta = rutaRelacion(relacion.Target);
    const compartidas = relaciones.find(({ Type }) => Type.endsWith('/sharedStrings'));
    const rutaTextos = compartidas ? rutaRelacion(compartidas.Target) : 'xl/sharedStrings.xml';
    const archivosHoja = unzipSync(bytes, { filter: ({ name }) => name === ruta || name === rutaTextos });
    const hojaXml = etiquetas(strFromU8(archivosHoja[ruta]), 'worksheet')[0];
    const datos = etiquetas(hojaXml.cuerpo, 'sheetData')[0];
    const compartido = archivosHoja[rutaTextos] ? etiquetas(strFromU8(archivosHoja[rutaTextos]), 'si')
      .map(({ cuerpo }) => textoRico(cuerpo)) : [];
    const avisos = [];
    const filas = etiquetas(datos?.cuerpo ?? '', 'row').map(({ atributos: fila, cuerpo }, i) => {
      const celdas = [];
      let columna = 0;
      for (const { atributos: { r, t }, cuerpo: celda } of etiquetas(cuerpo, 'c')) {
        const referencia = /^([A-Z]{1,3})[1-9]\d*$/i.exec(r);
        if (referencia) columna = indiceColumna(referencia[1]);
        while (celdas.length <= columna) celdas.push('');
        const valor = etiquetas(celda, 'v')[0]?.cuerpo ?? '';
        if (!valor && etiquetas(celda, 'f').length) {
          avisos.push(`La celda ${r ?? letraColumna(columna) + (fila.r ?? i + 1)} tiene una fórmula sin valor calculado: abre y guarda el archivo en Excel.`);
        } else if (t === 'inlineStr') celdas[columna] = textoRico(celda);
        else if (valor) {
          if (t === 's') celdas[columna] = compartido[Number(valor)] ?? '';
          else if (t === 'b') celdas[columna] = valor === '1' ? 'TRUE' : 'FALSE';
          else if (!t || t === 'n') celdas[columna] = numeroDecimal(valor);
          else celdas[columna] = decodificar(valor);
        }
        columna++;
      }
      return celdas;
    });
    return { filas, hoja: hoja.name, avisos };
  } catch {
    throw new Error(INVALIDO);
  }
}

const formatos = ['0', '0.00', '0.000'];
const estiloNumero = (formato, entrada) => {
  const indice = formatos.indexOf(formato);
  return indice < 0 ? (entrada ? ' s="2"' : '') : ` s="${3 + indice * 2 + Number(!!entrada)}"`;
};
const estilos = `<styleSheet xmlns="${HOJA}">
  <numFmts count="1"><numFmt numFmtId="164" formatCode="0.000"/></numFmts>
  <fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>
  <fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFE7E7E7"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFFF2CC"/><bgColor indexed="64"/></patternFill></fill></fills>
  <borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border>
    <border><left style="thin"/><right style="thin"/><top style="thin"/><bottom style="thin"/><diagonal/></border></borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="9"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>
    <xf numFmtId="0" fontId="0" fillId="3" borderId="0" xfId="0" applyFill="1"/>
    ${[1, 2, 164].map((id) => [0, 3].map((fill) =>
    `<xf numFmtId="${id}" fontId="0" fillId="${fill}" borderId="0" xfId="0" applyNumberFormat="1"${fill ? ' applyFill="1"' : ''}/>`).join('')).join('')}</cellXfs>
  <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
  <dxfs count="1"><dxf><fill><patternFill><bgColor rgb="FFFFC7CE"/></patternFill></fill></dxf></dxfs>
</styleSheet>`;

function escribirHoja({ filas, anchos = [], congelarFila1, validaciones = [], resaltados = [], columnasEntrada = [], numFmt = [] }) {
  const vista = congelarFila1 ? '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews>' : '';
  const columnas = anchos.map((ancho, i) => `<col min="${i + 1}" max="${i + 1}" width="${ancho}" customWidth="1"${columnasEntrada.includes(i) ? ' style="2"' : ''}/>`).join('');
  const datos = filas.map((fila, i) => {
    const celdas = fila.map((valor, j) => {
      if (valor === '' || valor == null) return '';
      const ref = letraColumna(j) + (i + 1);
      if (typeof valor.formula === 'string') {
        const estilo = estiloNumero(numFmt[j], valor.entrada);
        return `<c r="${ref}"${estilo}><f>${escapar(valor.formula.replace(/^=/, ''))}</f></c>`;
      }
      const estilo = i === 0 ? ' s="1"' : '';
      if (Number.isFinite(valor)) return `<c r="${ref}"${i === 0 ? estilo : estiloNumero(numFmt[j], false)}><v>${valor}</v></c>`;
      return `<c r="${ref}"${estilo} t="inlineStr"><is><t xml:space="preserve">${escapar(valor)}</t></is></c>`;
    }).join('');
    return `<row r="${i + 1}">${celdas}</row>`;
  }).join('');
  const condicionales = resaltados.map(({ rango, formula }, i) =>
    `<conditionalFormatting sqref="${escapar(rango)}"><cfRule type="expression" dxfId="0" priority="${i + 1}"><formula>${escapar(formula)}</formula></cfRule></conditionalFormatting>`).join('');
  const listas = validaciones.map(({ rango, opciones }) =>
    `<dataValidation type="list" allowBlank="1" showErrorMessage="1" sqref="${escapar(rango)}"><formula1>"${escapar(opciones.join(','))}"</formula1></dataValidation>`).join('');
  return `<worksheet xmlns="${HOJA}">${vista}${columnas ? '<cols>' + columnas + '</cols>' : ''}
    <sheetData>${datos}</sheetData>${condicionales}${listas ? `<dataValidations count="${validaciones.length}">${listas}</dataValidations>` : ''}</worksheet>`;
}

function escribirXlsx(hojas) {
  const relacion = (id, tipo, destino) => `<Relationship Id="rId${id}" Type="${REL}/${tipo}" Target="${destino}"/>`;
  const relaciones = (contenido) => `<Relationships xmlns="${PAQUETE}/relationships">${contenido}</Relationships>`;
  const contenido = (ruta, tipo) => `<Override PartName="/xl/${ruta}" ContentType="${MIME}.${tipo}+xml"/>`;
  const rutaHoja = (i) => `worksheets/sheet${i + 1}.xml`;
  const archivos = {
    '[Content_Types].xml': `<Types xmlns="${PAQUETE}/content-types">
      <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
      <Default Extension="xml" ContentType="application/xml"/>
      ${contenido('workbook.xml', 'sheet.main')}${contenido('styles.xml', 'styles')}
      ${hojas.map((_, i) => contenido(rutaHoja(i), 'worksheet')).join('')}</Types>`,
    '_rels/.rels': relaciones(relacion(1, 'officeDocument', 'xl/workbook.xml')),
    'xl/workbook.xml': `<workbook xmlns="${HOJA}" xmlns:r="${REL}"><bookViews><workbookView/></bookViews><sheets>
      ${hojas.map(({ nombre }, i) => `<sheet name="${escapar(nombre)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets><calcPr fullCalcOnLoad="1"/></workbook>`,
    'xl/_rels/workbook.xml.rels': relaciones(hojas.map((_, i) => relacion(i + 1, 'worksheet', rutaHoja(i))).join('')
      + relacion(hojas.length + 1, 'styles', 'styles.xml')),
    'xl/styles.xml': estilos,
  };
  hojas.forEach((hoja, i) => { archivos['xl/' + rutaHoja(i)] = escribirHoja(hoja); });
  return zipSync(Object.fromEntries(Object.entries(archivos).map(([ruta, xml]) => [ruta, strToU8(XML + xml)])));
}

module.exports = { letraColumna, leerXlsx, escribirXlsx };
