const { positivo, enRango } = require('../../../frava-agua/src/calc/tanque');
const { letraColumna } = require('../../../frava-agua/src/calc/xlsx');
const { exigir, resolverCaso } = require('../../../frava-muro/src/calc/empujes');
const { detalleFlexion } = require('../../../frava-viga/src/calc/detalle');
const { areaBarra } = require('../../../frava-viga/src/calc/seccion');
const {
  COMBINACIONES,
  materiales,
  cantos,
  cortante,
  punzonamiento,
  flexion,
  comprobar,
  documentar,
} = require('./armado');
const { aplastamiento, pasadores } = require('./union');
const { lineas, placaResortes } = require('./placaResortes');

const nombreColumna = (i, j) => letraColumna(i) + (j + 1);
const caras = ['inferior', 'superior'];
function completarLosa(d) {
  return {
    fc: 21,
    fy: 420,
    fcColumna: d.fc ?? 21,
    recubrimiento: 75,
    recubrimientoSuperior: 50,
    diametro: 16,
    diametroSuperior: d.diametro ?? 16,
    diametroPasador: 16,
    largoBarra: 12,
    Df: d.h,
    sobrecarga: 0,
    gammaHormigon: 24,
    malla: 0.5,
    ...d,
  };
}

function direccion(luces, v, c, malla) {
  exigir(
    Array.isArray(luces) && enRango(luces.length, 1, 7) && luces.every((l) => positivo(l) && l > c),
    'Indique de 1 a 7 luces mayores que el lado de la columna por dirección.'
  );
  exigir(positivo(v) && v >= c / 2, 'Aumente el voladizo hasta la mitad del lado de la columna.');
  const ejes = [v],
    fajas = [];
  for (const l of luces) ejes.push(ejes.at(-1) + l);
  const total = ejes.at(-1) + v;
  let a = 0;
  luces.forEach((l, i) => {
    const b = ejes[i] + l / 4;
    fajas.push({ tipo: 'columnas', a, b }, { tipo: 'central', a: b, b: b + l / 2 });
    a = b + l / 2;
  });
  fajas.push({ tipo: 'columnas', a, b: total });
  const xs = lineas(ejes, c, total, malla);
  const indices = ejes.map((x) => xs.findIndex((u) => Math.abs(u - x) < 1e-8));
  return { xs, ejes, indices, total, c, fajas };
}

// La columna se reparte entre caras y eje incluso cuando la malla subdivide media sección.
function nodales(dir, i) {
  return [-1, 0, 1].map((s) => [
    dir.xs.findIndex((x) => Math.abs(x - dir.ejes[i] - (s * dir.c) / 2) < 1e-8),
    s ? 0.25 : 0.5,
  ]);
}

function perimetro(libre, borde, { cx, cy, fc }, dp, P, q) {
  const t = dp / 1000,
    L = [cx, cy].map((c, i) => (libre[i] ? borde[i] + (c + t) / 2 : c + t));
  const lados = libre.map((v) => (v ? 1 : 2)),
    abiertos = 4 - lados[0] - lados[1];
  const bo = (lados[1] * L[0] + lados[0] * L[1]) * 1000;
  const R = q * L[0] * L[1],
    Vu = Math.max(0, P - R);
  const { phiVc } = punzonamiento(Vu, bo, cx, cy, dp, fc, 40 - 10 * abiertos);
  // CR11.11.7, coordenada local desde el lado libre. J en m⁴.
  const ejes = L.map((a, i) => {
    const b = L[1 - i],
      n = lados[1 - i],
      m = lados[i];
    const g = ((n * a * a) / 2 + a * b) / (n * a + m * b);
    const J = t * (n * a * ((a * a + t * t) / 12 + (a / 2 - g) ** 2) + b * ((a - g) ** 2 + (m - 1) * g * g));
    const xc = libre[i] ? borde[i] : a / 2;
    const M = P * (xc - g) - R * (a / 2 - g),
      gv = 1 - 1 / (1 + (2 / 3) * Math.sqrt(a / b));
    return { a, b, n, m, g, J, xc, M, gv };
  });
  let vu = -1,
    vertice;
  for (const x of [0, L[0]])
    for (const y of [0, L[1]]) {
      if (abiertos === 2 && !x && !y) continue;
      const v = Math.abs(
        (Vu * 1000) / (bo * dp) + ejes.reduce((s, { g, M, gv, J }, i) => s + (gv * M * ([x, y][i] - g)) / J / 1000, 0)
      );
      if (v > vu) {
        vu = v;
        vertice = [x, y];
      }
    }
  return {
    tipo: ['interior', 'borde', 'esquina'][abiertos],
    bo,
    Vu,
    Mx: Math.abs(ejes[0].M),
    My: Math.abs(ejes[1].M),
    vu,
    phivc: (phiVc * 1000) / (bo * dp),
    P,
    R,
    q,
    dp,
    ejes,
    vertice,
  };
}

