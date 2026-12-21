const { cara } = require('../../../frava-canal/src/draw/vista3d');

function planoCabezal(d, r, { B, L, h, cx, cy }) {
  const { nx, ny, sx = 0, sy = 0, dp, empotramiento = 100 } = d;
  const ejes = Array.from({ length: nx }, (_, i) => i * sx + d.borde - B / 2);
  const pilotes = ejes.flatMap(x => Array.from({ length: ny }, (_, j) => [x, j * sy + d.borde - L / 2]));
  const profundidad = 2 * dp;
  return {
    titulo: 'CABEZAL DE PILOTES', lamina: 'CP-01', ancho: B, fondo: L,
    columnas: [{ x: 0, cx, cy }], arranque: h + cx, profundidad, empotramiento,
    filas: [
      ['Capacidad admisible Radm', d.Radm + ' kN'],
      ['Reacción mínima', r.Rmin.toFixed(0) + ' kN'],
      ['Reacción máxima mayorada', r.RuMax.toFixed(0) + ' kN'],
    ],
    notas: ['La capacidad geotécnica del pilote (Radm) es dato del estudio de suelos; el programa no la calcula.'],
    planta(v, k) {
      for (const [x, y] of pilotes) {
        v.linea([[x * k, y * k]], 'S-CONC');
        v.trazos.at(-1).radio = dp * k / 2;
      }
      v.texto(0, 66, r.pilotes + ' pilotes Ø' + dp.toFixed(2) + ' m', 2.7);
      v.texto(0, -70, 'Reacción máxima ' + r.Rmax.toFixed(0) + ' kN', 2.5);
    },
    corte(v, k, base, rect) {
      for (const x of ejes) {
        v.linea(rect(dp * k / 2, base - profundidad * k, base + empotramiento * k / 1000, x * k), 'S-CONC');
      }
      v.texto(0, 26, 'Empotramiento del pilote ' + empotramiento.toFixed(0) + ' mm');
    },
    caras: pilotes.flatMap(([x, y]) => {
      const anillo = Array.from({ length: 16 }, (_, i) => {
        const a = i * Math.PI / 8;
        return [x + dp / 2 * Math.cos(a), y + dp / 2 * Math.sin(a), 0];
      });
      return anillo.map((p, i) => {
        const q = anillo[(i + 1) % anillo.length];
        return cara([p, q, [q[0], q[1], -profundidad], [p[0], p[1], -profundidad]]);
      });
    }),
  };
}

module.exports = { planoCabezal };
