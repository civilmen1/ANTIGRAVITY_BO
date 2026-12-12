const { letraColumna } = require('./xlsx');
const { MATERIALES } = require('./tuberias');

const BASE = ['PUNTO', 'NORTE (m)', 'ESTE (m)', 'Z (m)', 'DESCRIPCIÓN', 'ANT. 1', 'ANT. 2', 'ANT. 3', 'ANT. 4'];
const punto = { tipo: 'numero', aplica: 'punto' };
const saliente = { tipo: 'numero', aplica: 'saliente' };
const via = ['via', 'VÍA (P/V)', { tipo: 'via', aplica: 'saliente' }];
const diametro = ['diametro', 'Ø IMPUESTO (mm)', saliente];
const area = ['area_ha', 'ÁREA (ha)', saliente];
const EXTRAS = {
  red: [['demanda', 'DEMANDA (L/s)', punto],
    ['material', 'MATERIAL', { tipo: 'material', aplica: 'entrantes' }],
    ['C', 'C H-W', { tipo: 'numero', aplica: 'entrantes' }]],
  sanitario: [['descarga', 'DESCARGA (L/s)', punto], via, diametro, area],
  pluvial: [area, ['C', 'C', saliente], ['Qsanitario', 'Q SANIT. (L/s)', saliente],
    via, diametro, ['n', 'n MANNING', saliente], ['Lesc', 'L ESCURR. (m)', saliente], ['Sesc', 'S ESCURR. (m/m)', saliente]],
  aduccion: [],
};

const texto = (v) => String(v ?? '').trim();
const LISTA_MATERIALES = ['PVC', 'PEAD', 'FG', 'ACERO', 'AC', 'HF', 'HD'];
const sinTildes = (valor) => valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const normalizar = (valor) => sinTildes(texto(valor)).toUpperCase()
  .replace(/\([^)]*\)/g, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

const materiales = new Map(Object.entries(MATERIALES).flatMap(([id, { nombre }]) =>
  [[normalizar(id), id], [normalizar(nombre), id]]));
for (const [id, alias] of Object.entries({
  pead: ['HDPE', 'PE'], aceroGalv: ['FG', 'FOGO', 'HG'], aceroRev: ['ACERO'],
  asbesto: ['AC', 'ASBESTO'], hfNuevo: ['HF', 'FFD', 'HIERRO FUNDIDO'], hfDuctil: ['HD', 'HIERRO DUCTIL'],
})) {
  for (const nombre of alias) materiales.set(nombre, id);
}

const encabezadosTabla = (extras) => [...BASE, ...extras.map((extra) => Array.isArray(extra) ? extra[1] : extra)];
const esColumnaNumerica = (i, extras) => (i >= 1 && i <= 3) || extras[i - BASE.length]?.[2]?.tipo === 'numero';

const numero = (v) => {
  const limpio = texto(v).replace(/[ \u00a0\u202f]/g, '');
  return /^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(limpio) ? Number(limpio.replace(',', '.')) : NaN;
};

function filasPegadas(contenido) {
  const sinBom = contenido.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const directiva = /^sep=([;,])[ \t]*(?=\n|$)/i.exec(sinBom);
  const normalizado = directiva ? sinBom.slice(directiva[0].length) : sinBom;
  const primera = normalizado.replace(/"(?:[^"]|"")*"/g, '').split('\n').find((linea) => linea.trim()) ?? '';
  const separador = directiva?.[1] ?? (primera.includes('\t') ? '\t' : primera.includes(';') ? ';' : ',');
  const filas = [];
  let celdas = [], campo = '', entreComillas = false;
  let linea = 1, fila = 1;
  for (let i = 0; i <= normalizado.length; i++) {
    const letra = normalizado[i];
    if (letra === '"') {
      if (entreComillas && normalizado[i + 1] === '"') {
        campo += '"';
        i++;
      } else if (entreComillas || !campo.trim()) entreComillas = !entreComillas;
      else campo += letra;
    } else if (letra === undefined || (letra === '\n' && !entreComillas)) {
      celdas.push(texto(campo));
      if (celdas.some(Boolean) || celdas.length > 1) filas.push({ fila, celdas });
      celdas = [];
      campo = '';
      fila = linea + 1;
    } else if (letra === separador && !entreComillas) {
      celdas.push(texto(campo));
      campo = '';
    } else campo += letra;
    if (letra === '\n') linea++;
  }
  return filas;
}