function revisarColumna(col, dirs, d, dp, combos) {
  const { i, j, x, y, p } = col;
  const borde = dirs.map(({ total }, a) => Math.min([x, y][a], total - [x, y][a]));
  const opciones = [
    [false, false],
    [true, false],
    [false, true],
    [true, true],
  ].filter((libre) =>
    dirs.every(({ c, ejes }, a) =>
      libre[a] ? [i, j][a] === 0 || [i, j][a] === ejes.length - 1 : borde[a] >= (c + dp / 1000) / 2
    )
  );
  exigir(opciones.length, 'Aumente las luces o voladizos para alojar el perímetro crítico.');
  let peor;
  for (const { nombre, pu, reaccion } of combos)
    for (const libre of opciones) {
      const v = perimetro(libre, borde, d, dp, pu(col), reaccion[p]);
      if (!peor || v.vu / v.phivc > peor.vu / peor.phivc + 1e-12) peor = { ...v, nombre };
    }
  const Pu = Math.max(...combos.map((c) => c.pu(col)));
  const ap = aplastamiento(Pu, { ...d, B: 2 * borde[0], L: 2 * borde[1] });
  return { ...col, ...peor, Pu, ap, cumple: peor.vu <= peor.phivc, cumpleAplastamiento: ap.cumple };
}

// Pesos del promedio lineal sobre una faja, con intervalos parciales en sus límites.
function pesos(xs, { a, b }) {
  const w = xs.map(() => 0);
  for (let i = 1; i < xs.length; i++) {
    const l = xs[i - 1],
      r = xs[i],
      u = Math.max(l, a),
      v = Math.min(r, b);
    if (v <= u) continue;
    const f = (v - u) / (b - a),
      t = ((u + v) / 2 - l) / (r - l);
    w[i - 1] += f * (1 - t);
    w[i] += f * t;
  }
  return w;
}

function disenarDireccion(r, d, dirs, combos, capas, e, area) {
  const eje = 'XY'[e],
    { xs, ejes, c, total } = dirs[e],
    trans = dirs[1 - e];
  const nodo = (i, j) => (e ? j + i * trans.xs.length : i + j * xs.length);
  const dd = Math.min(...capas.map((a) => a.d[e])),
    distancia = c / 2 + dd / 1000;
  const cortes = ejes
    .flatMap((x) => [x - distancia, x + distancia])
    .filter((x) => x > 0 && x < total && ejes.every((u) => Math.abs(x - u) >= distancia - 1e-6));
  let Vu = 0,
    suelo = 0,
    cargas = 0;
  for (const { reaccion, pu } of combos) {
    const R = xs.map((_, i) =>
      trans.xs.reduce((s, __, j) => {
        const p = nodo(i, j);
        return s + reaccion[p] * area[p];
      }, 0)
    );
    for (const x of cortes) {
      let v = 0;
      xs.forEach((u, i) => {
        const a = i ? (xs[i - 1] + u) / 2 : 0,
          b = i === xs.length - 1 ? total : (u + xs[i + 1]) / 2;
        v += R[i] * Math.max(0, Math.min(1, (x - a) / (b - a)));
      });
      const suma = v;
      for (const col of r.columnas) if ((e ? col.y : col.x) < x) v -= pu(col);
      if (Math.abs(v) > Vu) {
        Vu = Math.abs(v);
        suelo = suma;
        cargas = suma - v;
      }
    }
  }
  r.cortante[eje] = { ...cortante(Vu, trans.total, dd, d.fc), d: dd, suelo, cargas };
  const fajas = trans.fajas.map((f) => ({ ...f, w: pesos(trans.xs, f) }));
  for (const [u, { cara, db, rec, d: ds }] of capas.entries()) {
    const max = {},
      clave = cara + eje;
    const mapa = (r.mapa[clave] = r.mapa.q.map((row) => row.map(() => 0)));
    for (const { M, nombre } of combos)
      xs.forEach((x, i) => {
        const valores = trans.xs.map((_, j) => {
          const m = M[nodo(i, j)],
            v = Math.max(0, (u ? -1 : 1) * m[e] + Math.abs(m[2]));
          const fila = mapa[e ? i : j],
            col = e ? j : i;
          fila[col] = Math.max(fila[col], v);
          return v;
        });
        if (ejes.some((a) => Math.abs(x - a) < c / 2 - 1e-6)) return;
        for (const { tipo, w, a, b } of fajas) {
          const Mu = w.reduce((s, t, j) => s + t * valores[j], 0);
          if (!max[tipo] || Mu > max[tipo].Mu) max[tipo] = { Mu, inicio: a, fin: b, seccion: x, combinacion: nombre };
        }
      });
    const grupo = (r.armado[cara][eje] = {});
    for (const [tipo, critica] of Object.entries(max)) {
      const { Mu } = critica;
      const canto = ds[e];
      // Solo el mínimo se reparte por mitades. El canto de flexión es el real.
      const { AsReq, AsMin, As } = flexion(Mu, 1, canto, d.h / 2, d.fc, d.fy, rec, db);
      const sep = As && 10 * Math.floor(Math.min((1000 * areaBarra(db)) / As, 3000 * d.h, 450) / 10 + 1e-9);
      grupo[tipo] = {
        ...critica,
        d: canto,
        db,
        AsReq,
        AsMin,
        As,
        separacion: sep || null,
        AsProvisto: sep ? (1000 * areaBarra(db)) / sep : null,
        cumple: sep >= db + Math.max(25, db),
      };
    }
    const detalle = detalleFlexion({ fc: d.fc, fy: d.fy, diametro: db }, 2 * db);
    const empalme = u && 1000 * d.h - rec - db > 300 ? detalle.empalmeSuperior : detalle.empalme;
    const barra = d.largoBarra * 1000,
      util = total * 1000 - 2 * rec;
    exigir(barra > empalme, 'Use una barra comercial más larga que el empalme.');
    exigir(util > db, 'Aumente la dimensión de la losa para alojar el recubrimiento.');
    const cantidad = Math.max(0, Math.ceil((util - barra) / (barra - empalme) - 1e-9));
    r.barras[cara][eje] = { empalme, cantidad, largo: (util + cantidad * empalme) / 1000, db, rec };
  }
}

