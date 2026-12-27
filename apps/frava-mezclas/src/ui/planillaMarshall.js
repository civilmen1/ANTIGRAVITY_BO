// Mezclas no resuelve fflate desde Metro. Aquí solo se necesitan tablas
// numéricas de la primera hoja, sin estilos ni evaluación de fórmulas.
const { exigir } = require('../../../frava-muro/src/calc/empujes');
const invalido = 'Archivo XLSX inválido o incompatible. Guarde la primera hoja como CSV.';
const verificar = ok => exigir(ok, invalido);

function filasNumericas(texto) {
  const lineas = texto
    .replace(/^\uFEFF/, '')
    .trim()
    .split(/\r\n?|\n/);
  const sep = /^sep=([;,])$/i.exec(lineas[0]);
  if (sep) lineas.shift();
  const separador = sep?.[1] ?? (lineas[0]?.includes('\t') ? '\t' : lineas[0]?.includes(';') ? ';' : ',');
  return lineas.map(l => l.split(separador).map(c => c.trim().replace(/^"|"$/g, '')));
}

// Códigos canónicos de los bloques DEFLATE de una hoja (RFC 1951).
function decodificador(longitudes, bits) {
  const tabla = new Map();
  let codigo = 1;
  for (let n = 1; n <= 15; n++) {
    codigo *= 2;
    longitudes.forEach((l, i) => {
      if (l === n) tabla.set(codigo++, i);
    });
  }
  return () => {
    let prefijo = 1;
    for (let i = 0; i < 15; i++) {
      prefijo = 2 * prefijo + bits(1);
      if (tabla.has(prefijo)) return tabla.get(prefijo);
    }
    throw new Error(invalido);
  };
}

function descomprimir(datos, tamano) {
  const salida = new Uint8Array(tamano);
  let pos = 0,
    escritos = 0,
    final;
  function bits(n) {
    verificar(pos + n <= datos.length * 8);
    let valor = 0;
    for (let j = 0; j < n; j++, pos++) valor |= ((datos[pos >> 3] >> pos % 8) & 1) << j;
    return valor;
  }
  do {
    final = bits(1);
    const tipo = bits(2);
    verificar(tipo !== 3);
    if (!tipo) {
      pos = Math.ceil(pos / 8) * 8;
      const n = bits(16);
      verificar(bits(16) === 65535 - n && escritos + n <= tamano);
      for (let j = 0; j < n; j++) salida[escritos++] = bits(8);
      continue;
    }
    let literales, distancias;
    if (tipo === 1) {
      literales = Array.from({ length: 288 }, (_, i) => (i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8));
      distancias = Array(32).fill(5);
    } else {
      const nl = bits(5) + 257,
        nd = bits(5) + 1,
        nc = bits(4) + 4;
      const orden = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
      const largos = Array(19).fill(0);
      for (let j = 0; j < nc; j++) largos[orden[j]] = bits(3);
      const leer = decodificador(largos, bits),
        todos = [];
      while (todos.length < nl + nd) {
        const s = leer();
        if (s < 16) todos.push(s);
        else {
          verificar(s !== 16 || todos.length);
          const veces = s === 18 ? 11 + bits(7) : 3 + bits(s === 16 ? 2 : 3);
          todos.push(...Array(veces).fill(s === 16 ? todos.at(-1) : 0));
        }
      }
      verificar(todos.length === nl + nd);
      literales = todos.slice(0, nl);
      distancias = todos.slice(nl);
    }
    const leer = decodificador(literales, bits),
      distancia = decodificador(distancias, bits);
    while (true) {
      const s = leer();
      if (s === 256) break;
      verificar(escritos < tamano && s <= 285);
      if (s < 256) {
        salida[escritos++] = s;
        continue;
      }
      const j = s - 257,
        extra = Math.max(0, (j >> 2) - 1);
      const n = s === 285 ? 258 : j < 8 ? 3 + j : 3 + ((4 + (j % 4)) << extra) + bits(extra);
      const k = distancia(),
        e = (k >> 1) - 1;
      const atraso = k < 4 ? k + 1 : 1 + ((2 + (k % 2)) << e) + bits(e);
      verificar(k < 30 && atraso <= escritos && escritos + n <= tamano);
      for (let i = 0; i < n; i++, escritos++) salida[escritos] = salida[escritos - atraso];
    }
  } while (!final);
  verificar(escritos === tamano);
  return salida;
}

function hojaNumerica(bytes) {
  const vista = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  const u16 = i => vista.getUint16(i, true),
    u32 = i => vista.getUint32(i, true);
  const texto = b => new TextDecoder().decode(b);
  let fin = bytes.length - 22;
  while (fin >= 0 && u32(fin) !== 0x06054b50) fin--;
  verificar(fin >= 0);
  let p = u32(fin + 16);
  const archivos = new Map();
  for (let i = 0; i < u16(fin + 10); i++) {
    verificar(u32(p) === 0x02014b50);
    archivos.set(texto(bytes.subarray(p + 46, p + 46 + u16(p + 28))), p);
    p += 46 + u16(p + 28) + u16(p + 30) + u16(p + 32);
  }
  function xml(nombre) {
    const dir = archivos.get(nombre);
    verificar(dir != null);
    const local = u32(dir + 42),
      inicio = local + 30 + u16(local + 26) + u16(local + 28);
    const metodo = u16(dir + 10),
      tamano = u32(dir + 24);
    verificar(
      (metodo === 0 || metodo === 8) && tamano <= 8 * 1024 * 1024 && inicio + u32(dir + 20) <= bytes.length,
    );
    const datos = bytes.subarray(inicio, inicio + u32(dir + 20));
    verificar(metodo || datos.length === tamano);
    return texto(metodo ? descomprimir(datos, tamano) : datos);
  }
  const id = xml('xl/workbook.xml').match(/<sheet\b[^>]*\br:id="([^"]+)"/)?.[1];
  const rel = xml('xl/_rels/workbook.xml.rels')
    .match(/<Relationship\b[^>]+>/g)
    ?.find(s => s.includes('Id="' + id + '"'));
  const ruta = rel?.match(/Target="([^"]+)"/)?.[1];
  verificar(ruta);
  const hoja = xml(ruta.startsWith('/') ? ruta.slice(1) : 'xl/' + ruta);
  const cadenas = archivos.has('xl/sharedStrings.xml')
    ? [...xml('xl/sharedStrings.xml').matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)].map(m =>
        m[1].replace(/<[^>]*>/g, ''),
      )
    : [];
  const filas = [];
  for (const [, contenido] of hoja.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
    const fila = [];
    for (const [, atributos, celda] of contenido.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      if (!celda) continue;
      const col = atributos.match(/\br="([A-Z]+)\d+"/)?.[1];
      const v = celda.match(/<v>([^<]+)<\/v>/)?.[1];
      exigir(v != null || !/<f\b/.test(celda), 'Guarde en Excel las fórmulas con sus resultados.');
      const valor = /\bt="s"/.test(atributos) ? cadenas[Number(v)] : (v ?? celda.replace(/<[^>]*>/g, ''));
      if (!valor) continue;
      verificar(col?.length === 1);
      fila[col.charCodeAt(0) - 65] = valor;
    }
    if (fila.length) filas.push(fila);
  }
  return filas;
}
module.exports = { hojaNumerica, filasNumericas };
