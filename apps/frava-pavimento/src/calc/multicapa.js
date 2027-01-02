// Burmister–Huang, LEA pp. 14–25. k = m/H, de modo que k·z = mλ.
// J0 y J1 por serie de potencias y expansión asintótica de Hankel.
function bessel(x, n) {
  if (x < 14) {
    let t = n ? x / 2 : 1, s = t;
    for (let j = 1; j < 48 && Math.abs(t) > 1e-17; j++) {
      t *= -x * x / (4 * j * (j + n));
      s += t;
    }
    return s;
  }
  let p = 1, q = 0, t = 1;
  for (let j = 1; j <= 14; j++) {
    t *= (4 * n - (2 * j - 1) ** 2) / (8 * j * x);
    if (j % 2) q += t;
    else { t = -t; p += t; }
  }
  const f = x - (2 * n + 1) * Math.PI / 4;
  return Math.sqrt(2 / (Math.PI * x)) * (p * Math.cos(f) - q * Math.sin(f));
}

const ceros = [0];
function ceroJ1(i) {
  if (!ceros[i]) {
    let x = (i + .25) * Math.PI;
    for (let j = 0; j < 4; j++) {
      const y = bessel(x, 1);
      x -= y / (bessel(x, 0) - y / x);
    }
    ceros[i] = x;
  }
  return ceros[i];
}

// Gauss–Legendre de ocho puntos por tramo.
const nodos = [[.18343464249565, .36268378337836], [.52553240991633, .31370664587789],
  [.79666647741363, .22238103445337], [.96028985649754, .10122853629038]];
function integrar(a, b, evaluar) {
  const c = (a + b) / 2, h = (b - a) / 2;
  for (const [x, w] of nodos) {
    evaluar(c - h * x, h * w);
    evaluar(c + h * x, h * w);
  }
}

function resolver(M, x) {
  const n = M.length;
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let j = i + 1; j < n; j++) if (Math.abs(M[j][i]) > Math.abs(M[p][i])) p = j;
    const fila = M[p];
    M[p] = M[i]; M[i] = fila;
    for (let j = i + 1; j < n; j++) {
      const f = M[j][i] / fila[i];
      if (!f) continue;
      for (let l = i + 1; l <= n; l++) M[j][l] -= f * fila[l];
    }
  }
  for (let i = n - 1; i >= 0; i--) {
    let v = M[i][n];
    for (let j = i + 1; j < n; j++) v -= M[i][j] * x[j];
    x[i] = v / M[i][i];
  }
}

// Orden B,D,A,C. El semiespacio solo tiene B,D. Se desplaza el origen
// de cada par al extremo donde su exponencial vale uno.
function condiciones(M, fila, i, c, t, fondo, signo) {
  const j = 4 * i, v = 2 * c.nu, g = (1 + c.nu) / c.E;
  const u = fondo ? t : 0, Q = signo * Math.exp(-u);
  M[fila][j] = Q; M[fila][j + 1] = Q * (1 - v + u);
  M[fila + 1][j] = -Q; M[fila + 1][j + 1] = Q * (v - u);
  if (fila) {
    M[fila + 2][j] = g * Q; M[fila + 2][j + 1] = g * Q * (2 - 2 * v + u);
    M[fila + 3][j] = g * Q; M[fila + 3][j + 1] = g * Q * (u - 1);
  }
  if (c.h == null) return;
  const w = fondo ? 0 : -t, P = signo * Math.exp(w);
  M[fila][j + 2] = P; M[fila][j + 3] = P * (v - 1 + w);
  M[fila + 1][j + 2] = P; M[fila + 1][j + 3] = P * (v + w);
  if (fila) {
    M[fila + 2][j + 2] = -g * P; M[fila + 2][j + 3] = g * P * (2 - 2 * v - w);
    M[fila + 3][j + 2] = g * P; M[fila + 3][j + 3] = g * P * (1 + w);
  }
}