const SINONIMOS_BASE = [
  ['PTO', 'ID', 'NRO', 'NUM', 'NUMERO', 'NUMERO DE PUNTO', 'NUDO', 'CAMARA', 'POZO'],
  ['Y', 'COORD N', 'COORDENADA NORTE', 'NORTH', 'NORTHING'],
  ['X', 'COORD E', 'COORDENADA ESTE', 'EAST', 'EASTING'],
  ['COTA', 'ELEV', 'ELEVACION', 'COTA TERRENO', 'ALTURA'],
  ['DESC', 'DESCRIP', 'DETALLE', 'NOMBRE'],
  ...[1, 2, 3, 4].map((k) => [`ANT${k}`, `ANTERIOR ${k}`, `PUNTO ANTERIOR ${k}`, `PTO ANT ${k}`]),
];
SINONIMOS_BASE[5].push('ANT', 'ANTERIOR');
const SINONIMOS_EXTRAS = {
  area_ha: ['AREA', 'AREA TRIBUTARIA', 'A (ha)', 'A HA'],
  demanda: ['Q NUDO'], descarga: ['Q DESCARGA'],
  diametro: ['O IMPUESTO', 'Ø IMPUESTO', 'DIAMETRO', 'DIAMETRO IMPUESTO', 'D'],
  Qsanitario: ['Q SANITARIO', 'QSANIT'],
  n: ['N', 'MANNING'], Lesc: ['L ESC', 'LONGITUD ESCURRIMIENTO'], Sesc: ['S ESC', 'PENDIENTE ESCURRIMIENTO'],
};

function ordenarEntrada(entrada, extras) {
  const columnas = encabezadosTabla(extras);
  const nombres = new Map();
  columnas.forEach((etiqueta, i) => {
    const campo = extras[i - BASE.length]?.[0];
    const sinonimos = SINONIMOS_BASE[i] ?? SINONIMOS_EXTRAS[campo] ?? [];
    for (const nombre of [etiqueta, ...sinonimos]) nombres.set(normalizar(nombre), i);
    if (etiqueta === 'C H-W') for (const nombre of ['C', 'CHW', 'C HW', 'C HAZEN']) nombres.set(nombre, i);
  });
  const errores = [], avisos = [];
  const noVacias = entrada.filter(({ celdas }) => celdas.some((valor) => texto(valor)));
  const encabezado = noVacias[0]?.celdas ?? [];
  const reconocidas = encabezado.map((valor) => nombres.get(normalizar(valor)));
  const coordenadasPosicionales = encabezado.slice(1, 4);
  const pareceDato = coordenadasPosicionales.length === 3
    && coordenadasPosicionales.every((valor) => Number.isFinite(numero(valor)));
  const tieneEncabezado = !pareceDato && reconocidas.filter((i) => i !== undefined).length >= 2
    && !reconocidas.some((i, j) => i >= 1 && i <= 3 && Number.isFinite(numero(encabezado[j])));
  if (!tieneEncabezado) return { entrada: noVacias, errores, avisos };

  const posiciones = new Map();
  reconocidas.forEach((canonica, origen) => {
    const nombre = normalizar(encabezado[origen]);
    if (canonica === undefined) {
      if (texto(encabezado[origen])) avisos.push(`Se ignora la columna ${nombre || texto(encabezado[origen])}.`);
      return;
    }
    const anterior = posiciones.get(canonica);
    if (anterior !== undefined) {
      errores.push(`Columna repetida: ${normalizar(columnas[canonica])} (columnas ${letraColumna(anterior)} y ${letraColumna(origen)}).`);
    } else posiciones.set(canonica, origen);
  });
  for (let i = 0; i < 4; i++) {
    if (!posiciones.has(i)) errores.push(`Falta la columna ${normalizar(columnas[i])}.`);
  }
  const ordenadas = noVacias.slice(1).map(({ fila, celdas }) => ({
    fila, celdas: columnas.map((_, i) => celdas[posiciones.get(i)] ?? ''),
  })).filter(({ celdas }) => celdas.some((valor) => texto(valor)));
  return { entrada: ordenadas, errores, avisos };
}

