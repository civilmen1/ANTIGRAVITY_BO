const { num } = require('../../../frava-canal/src/draw/controlDocumento');
const { magnitudes } = require('../calc/asfaltoTablas');

const { AGUA, OBRA, TINTA, LINEA } = require('../../../frava-canal/src/draw/vista3d');
const { texto, linea, punto, figura, plano, marcas } = require('./ejes');

function curva(r, k) {
  const l = r.contenidos,
    q = r.diseno,
    [nombre, u] = magnitudes[k],
    dec = k === 'densidad' ? 1 : 2;
  const topes = ['Min', 'Max'].map(s => r.limites[k + s]).filter(Number.isFinite);
  const limites = topes.map(t => l.map(p => [p.pb, t]));
  if (k === 'vma' && r.variable) {
    // La tabla de MS-2 solo cubre Va entre 3 y 5. Recortar cada segmento.
    limites.length = 0;
    for (let i = 1; i < l.length; i++) {
      const a = l[i - 1],
        b = l[i],
        delta = b.va - a.va;
      if (Math.min(a.va, b.va) > 5 || Math.max(a.va, b.va) < 3) continue;
      const cortes = delta ? [3, 5].map(v => Math.max(0, Math.min(1, (v - a.va) / delta))) : [0, 1];
      limites.push(cortes.map(t => [a.pb + t * (b.pb - a.pb), topes[0] + a.va + t * delta - 4]));
    }
  }
  const valores = [...l.flatMap(p => p.muestras.map(m => m[k])), ...limites.flat().map(p => p[1])];
  const min = Math.min(...valores),
    max = Math.max(...valores),
    margen = (max - min || 1) * 0.12;
  const { x, y, marco, serie } = plano(
    l[0].pb,
    l.at(-1).pb,
    min - margen,
    max + margen,
    'Pb (%)',
    nombre + ' (' + u + ')',
    dec,
  );
  let s = marco + limites.map(t => serie(t, '7 4', 1.5, OBRA)).join('');
  for (const t of l) for (const m of t.muestras) s += punto(x(t.pb), y(m[k]));
  s +=
    serie(
      l.map(t => [t.pb, t[k]]),
      '',
      2, AGUA,
    ) + l.map(t => punto(x(t.pb), y(t[k]), 3, TINTA)).join('');
  s += texto(286, 16, 'Máx. medio ' + num(Math.max(...l.map(t => t[k])), dec));
  if (q)
    s +=
      linea(
        [
          [x(q.pb), 30],
          [x(q.pb), 201],
        ],
        '2 3',
        2,
      ) +
      punto(x(q.pb), y(q[k]), 5) +
      texto(545, 16, 'Pb ' + num(q.pb, 2) + ' % · ' + num(q[k], dec) + ' ' + u, 'end');
  return figura(nombre + (topes.length ? ' · límite a trazos' : ' · sin límite normativo') +
    ' · máxima lectura ' + num(Math.max(...l.flatMap(t => t.muestras.map(m => m[k]))), dec) + ' ' + u, s);
}

function barras(r) {
  const filas = Object.entries(r.rangos),
    a = r.contenidos[0].pb,
    b = r.contenidos.at(-1).pb;
  const x = t => 168 + (380 * (t - a)) / (b - a);
  let s = '';
  filas.forEach(([k, tramos], i) => {
    const y = 17 + i * 27;
    s +=
      texto(6, y + 4, k === 'comun' ? 'Franja común' : magnitudes[k][0], 'start') +
      linea(
        [
          [168, y],
          [548, y],
        ],
        '',
        1,
        LINEA,
      );
    for (const [u, v] of tramos)
      s +=
        linea(
          [
            [x(u), y],
            [x(v), y],
          ],
          '',
          k === 'comun' ? 13 : 7,
          k === 'comun' ? TINTA : AGUA,
        ) +
        punto(x(u), y, 2) +
        punto(x(v), y, 2);
    if (!tramos.length) s += texto(354, y - 3, 'Sin intervalo');
  });
  const h = filas.length * 27;
  for (const v of marcas(a, b, 2)) s += texto(x(v), h + 14, num(v, 2));
  return figura('Intervalos que cumplen cada criterio', s + texto(358, h + 33, 'Pb (%) · máximo ensayado ' + num(b, 2)), h + 40);
}

function gradacion(d, r) {
  const aberturas = Object.keys(r.granulometria)
    .map(Number)
    .sort((a, b) => a - b);
  const { marco, serie, x, y } = plano(
    0,
    aberturas.at(-1) ** 0.45,
    0,
    100,
    'Abertura (mm) elevada a 0.45',
    'Pasa (%)',
    2,
  );
  const pares = aberturas.map(t => [t ** 0.45, r.granulometria[t]]);
  let s =
    marco +
    serie(
      [
        [0, 0],
        [(r.maximo ?? aberturas.at(-1)) ** 0.45, 100],
      ],
      '2 3',
      1.5,
    );
  if (d.huso)
    for (const i of [0, 1]) {
      const lineaHuso = aberturas.filter(t => d.huso[t]).map(t => [t ** 0.45, d.huso[t][i]]);
      s += serie(lineaHuso, '7 4', 1, OBRA) + lineaHuso.map(([u, v]) => punto(x(u), y(v), 2)).join('');
    }
  return figura(
    'Granulometría combinada · máxima densidad punteada' + (d.huso ? ' · huso a trazos' : ''),
    s + texto(545, 16, 'Máx. ' + num(Math.max(...pares.map(p => p[1])), 2) + ' %', 'end') + serie(pares, '', 2, AGUA) + pares.map(([u, v]) => punto(x(u), y(v))).join(''),
  );
}

