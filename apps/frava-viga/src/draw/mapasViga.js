const { motores, campos } = require('../ui/datos');

const acero = {
  id: 'acero', etiqueta: 'Acero', x: 'Mu', titulo: 'Acero de tracción por análisis',
  magnitud: 'As,req', unidad: 'mm²', valor: r => r.AsReq,
  nota: 'Materiales, anchos y diámetros fijos. Lea el área por análisis antes de aplicar el mínimo.',
};
const flecha = {
  id: 'flecha', etiqueta: 'Uso', x: 'L', titulo: 'Uso de los límites de flecha',
  magnitud: 'Uso', unidad: '–', limite: { valor: 1, texto: 'Límite' },
  valor: r => Math.max(r.flechaViva / r.limiteViva, r.flechaTotal / r.limiteTotal),
  nota: 'Cargas, materiales y armado fijos. Por encima de 1.00 se supera el límite de flecha viva o total.',
};
const mapas = {
  torsion: { ...acero, nota: 'Torque, cortante, materiales y ancho fijos. Área de flexión antes del mínimo y del reparto de torsión. En blanco, casos sin solución.' },
  sismica: { id: 'corte', etiqueta: 'Mapa', x: 'ln', titulo: 'Cortante requerido en estribos del apoyo',
    magnitud: 'Vs', unidad: 'kN', decimales: 1, valor: r => r.Vs,
    nota: 'Armado, ancho y cargas fijos. Lea Vs en función de la luz libre y la altura. En blanco, geometría no calculable.' },
  flexion: acero, flexionT: acero, flecha, flechaT: flecha,
  cortante: {
    id: 'estribos', etiqueta: 'Estribos', x: 'Vu', titulo: 'Cortante nominal requerido de los estribos',
    magnitud: 'Vs', unidad: 'kN', decimales: 1, valor: r => r.Vs,
    nota: 'Ancho, materiales y diámetros fijos. Con Vs de 0.0 kN aún pueden exigirse estribos mínimos.',
  },
  alternativas: {
    id: 'altura', etiqueta: 'Altura', x: 'L', y: 'wL', titulo: 'Menor altura que cumple',
    magnitud: 'h', unidad: 'mm',
    valor: r => Math.min(...r.filas.filter(f => f.estado === 'cumple').map(f => f.h)),
    nota: 'Carga muerta externa, apoyo, secciones y materiales fijos. Cada banda indica la menor altura viable entre las opciones.',
  },
};

const eje = k => ({ nombre: k, unidad: campos[k][1], decimales: k === 'Vu' || k === 'wL' ? 1 : 2 });
function rango(v, n, maximo, desde = .7, hasta = 1.3) {
  const centro = (n - 1) / 2;
  return Array.from({ length: n }, (_, i) => {
    if (v === 0) return maximo * i / (n - 1);
    const paso = i < centro ? 1 - desde : hasta - 1;
    return v * (1 + paso * (i - centro) / centro);
  });
}

function mapasViga(tipo, caso) {
  if (!caso?.ok || !mapas[tipo]) return [];
  const { entrada: d } = caso;
  const { x, y = 'h', valor, ...mapa } = mapas[tipo];
  const n = tipo === 'alternativas' ? 9 : 17;
  const evaluar = (a, b) => {
    const s = motores[tipo]({ ...d, [x]: a, [y]: b });
    const v = s.ok ? valor(s.resultado) : null;
    return Number.isFinite(v) ? v : null;
  };
  const ys = rango(d[y], n, d.wD);
  let xs = rango(d[x], n, tipo === 'torsion' ? Math.max(1, caso.resultado.phiMn) : 2 * (caso.resultado.phiVc ?? 0));
  if (mapa.limite) {
    // Ampliar sólo el eje de luz si la región visible queda a un lado del límite.
    const usos = ys.flatMap(h => [evaluar(xs[0], h), evaluar(xs.at(-1), h)]).filter(Number.isFinite);
    if (Math.max(...usos) < mapa.limite.valor) xs = rango(d.L, n, 0, .7, 2);
    if (Math.min(...usos) > mapa.limite.valor) xs = rango(d.L, n, 0, .3, 1.3);
  }
  const valores = ys.map(b => xs.map(a => evaluar(a, b)));
  if (tipo === 'alternativas') {
    const alturas = [...new Set(valores.flat().filter(Number.isFinite))].sort((a, b) => a - b);
    mapa.niveles = alturas.filter((_, i) => i % Math.ceil(alturas.length / 10) === 0);
  }
  if (valores[ys.indexOf(d[y])][xs.indexOf(d[x])] == null) {
    mapa.nota += ' El punto de diseño no tiene solución en este mapa.';
  }
  return [{ decimales: 2, ...mapa, xs, ys, valores, ejeX: eje(x), ejeY: eje(y),
    punto: { x: d[x], y: d[y], texto: 'Diseño' } }];
}

module.exports = { mapasViga, mapas };
