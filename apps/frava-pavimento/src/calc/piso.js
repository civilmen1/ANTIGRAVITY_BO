const { enRango } = require('../../../frava-agua/src/calc/tanque');
const { propiedades, capacidadPasador, flexion, punzon } = require('./pisoCapacidad');

const factores = { estanteria: 1.2, otra: 1.5, dinamica: 1.6 };
const notas = [
  'TR34, 4.ª ed. (2013), según la guía del fabricante BarChip, rev. 5 (2022), pp. 17–34. El módulo de reacción k debe proceder del estudio geotécnico.',
  'fR1 y fR4 proceden del ensayo EN 14651 de la mezcla del proyecto. Las microfibras no cuentan como refuerzo.',
  'No incluye retracción y alabeo combinados con carga, fisuración en servicio, losas sobre pilotes, malla o barras como refuerzo de flexión, dosificación de fibra ni elementos finitos.',
];

function rango(valor, min, max, campo) {
  if (!enRango(valor, min, max)) throw new RangeError(`${campo} debe estar entre ${min} y ${max}.`);
  return valor;
}

function leerCargas(cargas) {
  if (!Array.isArray(cargas) || !enRango(cargas.length, 1, 20)) throw new RangeError('Ingresa entre 1 y 20 cargas.');
  return cargas.map((c, i) => {
    const { nombre = null, tipo, clase = 'otra', valor, apoyos = 1, lado = 100, placa = 0, x, y } = c ?? {};
    const id = 'Carga ' + (i + 1);
    if (!['puntual', 'lineal', 'uniforme'].includes(tipo) || !Object.keys(factores).includes(clase)) {
      throw new RangeError(id + ' · Tipo o clase no válidos.');
    }
    const ubicacion = tipo === 'uniforme' || c.ubicacion === undefined ? 'interior' : c.ubicacion;
    if (!['interior', 'borde', 'esquina', 'junta'].includes(ubicacion)
      || (ubicacion === 'esquina' && (tipo === 'lineal' || apoyos !== 1))
      || (tipo === 'puntual' && apoyos === 4 && ubicacion !== 'interior')) {
      throw new RangeError(id + ' · Ubicación incompatible con la carga.');
    }
    const carga = { nombre, tipo, ubicacion, gamma: factores[clase], valor: rango(valor, 0.1, 5000, id) };
    if (tipo !== 'puntual') return carga;
    if (![1, 2, 4].includes(apoyos)) throw new RangeError(id + ' · Usa 1, 2 o 4 apoyos.');
    const b = rango(lado, 50, 1000, id + ' · Lado') + 4 * rango(placa, 0, 50, id + ' · Placa');
    if (apoyos > 1) rango(x, b, 10000, id + ' · Separación x');
    if (apoyos === 4) rango(y, b, 10000, id + ' · Separación y');
    return { ...carga, apoyos, b, x, y };
  });
}

function validar({ modo = 'verificar', h, fck, k, fR1, fR4, junta, retraccion, cargas }) {
  if (!['verificar', 'dimensionar'].includes(modo)) throw new RangeError('Modo no válido.');
  if (modo === 'verificar') rango(h, 150, 400, 'h');
  rango(fck, 20, 50, 'fck');
  rango(k, 10, 300, 'k');
  rango(fR1, 0.3, 10, 'fR1');
  rango(fR4, 0.3, 10, 'fR4');
  if (junta != null) {
    if (!['serrada', 'dilatacion'].includes(junta.tipo)) throw new RangeError('Tipo de junta no válido.');
    const { pasador, separacion = 300, e = 5 } = junta;
    if (pasador != null || junta.tipo === 'dilatacion') rango(pasador, 10, 40, 'Diámetro del pasador');
    rango(separacion, 150, 600, 'Separación');
    rango(e, 0.5, 30, 'Abertura');
  }
  if (retraccion != null) {
    const { L, fy = 500, f = 1.5 } = retraccion;
    rango(L, 1, 60, 'L');
    rango(fy, 200, 600, 'fy');
    rango(f, 0.5, 3, 'Fricción');
  }
  const lista = leerCargas(cargas);
  if (!junta && lista.some(c => c.ubicacion === 'junta')) throw new RangeError('Define la junta para las cargas ubicadas en ella.');
  return lista;
}

function analizar(datos, lista, h) {
  const s = { ...propiedades(datos, h), pasador: capacidadPasador(datos, h) };
  const cargas = lista.map(c => {
    const P = c.gamma * c.valor;
    const r = { ...c, solicitacion: P, punzonamiento: null, radio: null };
    if (c.tipo === 'puntual') {
      Object.assign(r, flexion(s, c, datos.junta));
      r.solicitacion *= c.apoyos;
      r.punzonamiento = punzon(datos.fck, s, c, P);
    } else if (c.tipo === 'lineal') r.capacidad = (c.ubicacion === 'interior' ? 4 : 3) * s.lambda * s.Mn;
    else r.capacidad = 5.95 * s.lambda ** 2 * s.Mn;
    r.relacion = r.solicitacion / r.capacidad;
    r.maxima = Math.max(r.relacion, r.punzonamiento?.relacion ?? 0);
    r.rige = r.maxima === r.relacion ? 'Flexión' : 'Punzonamiento';
    r.cumple = r.maxima <= 1;
    return r;
  });
  const relacionMaxima = Math.max(...cargas.map(c => c.maxima));
  const indice = cargas.findIndex(c => c.maxima === relacionMaxima);
  return { ...s, cargas, indice, relacionMaxima, cumple: relacionMaxima <= 1 };
}

function calcularPiso(datos) {
  const avisos = [];
  const salida = { notas, avisos, errores: [], ok: false, resultado: null };
  try {
    const lista = validar(datos ?? {});
    if (datos.fR1 < 1.5 || datos.fR4 < 1) avisos.push('fR1 menor que 1,5 MPa o fR4 menor que 1,0 MPa. Confirma con el pliego la referencia para declarar fibras estructurales.');
    if (lista.some(c => ['borde', 'esquina'].includes(c.ubicacion))) avisos.push('Hay cargas en borde o esquina libre. Conviene un pasador o una viga de borde.');
    const curva = [];
    for (let h = 150; h <= 400; h += 10) {
      try {
        const r = analizar(datos, lista, h);
        curva.push({ h, relacion: r.relacionMaxima, cumple: r.cumple });
      } catch (error) {
        if (!(error instanceof RangeError)) throw error;
        curva.push({ h, relacion: null, cumple: false });
      }
    }
    const h = datos.modo === 'dimensionar' ? curva.find(p => p.cumple)?.h : datos.h;
    if (h == null) return { ...salida, ok: true, resultado: { h: null, cumple: false, curva } };
    const r = analizar(datos, lista, h);
    if (r.cargas.some(c => c.agrupada)) avisos.push('Separación de apoyos ≤ 2h. Se tomó una sola carga sobre el área conjunta para flexión.');
    if (r.cargas.some(c => c.maxima === r.relacionMaxima && c.ubicacion === 'junta')) avisos.push('Rige la junta.');
    const t = datos.retraccion;
    const aceroRetraccion = t ? (t.f ?? 1.5) * 22.5 * h * t.L / (2 * 0.75 * (t.fy ?? 500)) : null;
    return { ...salida, ok: true, resultado: { ...r, curva, aceroRetraccion } };
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    return { ...salida, errores: [error.message] };
  }
}

module.exports = { calcularPiso, leerCargas };