function ventana(r) {
  const { vaMin, vaMax, vfaMin, vfaMax, vmaMin } = r.limites;
  const l = r.contenidos,
    xmax = Math.max(vmaMin + 2, ...l.map(t => t.vbe)) + 1,
    ymax = Math.max(vaMax, ...l.map(t => t.va)) + 1;
  const { x, y, marco, serie } = plano(0, xmax, 0, ymax, 'Vbe (%)', 'Va (%)');
  let s = marco + texto(545, 16, 'Va máx. ' + num(Math.max(...l.map(t => t.va)), 2) + ' %', 'end');
  for (const a of [vaMin, vaMax])
    s += serie(
      [
        [0, a],
        [xmax, a],
      ],
      '8 4', 1, OBRA,
    );
  for (const m of [vmaMin, vmaMin + 2])
    s += serie(
      [
        [Math.max(0, m - ymax), Math.min(m, ymax)],
        [m, 0],
      ],
      '6 2 1 2',
    );
  s += serie(
    [
      [vmaMin - 4, 0],
      [vmaMin - 4, ymax],
    ],
    '6 2 1 2',
  );
  for (const f of [vfaMin, vfaMax]) {
    const pendiente = 100 / f - 1,
      fin = Math.min(xmax, ymax / pendiente);
    s += serie(
      [
        [0, 0],
        [fin, pendiente * fin],
      ],
      '2 3',
      1.6,
    );
  }
  // A Pb fijo, la razón Vbe/(100−Va) permanece constante.
  for (const t of l) {
    const u = t.vbe / (100 - t.va);
    s += serie(
      [
        [100 * u, 0],
        [(100 - ymax) * u, ymax],
      ],
      '',
      1,
      LINEA,
    );
  }
  s +=
    serie(
      l.map(t => [t.vbe, t.va]),
      '',
      2.5, AGUA,
    ) + l.map(t => punto(x(t.vbe), y(t.va))).join('');
  if (r.diseno) s += punto(x(r.diseno.vbe), y(r.diseno.va), 5, TINTA);
  return figura(
    'Ventana de diseño · recorrido continuo y Pb constante en gris. Va a trazos, VFA punteado, VMA y Vbe mínimo a trazo y punto. VMA superior orientativo de mínimo + 2 puntos.',
    s,
  );
}

function fasesMarshall(d, q) {
  const absorbido = q.pb - q.pbe,
    vol = (absorbido * q.gmb) / d.gb;
  return [
    ['Aire', q.va, 0],
    ['Asfalto efectivo', q.vbe, q.pbe],
    ['Asfalto absorbido', vol, absorbido],
    ['Árido', 100 - q.vma - vol, 100 - q.pb],
  ];
}

function fases(d, r) {
  if (!r.diseno) return '<p>Sin óptimo para calcular el diagrama de fases.</p>';
  const filas = fasesMarshall(d, r.diseno);
  let s = '';
  for (const j of [1, 2]) {
    let x = 117;
    const y = j * 36 - 25;
    s += texto(5, y + 17, j === 1 ? 'Volumen (%)' : 'Masa (%)', 'start');
    filas.forEach((f, i) => {
      const w = f[j] * 4.45;
      s += `<rect x="${x}" y="${y}" width="${w}" height="23" fill="${['white', TINTA, OBRA, LINEA][i]}" stroke="${TINTA}"/>`;
      x += w;
    });
  }
  filas.forEach(([n, v, m], i) => {
    s += texto(75 + 142 * i, 114, n) + texto(75 + 142 * i, 135, num(v, 2) + ' / ' + num(m, 2));
  });
  for (const v of marcas(0, 100, 2)) {
    const x = 117 + v * 4.45;
    s += texto(x, 89, num(v, 2));
  }
  return figura('Fases de izquierda a derecha · volumen / masa (%) · máximo por fase ' +
    [1, 2].map(j => num(Math.max(...filas.map(f => f[j])), 2)).join(' / '), s, 147);
}

function graficasAsfalto(d, r) {
  return (
    '<p>Los círculos abiertos indican briquetas y la línea continua une promedios. La vertical punteada marca el contenido seleccionado.</p>' +
    ['densidad', 'estabilidad', 'flujo', 'va', 'vma', 'vfa'].map(k => curva(r, k)).join('') +
    barras(r) +
    gradacion(d, r) +
    ventana(r) +
    fases(d, r)
  );
}
module.exports = { graficasAsfalto, fasesMarshall };
