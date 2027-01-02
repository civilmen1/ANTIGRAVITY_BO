const { enCm } = require('../../../frava-canal/src/draw/numero');
const { dimension } = require('../../../frava-agua/src/draw/planosAgua');

function planoCombinada(d, r, { L, B, h, barras, db }) {
  const columnas = [1, 2].map((n, i) => ({
    x: d.a1 + i * d.s - L / 2, cx: d['c' + n + 'x'], cy: d['c' + n + 'y'],
  }));
  const franjas = barras.length ? columnas.map(({ x }, i) => {
    const barra = barras[i + 2];
    // Al llegar al borde se desplaza la franja completa hacia el interior.
    const limite = (L - barra.ancho) / 2;
    const centro = Math.max(-limite, Math.min(limite, x));
    return { barra, centro };
  }) : [];
  return {
    titulo: 'ZAPATA COMBINADA', lamina: 'ZC-01', ancho: L, fondo: B, columnas, franjas,
    arranque: (d.Df ?? h) + Math.max(d.c1x, d.c2x) / 2,
    filas: [
      ['Presión admisible qadm', d.qadm + ' kPa'],
      ['Presión máxima de servicio', r.qmax.toFixed(2) + ' kPa'],
      ['Presión de diseño qu', r.qu.toFixed(2) + ' kPa'],
    ],
    notas: ['El cálculo da el área del acero transversal fuera de las franjas; el calculista elige las barras.'],
    planta(v, k, y, posiciones) {
      const cota = (a, b, nivel, texto) => {
        for (const x of [a, b]) v.linea([[x, nivel > y + 10 ? y + 12 : y + 1], [x, nivel + 1]], 'C-ANNO-DIMS');
        dimension(v, [a, nivel], [b, nivel], texto);
      };
      cota(columnas[0].x * k, columnas[1].x * k, y + 15, 's = ' + d.s.toFixed(2));
      if (!barras.length) return;
      const a = barras[0].tramo * k / 2;
      for (const lado of [-1, 1]) {
        const z = lado * y * .65;
        v.texto(-a - 6, z - 1, lado > 0 ? 'P2' : 'P1');
        for (const p of posiciones(barras[lado > 0 ? 1 : 0], 1000 / k)) {
          v.linea([[-a, p], [a, p]], 'S-CONC-RBAR', lado > 0 ? [3, 1] : undefined);
        }
      }
      for (const { barra, centro } of franjas) {
        const x = centro * k, b = barra.ancho * k / 2, fin = barra.tramo * k / 2;
        const u = b >= 3 ? x : x + (barra === barras[2] ? -1 : 1) * (b + 4);
        v.texto(u, y + 3.4, 'P' + (barras.indexOf(barra) + 1));
        if (u !== x) v.linea([[x, fin], [u, fin]], 'C-ANNO-DIMS');
        cota(x - b, x + b, y + 6, barra.ancho.toFixed(2));
        for (const p of posiciones(barra, 1000 / k)) {
          v.linea([[x + p, -fin], [x + p, fin]], 'S-CONC-RBAR');
        }
      }
      barras.forEach(({ eje, cantidad, ancho, separacion }, i) => {
        const franja = ancho == null ? '' : ' en ' + ancho.toFixed(2) + ' m';
        v.texto(0, -y - 18 - 6 * i, `P${i + 1} · ` + eje + ': ' + cantidad + ' Ø' + db + franja + ' c/' + enCm(separacion, 1) + ' cm', 2.5);
      });
      v.texto(0, -y - 42, 'Transversal en el resto: As ≥ ' + r.transversalMinimo.toFixed(0) + ' mm²/m', 2.5);
    },
  };
}

module.exports = { planoCombinada };