// En z=0 se resta el semiespacio homogéneo antes de integrar. Su
// desplazamiento se recupera integrando 1/distancia sobre el disco.
function superficie({ E, nu }, q, a, r) {
  const p = r < a ? q : r === a ? q / 2 : 0;
  const L = (1 - 2 * nu) * q / 2 * Math.min(1, (a / r) ** 2);
  let integral = 0;
  for (let i = 0; i < 12; i++) integrar(i * Math.PI / 24, (i + 1) * Math.PI / 24, (x, w) => {
    const s = Math.sin(x);
    integral += w * (r <= a ? Math.sqrt(a * a - r * r * s * s) : a * a * Math.cos(x) ** 2 / Math.sqrt(r * r - a * a * s * s));
  });
  return { sz: p, sr: p - L, st: 2 * nu * p + L, tau: 0, uz: 4 * (1 - nu * nu) * q * integral / (Math.PI * E) };
}

function respuestasMulticapa(capas, { q, a }, puntos) {
  const n = capas.length * 4 - 2;
  const M = Array.from({ length: n }, () => new Float64Array(n + 1));
  const x = new Float64Array(n + 2);
  const topes = [0];
  for (const c of capas.slice(0, -1)) topes.push(topes.at(-1) + c.h);
  const salida = puntos.map(({r, z}) => z ? { sz: 0, sr: 0, st: 0, tau: 0, uz: 0 } : superficie(capas[0], q, a, r));
  const radio = Math.max(a, ...puntos.map(p => p.r));
  const fin = 26 / Math.min(...puntos.map(p => p.z || 2 * capas[0].h));
  if (!Number.isFinite(fin) || fin * radio > 50000) throw new RangeError('Revise las profundidades y dimensiones de la carga.');
  function evaluar(k, peso) {
    for (const fila of M) fila.fill(0);
    M[0][n] = 1;
    capas.forEach((c, i) => {
      const t = k * (c.h ?? 0);
      condiciones(M, i ? 4 * i - 2 : 0, i, c, t, false, 1);
      if (c.h != null) condiciones(M, 4 * i + 2, i, c, t, true, -1);
    });
    resolver(M, x);
    const f = q * a * peso * bessel(k * a, 1);
    for (let i = 0; i < puntos.length; i++) {
      const {r, z, capa} = puntos[i], {E, nu, h} = capas[capa];
      const j = 4 * capa, v = 2 * nu, u = k * (z - topes[capa]), w = h == null ? 0 : u - k * h;
      const Q = Math.exp(-u), P = Math.exp(w);
      const B = x[j] * Q - (z ? 0 : v), D = x[j + 1] * Q - (z ? 0 : 1);
      const A = x[j + 2] * P, C = x[j + 3] * P;
      const U = A + C * (1 + w) + B + D * (u - 1);
      const J = f * bessel(k * r, 0), T = f * bessel(k * r, 1), L = r ? T / (k * r) : J / 2;
      const W = v * J * (C - D), s = salida[i];
      s.sz += J * (A + C * (v - 1 + w) + B + D * (1 - v + u));
      s.sr -= (J - L) * U + W;
      s.st -= L * U + W;
      s.tau -= T * (A + C * (v + w) - B + D * (v - u));
      s.uz += J * (1 + nu) / (E * k) * (B + D * (2 - 2 * v + u) - A + C * (2 - 2 * v - w));
    }
  }
  let inicio = 0;
  for (let i = 1; inicio < fin; i++) {
    const b = Math.min(fin, ceroJ1(i) / radio);
    const partes = i === 1 ? 6 : 1;
    for (let l = 0; l < partes; l++) integrar(inicio + (b - inicio) * l / partes, inicio + (b - inicio) * (l + 1) / partes, evaluar);
    inicio = b;
  }
  return salida.map((s, i) => {
    const {E, nu} = capas[puntos[i].capa], {sz, sr, st} = s;
    return { ...s, ez: (sz - nu * (sr + st)) / E, er: (sr - nu * (sz + st)) / E, et: (st - nu * (sz + sr)) / E };
  });
}
module.exports = { respuestasMulticapa };
