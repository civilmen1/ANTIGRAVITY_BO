const { RAD } = require('../calc/empujes');
const { completar } = require('../ui/datos');
const { elegirEscala } = require('../../../frava-canal/src/draw/laminaA3');
const { num } = require('../../../frava-canal/src/draw/controlDocumento');
const { dimension, grupo } = require('../../../frava-agua/src/draw/planosAgua');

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
  const paso = (b - a) / dovelas;
  const baseDovela = x => yc - Math.sqrt(Math.max(0, R ** 2 - (x - xc) ** 2));
  return {
    terreno, traza, piezas: [[...terreno, [der, fondo], [izq, fondo]]], H,
    limites: [...terreno, centro, ...traza], arco: { xc, yc, R, inicio, fin },
    filas: [['Método', 'Bishop simplificado'], ['FS de Bishop', num(r.FS), true],
      ['FS mínimo', num(fsMinimo, 2)], ...(r.FSfellenius == null ? [] : [['FS de Fellenius', num(r.FSfellenius)]]),
      ['Peso unitario γ', gamma + ' kN/m³'], ['Cohesión c', c + ' kPa'], ['Fricción φ', phi + '°'],
      ['Inclinación β', beta + '°'], ['ru', String(ru)], ['kh', String(kh)], ['Dovelas', String(dovelas)],
      ['Centro (xc, yc)', num(xc, 2) + ' / ' + num(yc, 2) + ' m'], ['Radio', num(R, 2) + ' m']],
    notas: ['Origen en el pie. La traza roja representa la superficie de falla circular.'],
    detalle() {
      const margen = Math.floor(dovelas / 3);
      const desde = a + margen * paso, hasta = b - margen * paso;
      const minimo = baseDovela(Math.max(desde, Math.min(xc, hasta)));
      const alto = suelo(hasta) - minimo;
      const escala = elegirEscala(1000 * Math.max((hasta - desde) / 94, alto / 58));
      const v = grupo([198, -48], escala / 1000, 'DETALLE DE DOVELAS', 96);
      v.ancho = 112;
      v.texto(0, 37, 'Escala 1:' + escala);
      const p = (x, y) => [(x - (desde + hasta) / 2) / v.factor, (y - minimo - alto / 2) / v.factor];
      const cortes = Array.from({ length: dovelas - 2 * margen + 1 }, (_, i) => desde + i * paso);
      for (const x of cortes) v.linea([p(x, suelo(x)), p(x, baseDovela(x))], 'C-ANNO-DIMS');
      const quiebres = [0, L].filter(x => x > desde && x < hasta);
      v.linea([desde, ...quiebres, hasta].map(x => p(x, suelo(x))), 'C-TOPO-EXST');
      v.linea(Array.from({ length: 49 }, (_, i) => {
        const x = desde + (hasta - desde) * i / 48;
        return p(x, baseDovela(x));
      }), 'C-ANNO-DIMS');
      v.texto(0, -39, 'Ancho de dovela = ' + num(paso, 3) + ' m');
      return v;
    },
    dibujar(v, p) {
      const fino = puntos => v.linea(puntos, 'C-ANNO-DIMS');
      const [x, y] = p(centro);
      fino([[x - 2, y], [x + 2, y]]);
      fino([[x, y - 2], [x, y + 2]]);
      fino([[x, y], p(traza[48])]);
      for (let j = 1; j < dovelas; j++) {
        const u = a + paso * j;
        fino([p([u, suelo(u)]), p([u, baseDovela(u)])]);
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
