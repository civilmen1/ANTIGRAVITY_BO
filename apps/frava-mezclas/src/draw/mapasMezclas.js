const { calcularMezcla, base } = require('../calc/mezcla');
const { nombres } = require('../calc/resistenciaMedia');
const { volumetria } = require('../calc/asfalto');
const { magnitudes } = require('../calc/asfaltoTablas');

const idsMapas = tipo => ({ diseno: ['cemento', 'arena'], asfalto: ['va', 'vma', 'vfa'] }[tipo] ?? []);
const eje = (nombre, unidad, decimales = 2) => ({ nombre, unidad, decimales });

// Incluir el dato exacto evita interpolar en un salto de la regla de resistencia.
function malla(a, b, dato) {
  const puntos = Array.from({ length: 17 }, (_, i) => i === 16 ? b : a + (b - a) * i / 16);
  const indice = Math.round(16 * (dato - a) / (b - a));
  if (indice > 0 && indice < 16) puntos[indice] = dato;
  else if (!puntos.includes(dato)) puntos.splice(indice ? 16 : 1, 0, dato);
  return puntos;
}

function hormigon(id, d) {
  const cemento = id === 'cemento', regla = d.regla ?? base.regla;
  const campo = cemento ? 'reduccionAgua' : 'moduloFinura';
  const x = d.fc, y = d[campo] ?? base[campo];
  const xs = malla(Math.max(10, .7 * x), Math.min(60, 1.3 * x), x);
  const ys = cemento ? malla(0, 30, y) : malla(2.4, 3, y);
  const valores = ys.map(v => xs.map(fc => {
    const q = calcularMezcla({ ...d, fc, [campo]: v }).resultado?.dosificaciones[regla];
    return q?.[cemento ? 'cemento' : 'arenaSeca'] ?? null;
  }));
  return {
    id, xs, ys, valores, punto: { x, y, texto: 'Diseño' },
    titulo: cemento ? 'Cemento' : 'Arena seca', magnitud: cemento ? 'C' : 'A', unidad: 'kg/m³', decimales: 1,
    ejeX: eje('Resistencia especificada', 'MPa'),
    ejeY: cemento ? eje('Reducción de agua', '%') : eje('Módulo de finura', '1'),
    nota: nombres[regla] + ' con materiales, exposición y ensayos fijos. Cada línea une dosificaciones iguales de ' +
      (cemento ? 'cemento' : 'arena seca') + ' en kg/m³. No hay límite normativo en el mapa.' +
      (d.pruebas?.length ? ' Las celdas fuera de la curva de laboratorio quedan en blanco.' : ''),
  };
}

function marshall(id, d, r) {
  const { pb, gmb } = r.diseno;
  const muestras = r.contenidos.flatMap(t => t.muestras.map(m => m.gmb));
  const xs = malla(Math.min(.7 * pb, r.contenidos[0].pb),
    Math.max(Math.min(99.99, 1.3 * pb), r.contenidos.at(-1).pb), pb);
  // Concentrar el eje en la banda compactada y dejar visible el borde Gmb = Gmm.
  const ys = malla(Math.min(.93 * gmb, ...muestras), Math.max(1.06 * gmb, ...muestras), gmb);
  const columnas = xs.map(x => volumetria(x, r, d.gb));
  const valores = ys.map(y => columnas.map(({ gmm, propiedades }) => {
    if (y > gmm) return null;
    const v = propiedades(y)[id];
    return Number.isFinite(v) ? v : null;
  }));
  const [texto, valor] = { va: ['Objetivo', 4], vma: ['Mín.', r.limites.vmaMin], vfa: ['Máx.', r.limites.vfaMax] }[id];
  const titulo = magnitudes[id][0];
  const interpolado = r.diseno[id].toFixed(2);
  const difiere = valores[ys.indexOf(gmb)][xs.indexOf(pb)]?.toFixed(2) !== interpolado;
  return {
    id, titulo, xs, ys, valores, magnitud: titulo, unidad: '%', decimales: 2,
    ejeX: eje('Pb', '%'), ejeY: eje('Gmb', '1', 3), limite: { texto, valor },
    punto: { x: pb, y: gmb, texto: r.cumple ? 'Diseño' : 'Ref.' },
    contorno: [r.contenidos.map(t => [t.pb, t.gmb])],
    nota: 'Gb, Gsb y Gse fijos. La línea negra une promedios. El trazo grueso indica ' +
      ({ va: 'el objetivo de Va', vma: 'el mínimo de VMA a Va de 4.00 %', vfa: 'el máximo de VFA' })[id] +
      ' de ' + valor.toFixed(2) + ' %.' + (difiere ? ' El mapa evalúa Pb y Gmb directamente. La memoria interpola ' +
        titulo + ' entre ensayos y obtiene ' + interpolado + ' %.' : ''),
  };
}

function mapasMezclas(tipo, caso, id) {
  if (!caso?.ok || !caso.entrada || !caso.resultado) return [];
  if (tipo === 'asfalto' && !caso.resultado.diseno) return [];
  if (tipo === 'diseno' && !caso.resultado.dosificaciones?.[caso.entrada.regla ?? base.regla]) return [];
  const generar = tipo === 'asfalto' ? marshall : hormigon;
  return idsMapas(tipo).filter(k => !id || id === k).map(k => generar(k, caso.entrada, caso.resultado));
}

module.exports = { mapasMezclas, idsMapas };