function ordenarColumnas(filas, tipo) {
  const entrada = filas.map((celdas, i) => ({ celdas, fila: i + 1 }));
  const resultado = ordenarEntrada(entrada, EXTRAS[tipo] ?? []);
  return { filas: resultado.entrada.map(({ celdas }) => celdas), errores: resultado.errores, avisos: resultado.avisos };
}

const filasTexto = (contenido) => filasPegadas(contenido).map(({ celdas }) => celdas);
const pegarFilas = (contenido, tipo) => ordenarColumnas(filasTexto(contenido), tipo).filas;

function tablaDelimitada(filas, extras, separador) {
  const columnas = encabezadosTabla(extras);
  const escapar = (v) => v.includes(separador) || /["\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  const lineas = filas.map((fila) => columnas.map((_, i) => {
    const valor = texto(fila[i]);
    return escapar(esColumnaNumerica(i, extras) && Number.isFinite(numero(valor)) ? valor.replace('.', ',') : valor);
  }).join(separador));
  return [columnas.join(separador), ...lineas].join('\r\n');
}

const tablaCsv = (filas, extras) => '\uFEFF' + tablaDelimitada(filas, extras, ';');
const tablaTsv = (filas, extras) => tablaDelimitada(filas, extras, '\t');

function leerTablaPuntos(filas, { extras = [] } = {}) {
  const origen = typeof filas === 'string'
    ? ordenarEntrada(filasPegadas(filas), extras)
    : { entrada: filas.map((celdas, i) => ({ celdas, fila: i + 1 })), errores: [], avisos: [] };
  const errores = [], puntos = [], tramos = [], erroresExtras = [];
  const porId = new Map(), pares = new Set(), idsTramos = new Set();
  const error = (fila, mensaje) => errores.push({ fila, mensaje });
  for (const { celdas, fila } of origen.entrada) {
    const [id = '', norte, este, cota, descripcion = '', ...resto] = celdas.map(texto);
    const y = numero(norte), x = numero(este), z = numero(cota);
    const anteriores = resto.slice(0, 4).filter(Boolean);
    const valores = {};
    extras.forEach((extra, i) => {
      const [campo, etiqueta, opciones] = Array.isArray(extra) ? extra : [extra, extra];
      const { tipo, aplica } = opciones ?? EXTRAS.pluvial.find(([nombre]) => nombre === campo)?.[2] ?? punto;
      const valor = resto[i + 4];
      if (!valor) return;
      const convertido = tipo === 'material' ? materiales.get(normalizar(valor))
        : tipo === 'via' ? valor.toUpperCase() : numero(valor);
      valores[campo] = convertido;
      const valido = tipo === 'material' ? convertido !== undefined
        : tipo === 'via' ? ['P', 'V'].includes(convertido) : Number.isFinite(convertido);
      if (!valido) {
        const mensaje = tipo === 'material'
          ? `MATERIAL desconocido (${valor}). Usa: ${LISTA_MATERIALES.join(', ')}.`
          : `${etiqueta} inválido (${valor}).`;
        erroresExtras.push({ id, fila, aplica, mensaje });
      }
    });
    if (!id) error(fila, 'PUNTO vacío.');
    else if (porId.has(id)) error(fila, `PUNTO repetido (${id}).`);
    for (const [etiqueta, valor] of [['NORTE', y], ['ESTE', x], ['Z', z]]) {
      if (!Number.isFinite(valor)) error(fila, `${etiqueta} debe ser numérico.`);
    }
    if (!id || porId.has(id)) continue;
    const punto = { id, x, y, z, descripcion, anteriores, extras: valores };
    puntos.push(punto);
    porId.set(id, { punto, fila });
  }
  for (const { punto: b, fila } of porId.values()) {
    const vistos = new Set();
    for (const id of b.anteriores) {
      if (vistos.has(id)) {
        error(fila, `Anterior repetido (${id}).`);
        continue;
      }
      vistos.add(id);
      if (id === b.id) {
        error(fila, `El punto ${id} se cita a sí mismo como anterior.`);
        continue;
      }
      const a = porId.get(id)?.punto;
      if (!a) {
        error(fila, `No existe el punto anterior ${id}.`);
        continue;
      }
      const par = JSON.stringify([id, b.id].sort());
      const idTramo = `${id}-${b.id}`;
      if (pares.has(par) || idsTramos.has(idTramo)) {
        error(fila, `Tramo duplicado (${idTramo}).`);
        continue;
      }
      pares.add(par);
      idsTramos.add(idTramo);
      const L = Math.round(Math.hypot(a.x - b.x, a.y - b.y) * 100) / 100;
      const Lincl = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
      if (L === 0) error(fila, `El tramo ${idTramo} tiene longitud horizontal 0.`);
      else if (Number.isFinite(L) && Number.isFinite(Lincl)) tramos.push({ id: idTramo, a: id, b: b.id, L, Lincl });
    }
  }
  const origenes = new Set(tramos.map(({ a }) => a));
  for (const { id, fila, aplica, mensaje } of erroresExtras) {
    if (aplica !== 'saliente' || origenes.has(id)) error(fila, mensaje);
  }
  errores.sort((a, b) => a.fila - b.fila);
  return { puntos, tramos, errores: [...origen.errores, ...errores.map(({ fila, mensaje }) => `Fila ${fila}: ${mensaje}`)], avisos: origen.avisos };
}

