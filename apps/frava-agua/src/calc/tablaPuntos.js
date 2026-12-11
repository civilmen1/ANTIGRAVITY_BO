const BASE = ['PUNTO', 'NORTE (m)', 'ESTE (m)', 'Z (m)', 'DESCRIPCIÓN', 'ANT. 1', 'ANT. 2', 'ANT. 3', 'ANT. 4'];
const EXTRAS = {
  red: [['demanda', 'DEMANDA (L/s)']],
  sanitario: [['descarga', 'DESCARGA (L/s)'], ['via', 'VÍA (P/V)'], ['diametro', 'Ø IMPUESTO (mm)']],
  pluvial: [['area_ha', 'ÁREA (ha)'], ['C', 'C'], ['Qsanitario', 'Q SANIT. (L/s)'],
    ['via', 'VÍA (P/V)'], ['diametro', 'Ø IMPUESTO (mm)']],
  aduccion: [],
};

const texto = (v) => String(v ?? '').trim();
const numero = (v) => {
  const limpio = texto(v).replace(/[ \u00a0\u202f]/g, '');
  return /^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(limpio) ? Number(limpio.replace(',', '.')) : NaN;
};

function filasPegadas(contenido) {
  const normalizado = contenido.replace(/\r\n?/g, '\n');
  const primera = normalizado.replace(/"(?:[^"]|"")*"/g, '').split('\n').find((linea) => linea.trim()) ?? '';
  const separador = primera.includes('\t') ? '\t' : primera.includes(';') ? ';' : ',';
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
  if (filas[0]?.celdas.slice(0, 2).some((campo) => /^(PUNTO|NORTE(?:\s*\(m\))?)$/i.test(campo))) filas.shift();
  return filas;
}

const pegarFilas = (contenido) => filasPegadas(contenido).map(({ celdas }) => celdas);

function tablaCsv(filas, extras) {
  const columnas = [...BASE, ...extras.map(([, etiqueta]) => etiqueta)];
  const escapar = (v) => /[;"\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  const lineas = filas.map((fila) => columnas.map((_, i) => {
    const valor = texto(fila[i]);
    const numerico = (i >= 1 && i <= 3) || (i >= BASE.length && extras[i - BASE.length][0] !== 'via');
    return escapar(numerico && Number.isFinite(numero(valor)) ? valor.replace('.', ',') : valor);
  }).join(';'));
  return [columnas.join(';'), ...lineas].join('\r\n');
}

function leerTablaPuntos(filas, { extras = [] } = {}) {
  const entrada = typeof filas === 'string' ? filasPegadas(filas) : filas.map((celdas, i) => ({ celdas, fila: i + 1 }));
  const errores = [], puntos = [], tramos = [], erroresExtras = [];
  const porId = new Map(), pares = new Set(), idsTramos = new Set();
  const error = (fila, mensaje) => errores.push({ fila, mensaje });
  for (const { celdas, fila } of entrada) {
    const [id = '', norte, este, cota, descripcion = '', ...resto] = celdas.map(texto);
    const y = numero(norte), x = numero(este), z = numero(cota);
    const anteriores = resto.slice(0, 4).filter(Boolean);
    const valores = {};
    extras.forEach((extra, i) => {
      const [campo, etiqueta] = Array.isArray(extra) ? extra : [extra, extra];
      const valor = resto[i + 4];
      if (!valor) return;
      valores[campo] = campo === 'via' ? valor.toUpperCase() : numero(valor);
      if (campo === 'via' ? !['P', 'V'].includes(valores[campo]) : !Number.isFinite(valores[campo])) {
        erroresExtras.push({ id, fila, campo, mensaje: `${etiqueta} inválido (${valor}).` });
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
  const camposSalientes = ['area_ha', 'C', 'Qsanitario', 'via', 'diametro'];
  for (const { id, fila, campo, mensaje } of erroresExtras) {
    if (!camposSalientes.includes(campo) || origenes.has(id)) error(fila, mensaje);
  }
  errores.sort((a, b) => a.fila - b.fila);
  return { puntos, tramos, errores: errores.map(({ fila, mensaje }) => `Fila ${fila}: ${mensaje}`), avisos: [] };
}

function aRed(tabla) {
  const nudos = tabla.puntos.map(({ id, x, y, z, descripcion, extras }) => ({
    id, x, y, cota: z, demanda: extras.demanda,
    reservorio: /^(r$|reservorio|tanque)/.test(descripcion.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()),
  }));
  const errores = [...tabla.errores];
  if (!nudos.some(({ reservorio }) => reservorio)) errores.push('Identifica al menos un reservorio en DESCRIPCIÓN.');
  return { nudos, tramos: tabla.tramos, errores };
}

function aColector(tabla, campos) {
  const errores = [...tabla.errores], avisos = [...tabla.avisos];
  const salidas = new Map(tabla.puntos.map(({ id }) => [id, []]));
  const datos = new Map(tabla.puntos.map(({ id, extras }) => [id, extras]));
  const diametros = [];
  const tramos = tabla.tramos.map((tramo) => {
    salidas.get(tramo.a).push(tramo.b);
    const extras = datos.get(tramo.a);
    if (extras.diametro !== undefined) diametros.push([tramo.id, extras.diametro]);
    return { ...tramo, ...Object.fromEntries(campos.map((campo) => [campo, extras[campo]])) };
  });
  const camaras = tabla.puntos.map(({ id, x, y, z, extras }) => {
    const destinos = salidas.get(id);
    if (destinos.length > 1) errores.push(`El punto ${id} descarga en dos puntos (${destinos.join(', ')}); el alcantarillado no admite bifurcaciones`);
    if (!destinos.length && [...campos, 'diametro'].some((campo) => extras[campo] !== undefined)) {
      avisos.push(`Se ignoran los datos del tramo saliente del punto ${id} porque es una descarga final.`);
    }
    return { id, x, y, terreno: z, descarga: extras.descarga };
  });
  return { camaras, tramos, errores, avisos, diametrosPorTramo: Object.fromEntries(diametros) };
}

const aSanitario = (tabla) => aColector(tabla, ['via']);
const aPluvial = (tabla) => aColector(tabla, ['via', 'area_ha', 'C', 'Qsanitario']);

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

module.exports = { BASE, EXTRAS, pegarFilas, tablaCsv, leerTablaPuntos, aRed, aSanitario, aPluvial, aPerfil, georreferenciarDxfRed };
