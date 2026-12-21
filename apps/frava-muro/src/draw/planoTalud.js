const { RAD } = require('../calc/empujes');
const { completar } = require('../ui/datos');
const { num } = require('../../../frava-canal/src/draw/controlDocumento');
const { dimension } = require('../../../frava-agua/src/draw/planosAgua');

// El motor devuelve el círculo, pero no expone los cortes. Proyectar el centro
// sobre cada tramo del terreno y medir la semicuerda en la dirección del tramo.
function extremos(xc, yc, R, H, L) {
  const xs = [];
  for (const [x, y, pendiente, desde, hasta] of [
    [0, 0, 0, -Infinity, 0], [0, 0, H / L, 0, L], [L, H, 0, L, Infinity],
  ]) {
    const norma = Math.hypot(1, pendiente);
    const distancia = (yc - y - pendiente * (xc - x)) / norma;
    if (Math.abs(distancia) >= R) continue;
    const medio = xc + distancia * pendiente / norma;
    const dx = Math.sqrt(R ** 2 - distancia ** 2) / norma;
    for (const u of [medio - dx, medio + dx]) if (u >= desde && u <= hasta) xs.push(u);
  }
  return [Math.min(...xs), Math.max(...xs)];
}

function perfilTalud(tipo, d, r) {
  const { H, beta, gamma, c, phi, ru = 0, kh = 0, dovelas = 30, fsMinimo } = completar('talud', d);
  const { xc, yc, R } = tipo === 'circulo' ? d : r;
  const L = H / Math.tan(beta * RAD);
  const [a, b] = extremos(xc, yc, R, H, L);
  const izq = Math.min(0, a) - H * .4, der = Math.max(b, L) + H * .4;
  const terreno = [[izq, 0], [0, 0], [L, H], [der, H]];
  const suelo = x => Math.max(0, Math.min(H, x * H / L));
  const angulo = x => 360 + Math.atan2(suelo(x) - yc, x - xc) / RAD;
  const inicio = angulo(a), fin = angulo(b);
  const traza = Array.from({ length: 97 }, (_, j) => {
    const t = (inicio + (fin - inicio) * j / 96) * RAD;
    return [xc + R * Math.cos(t), yc + R * Math.sin(t)];
  });
  const fondo = Math.min(0, ...traza.map(p => p[1])) - .25 * H;
  const centro = [xc, yc];
  return {
    terreno, traza, piezas: [[...terreno, [der, fondo], [izq, fondo]]], H,
    limites: [...terreno, centro, ...traza], arco: { xc, yc, R, inicio, fin },
    filas: [['Método', 'Bishop simplificado'], ['FS de Bishop', num(r.FS), true],
      ['FS mínimo', num(fsMinimo, 2)], ...(r.FSfellenius == null ? [] : [['FS de Fellenius', num(r.FSfellenius)]]),
      ['Peso unitario γ', gamma + ' kN/m³'], ['Cohesión c', c + ' kPa'], ['Fricción φ', phi + '°'],
      ['Inclinación β', beta + '°'], ['ru', String(ru)], ['kh', String(kh)], ['Dovelas', String(dovelas)],
      ['Centro (xc, yc)', num(xc, 2) + ' / ' + num(yc, 2) + ' m'], ['Radio', num(R, 2) + ' m']],
    notas: ['Origen en el pie. La traza roja representa la superficie de falla circular.'],
    dibujar(v, p) {
      const fino = puntos => v.linea(puntos, 'C-ANNO-DIMS');
      const [x, y] = p(centro);
      fino([[x - 2, y], [x + 2, y]]);
      fino([[x, y - 2], [x, y + 2]]);
      fino([[x, y], p(traza[48])]);
      for (let j = 1; j < dovelas; j++) {
        const u = a + (b - a) * j / dovelas;
        fino([p([u, suelo(u)]), p([u, yc - Math.sqrt(Math.max(0, R ** 2 - (u - xc) ** 2))])]);
      }
      v.linea(traza.map(p), 'C-TOPO-SLIP');
      const [xx, yy] = p([der, H]), base = p([0, 0])[1];
      for (const z of [base, yy]) fino([[xx, z], [xx + 8, z]]);
      dimension(v, [base, xx + 7], [yy, xx + 7], num(H, 2), true, 4);
      v.texto(0, -67, 'R = ' + num(R, 2));
      v.texto(-31, -78, 'FS = ' + num(r.FS), 3);
      v.texto(27, -78, 'FS mínimo = ' + num(fsMinimo, 2), 3);
    },
  };
}

module.exports = { perfilTalud };