function aRed(tabla) {
  const nudos = tabla.puntos.map(({ id, x, y, z, descripcion, extras }) => ({
    id, x, y, cota: z, demanda: extras.demanda,
    reservorio: /^(r$|reservorio|tanque)/.test(sinTildes(descripcion).toLowerCase()),
  }));
  const errores = [...tabla.errores];
  if (!nudos.some(({ reservorio }) => reservorio)) errores.push('Identifica al menos un reservorio en DESCRIPCIÓN.');
  const datos = new Map(tabla.puntos.map(({ id, extras }) => [id, extras]));
  const tramos = tabla.tramos.map((tramo) => {
    const { material, C } = datos.get(tramo.b);
    return { ...tramo, ...(material !== undefined && { material }), ...(C !== undefined && { C }) };
  });
  return { nudos, tramos, errores };
}

function aColector(tabla, campos, camposAviso, datosAdicionales = () => ({})) {
  const errores = [...tabla.errores], avisos = [...tabla.avisos];
  const salidas = new Map(tabla.puntos.map(({ id }) => [id, []]));
  const datos = new Map(tabla.puntos.map(({ id, extras }) => [id, extras]));
  const diametros = [];
  const tramos = tabla.tramos.map((tramo) => {
    salidas.get(tramo.a).push(tramo.b);
    const extras = datos.get(tramo.a);
    if (extras.diametro !== undefined) diametros.push([tramo.id, extras.diametro]);
    return { ...tramo, ...Object.fromEntries(campos.map((campo) => [campo, extras[campo]])), ...datosAdicionales(extras) };
  });
  const camaras = tabla.puntos.map(({ id, x, y, z, extras }) => {
    const destinos = salidas.get(id);
    if (destinos.length > 1) errores.push(`El punto ${id} descarga en dos puntos (${destinos.join(', ')}); el alcantarillado no admite bifurcaciones`);
    if (!destinos.length && [...camposAviso, 'diametro'].some((campo) => extras[campo] !== undefined)) {
      avisos.push(`Se ignoran los datos del tramo saliente del punto ${id} porque es una descarga final.`);
    }
    return { id, x, y, terreno: z, descarga: extras.descarga };
  });
  return { camaras, tramos, errores, avisos, diametrosPorTramo: Object.fromEntries(diametros) };
}

const aSanitario = (tabla) => aColector(tabla, ['via', 'area_ha'], ['via', 'area_ha']);
const camposPluviales = EXTRAS.pluvial.filter(([, , { aplica }]) => aplica === 'saliente').map(([campo]) => campo);

function aPluvial(tabla) {
  return aColector(tabla, ['via', 'area_ha', 'C', 'Qsanitario'], camposPluviales, ({ n, Lesc, Sesc }) => {
    const escurrimiento = {};
    if (Lesc !== undefined) escurrimiento.L = Lesc;
    if (Sesc !== undefined) escurrimiento.S = Sesc;
    return { ...(n !== undefined && { n }),
      ...((Lesc !== undefined || Sesc !== undefined) && { escurrimiento }) };
  });
}