function verificar(datos) {
  const d = completarLosa(datos);
  const { sx, sy, vx, vy, h, cx, cy, k, qadm, PD, PL, malla, sobrecarga, gammaHormigon } = d;
  for (const [nombre, v] of Object.entries({
    h,
    cx,
    cy,
    k,
    qadm,
    gammaHormigon,
    fcColumna: d.fcColumna,
    largoBarra: d.largoBarra,
  }))
    exigir(positivo(v), 'Introduzca ' + nombre + ' positivo.');
  exigir(sobrecarga === 0 || positivo(sobrecarga), 'Indique una sobrecarga no negativa.');
  exigir(positivo(d.Df) && d.Df >= h, 'Aumente Df hasta cubrir h.');
  exigir(enRango(malla, 0.1, 1), 'Use una malla de 0.1 a 1 m.');
  const capas = caras.map((cara, i) => {
    const { rec, db } = materiales(
      i ? { ...d, recubrimiento: d.recubrimientoSuperior, diametro: d.diametroSuperior } : d
    );
    const { dx, dy, base, d: dp } = cantos(h, rec, db);
    return { cara, rec, db, base, dp, d: [dx, dy] };
  });
  const [X, Y] = [direccion(sx, vx, cx, malla), direccion(sy, vy, cy, malla)];
  const { xs, total: A } = X,
    { xs: ys, total: B } = Y,
    nx = xs.length,
    ny = ys.length,
    N = nx * ny;
  exigir(N <= 2600, 'Más de 2600 nodos, aumente la malla.');
  for (const tabla of [PD, PL])
    exigir(
      Array.isArray(tabla) &&
        tabla.length === Y.ejes.length &&
        tabla.every((row) => Array.isArray(row) && row.length === X.ejes.length),
      'Ajuste la tabla de cargas a todos los cruces de ejes.'
    );
  const FD = new Float64Array(N),
    FL = new Float64Array(N),
    cols = [];
  let carga = 0,
    mx = 0,
    my = 0;
  Y.ejes.forEach((y, j) =>
    X.ejes.forEach((x, i) => {
      const columna = nombreColumna(i, j),
        D = PD[j][i],
        L = PL[j][i];
      exigir(positivo(D) && (L === 0 || positivo(L)), columna + ' debe tener PD positiva y PL no negativa.');
      cols.push({ x, y, i, j, columna, D, L, p: Y.indices[j] * nx + X.indices[i] });
      carga += D + L;
      mx += x * (D + L);
      my += y * (D + L);
      for (const [a, u] of nodales(X, i))
        for (const [b, v] of nodales(Y, j)) {
          FD[a + b * nx] += D * u * v;
          FL[a + b * nx] += L * u * v;
        }
    })
  );
  const E = 4700000 * Math.sqrt(d.fc);
  const {
    D,
    area,
    soluciones: [muerta, viva],
  } = placaResortes(xs, ys, h, E, k, [FD, FL]);
  const combos = COMBINACIONES.map(([nombre, fd, fl]) => ({
    nombre,
    pu: (c) => fd * c.D + fl * c.L,
    reaccion: muerta.w.map((w, p) => k * (fd * w + fl * viva.w[p])),
    M: muerta.M.map((m, p) => m.map((v, i) => fd * v + fl * viva.M[p][i])),
  }));
  const fijo = gammaHormigon * h + sobrecarga;
  const presion = muerta.w.map((w, p) => k * (w + viva.w[p]) + fijo);
  const qmax = Math.max(...presion),
    qmin = Math.min(...presion);
  const descensos = muerta.w.map((w, p) => 1000 * (w + viva.w[p]));
  const q = ys.map((_, j) => xs.map((_, i) => presion[j * nx + i]));
  const ex = mx / carga - A / 2,
    ey = my / carga - B / 2,
    giro = (6 * Math.abs(ex)) / A + (6 * Math.abs(ey)) / B;
  const { dp, base, db } = capas[0];
  const columnas = cols.map((col) => revisarColumna(col, [X, Y], d, dp, combos));
  const r = {
    A,
    B,
    nodosX: nx,
    nodosY: ny,
    E,
    D,
    l: (D / k) ** 0.25,
    carga,
    peso: fijo * A * B,
    qmax,
    qmin,
    wmax: Math.max(...descensos),
    wmin: Math.min(...descensos),
    reaccion: presion.reduce((s, v, p) => s + v * area[p], 0),
    cumplePresion: qmax <= qadm,
    contactoTotal: qmin >= 0,
    asientoMax: (qmax * 1000) / k,
    asientoMin: (qmin * 1000) / k,
    rigida: { ex, ey, qmax: (carga / A / B) * (1 + giro) + fijo, qmin: (carga / A / B) * (1 - giro) + fijo },
    mapa: { xs, ys, q, asiento: q.map((row) => row.map((v) => (v * 1000) / k)) },
    columnas,
    ejes: { X: X.ejes, Y: Y.ejes },
    fajas: { X: Y.fajas, Y: X.fajas },
    armado: { inferior: {}, superior: {} },
    barras: { inferior: {}, superior: {} },
    cortante: {},
    pasadores: pasadores({ ...d, base, db }, columnas[0].ap.AsPasadores),
    cumpleAltura: capas[0].d[1] >= 150,
  };
  const pruebas = [
    [r.cumplePresion, 'Presión excesiva. Aumente los voladizos.'],
    [r.contactoTotal, 'Hay despegue. El modelo lineal pierde validez. Aumente h o redistribuya las cargas.'],
    [r.cumpleAltura, 'Altura insuficiente. Aumente h.'],
    [r.pasadores.cumple, 'Aumente h o reduzca el diámetro de pasador.'],
  ];
  for (const [e, eje] of ['X', 'Y'].entries()) {
    disenarDireccion(r, d, [X, Y], combos, capas, e, area);
    pruebas.push([r.cortante[eje].cumple, 'Cortante ' + eje + ' excesivo. Aumente h.']);
    for (const cara of caras)
      for (const [tipo, f] of Object.entries(r.armado[cara][eje]))
        pruebas.push([
          f.cumple,
          'Flexión ' + cara + ' ' + eje + ' en faja ' + tipo + '. Aumente h o el diámetro de barra.',
        ]);
  }
  for (const c of columnas)
    pruebas.push(
      [c.cumple, 'Punzonamiento en ' + c.columna + '. Aumente h.'],
      [c.cumpleAplastamiento, 'Aplastamiento en ' + c.columna + '. Aumente la sección de columna.']
    );
  return comprobar(r, pruebas);
}

