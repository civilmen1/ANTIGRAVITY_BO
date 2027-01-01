const { exigir } = require('../../../frava-muro/src/calc/empujes');

const nu = 0.2;
const esquinas = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
];
const gauss = [
  [(1 - Math.sqrt(0.6)) / 2, 5 / 18],
  [0.5, 4 / 9],
  [(1 + Math.sqrt(0.6)) / 2, 5 / 18],
];

function lineas(ejes, c, total, paso) {
  const puntos = [
    ...new Set([0, total, ...ejes.flatMap((x) => [x - c / 2, x, x + c / 2])].map((x) => +x.toFixed(9))),
  ].sort((a, b) => a - b);
  const xs = [0];
  for (const b of puntos.slice(1)) {
    const a = xs.at(-1),
      n = Math.max(1, Math.ceil((b - a) / paso - 1e-9));
    exigir(xs.length + n <= 2600, 'Más de 2600 nodos, aumente la malla.');
    for (let i = 1; i <= n; i++) xs.push(a + ((b - a) * i) / n);
  }
  return xs;
}

// Valor, primera y segunda derivada de la base lineal y las dos cúbicas de Hermite.
// Coordenada local medida desde la esquina, orientada hacia el elemento.
function base(u, lado, longitud) {
  const t = lado ? 1 - u : u,
    s = (lado ? -1 : 1) / longitud;
  return [
    [1 - t, -s, 0],
    [1 - 3 * t * t + 2 * t ** 3, 6 * t * (t - 1) * s, (12 * t - 6) * s * s],
    [(t * (1 - t) ** 2) / s, (1 - t) * (1 - 3 * t), (6 * t - 4) * s],
  ];
}

function elemento(a, b, D) {
  // Hx Ly + Lx Hy - Lx Ly interpola w sin introducir el grado de libertad w,xy.
  function curvaturas(x, y) {
    return esquinas.flatMap(([i, j]) => {
      const [l, h, p] = base(x, i, a),
        [m, g, q] = base(y, j, b);
      return [
        [h[2] * m[0], l[0] * g[2], 2 * (h[1] * m[1] + l[1] * (g[1] - m[1]))],
        [p[2] * m[0], 0, 2 * p[1] * m[1]],
        [0, l[0] * q[2], 2 * l[1] * q[1]],
      ];
    });
  }
  const rigidez = ([x, y, z]) => [D * (x + nu * y), D * (y + nu * x), (D * (1 - nu) * z) / 2];
  const K = new Float64Array(144);
  for (const [x, u] of gauss)
    for (const [y, v] of gauss) {
      const G = curvaturas(x, y);
      G.map(rigidez).forEach(([xx, yy, xy], i) =>
        G.forEach(([p, q, r], j) => {
          K[12 * i + j] += a * b * u * v * (xx * p + yy * q + xy * r);
        })
      );
    }
  return { K, momentos: esquinas.map((p) => curvaturas(...p).map(rigidez)) };
}

// Triángulo inferior por filas, diagonal en el índice cero. Dos sustituciones por carga.
function resolverBanda(K, ancho, fuerzas) {
  const n = K.length;
  for (let i = 0; i < n; i++) {
    const fila = K[i],
      fin = Math.min(i, ancho - 1);
    for (let j = fin; j >= 0; j--) {
      const otra = K[i - j];
      let s = fila[j];
      for (let p = j + 1; p <= fin; p++) s -= fila[p] * otra[p - j];
      if (!j) exigir(s > 0, 'Rigidez singular. Revise luces, malla y balasto.');
      fila[j] = j ? s / otra[0] : Math.sqrt(s);
    }
  }
  for (const f of fuerzas) {
    for (let i = 0; i < n; i++) {
      for (let j = 1; j < ancho && j <= i; j++) f[i] -= K[i][j] * f[i - j];
      f[i] /= K[i][0];
    }
    for (let i = n - 1; i >= 0; i--) {
      f[i] /= K[i][0];
      for (let j = 1; j < ancho && j <= i; j++) f[i - j] -= K[i][j] * f[i];
    }
  }
}

// Entrada y salida en orden y,x. Solo la numeración interna cambia con la orientación.
function placaResortes(xs, ys, h, E, k, cargas) {
  const nx = xs.length,
    ny = ys.length,
    N = nx * ny,
    D = (E * h ** 3) / (12 * (1 - nu ** 2));
  exigir(N <= 2600, 'Más de 2600 nodos, aumente la malla.');
  const ancho = 3 * (Math.min(nx, ny) + 2);
  const K = Array.from({ length: 3 * N }, () => new Float64Array(ancho));
  const indice = (p) => 3 * (nx <= ny ? p : (p % nx) * ny + Math.floor(p / nx));
  const cache = new Map(),
    elementos = [],
    area = new Float64Array(N),
    veces = new Uint8Array(N);
  for (let j = 0; j < ny - 1; j++)
    for (let i = 0; i < nx - 1; i++) {
      const a = xs[i + 1] - xs[i],
        b = ys[j + 1] - ys[j],
        clave = a.toFixed(9) + ',' + b.toFixed(9);
      if (!cache.has(clave)) cache.set(clave, elemento(a, b, D));
      const e = cache.get(clave);
      const nodos = esquinas.map(([x, y]) => (j + y) * nx + i + x);
      const g = nodos.flatMap((p) => {
        area[p] += (a * b) / 4;
        veces[p]++;
        const t = indice(p);
        return [t, t + 1, t + 2];
      });
      for (let u = 0; u < 12; u++)
        for (let v = 0; v < 12; v++) if (g[u] >= g[v]) K[g[u]][g[u] - g[v]] += e.K[12 * u + v];
      elementos.push({ nodos, g, e });
    }
  const fuerzas = cargas.map(() => new Float64Array(3 * N));
  for (let p = 0; p < N; p++) {
    K[indice(p)][0] += k * area[p];
    fuerzas.forEach((f, i) => {
      f[indice(p)] = cargas[i][p];
    });
  }
  resolverBanda(K, ancho, fuerzas);
  const soluciones = fuerzas.map((f) => {
    const M = Array.from({ length: N }, () => [0, 0, 0]);
    for (const { nodos, g, e } of elementos)
      nodos.forEach((p, i) => {
        for (let j = 0; j < 12; j++) for (let t = 0; t < 3; t++) M[p][t] -= (e.momentos[i][j][t] * f[g[j]]) / veces[p];
      });
    return { w: area.map((_, p) => f[indice(p)]), M };
  });
  return { D, area, soluciones };
}

module.exports = { lineas, placaResortes };