function aPerfil(tabla) {
  const perfil = [], rotulos = [], errores = [...tabla.errores];
  if (errores.length) return Object.assign(perfil, { rotulos, errores });
  const puntos = new Map(tabla.puntos.map((punto) => [punto.id, punto]));
  const salidas = new Map(tabla.tramos.map((tramo) => [tramo.a, tramo]));
  const inicios = tabla.puntos.filter(({ anteriores }) => !anteriores.length);
  if (inicios.length === 1 && salidas.size === tabla.tramos.length
      && tabla.puntos.every(({ anteriores }) => anteriores.length <= 1)) {
    let punto = inicios[0], centesimas = 0;
    while (punto) {
      const progresiva = centesimas / 100;
      perfil.push([progresiva, punto.z]);
      if (punto.descripcion) rotulos.push({ progresiva, texto: punto.descripcion });
      const salida = salidas.get(punto.id);
      if (!salida) break;
      centesimas += Math.round(salida.L * 100);
      punto = puntos.get(salida.b);
    }
  }
  if (perfil.length !== puntos.size || perfil.length < 2) {
    perfil.length = rotulos.length = 0;
    errores.push('La aducción debe ser una sola línea');
  }
  return Object.assign(perfil, { rotulos, errores });
}

// La planta se dibuja centrada. Al exportar, se traslada el modelo y el centro
// de su ventana a Este/Norte, dejando el espacio papel en milímetros.
function georreferenciarDxfRed(dxf, nudos) {
  const xs = nudos.map(({ x }) => x), ys = nudos.map(({ y }) => y);
  const este = (Math.min(...xs) + Math.max(...xs)) / 2;
  const norte = (Math.min(...ys) + Math.max(...ys)) / 2;
  const entidades = dxf.indexOf('  0\nSECTION\n  2\nENTITIES\n');
  const fin = dxf.indexOf('  0\nENDSEC\n', entidades);
  const cuerpo = dxf.slice(entidades, fin);
  const registros = cuerpo.split(/(?=^  0\n)/m).map((registro) => registro.slice(0, -1).split('\n'));
  const valor = (registro, codigo) => {
    const indice = registro.findIndex((campo, i) => i % 2 === 0 && Number(campo) === codigo);
    return indice < 0 ? undefined : Number(registro[indice + 1]);
  };
  const ventana = registros.find((registro) => registro[1] === 'VIEWPORT' && valor(registro, 69) > 1);
  if (!ventana) throw new Error('El DXF de red no contiene una ventana de planta.');
  const dx = este - valor(ventana, 12), dy = norte - valor(ventana, 22);
  const mover = (registro, codigosX, codigosY, inicio = 0) => {
    for (let i = inicio; i < registro.length; i += 2) {
      const codigo = Number(registro[i]);
      if (codigosX.includes(codigo)) registro[i + 1] = String(Number(registro[i + 1]) + dx);
      if (codigosY.includes(codigo)) registro[i + 1] = String(Number(registro[i + 1]) + dy);
    }
  };
  mover(ventana, [12], [22]);
  for (const registro of registros) {
    if (valor(registro, 67) === 1) continue;
    if (registro[1] === 'LWPOLYLINE' || registro[1] === 'TEXT') mover(registro, [10, 11], [20, 21]);
    if (registro[1] === 'HATCH') {
      // 91 abre los contornos del sombreado. El origen de elevación queda fijo.
      const contornos = registro.findIndex((campo, i) => i % 2 === 0 && Number(campo) === 91);
      if (contornos >= 0) mover(registro, [10], [20], contornos + 2);
    }
  }
  return dxf.slice(0, entidades) + registros.map((registro) => registro.join('\n') + '\n').join('') + dxf.slice(fin);
}

module.exports = { BASE, EXTRAS, LISTA_MATERIALES, encabezadosTabla, esColumnaNumerica, numero,
  filasTexto, pegarFilas, ordenarColumnas, tablaCsv, tablaTsv, leerTablaPuntos,
  aRed, aSanitario, aPluvial, aPerfil, georreferenciarDxfRed };