function calcularLosaCimentacion(datos) {
  return documentar(resolverCaso(datos, verificar), [
    'Losa rectangular de espesor constante con voladizos simétricos y columnas iguales en todos los cruces ortogonales.',
    'Solo cargas verticales, sin momentos de columna ni sismo. Se exige contacto total en servicio.',
    'Barras corridas en ambas caras. Sin armadura de cortante, aumente h si falla.',
    'El balasto para el ancho real y los asientos admisibles proceden del estudio geotécnico. Winkler excluye la interacción entre resortes y la consolidación.',
    'La memoria evalúa la incertidumbre del balasto con k/2 y 2k.',
  ]);
}

function sensibilidadBalasto(datos, base) {
  return [datos.k / 2, datos.k, datos.k * 2].map((k) => {
    const r = k === datos.k && base ? base : verificar({ ...datos, k });
    const mayor = (cara) =>
      Math.max(...Object.values(r.armado[cara]).flatMap((g) => Object.values(g).map((f) => f.Mu)));
    return {
      k,
      qmax: r.qmax,
      qmin: r.qmin,
      asientoMax: r.asientoMax,
      MuInferior: mayor('inferior'),
      MuSuperior: mayor('superior'),
    };
  });
}
module.exports = { calcularLosaCimentacion, sensibilidadBalasto, completarLosa, nombreColumna, perimetro };
